import { AdminAbility } from '@repo/sdk/backoffice-abilities'
import type { BackofficeAdmin } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger
} from '@repo/ui/dropdown-menu'
import { useSuspenseQuery } from '@tanstack/react-query'
import { KeyRound, Mail, MoreHorizontal, Trash2, UserCog } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '@/lib/i18n'
import { useCan } from '@/modules/permissions/hooks/use-can'
import { adminSessionQueryOptions } from '@/query/query-options'
import { DeleteAdminDialog } from '@/routes/(private)/admins/-components/delete-admin-dialog'
import { EditAbilitiesDialog } from '@/routes/(private)/admins/-components/edit-abilities-dialog'
import { RequestPasswordResetDialog } from '@/routes/(private)/admins/-components/request-password-reset-dialog'
import { ResendInviteDialog } from '@/routes/(private)/admins/-components/resend-invite-dialog'

interface AdminActionsDropdownProps {
	admin: BackofficeAdmin
}

function AdminActionsDropdown({ admin }: AdminActionsDropdownProps) {
	const { t } = useTranslation()
	const canManageAdmins = useCan([AdminAbility.AdminsManage])
	const { data: session } = useSuspenseQuery(adminSessionQueryOptions())
	const [resendInviteOpen, setResendInviteOpen] = useState(false)
	const [passwordResetOpen, setPasswordResetOpen] = useState(false)
	const [deleteOpen, setDeleteOpen] = useState(false)
	const [editAbilitiesOpen, setEditAbilitiesOpen] = useState(false)

	const isSelf =
		session.sessionType === 'authenticated' && admin.id === session.admin.id

	if (!canManageAdmins || isSelf) {
		return null
	}

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button size='icon' variant='ghost'>
							<MoreHorizontal />
							<span className='sr-only'>
								{t('admin-admins:actions.open_menu')}
							</span>
						</Button>
					}
				/>
				<DropdownMenuContent align='end' className='w-56'>
					{admin.status === 'pending' && (
						<DropdownMenuItem
							onClick={() => setResendInviteOpen(true)}
						>
							<Mail />
							{t('admin-admins:actions.resend_invite')}
						</DropdownMenuItem>
					)}
					{admin.status === 'active' && (
						<DropdownMenuItem
							onClick={() => setPasswordResetOpen(true)}
						>
							<KeyRound />
							{t('admin-admins:actions.request_password_reset')}
						</DropdownMenuItem>
					)}
					<DropdownMenuItem
						onClick={() => setEditAbilitiesOpen(true)}
					>
						<UserCog />
						{t('admin-admins:actions.edit_abilities')}
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem
						onClick={() => setDeleteOpen(true)}
						variant='destructive'
					>
						<Trash2 />
						{t('common:delete_account')}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<ResendInviteDialog
				admin={admin}
				onOpenChange={setResendInviteOpen}
				open={resendInviteOpen}
			/>
			<RequestPasswordResetDialog
				admin={admin}
				onOpenChange={setPasswordResetOpen}
				open={passwordResetOpen}
			/>
			<DeleteAdminDialog
				admin={admin}
				onOpenChange={setDeleteOpen}
				open={deleteOpen}
			/>
			<EditAbilitiesDialog
				admin={admin}
				onOpenChange={setEditAbilitiesOpen}
				open={editAbilitiesOpen}
			/>
		</>
	)
}

export { AdminActionsDropdown }
