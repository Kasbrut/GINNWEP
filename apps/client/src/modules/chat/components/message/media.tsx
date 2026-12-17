import type { ChatMessage, ImagePayload } from '@repo/sdk/gen'
import { chatGetMessages } from '@repo/sdk/gen'
import { RichTextStatic } from '@repo/ui/components/rich-text-editor/rich-text-static'
import { createRichTextValue } from '@repo/ui/components/rich-text-editor/value'
import { useMediaRetry } from '@repo/ui/hooks/use-media-retry'
import { cn, formatError, formatMediaDuration } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ImageOff, Video } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { AudioPlayer } from '@/modules/chat/components/audio-player'
import {
	ChatImageViewer,
	getViewerImageUrl
} from '@/modules/chat/components/image-viewer'
import { patchMessages } from '@/modules/chat/lib/message-cache'
import { makeQueryKeys } from '@/query/query-keys'

export function MessageMedia(props: {
	footer?: ReactNode
	interactive: boolean
	isOwn: boolean
	media: NonNullable<ChatMessage['media']>
	message: ChatMessage
}) {
	if (props.media.type === 'image') {
		return (
			<ImageMessageMedia
				interactive={props.interactive}
				media={props.media}
				message={props.message}
			/>
		)
	}

	if (props.media.type === 'video') {
		return (
			<VideoMessageMedia
				interactive={props.interactive}
				isOwn={props.isOwn}
				media={props.media}
				message={props.message}
			/>
		)
	}

	return (
		<AudioMessageMedia
			footer={props.footer}
			interactive={props.interactive}
			isOwn={props.isOwn}
			media={props.media}
			message={props.message}
		/>
	)
}

/**
 * Re-signs one message's media on demand (expired signed URLs 404 after 300s),
 * returning the fresh media payload. Owns the refresh mutation so a component
 * can feed both its inline retry and the fullscreen viewer's `getFreshUrl` from
 * a single re-sign; the mutation also patches the message cache so other views
 * of the same message pick up the fresh URL.
 */
function useResignMessageMedia(message: ChatMessage) {
	const refreshMessages = useRefreshMessages(message.conversationId)

	return async () => {
		const response = await refreshMessages.mutateAsync({
			ids: [message.id]
		})
		return (
			response.data.find((fresh) => fresh.id === message.id)?.media ??
			null
		)
	}
}

function MediaUnavailable() {
	const translation = useTranslation()

	return (
		<div className='flex min-h-28 items-center justify-center rounded-md bg-muted text-muted-foreground'>
			<ImageOff className='size-5' />
			<span className='sr-only'>
				{translation.t('chat:thread.media_unavailable')}
			</span>
		</div>
	)
}

function ImageMessageMedia(props: {
	interactive: boolean
	media: NonNullable<ChatMessage['media']> & { type: 'image' }
	message: ChatMessage
}) {
	const translation = useTranslation()
	const resign = useResignMessageMedia(props.message)
	const retry = useMediaRetry(
		getPreviewImageUrl(props.media.image),
		async () => {
			const media = await resign()
			return media?.type === 'image'
				? getPreviewImageUrl(media.image)
				: null
		}
	)

	const imageAlt =
		props.message.content || translation.t('chat:thread.image_message')

	if (!props.interactive) {
		if (retry.failed) {
			return <MediaUnavailable />
		}

		return (
			<div className='relative max-h-80 w-full overflow-hidden rounded-md border border-border bg-background'>
				<img
					alt={imageAlt}
					className='relative max-h-80 w-full object-cover'
					height={props.media.image.height ?? 320}
					ref={retry.ref}
					src={retry.src}
					width={props.media.image.width ?? 480}
				/>
			</div>
		)
	}

	return (
		<ChatImageViewer
			caption={
				props.message.content ? (
					<RichTextStatic
						className='[&_a]:break-words [&_p]:m-0 [&_p]:whitespace-pre-wrap [&_p]:break-words'
						value={createRichTextValue(
							props.message.content,
							props.message.entities
						)}
					/>
				) : undefined
			}
			getFreshUrl={async () => {
				const media = await resign()
				return media?.type === 'image'
					? getViewerImageUrl(media.image)
					: null
			}}
			image={props.media.image}
			title={imageAlt}
			trigger={
				<button
					aria-label={imageAlt}
					className='relative block max-h-80 w-full overflow-hidden rounded-md border border-border bg-background text-left'
					type='button'
				>
					{retry.failed ? (
						<MediaUnavailable />
					) : (
						<img
							alt=''
							className='relative max-h-80 w-full object-cover'
							height={props.media.image.height ?? 320}
							ref={retry.ref}
							src={retry.src}
							width={props.media.image.width ?? 480}
						/>
					)}
				</button>
			}
			unavailable={retry.failed}
		/>
	)
}

