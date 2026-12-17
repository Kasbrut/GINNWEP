import type { ChatConversation } from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { UserAvatar } from '@repo/ui/components/user-avatar'
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuSub,
	ContextMenuSubContent,
	ContextMenuSubTrigger,
	ContextMenuTrigger
} from '@repo/ui/context-menu'
import { formatRecentDate } from '@repo/ui/dates'
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle
} from '@repo/ui/item'
import { cn } from '@repo/ui/utils'
import { BellOff } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useMe } from '@/hooks/use-me'
import { type TFunction, useTranslation } from '@/lib/i18n'
import {
	ConversationDeleteDialog,
	ConversationLeaveDialog,
	ConversationMenuItems,
	useSetConversationMute
} from '@/modules/chat/components/conversation-actions'
import {
	ChatImageViewer,
	useConversationImageFreshUrl
} from '@/modules/chat/components/image-viewer'
import { ReadReceiptTick } from '@/modules/chat/components/read-receipt-tick'
import { useOpenConversation } from '@/modules/chat/lib/conversation-navigation'
import {
	getConversationDisplay,
	getConversationMuteLabel,
	getSystemMessageLabel,
	MESSAGE_TYPE_LABEL_KEYS
} from '@/modules/chat/lib/labels'
import {
	getOwnLastMessageReceiptStatus,
	isDeletedMessage,
	isUserMessage
} from '@/modules/chat/lib/message-rules'

export function ConversationListItem(props: {
	conversation: ChatConversation
	selected: boolean
}) {
	const translation = useTranslation()
	const currentUserId = useMe().id
	const openConversation = useOpenConversation()
	const getFreshUrl = useConversationImageFreshUrl(props.conversation.id)
	const display = getConversationDisplay(props.conversation)
	const receiptStatus = getOwnLastMessageReceiptStatus(
		props.conversation,
		currentUserId
	)

	return (
		<ConversationListItemActions conversation={props.conversation}>
			<div className='pb-1'>
				{/* Row nav and the avatar viewer are two separate interactive
				elements that cannot legally nest. The row's navigate button fills
				the row underneath (inset-0); the content layer is pointer-events-
				none so clicks fall through to it, except the avatar's viewer
				trigger, which re-enables pointer events and stacks above. */}
				<div className='group relative' data-selected={props.selected}>
					<button
						aria-current={props.selected ? 'page' : undefined}
						aria-label={display.name}
						className='absolute inset-0 z-0 rounded-md transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset group-hover:bg-accent group-data-[selected=true]:bg-accent'
						onClick={() => {
							openConversation(props.conversation.id, {
								replace: true
							})
						}}
						type='button'
					/>
					<Item
						className='pointer-events-none relative z-10 group-hover:text-accent-foreground group-data-[selected=true]:text-accent-foreground'
						size='sm'
					>
						<ItemMedia>
							{/* The trigger fills the avatar box exactly (inset-0),
							so alignment can never drift from row padding. */}
							<div className='relative'>
								<UserAvatar
									image={display.image}
									name={display.name}
								/>
								{display.image && (
									<ChatImageViewer
										getFreshUrl={getFreshUrl}
										image={display.image}
										title={display.name}
										trigger={
											<button
												aria-label={translation.t(
													'chat:viewer.view_image',
													{ name: display.name }
												)}
												className='pointer-events-auto absolute inset-0 z-10 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
												type='button'
											/>
										}
									/>
								)}
							</div>
						</ItemMedia>
						<ItemContent className='min-w-0 overflow-hidden'>
							<ItemTitle
								className={cn(
									'block min-w-0 max-w-full truncate',
									props.conversation.unreadCount > 0 &&
										'font-semibold'
								)}
							>
								{display.name}
							</ItemTitle>
							<ItemDescription
								className={cn(
									'flex min-w-0 items-center gap-1',
									props.conversation.unreadCount > 0 &&
										'font-medium text-foreground'
								)}
							>
								{props.conversation.notificationsMuted && (
									<BellOff
										aria-label={getConversationMuteLabel(
											translation.t,
											props.conversation
										)}
										className='size-3 shrink-0 text-muted-foreground'
										role='img'
									/>
								)}
								{receiptStatus !== null && (
									<ReadReceiptTick
										className='mr-1 align-text-bottom'
										status={receiptStatus}
									/>
								)}
								<span className='min-w-0 truncate'>
									{getConversationPreview(
										translation.t,
										props.conversation,
										currentUserId
									)}
								</span>
							</ItemDescription>
						</ItemContent>
						<ItemActions className='flex-col items-end justify-between gap-1 self-stretch'>
							{props.conversation.lastMessageAt && (
								<span className='text-muted-foreground text-xs'>
									{formatRecentDate(
										new Date(
											props.conversation.lastMessageAt
										),
										{
											yesterday: translation.t(
												'chat:people.yesterday'
											)
										}
									)}
								</span>
							)}
							{props.conversation.unreadCount > 0 && (
								<Badge className='shrink-0'>
									{props.conversation.unreadCount}
								</Badge>
							)}
						</ItemActions>
					</Item>
				</div>
			</div>
		</ConversationListItemActions>
	)
}

function ConversationListItemActions(props: {
	children: ReactNode
	conversation: ChatConversation
}) {
	const [confirmAction, setConfirmAction] = useState<
		'delete' | 'leave' | null
	>(null)
	const setConversationMute = useSetConversationMute(props.conversation.id)

	return (
		<>
			<ContextMenu>
				<ContextMenuTrigger render={<div className='contents' />}>
					{props.children}
				</ContextMenuTrigger>
				<ContextMenuContent className='w-48'>
					<ConversationMenuItems
						conversation={props.conversation}
						mutePending={setConversationMute.isPending}
						onDelete={() => setConfirmAction('delete')}
						onLeaveGroup={() => setConfirmAction('leave')}
						onMute={(mute) => setConversationMute.mutate({ mute })}
						renderItem={(item) => (
							<ContextMenuItem
								disabled={item.disabled}
								key={item.key}
								onClick={item.onClick}
								variant={item.variant}
							>
								{item.children}
							</ContextMenuItem>
						)}
						renderSeparator={() => <ContextMenuSeparator />}
						renderSub={(sub) => (
							<ContextMenuSub>
								<ContextMenuSubTrigger>
									{sub.trigger}
								</ContextMenuSubTrigger>
								<ContextMenuSubContent>
									{sub.content}
								</ContextMenuSubContent>
							</ContextMenuSub>
						)}
					/>
				</ContextMenuContent>
			</ContextMenu>
			<ConversationDeleteDialog
				conversationId={props.conversation.id}
				onClose={() => setConfirmAction(null)}
				open={confirmAction === 'delete'}
			/>
			<ConversationLeaveDialog
				conversationId={props.conversation.id}
				onClose={() => setConfirmAction(null)}
				open={confirmAction === 'leave'}
			/>
		</>
	)
}

function getConversationPreview(
	t: TFunction,
	conversation: ChatConversation,
	currentUserId: string
) {
	if (!conversation.lastMessage) {
		return conversation.members
			.filter((member) => member.userId !== currentUserId)
			.map((member) => member.user.name)
			.join(', ')
	}

	if (isDeletedMessage(conversation.lastMessage)) {
		return t('chat:thread.deleted_message')
	}

	if (!isUserMessage(conversation.lastMessage)) {
		return getSystemMessageLabel(t, conversation.lastMessage, conversation)
	}

	if (conversation.lastMessage.content) {
		return conversation.lastMessage.content
	}

	return t(MESSAGE_TYPE_LABEL_KEYS[conversation.lastMessage.type])
}
