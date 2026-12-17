import { Button } from '@repo/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger
} from '@repo/ui/dropdown-menu'
import { MoreHorizontal } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '@/lib/i18n'
import {
	ConversationDeleteDialog,
	ConversationLeaveDialog,
	ConversationMenuItems,
	useSetConversationMute
} from '@/modules/chat/components/conversation-actions'
import { useSelectedConversation } from '@/modules/chat/lib/conversation-navigation'

export function ThreadActionsMenu() {
	const translation = useTranslation()
	const selected = useSelectedConversation()
	const [confirmAction, setConfirmAction] = useState<
		'delete' | 'leave' | null
	>(null)
	const setConversationMute = useSetConversationMute(selected.conversation.id)

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button
							aria-label={translation.t(
								'chat:thread.conversation_actions'
							)}
							disabled={setConversationMute.isPending}
							size='icon'
							type='button'
							variant='ghost'
						>
							<MoreHorizontal />
						</Button>
					}
				/>
				<DropdownMenuContent align='end' className='w-48'>
					<ConversationMenuItems
						conversation={selected.conversation}
						mutePending={setConversationMute.isPending}
						onDelete={() => setConfirmAction('delete')}
						onLeaveGroup={() => setConfirmAction('leave')}
						onMute={(mute) => setConversationMute.mutate({ mute })}
						renderItem={(item) => (
							<DropdownMenuItem
								disabled={item.disabled}
								key={item.key}
								onClick={item.onClick}
								variant={item.variant}
							>
								{item.children}
							</DropdownMenuItem>
						)}
						renderSeparator={() => <DropdownMenuSeparator />}
						renderSub={(sub) => (
							<DropdownMenuSub>
								<DropdownMenuSubTrigger>
									{sub.trigger}
								</DropdownMenuSubTrigger>
								<DropdownMenuSubContent>
									{sub.content}
								</DropdownMenuSubContent>
							</DropdownMenuSub>
						)}
					/>
				</DropdownMenuContent>
			</DropdownMenu>
			<ConversationDeleteDialog
				conversationId={selected.conversationId}
				onClose={() => setConfirmAction(null)}
				open={confirmAction === 'delete'}
			/>
			<ConversationLeaveDialog
				conversationId={selected.conversationId}
				onClose={() => setConfirmAction(null)}
				open={confirmAction === 'leave'}
			/>
		</>
	)
}
