import type { ChatMessage } from '@repo/sdk/gen'
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger
} from '@repo/ui/context-menu'
import {
	Check,
	Copy,
	Forward,
	Info,
	Pencil,
	Reply,
	SmilePlus,
	Trash2
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useMe } from '@/hooks/use-me'
import { useTranslation } from '@/lib/i18n'
import { ForwardMessageDialog } from '@/modules/chat/components/forward-message-dialog'
import { DeleteMessagesDialog } from '@/modules/chat/components/message/delete-dialog'
import { MessageReactionsDialog } from '@/modules/chat/components/message/reactions/dialog'
import {
	useRemoveMessageReaction,
	useSetMessageReaction
} from '@/modules/chat/components/message/reactions/mutations'
import { MessageSeenByDialog } from '@/modules/chat/components/message/seen-by'
import { useMessageComposerTarget } from '@/modules/chat/components/message-composer/target'
import { useDeleteMessages } from '@/modules/chat/components/messages/mutations'
import { useThreadSelectionContext } from '@/modules/chat/components/messages/selection'
import { useSelectedConversation } from '@/modules/chat/lib/conversation-navigation'
import { isGroupConversation } from '@/modules/chat/lib/conversation-rules'
import {
	canDeleteForEveryone,
	canEditMessage,
	hasReactedWith,
	hasVisibleReactions,
	isActiveMessage
} from '@/modules/chat/lib/message-rules'

export function MessageActionsMenu(props: {
	children: ReactNode
	message: ChatMessage
}) {
	const translation = useTranslation()
	const currentUserId = useMe().id
	const conversation = useSelectedConversation().conversation
	const replyEditTarget = useMessageComposerTarget()
	const selection = useThreadSelectionContext()
	const setReaction = useSetMessageReaction(conversation.id)
	const removeReaction = useRemoveMessageReaction(conversation.id)
	const [dialog, setDialog] = useState<
		'delete' | 'forward' | 'reactions' | 'seenBy' | null
	>(null)
	const deleteMessages = useDeleteMessages(conversation.id)
	const own = props.message.senderId === currentUserId

	function reactWith(emoji: string) {
		if (hasReactedWith(props.message.reactions, emoji)) {
			removeReaction.mutate({ messageId: props.message.id })
			return
		}

		setReaction.mutate({
			messageId: props.message.id,
			emoji
		})
	}

	return (
		<>
			<ContextMenu>
				<ContextMenuTrigger render={<div className='contents' />}>
					{props.children}
				</ContextMenuTrigger>
				<ContextMenuContent
					align={own ? 'end' : 'start'}
					className='w-52'
				>
					{isActiveMessage(props.message) && (
						<>
							<div className='flex items-center justify-between gap-1 px-1.5 py-1'>
								{['👍', '❤️', '😂', '😮', '😢', '🙏'].map(
									(emoji) => (
										<ContextMenuItem
											aria-label={translation.t(
												'chat:thread.react_with',
												{ emoji }
											)}
											className='size-7 justify-center rounded-full p-0 text-base'
											key={emoji}
											onClick={() => reactWith(emoji)}
										>
											{emoji}
										</ContextMenuItem>
									)
								)}
							</div>
							<ContextMenuSeparator />
							{hasVisibleReactions(props.message) && (
								<ContextMenuItem
									onClick={() => setDialog('reactions')}
								>
									<SmilePlus />
									<span className='min-w-0 truncate'>
										{translation.t('chat:thread.reactions')}
									</span>
								</ContextMenuItem>
							)}
							{isGroupConversation(conversation) && own && (
								<ContextMenuItem
									onClick={() => setDialog('seenBy')}
								>
									<Info />
									<span className='min-w-0 truncate'>
										{translation.t(
											'chat:thread.message_info'
										)}
									</span>
								</ContextMenuItem>
							)}
							<ContextMenuItem
								onClick={() =>
									replyEditTarget.reply(props.message)
								}
							>
								<Reply />
								<span className='min-w-0 truncate'>
									{translation.t('chat:thread.reply')}
								</span>
							</ContextMenuItem>
							{props.message.content && (
								<ContextMenuItem
									onClick={() => {
										navigator.clipboard
											.writeText(
												props.message.content ?? ''
											)
											.then(() =>
												toast.success(
													translation.t(
														'chat:thread.copy_success'
													)
												)
											)
									}}
								>
									<Copy />
									<span className='min-w-0 truncate'>
										{translation.t('chat:thread.copy')}
									</span>
								</ContextMenuItem>
							)}
						</>
					)}
					{isActiveMessage(props.message) && (
						<ContextMenuItem onClick={() => setDialog('forward')}>
							<Forward />
							<span className='min-w-0 truncate'>
								{translation.t('chat:thread.forward')}
							</span>
						</ContextMenuItem>
					)}
					{canEditMessage(props.message, currentUserId) && (
						<ContextMenuItem
							onClick={() => replyEditTarget.edit(props.message)}
						>
							<Pencil />
							<span className='min-w-0 truncate'>
								{translation.t('chat:thread.edit_message')}
							</span>
						</ContextMenuItem>
					)}
					{isActiveMessage(props.message) && (
						<>
							<ContextMenuItem
								onClick={() =>
									selection.start(props.message.id)
								}
							>
								<Check />
								<span className='min-w-0 truncate'>
									{translation.t(
										'chat:thread.select_messages'
									)}
								</span>
							</ContextMenuItem>
							<ContextMenuSeparator />
						</>
					)}
					<ContextMenuItem
						onClick={() => setDialog('delete')}
						variant='destructive'
					>
						<Trash2 />
						<span className='min-w-0 truncate'>
							{translation.t('chat:thread.delete')}
						</span>
					</ContextMenuItem>
				</ContextMenuContent>
			</ContextMenu>
			<DeleteMessagesDialog
				canDeleteForEveryone={canDeleteForEveryone(
					props.message,
					currentUserId
				)}
				count={1}
				onClose={() => setDialog(null)}
				onDeleteForEveryone={() => {
					setDialog(null)
					deleteMessages.mutate({
						target: 'for-everyone',
						ids: [props.message.id]
					})
				}}
				onDeleteForMe={() => {
					setDialog(null)
					deleteMessages.mutate({
						target: 'for-me',
						ids: [props.message.id]
					})
				}}
				open={dialog === 'delete'}
				pending={deleteMessages.isPending}
				pendingTarget={deleteMessages.variables?.target}
			/>
			<ForwardMessageDialog
				messageIds={[props.message.id]}
				onOpenChange={(open) => setDialog(open ? 'forward' : null)}
				open={dialog === 'forward'}
				sourceConversationId={conversation.id}
			/>
			{dialog === 'seenBy' && (
				<MessageSeenByDialog
					message={props.message}
					onClose={() => setDialog(null)}
				/>
			)}
			{dialog === 'reactions' && (
				<MessageReactionsDialog
					message={props.message}
					onClose={() => setDialog(null)}
				/>
			)}
		</>
	)
}
