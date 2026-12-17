import type { ChatMessage } from '@repo/sdk/gen'
import { RichTextStatic } from '@repo/ui/components/rich-text-editor/rich-text-static'
import { createRichTextValue } from '@repo/ui/components/rich-text-editor/value'
import { cn } from '@repo/ui/utils'
import { Image, MessageSquare, Mic, Video } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from '@/lib/i18n'
import {
	useJumpToMessage,
	useSelectedConversation
} from '@/modules/chat/lib/conversation-navigation'
import { getReplyPreviewDisplay } from '@/modules/chat/lib/labels'

export function ReplyPreview(props: {
	interactive: boolean
	message: NonNullable<ChatMessage['repliedTo']>
	tone?: 'default' | 'inverse'
}) {
	const translation = useTranslation()
	const jumpToMessage = useJumpToMessage()
	const preview = getReplyPreviewDisplay(
		useSelectedConversation().conversation,
		props.message,
		translation.t
	)

	return (
		<ReplyPreviewFrame
			ariaLabel={translation.t('chat:thread.jump_to_message')}
			interactive={props.interactive}
			onClick={() => {
				jumpToMessage(props.message.id)
			}}
			tone={props.tone}
		>
			<ReplyPreviewIcon tone={props.tone} type={props.message.type} />
			<div className='min-w-0 flex-1'>
				<div className='truncate font-medium text-primary text-xs'>
					{preview.senderName}
				</div>
				<RichTextStatic
					className={cn(
						'line-clamp-2 whitespace-pre-wrap break-words text-muted-foreground text-xs [&_p]:m-0 [&_p]:whitespace-pre-wrap [&_p]:break-words',
						props.tone === 'inverse' && 'text-primary/75',
						props.message.isDeleted && 'italic'
					)}
					value={createRichTextValue(preview.content)}
				/>
			</div>
		</ReplyPreviewFrame>
	)
}

function ReplyPreviewFrame(props: {
	ariaLabel: string
	children: ReactNode
	interactive: boolean
	onClick: () => void
	tone: 'default' | 'inverse' | undefined
}) {
	if (!props.interactive) {
		return (
			<div
				className={cn(
					'mb-1 flex w-full min-w-0 items-start gap-2 rounded-md bg-background/75 px-2.5 py-2 text-left text-sm ring-1 ring-border/80',
					props.tone === 'inverse' &&
						'bg-primary-foreground/85 text-primary ring-primary-foreground/25'
				)}
			>
				{props.children}
			</div>
		)
	}

	return (
		<button
			aria-label={props.ariaLabel}
			className={cn(
				'mb-1 flex w-full min-w-0 items-start gap-2 rounded-md bg-background/75 px-2.5 py-2 text-left text-sm ring-1 ring-border/80',
				props.tone === 'inverse' &&
					'bg-primary-foreground/85 text-primary ring-primary-foreground/25'
			)}
			onClick={props.onClick}
			type='button'
		>
			{props.children}
		</button>
	)
}

function ReplyPreviewIcon(props: {
	tone: 'default' | 'inverse' | undefined
	type: NonNullable<ChatMessage['repliedTo']>['type']
}) {
	if (props.type === 'audio') {
		return (
			<Mic
				className={cn(
					'mt-0.5 size-3.5 shrink-0 text-primary',
					props.tone === 'inverse' && 'text-primary/80'
				)}
			/>
		)
	}

	if (props.type === 'image') {
		return (
			<Image
				className={cn(
					'mt-0.5 size-3.5 shrink-0 text-primary',
					props.tone === 'inverse' && 'text-primary/80'
				)}
			/>
		)
	}

	if (props.type === 'video') {
		return (
			<Video
				className={cn(
					'mt-0.5 size-3.5 shrink-0 text-primary',
					props.tone === 'inverse' && 'text-primary/80'
				)}
			/>
		)
	}

	return (
		<MessageSquare
			className={cn(
				'mt-0.5 size-3.5 shrink-0 text-primary',
				props.tone === 'inverse' && 'text-primary/80'
			)}
		/>
	)
}
