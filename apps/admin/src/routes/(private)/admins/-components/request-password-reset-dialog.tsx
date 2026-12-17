import {
	type BackofficeAdmin,
	type BackofficeAuthRequestPasswordResetData,
	backofficeAuthRequestPasswordReset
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
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'

interface RequestPasswordResetDialogProps {
	admin: BackofficeAdmin
	open: boolean
	onOpenChange: (open: boolean) => void
}

function RequestPasswordResetDialog({
	admin,
	open,
	onOpenChange
}: RequestPasswordResetDialogProps) {
	const { t } = useTranslation()

	const requestPasswordReset = useMutation({
		mutationFn: (body: BackofficeAuthRequestPasswordResetData['body']) =>
			backofficeAuthRequestPasswordReset({ body }),
		onSuccess: () => {
			toast.success(t('admin-admins:request_password_reset.success'))
			onOpenChange(false)
		},
		onError: (error) => {
			toast.error(formatError(error))
		}
	})

	const handleConfirm = () => {
		if (!admin.email) {
			return
		}
		requestPasswordReset.mutate({ type: 'magic-link', email: admin.email })
	}

	return (
		<AlertDialog onOpenChange={onOpenChange} open={open}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						{t('admin-admins:request_password_reset.title')}
					</AlertDialogTitle>
					<AlertDialogDescription>
						{t('admin-admins:request_password_reset.description', {
							email: admin.email
						})}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel
						disabled={requestPasswordReset.isPending}
					>
						{t('common:cancel')}
					</AlertDialogCancel>
					<AlertDialogAction
						disabled={requestPasswordReset.isPending}
						onClick={handleConfirm}
					>
						{t('admin-admins:request_password_reset.confirm')}
						{requestPasswordReset.isPending && <Spinner />}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}

export { RequestPasswordResetDialog }
