import {
	backofficeAuthGeneratePasskeyRegisterOptions,
	backofficeAuthVerifyPasskeyRegistration
} from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '@repo/ui/dialog'
import { Field, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { reportPasskeyError } from '@repo/ui/modules/auth/lib/passkey-errors'
import { createPasskey } from '@repo/ui/modules/auth/lib/webauthn'
import { Spinner } from '@repo/ui/spinner'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'

export function PasskeyEnrollDialog(props: {
	open: boolean
	onOpenChange: (open: boolean) => void
}) {
	const { t } = useTranslation()

	return (
		<Dialog onOpenChange={props.onOpenChange} open={props.open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>
						{t('profile:security.access.passkeys.enroll.title')}
					</DialogTitle>
					<DialogDescription>
						{t(
							'profile:security.access.passkeys.enroll.description'
						)}
					</DialogDescription>
				</DialogHeader>
				<PasskeyEnrollForm onDone={() => props.onOpenChange(false)} />
			</DialogContent>
		</Dialog>
	)
}

function PasskeyEnrollForm(props: { onDone: () => void }) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()
	const form = useForm({ defaultValues: { name: '' } })

	const enroll = useMutation({
		mutationFn: async (input: { name: string | undefined }) => {
			const options = await backofficeAuthGeneratePasskeyRegisterOptions({
				body: null
			})
			const credential = await createPasskey(options)
			await backofficeAuthVerifyPasskeyRegistration({
				body: {
					response: credential,
					name: input.name,
					passkeyToken: options.passkeyToken
				}
			})
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.passkeys()
			})
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.me()
			})
			toast.success(t('profile:security.access.passkeys.enroll.success'))
			props.onDone()
		},
		onError: (error) => reportPasskeyError(error)
	})

	return (
		<form
			className='flex flex-col gap-4'
			onSubmit={form.handleSubmit((data) =>
				enroll.mutate({ name: data.name.trim() || undefined })
			)}
		>
			<Controller
				control={form.control}
				name='name'
				render={({ field }) => (
					<Field>
						<FieldLabel htmlFor={field.name}>
							{t(
								'profile:security.access.passkeys.enroll.name_label'
							)}
						</FieldLabel>
						<Input
							{...field}
							id={field.name}
							maxLength={100}
							placeholder={t(
								'profile:security.access.passkeys.enroll.name_placeholder'
							)}
						/>
					</Field>
				)}
			/>
			<DialogFooter>
				<Button
					disabled={enroll.isPending}
					onClick={props.onDone}
					type='button'
					variant='ghost'
				>
					{t('common:cancel')}
				</Button>
				<Button disabled={enroll.isPending} type='submit'>
					{enroll.isPending && <Spinner />}
					{t('profile:security.access.passkeys.enroll.submit')}
				</Button>
			</DialogFooter>
		</form>
	)
}
