import {
	type AdminUnbanUserData,
	type AdminUserListItem,
	adminUnbanUser
} from '@repo/sdk/gen'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle
} from '@repo/ui/alert-dialog'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'

function UnbanUserDialog(props: {
	user: AdminUserListItem
	open: boolean
	onOpenChange: (open: boolean) => void
}) {
	const t = useTranslation().t
	const queryClient = useQueryClient()

	const unbanUser = useMutation({
		mutationFn: (body: AdminUnbanUserData['body']) =>
			adminUnbanUser({ body }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.users.all()
			})
			toast.success(t('admin-users:unban_user.success'))
			props.onOpenChange(false)
		},
		onError: (error) => toast.error(formatError(error))
	})

	return (
		<AlertDialog onOpenChange={props.onOpenChange} open={props.open}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						{t('admin-users:unban_user.title')}
					</AlertDialogTitle>
					<AlertDialogDescription>
						{t('admin-users:unban_user.description', {
							email: props.user.email
						})}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={unbanUser.isPending}>
						{t('admin-users:unban_user.cancel')}
					</AlertDialogCancel>
					<AlertDialogAction
						disabled={unbanUser.isPending}
						onClick={() =>
							unbanUser.mutate({
								data: { userId: props.user.id }
							})
						}
					>
						{t('admin-users:unban_user.confirm')}
						{unbanUser.isPending && <Spinner />}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}

export { UnbanUserDialog }
