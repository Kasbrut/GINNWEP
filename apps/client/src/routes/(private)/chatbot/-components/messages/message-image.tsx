import { type ChatbotMessage, chatbotGetConversation } from '@repo/sdk/gen'
import { useMediaRetry } from '@repo/ui/hooks/use-media-retry'
import { useQueryClient } from '@tanstack/react-query'
import { ImageOff } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import {
	ChatbotImageViewer,
	getViewerImageUrl
} from '@/routes/(private)/chatbot/-components/messages/image-viewer'
import { reconcileConversationMessages } from '@/routes/(private)/chatbot/-lib/message-cache'

export function ChatbotMessageImage(props: {
	caption?: string
	conversationId: string
	image: ChatbotMessage['images'][number]
	messageId: string
}) {
	const translation = useTranslation()
	const resign = useResignConversationImage(props.conversationId)
	const image = props.image.image
	// Thumbnail and fullscreen viewer share one re-sign, each mapping the fresh
	// image to its own variant so a single expiry recovers both.
	const retry = useMediaRetry(image ? thumbnailUrl(image) : '', async () => {
		const fresh = await resign(props.messageId, props.image.id)
		return fresh ? thumbnailUrl(fresh) : null
	})

	if (image === null || retry.failed) {
		return (
			<div className='flex size-24 items-center justify-center rounded-md bg-muted text-muted-foreground'>
				<ImageOff className='size-5' />
				<span className='sr-only'>
					{translation.t('chatbot:thread.image_unavailable')}
				</span>
			</div>
		)
	}

	return (
		<ChatbotImageViewer
			caption={props.caption}
			getFreshUrl={async () => {
				const fresh = await resign(props.messageId, props.image.id)
				return fresh ? getViewerImageUrl(fresh) : null
			}}
			image={image}
			title={translation.t('chatbot:thread.image_preview')}
			trigger={
				<button
					aria-label={translation.t('chatbot:thread.image_preview')}
					className='relative block size-24 overflow-hidden rounded-md border border-border bg-background text-left'
					type='button'
				>
					<img
						alt=''
						className='absolute inset-0 size-full object-cover'
						height={image.height ?? 320}
						ref={retry.ref}
						src={retry.src}
						width={image.width ?? 480}
					/>
				</button>
			}
		/>
	)
}

/**
 * Re-signs a conversation's images on demand (signed URLs expire) by refetching
 * the detail and reconciling the cached rows, then returns the requested image's
 * fresh payload so a viewer or thumbnail recovers its own src. A failed refetch
 * resolves `null` so the caller falls back to unavailable instead of dead-ending;
 * `useMediaRetry` bounds re-signs so a fresh-but-broken URL can't loop this call.
 */
function useResignConversationImage(conversationId: string) {
	const queryClient = useQueryClient()

	return async (messageId: string, imageId: string) => {
		const response = await chatbotGetConversation({
			body: { data: { conversationId } },
			throwOnError: false
		})
		if (!response?.data) {
			return null
		}
		// Reconcile rather than replace: a full refetch could resolve after a
		// stream finalizes and clobber the reconciled thread.
		reconcileConversationMessages(queryClient, response.data)
		return (
			response.data.messages
				.find((message) => message.id === messageId)
				?.images.find((image) => image.id === imageId)?.image ?? null
		)
	}
}

/** Smallest variant first: the inline grid renders a fixed 24-square thumbnail. */
function thumbnailUrl(
	image: NonNullable<ChatbotMessage['images'][number]['image']>
) {
	return image.variants?.small ?? image.variants?.thumbnail ?? image.url
}
