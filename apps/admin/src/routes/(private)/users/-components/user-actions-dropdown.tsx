import { AdminAbility } from '@repo/sdk/backoffice-abilities'
import { type AdminUserListItem, adminImpersonateUser } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger
} from '@repo/ui/dropdown-menu'
import { formatError } from '@repo/ui/utils'
import { useMutation } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
	Ban,
	CircleOff,
	Eye,
	MoreHorizontal,
	Trash2,
	UserRoundCheck
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { useCan } from '@/modules/permissions/hooks/use-can'
import { BanUserDialog } from '@/routes/(private)/users/-components/ban-user-dialog'
import { DeleteUserDialog } from '@/routes/(private)/users/-components/delete-user-dialog'
import { UnbanUserDialog } from '@/routes/(private)/users/-components/unban-user-dialog'

function UserActionsDropdown(props: { user: AdminUserListItem }) {
	const t = useTranslation().t
	const canManageUsers = useCan([AdminAbility.UsersManage])
	const canImpersonate = useCan([AdminAbility.UsersImpersonate])
	const [banOpen, setBanOpen] = useState(false)
	const [unbanOpen, setUnbanOpen] = useState(false)
	const [deleteOpen, setDeleteOpen] = useState(false)
	const startUserImpersonation = useMutation({
		mutationFn: async (input: { userId: string; targetWindow: Window }) => {
			const response = await adminImpersonateUser({
				body: { data: { userId: input.userId } }
			})
			return response.data
		},
		onSuccess: (data, input) => {
			input.targetWindow.location.href = data.handoffUrl
		},
		onError: (error, input) => {
			input.targetWindow.close()
			toast.error(formatError(error))
		}
	})

	// Drive every action off the derived lifecycle `status`, not the raw
	// `banned` flag: a lapsed ban reads as `active` and a `deleted` account
	// must not expose any action (it can no longer be impersonated, banned,
	// unbanned, or deleted again).
	const isActive = props.user.status === 'active'
	const isBanned = props.user.status === 'banned'

	const showViewDetail = canManageUsers
	const showImpersonate = canImpersonate && isActive
	const showBan = canManageUsers && isActive
	const showUnban = canManageUsers && isBanned
	const showDelete = canManageUsers && (isActive || isBanned)

	if (
		!(
			showViewDetail ||
			showImpersonate ||
			showBan ||
			showUnban ||
			showDelete
		)
	) {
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
								{t('admin-users:actions.open_menu')}
							</span>
						</Button>
					}
				/>
				<DropdownMenuContent align='end' className='w-56'>
					{showViewDetail ? (
						<DropdownMenuItem
							render={
								<Link
									params={{ userId: props.user.id }}
									to='/users/$userId'
								>
									<Eye />
									{t('admin-users:actions.view_detail')}
								</Link>
							}
						/>
					) : null}
					{showImpersonate ? (
						<DropdownMenuItem
							disabled={startUserImpersonation.isPending}
							onClick={() => {
								const targetWindow = window.open(
									'about:blank',
									'_blank'
								)
								if (!targetWindow) {
									toast.error(
										t('admin-users:actions.open_failed')
									)
									return
								}
								targetWindow.opener = null
								startUserImpersonation.mutate({
									userId: props.user.id,
									targetWindow
								})
							}}
						>
							<UserRoundCheck />
							{t('admin-users:actions.impersonate')}
						</DropdownMenuItem>
					) : null}
					{showImpersonate && (showBan || showUnban || showDelete) ? (
						<DropdownMenuSeparator />
					) : null}
					{showUnban ? (
						<DropdownMenuItem onClick={() => setUnbanOpen(true)}>
							<CircleOff />
							{t('admin-users:actions.unban')}
						</DropdownMenuItem>
					) : null}
					{showBan ? (
						<DropdownMenuItem
							onClick={() => setBanOpen(true)}
							variant='destructive'
						>
							<Ban />
							{t('admin-users:actions.ban')}
						</DropdownMenuItem>
					) : null}
					{showDelete ? (
						<DropdownMenuItem
							onClick={() => setDeleteOpen(true)}
							variant='destructive'
						>
							<Trash2 />
							{t('admin-users:actions.delete')}
						</DropdownMenuItem>
					) : null}
				</DropdownMenuContent>
			</DropdownMenu>
			{showUnban ? (
				<UnbanUserDialog
					onOpenChange={setUnbanOpen}
					open={unbanOpen}
					user={props.user}
				/>
			) : null}
			{showBan ? (
				<BanUserDialog
					onOpenChange={setBanOpen}
					open={banOpen}
					user={props.user}
				/>
			) : null}
			{showDelete ? (
				<DeleteUserDialog
					onOpenChange={setDeleteOpen}
					open={deleteOpen}
					user={props.user}
				/>
			) : null}
		</>
	)
}

export { UserActionsDropdown }
