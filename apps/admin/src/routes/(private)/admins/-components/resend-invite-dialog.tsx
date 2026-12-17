import {
	type BackofficeAdmin,
	type BackofficeAuthResendInviteData,
	backofficeAuthResendInvite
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

interface ResendInviteDialogProps {
	admin: BackofficeAdmin
	open: boolean
	onOpenChange: (open: boolean) => void
}

function ResendInviteDialog({
	admin,
	open,
	onOpenChange
}: ResendInviteDialogProps) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const resendInvite = useMutation({
		mutationFn: (body: BackofficeAuthResendInviteData['body']) =>
			backofficeAuthResendInvite({ body }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.all()
			})
			toast.success(t('admin-admins:resend_invite.success'))
			onOpenChange(false)
		},
		onError: (error) => {
			toast.error(formatError(error))
		}
	})

	const handleConfirm = () => {
		resendInvite.mutate({ adminId: admin.id })
	}

	return (
		<AlertDialog onOpenChange={onOpenChange} open={open}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						{t('admin-admins:resend_invite.title')}
					</AlertDialogTitle>
					<AlertDialogDescription>
						{t('admin-admins:resend_invite.description', {
							email: admin.email
						})}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={resendInvite.isPending}>
						{t('common:cancel')}
					</AlertDialogCancel>
					<AlertDialogAction
						disabled={resendInvite.isPending}
						onClick={handleConfirm}
					>
						{t('admin-admins:resend_invite.confirm')}
						{resendInvite.isPending && <Spinner />}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}

export { ResendInviteDialog }
