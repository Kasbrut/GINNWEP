import { zodResolver } from '@hookform/resolvers/zod'
import { chatAddConversationMembers } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	ResponsiveDialog,
	ResponsiveDialogContent,
	ResponsiveDialogFooter,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle,
	ResponsiveSheetFooter
} from '@repo/ui/components/responsive-dialog'
import { Field, FieldError } from '@repo/ui/field'
import { translateValidationIssue } from '@repo/ui/utils'
import { LogOut, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { useMe } from '@/hooks/use-me'
import { useTranslation } from '@/lib/i18n'
import { ConversationLeaveDialog } from '@/modules/chat/components/conversation-actions'
import {
	type ContactPick,
	ContactSearchList
} from '@/modules/chat/components/conversation-list/contact-picker'
import { MemberRow } from '@/modules/chat/components/group/member-row'
import {
	GroupAvatarSettings,
	GroupNameSettings
} from '@/modules/chat/components/group/settings'
import { useConversationWriteMutation } from '@/modules/chat/lib/cache'
import { useSelectedConversation } from '@/modules/chat/lib/conversation-navigation'
import {
	ADD_GROUP_MEMBERS_MEMBER_LIMIT,
	canManageGroupMembers,
	compareGroupMembersByRole,
	getCurrentMemberRole
} from '@/modules/chat/lib/conversation-rules'

export function GroupInfoPanel() {
	const translation = useTranslation()
	const currentUserId = useMe().id
	const conversation = useSelectedConversation().conversation
	const [addMembersOpen, setAddMembersOpen] = useState(false)
	const canAddMembers = canManageGroupMembers(
		getCurrentMemberRole(conversation, currentUserId)
	)
	const membersCount = translation.t('chat:group.members_count', {
		count: conversation.members.length
	})

	return (
		// Flat layout mirroring the create-group sheet: avatar and name up top,
		// the scrolling member list, then a pinned action footer — no cards.
		<div className='flex min-h-0 flex-1 flex-col'>
			<div
				className='flex flex-col items-center gap-3 p-4'
				key={conversation.id}
			>
				<GroupAvatarSettings />
				<GroupNameSettings key={conversation.name ?? ''} />
			</div>
			<div className='flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2'>
				<div className='flex h-8 shrink-0 items-center justify-between gap-2 px-3'>
					<span className='font-medium text-muted-foreground text-xs uppercase tracking-wide'>
						{membersCount}
					</span>
					{canAddMembers && (
						<Button
							aria-label={translation.t(
								'chat:people.add_members_submit'
							)}
							onClick={() => setAddMembersOpen(true)}
							size='icon-sm'
							type='button'
							variant='ghost'
						>
							<UserPlus />
						</Button>
					)}
				</div>
				{conversation.members
					.toSorted(compareGroupMembersByRole)
					.map((member) => (
						<MemberRow key={member.userId} member={member} />
					))}
			</div>
			<ResponsiveSheetFooter className='border-t'>
				<LeaveGroupButton />
			</ResponsiveSheetFooter>
			{canAddMembers && (
				<AddMembersDialog
					onOpenChange={setAddMembersOpen}
					open={addMembersOpen}
				/>
			)}
		</div>
	)
}

function AddMembersDialog(props: {
	onOpenChange: (open: boolean) => void
	open: boolean
}) {
	const translation = useTranslation()

	return (
		<ResponsiveDialog onOpenChange={props.onOpenChange} open={props.open}>
			<ResponsiveDialogContent className='flex h-[min(32rem,85dvh)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md'>
				<ResponsiveDialogHeader className='shrink-0 border-b p-4 text-left'>
					<ResponsiveDialogTitle>
						{translation.t('chat:people.add_members_submit')}
					</ResponsiveDialogTitle>
				</ResponsiveDialogHeader>
				<AddMembersForm onClose={() => props.onOpenChange(false)} />
			</ResponsiveDialogContent>
		</ResponsiveDialog>
	)
}

function AddMembersForm(props: { onClose: () => void }) {
	const translation = useTranslation()
	const conversation = useSelectedConversation().conversation
	const existingMemberEmails = new Set(
		conversation.members
			.map((member) => member.user.email)
			.filter((email): email is string => email !== null)
			.map((email) => email.toLowerCase())
	)
	const form = useForm({
		resolver: zodResolver(
			z.object({
				members: z
					.array(z.custom<ContactPick>())
					.min(1)
					.max(ADD_GROUP_MEMBERS_MEMBER_LIMIT)
			}),
			{
				error: (issue) =>
					translateValidationIssue(
						issue,
						{
							too_big: translation.t(
								'chat:people.members_limit',
								{ count: ADD_GROUP_MEMBERS_MEMBER_LIMIT }
							),
							too_small: translation.t(
								'chat:people.members_required'
							)
						},
						translation.t('chat:people.members_required')
					)
			}
		),
		defaultValues: { members: [] }
	})
	const addMembers = useAddMembers(conversation.id)

	return (
		<form
			className='flex min-h-0 flex-1 flex-col'
			onSubmit={form.handleSubmit((data) => {
				addMembers.mutate(
					{ memberEmails: data.members.map((user) => user.email) },
					{
						onSuccess: () => {
							form.reset()
							props.onClose()
						}
					}
				)
			})}
		>
			<Controller
				control={form.control}
				name='members'
				render={(controller) => (
					<Field
						className='min-h-0 flex-1 gap-1'
						data-invalid={controller.fieldState.invalid}
					>
						<ContactSearchList
							excludeEmails={existingMemberEmails}
							maxSelected={ADD_GROUP_MEMBERS_MEMBER_LIMIT}
							mode='multi'
							onValueChange={controller.field.onChange}
							searchInputRef={controller.field.ref}
							value={controller.field.value}
						/>
						{controller.fieldState.error && (
							<FieldError
								className='px-4'
								errors={[controller.fieldState.error]}
							/>
						)}
					</Field>
				)}
			/>
			<ResponsiveDialogFooter className='shrink-0 border-t p-4'>
				<Button onClick={props.onClose} type='button' variant='ghost'>
					{translation.t('common:cancel')}
				</Button>
				<Button disabled={addMembers.isPending} type='submit'>
					{translation.t('chat:people.add_members_submit')}
				</Button>
			</ResponsiveDialogFooter>
		</form>
	)
}

function LeaveGroupButton() {
	const translation = useTranslation()
	const conversation = useSelectedConversation().conversation
	const [confirmOpen, setConfirmOpen] = useState(false)

	return (
		<>
			<Button
				className='w-full'
				onClick={() => setConfirmOpen(true)}
				type='button'
				variant='destructive'
			>
				<LogOut data-icon='inline-start' />
				{translation.t('chat:group.leave_group')}
			</Button>
			<ConversationLeaveDialog
				conversationId={conversation.id}
				onClose={() => setConfirmOpen(false)}
				open={confirmOpen}
			/>
		</>
	)
}

function useAddMembers(conversationId: string) {
	return useConversationWriteMutation((input: { memberEmails: string[] }) =>
		chatAddConversationMembers({
			body: {
				data: {
					conversationId,
					memberEmails: input.memberEmails
				}
			}
		})
	)
}
