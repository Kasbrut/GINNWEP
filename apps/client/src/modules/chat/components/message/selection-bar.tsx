import type { ChatMessage } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { raise } from '@repo/ui/utils'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useSearch } from '@tanstack/react-router'
import { Forward, Trash2, X } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import { useMe } from '@/hooks/use-me'
import { useTranslation } from '@/lib/i18n'
import { ForwardMessageDialog } from '@/modules/chat/components/forward-message-dialog'
import { DeleteMessagesDialog } from '@/modules/chat/components/message/delete-dialog'
import { useDeleteMessages } from '@/modules/chat/components/messages/mutations'
import { useThreadSelectionContext } from '@/modules/chat/components/messages/selection'
import {
	canDeleteForEveryone,
	MAX_FORWARD_MESSAGES
} from '@/modules/chat/lib/message-rules'
import { messageListQueryOptions } from '@/modules/chat/query/query-options'

export function MessageSelectionBar() {
	const translation = useTranslation()
	const currentUserId = useMe().id
	const search = useSearch({ from: '/(private)/chat' })
	const conversationId =
		search.conversationId ?? raise('Chat conversation id is not selected')
	const selection = useThreadSelectionContext()
	/** Seed with the same anchor the transcript uses: both observers share the `chat.messages` key, so a divergent `initialPageParam` here could reseed the live edge and discard an active jump window. */
	const messagesQuery = useInfiniteQuery(
		messageListQueryOptions(conversationId, search.messageId)
	)
	const messages = messagesQuery.data?.messages ?? []
	const selectedMessages = messages.filter((message) =>
		selection.selected.has(message.id)
	)
	const [deleteTarget, setDeleteTarget] = useState<ChatMessage[] | null>(null)
	const [forwardIds, setForwardIds] = useState<string[] | null>(null)
	const deleteMessages = useDeleteMessages(conversationId)
	const clearSelection = useEffectEvent(selection.clear)

	/** The bar is mounted only while a selection exists, so a window-level Escape always means "exit selection" — unless a dialog is open and owns the key. */
	useEffect(() => {
		if (deleteTarget !== null || forwardIds !== null) {
			return
		}

		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === 'Escape') {
				clearSelection()
			}
		}

		window.addEventListener('keydown', handleKeyDown)
		return () => window.removeEventListener('keydown', handleKeyDown)
	}, [deleteTarget, forwardIds])

	return (
		<>
			<div className='flex h-9 items-center gap-1'>
				<Button
					aria-label={translation.t('chat:thread.cancel_selection')}
					disabled={deleteMessages.isPending}
					onClick={selection.clear}
					size='icon'
					type='button'
					variant='ghost'
				>
					<X />
				</Button>
				<div className='min-w-0 flex-1 font-medium text-sm'>
					{translation.t('chat:thread.selected_count', {
						count: selectedMessages.length
					})}
				</div>
				<Button
					aria-label={translation.t('chat:thread.forward')}
					disabled={
						deleteMessages.isPending ||
						selectedMessages.length > MAX_FORWARD_MESSAGES
					}
					onClick={() => {
						setForwardIds(
							selectedMessages.map((message) => message.id)
						)
					}}
					size='icon'
					title={
						selectedMessages.length > MAX_FORWARD_MESSAGES
							? translation.t(
									'chat:thread.forward_selection_limit',
									{
										count: MAX_FORWARD_MESSAGES
									}
								)
							: undefined
					}
					type='button'
					variant='ghost'
				>
					<Forward />
				</Button>
				<Button
					aria-label={translation.t('chat:thread.delete')}
					disabled={deleteMessages.isPending}
					onClick={() => {
						setDeleteTarget(selectedMessages)
					}}
					size='icon'
					type='button'
					variant='ghost'
				>
					<Trash2 />
				</Button>
			</div>
			{deleteTarget !== null && (
				<DeleteMessagesDialog
					canDeleteForEveryone={deleteTarget.every((message) =>
						canDeleteForEveryone(message, currentUserId)
					)}
					count={deleteTarget.length}
					onClose={() => setDeleteTarget(null)}
					onDeleteForEveryone={() => {
						setDeleteTarget(null)
						selection.clear()
						deleteMessages.mutate({
							target: 'for-everyone',
							ids: deleteTarget.map((message) => message.id)
						})
					}}
					onDeleteForMe={() => {
						setDeleteTarget(null)
						selection.clear()
						deleteMessages.mutate({
							target: 'for-me',
							ids: deleteTarget.map((message) => message.id)
						})
					}}
					onOpenChangeComplete={(open) => {
						if (!open) {
							setDeleteTarget(null)
						}
					}}
					open
					pending={deleteMessages.isPending}
					pendingTarget={deleteMessages.variables?.target}
				/>
			)}
			{forwardIds !== null && (
				<ForwardMessageDialog
					messageIds={forwardIds}
					onForwarded={selection.clear}
					onOpenChange={(open) => {
						if (!open) {
							setForwardIds(null)
						}
					}}
					open
					sourceConversationId={conversationId}
				/>
			)}
		</>
	)
}
