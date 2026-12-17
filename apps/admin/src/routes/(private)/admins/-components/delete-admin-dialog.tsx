import {
	type BackofficeAdmin,
	type BackofficeAuthDeleteAdminData,
	backofficeAuthDeleteAdmin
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

interface DeleteAdminDialogProps {
	admin: BackofficeAdmin
	open: boolean
	onOpenChange: (open: boolean) => void
}

function DeleteAdminDialog({
	admin,
	open,
	onOpenChange
}: DeleteAdminDialogProps) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const deleteAdmin = useMutation({
		mutationFn: (body: BackofficeAuthDeleteAdminData['body']) =>
			backofficeAuthDeleteAdmin({ body }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.all()
			})
			toast.success(t('admin-admins:delete_admin.success'))
			onOpenChange(false)
		},
		onError: (error) => {
			toast.error(formatError(error))
		}
	})

	const handleConfirm = () => {
		deleteAdmin.mutate({ ids: [admin.id] })
	}

	return (
		<AlertDialog onOpenChange={onOpenChange} open={open}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						{t('admin-admins:delete_admin.title')}
					</AlertDialogTitle>
					<AlertDialogDescription>
						{t('admin-admins:delete_admin.description', {
							email: admin.email
						})}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={deleteAdmin.isPending}>
						{t('common:cancel')}
					</AlertDialogCancel>
					<AlertDialogAction
						disabled={deleteAdmin.isPending}
						onClick={handleConfirm}
						variant='destructive'
					>
						{t('common:delete_account')}
						{deleteAdmin.isPending && <Spinner />}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}

export { DeleteAdminDialog }
