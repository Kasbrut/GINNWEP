import type { BackofficeTotpAuthenticator } from '@repo/sdk/gen'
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
import { useTranslation } from '@/lib/i18n'

function RemoveAuthenticatorDialog(props: {
	authenticator: BackofficeTotpAuthenticator | null
	isRemoving: boolean
	open: boolean
	onOpenChange: (open: boolean) => void
	onRemove: (id: string) => void
}) {
	const { t } = useTranslation()
	const { authenticator, isRemoving, onRemove } = props
	return (
		<AlertDialog onOpenChange={props.onOpenChange} open={props.open}>
			<AlertDialogContent>
				{authenticator && (
					<>
						<AlertDialogHeader>
							<AlertDialogTitle>
								{t(
									'profile:security.access.two_factor.remove_device_title'
								)}
							</AlertDialogTitle>
							<AlertDialogDescription>
								{t(
									'profile:security.access.two_factor.remove_device_description',
									{
										name:
											authenticator.name ||
											t(
												'profile:security.access.two_factor.device_unnamed'
											)
									}
								)}
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel disabled={isRemoving}>
								{t('common:cancel')}
							</AlertDialogCancel>
							<AlertDialogAction
								disabled={isRemoving}
								onClick={() => onRemove(authenticator.id)}
								variant='destructive'
							>
								{t(
									'profile:security.access.two_factor.remove_device'
								)}
								{isRemoving && <Spinner />}
							</AlertDialogAction>
						</AlertDialogFooter>
					</>
				)}
			</AlertDialogContent>
		</AlertDialog>
	)
}

export { RemoveAuthenticatorDialog }
