import {
	type BackofficeAuthUpdatePasskeyData,
	type BackofficePasskey,
	backofficeAuthUpdatePasskey
} from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '@repo/ui/dialog'
import { Field, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'

export function PasskeyRenameDialog(props: {
	passkey: BackofficePasskey | null
	onOpenChange: (open: boolean) => void
}) {
	const { t } = useTranslation()

	return (
		<Dialog onOpenChange={props.onOpenChange} open={props.passkey !== null}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>
						{t('profile:security.access.passkeys.rename.title')}
					</DialogTitle>
				</DialogHeader>
				{props.passkey && (
					<PasskeyRenameForm
						onDone={() => props.onOpenChange(false)}
						passkey={props.passkey}
					/>
				)}
			</DialogContent>
		</Dialog>
	)
}

function PasskeyRenameForm(props: {
	passkey: BackofficePasskey
	onDone: () => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()
	const form = useForm({ defaultValues: { name: props.passkey.name ?? '' } })
	const name = form.watch('name').trim()

	const renamePasskey = useMutation({
		mutationFn: (body: BackofficeAuthUpdatePasskeyData['body']) =>
			backofficeAuthUpdatePasskey({ body }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.passkeys()
			})
			toast.success(t('profile:security.access.passkeys.rename.success'))
			props.onDone()
		},
		onError: (error) => toast.error(formatError(error))
	})

	return (
		<form
			className='flex flex-col gap-4'
			onSubmit={form.handleSubmit(() =>
				renamePasskey.mutate({ id: props.passkey.id, name })
			)}
		>
			<Controller
				control={form.control}
				name='name'
				render={({ field }) => (
					<Field>
						<FieldLabel htmlFor={field.name}>
							{t(
								'profile:security.access.passkeys.rename.name_label'
							)}
						</FieldLabel>
						<Input
							{...field}
							id={field.name}
							maxLength={100}
							placeholder={t(
								'profile:security.access.passkeys.rename.name_placeholder'
							)}
						/>
					</Field>
				)}
			/>
			<DialogFooter>
				<Button
					disabled={renamePasskey.isPending}
					onClick={props.onDone}
					type='button'
					variant='ghost'
				>
					{t('common:cancel')}
				</Button>
				<Button
					disabled={renamePasskey.isPending || !name}
					type='submit'
				>
					{renamePasskey.isPending && <Spinner />}
					{t('profile:security.access.passkeys.rename.submit')}
				</Button>
			</DialogFooter>
		</form>
	)
}
