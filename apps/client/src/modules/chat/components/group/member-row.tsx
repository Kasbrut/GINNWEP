import type {
	ChatConversationMemberSummary,
	ChatSetConversationMemberRoleData
} from '@repo/sdk/gen'
import {
	chatSetConversationMemberRole,
	chatTransferConversationOwnership
} from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { Button } from '@repo/ui/button'
import { ResponsiveConfirmDialog } from '@repo/ui/components/responsive-dialog'
import { UserAvatar } from '@repo/ui/components/user-avatar'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger
} from '@repo/ui/dropdown-menu'
import {
	Item,
	ItemActions,
	ItemContent,
	ItemMedia,
	ItemTitle
} from '@repo/ui/item'
import {
	Crown,
	MoreHorizontal,
	Shield,
	ShieldOff,
	UserMinus
} from 'lucide-react'
import { useState } from 'react'
import { useMe } from '@/hooks/use-me'
import { useTranslation } from '@/lib/i18n'
import { useRemoveConversationMember } from '@/modules/chat/components/conversation-actions'
import { useConversationWriteMutation } from '@/modules/chat/lib/cache'
import { useSelectedConversation } from '@/modules/chat/lib/conversation-navigation'
import {
	getCurrentMemberRole,
	getGroupMemberPermissions
} from '@/modules/chat/lib/conversation-rules'
import { GROUP_ROLE_LABEL_KEYS } from '@/modules/chat/lib/labels'

export function MemberRow(props: { member: ChatConversationMemberSummary }) {
	const translation = useTranslation()
	const currentUserId = useMe().id
	const conversation = useSelectedConversation().conversation
	const [confirmationAction, setConfirmationAction] = useState<
		'remove' | 'transfer' | null
	>(null)
	const removeMember = useRemoveConversationMember(conversation.id)
	const setMemberRole = useSetMemberRole(conversation.id)
	const transferOwnership = useTransferOwnership(conversation.id)
	const pending =
		removeMember.isPending ||
		setMemberRole.isPending ||
		transferOwnership.isPending
	const permissions = getGroupMemberPermissions(
		getCurrentMemberRole(conversation, currentUserId),
		props.member,
		currentUserId
	)

	return (
		<>
			<Item className='flex-nowrap' size='sm'>
				<ItemMedia>
					<UserAvatar
						image={props.member.user.image}
						name={props.member.user.name}
					/>
				</ItemMedia>
				<ItemContent className='min-w-0'>
					<ItemTitle className='min-w-0 max-w-full'>
						<span className='block truncate'>
							{props.member.user.name}
						</span>
					</ItemTitle>
				</ItemContent>
				<ItemActions className='ml-auto grid grid-cols-[auto_2rem] justify-items-end gap-2'>
					<Badge variant='secondary'>
						{translation.t(
							GROUP_ROLE_LABEL_KEYS[props.member.role]
						)}
					</Badge>
					{(permissions.canTarget ||
						permissions.canTransferOwnership) && (
						<DropdownMenu>
							<DropdownMenuTrigger
								render={
									<Button
										aria-label={translation.t(
											'chat:group.member_actions'
										)}
										disabled={pending}
										size='icon-sm'
										type='button'
										variant='ghost'
									>
										<MoreHorizontal />
									</Button>
								}
							/>
							{/* The panel is a vaul Drawer on mobile: its Radix
							    modal layer sets body pointer-events:none and only
							    restores it on Radix layers, so this Base UI popup
							    (portalled to body) needs its own auto to stay
							    clickable — taps would otherwise dismiss it without
							    firing the item. */}
							<DropdownMenuContent
								align='end'
								className='pointer-events-auto w-56'
							>
								{permissions.canTarget &&
									props.member.role === 'member' && (
										<DropdownMenuItem
											disabled={pending}
											onClick={() =>
												setMemberRole.mutate({
													role: 'admin',
													userId: props.member.userId
												})
											}
										>
											<Shield />
											{translation.t(
												'chat:group.make_admin'
											)}
										</DropdownMenuItem>
									)}
								{permissions.canTarget &&
									props.member.role === 'admin' && (
										<DropdownMenuItem
											disabled={pending}
											onClick={() =>
												setMemberRole.mutate({
													role: 'member',
													userId: props.member.userId
												})
											}
										>
											<ShieldOff />
											{translation.t(
												'chat:group.make_member'
											)}
										</DropdownMenuItem>
									)}
								{permissions.canTransferOwnership && (
									<DropdownMenuItem
										disabled={pending}
										onClick={() =>
											setConfirmationAction('transfer')
										}
									>
										<Crown />
										{translation.t(
											'chat:group.transfer_ownership'
										)}
									</DropdownMenuItem>
								)}
								{permissions.canTarget && (
									<>
										<DropdownMenuSeparator />
										<DropdownMenuItem
											disabled={pending}
											onClick={() =>
												setConfirmationAction('remove')
											}
											variant='destructive'
										>
											<UserMinus />
											{translation.t(
												'chat:group.remove_member'
											)}
										</DropdownMenuItem>
									</>
								)}
							</DropdownMenuContent>
						</DropdownMenu>
					)}
				</ItemActions>
			</Item>
			{confirmationAction === 'remove' && (
				<ResponsiveConfirmDialog
					cancelLabel={translation.t('common:cancel')}
					confirmLabel={translation.t('chat:group.remove_member')}
					description={translation.t(
						'chat:group.remove_member_description',
						{
							name: props.member.user.name
						}
					)}
					onClose={() => setConfirmationAction(null)}
					onConfirm={() => {
						removeMember.mutate(
							{ userId: props.member.userId },
							{ onSuccess: () => setConfirmationAction(null) }
						)
					}}
					open
					pending={pending}
					title={translation.t('chat:group.remove_member_title')}
				/>
			)}
			{confirmationAction === 'transfer' && (
				<ResponsiveConfirmDialog
					cancelLabel={translation.t('common:cancel')}
					confirmLabel={translation.t(
						'chat:group.transfer_ownership'
					)}
					description={translation.t(
						'chat:group.transfer_ownership_description',
						{
							name: props.member.user.name
						}
					)}
					onClose={() => setConfirmationAction(null)}
					onConfirm={() => {
						transferOwnership.mutate(
							{ userId: props.member.userId },
							{ onSuccess: () => setConfirmationAction(null) }
						)
					}}
					open
					pending={pending}
					title={translation.t('chat:group.transfer_ownership_title')}
					variant='default'
				/>
			)}
		</>
	)
}

function useSetMemberRole(conversationId: string) {
	return useConversationWriteMutation(
		(input: {
			userId: string
			role: ChatSetConversationMemberRoleData['body']['data']['role']
		}) =>
			chatSetConversationMemberRole({
				body: {
					data: {
						conversationId,
						role: input.role,
						userId: input.userId
					}
				}
			})
	)
}

function useTransferOwnership(conversationId: string) {
	return useConversationWriteMutation((input: { userId: string }) =>
		chatTransferConversationOwnership({
			body: { data: { conversationId, userId: input.userId } }
		})
	)
}
