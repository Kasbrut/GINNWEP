import type { ChatMessage } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { X } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import type { MessageComposerTarget } from '@/modules/chat/components/message-composer/target'
import {
	useJumpToMessage,
	useSelectedConversation
} from '@/modules/chat/lib/conversation-navigation'
import { getReplyPreviewDisplay } from '@/modules/chat/lib/labels'

export function ReplyEditBanner(props: {
	isPending: boolean
	onCancel: () => void
	target: MessageComposerTarget
}) {
	const translation = useTranslation()

	if (props.target?.mode === 'reply') {
		return (
			<div className='border-b px-3 py-2'>
				<ReplyHeader
					message={props.target.message}
					onCancel={props.onCancel}
				/>
			</div>
		)
	}

	if (props.target?.mode !== 'edit') {
		return null
	}

	return (
		<div className='flex min-w-0 items-center gap-2 border-b px-3 py-2 text-muted-foreground text-sm'>
			<span className='flex min-w-0 flex-1 items-center gap-2 overflow-hidden'>
				<span className='shrink-0 font-medium text-foreground'>
					{translation.t('chat:composer.editing')}
				</span>
				<span className='block min-w-0 truncate font-normal'>
					{props.target.message.content ||
						translation.t('chat:composer.caption')}
				</span>
			</span>
			<Button
				aria-label={translation.t('chat:composer.cancel_edit')}
				className='shrink-0'
				disabled={props.isPending}
				onClick={props.onCancel}
				size='icon-xs'
				type='button'
				variant='ghost'
			>
				<X />
			</Button>
		</div>
	)
}

function ReplyHeader(props: { message: ChatMessage; onCancel: () => void }) {
	const translation = useTranslation()
	const jumpToMessage = useJumpToMessage()
	const preview = getReplyPreviewDisplay(
		useSelectedConversation().conversation,
		props.message,
		translation.t
	)

	return (
		<div className='flex w-full min-w-0 items-center gap-2'>
			<button
				aria-label={translation.t('chat:thread.jump_to_message')}
				className='min-w-0 flex-1 truncate text-left text-muted-foreground text-sm'
				onClick={() => {
					jumpToMessage(props.message.id)
				}}
				type='button'
			>
				<span className='font-medium text-foreground'>
					{translation.t('chat:thread.reply')}
				</span>{' '}
				{preview.senderName}: {preview.content}
			</button>
			<Button
				aria-label={translation.t('chat:composer.cancel_reply')}
				className='shrink-0'
				onClick={props.onCancel}
				size='icon-xs'
				type='button'
				variant='ghost'
			>
				<X />
			</Button>
		</div>
	)
}