function VideoMessageMedia(props: {
	interactive: boolean
	isOwn: boolean
	media: NonNullable<ChatMessage['media']> & { type: 'video' }
	message: ChatMessage
}) {
	const resign = useResignMessageMedia(props.message)
	const retry = useMediaRetry(props.media.video.url, async () => {
		const media = await resign()
		return media?.type === 'video' ? media.video.url : null
	})

	if (retry.failed) {
		return <MediaUnavailable />
	}

	return (
		<div className='relative overflow-hidden rounded-md border border-border bg-background'>
			<video
				className='relative max-h-80 w-full bg-muted object-contain'
				controls={props.interactive}
				onError={retry.reportError}
				poster={
					props.media.poster
						? getPreviewImageUrl(props.media.poster)
						: undefined
				}
				preload='metadata'
				src={retry.src}
			>
				<track kind='captions' />
			</video>
			{props.media.durationMs !== null && !props.interactive && (
				<div
					className={cn(
						'absolute right-2 bottom-2 inline-flex items-center gap-1 rounded bg-background/85 px-1.5 py-0.5 text-[0.6875rem] text-foreground tabular-nums',
						props.isOwn && 'bg-primary-foreground/85'
					)}
				>
					<Video className='size-3' />
					{formatMediaDuration(props.media.durationMs)}
				</div>
			)}
		</div>
	)
}

function AudioMessageMedia(props: {
	footer?: ReactNode
	interactive: boolean
	isOwn: boolean
	media: NonNullable<ChatMessage['media']> & { type: 'audio' }
	message: ChatMessage
}) {
	const resign = useResignMessageMedia(props.message)
	const retry = useMediaRetry(props.media.audio.url, async () => {
		const media = await resign()
		return media?.type === 'audio' ? media.audio.url : null
	})

	if (retry.failed) {
		return <MediaUnavailable />
	}

	return (
		<AudioPlayer
			disabled={!props.interactive}
			durationMs={props.media.durationMs}
			footer={props.footer}
			onError={retry.reportError}
			src={retry.src}
			tone={props.isOwn ? 'own' : 'other'}
			waveform={props.media.waveform}
		/>
	)
}

function useRefreshMessages(conversationId: string) {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: (input: { ids: string[] }) =>
			chatGetMessages({ body: { filters: { ids: input.ids } } }),
		onSuccess: (response, input) => {
			if (response.data.length === input.ids.length) {
				patchMessages(queryClient, conversationId, response.data)
			}
			queryClient.invalidateQueries({
				exact: true,
				queryKey: makeQueryKeys.chat.conversation(conversationId)
			})
		},
		onError: (error) => toast.error(formatError(error))
	})
}

/** Mid-size first: inline previews and posters render at message width, not fullscreen. */
function getPreviewImageUrl(image: Pick<ImagePayload, 'url' | 'variants'>) {
	return (
		image.variants?.large ??
		image.variants?.medium ??
		image.variants?.small ??
		image.variants?.thumbnail ??
		image.url
	)
}
