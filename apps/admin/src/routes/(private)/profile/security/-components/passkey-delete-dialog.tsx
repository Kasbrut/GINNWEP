import {
	type BackofficeAuthDeletePasskeyData,
	type BackofficePasskey,
	backofficeAuthDeletePasskey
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

export function PasskeyDeleteDialog(props: {
	passkey: BackofficePasskey | null
	onOpenChange: (open: boolean) => void
}) {
	return (
		<AlertDialog
			onOpenChange={props.onOpenChange}
			open={props.passkey !== null}
		>
			<AlertDialogContent>
				{props.passkey && (
					<PasskeyDeleteContent
						onDone={() => props.onOpenChange(false)}
						passkey={props.passkey}
					/>
				)}
			</AlertDialogContent>
		</AlertDialog>
	)
}

function PasskeyDeleteContent(props: {
	passkey: BackofficePasskey
	onDone: () => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const deletePasskey = useMutation({
		mutationFn: (body: BackofficeAuthDeletePasskeyData['body']) =>
			backofficeAuthDeletePasskey({ body }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.passkeys()
			})
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.me()
			})
			toast.success(t('profile:security.access.passkeys.delete.success'))
			props.onDone()
		},
		onError: (error) => toast.error(formatError(error))
	})

	return (
		<>
			<AlertDialogHeader>
				<AlertDialogTitle>
					{t('profile:security.access.passkeys.delete.title')}
				</AlertDialogTitle>
				<AlertDialogDescription>
					{t('profile:security.access.passkeys.delete.description', {
						name:
							props.passkey.name ||
							t('profile:security.access.passkeys.unnamed')
					})}
				</AlertDialogDescription>
			</AlertDialogHeader>
			<AlertDialogFooter>
				<AlertDialogCancel disabled={deletePasskey.isPending}>
					{t('common:cancel')}
				</AlertDialogCancel>
				<AlertDialogAction
					disabled={deletePasskey.isPending}
					onClick={(event) => {
						event.preventDefault()
						deletePasskey.mutate({ id: props.passkey.id })
					}}
					variant='destructive'
				>
					{deletePasskey.isPending && <Spinner />}
					{t('profile:security.access.passkeys.delete.confirm')}
				</AlertDialogAction>
			</AlertDialogFooter>
		</>
	)
}
