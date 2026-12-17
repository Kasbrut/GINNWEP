import { zodResolver } from '@hookform/resolvers/zod'
import {
	backofficeAuthGenerateBackupCodes,
	backofficeAuthRegisterTotpAuthenticator,
	backofficeAuthVerifyTotpEnrollment
} from '@repo/sdk/gen'
import { Button, buttonVariants } from '@repo/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '@repo/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { OtpInput } from '@repo/ui/modules/auth/components/otp-input'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ExternalLink } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'

function AddAuthenticatorDialog(props: {
	wasEnabled: boolean
	open: boolean
	onOpenChange: (open: boolean) => void
	onEnrolled: (backupCodes: string[] | null) => void
}) {
	return (
		<Dialog onOpenChange={props.onOpenChange} open={props.open}>
			<DialogContent>
				<AddAuthenticatorDialogContent
					onClose={() => props.onOpenChange(false)}
					onEnrolled={props.onEnrolled}
					wasEnabled={props.wasEnabled}
				/>
			</DialogContent>
		</Dialog>
	)
}

function AddAuthenticatorDialogContent(props: {
	wasEnabled: boolean
	onClose: () => void
	onEnrolled: (backupCodes: string[] | null) => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()
	const [enrollment, setEnrollment] = useState<{
		deviceId: string
		totpURI: string
		secret: string
	} | null>(null)

	const nameForm = useForm({ defaultValues: { name: '' } })
	const codeForm = useForm({
		resolver: zodResolver(z.object({ code: z.string().length(6) })),
		defaultValues: { code: '' }
	})

	const register = useMutation({
		mutationFn: (name: string) =>
			backofficeAuthRegisterTotpAuthenticator({
				body: { name: name || undefined }
			}),
		onSuccess: (data) => setEnrollment(data),
		onError: (error) => toast.error(formatError(error))
	})

	const verify = useMutation({
		mutationFn: (input: { deviceId: string; code: string }) =>
			backofficeAuthVerifyTotpEnrollment({ body: input }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.authenticatorsAll()
			})
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.me()
			})
			toast.success(t('profile:security.access.two_factor.enabled'))
			if (props.wasEnabled) {
				props.onEnrolled(null)
				return
			}
			const { backupCodes } = await backofficeAuthGenerateBackupCodes({
				body: {}
			})
			props.onEnrolled(backupCodes)
		},
		onError: (error) => {
			toast.error(formatError(error))
			codeForm.setValue('code', '')
		}
	})

	const isBusy = register.isPending || verify.isPending

	return (
		<>
			<DialogHeader>
				<DialogTitle>
					{t('profile:security.access.two_factor.setup_title')}
				</DialogTitle>
				<DialogDescription className='sr-only'>
					{t('profile:security.access.two_factor.setup_title')}
				</DialogDescription>
			</DialogHeader>

			{enrollment ? (
				<form
					className='flex flex-col items-center gap-4 text-sm'
					onSubmit={codeForm.handleSubmit((data) =>
						verify.mutate({
							deviceId: enrollment.deviceId,
							code: data.code
						})
					)}
				>
					<p className='self-stretch text-muted-foreground'>
						{t('profile:security.access.two_factor.totp_uri_label')}
					</p>
					{/* literal white: a QR code must scan on white in any theme */}
					<div className='rounded-md bg-white p-3'>
						<QRCodeSVG
							marginSize={0}
							size={180}
							value={enrollment.totpURI}
						/>
					</div>
					<a
						className={buttonVariants({
							variant: 'outline',
							size: 'sm'
						})}
						href={enrollment.totpURI}
						rel='noreferrer'
						target='_blank'
					>
						<ExternalLink />
						{t(
							'profile:security.access.two_factor.open_in_authenticator'
						)}
					</a>
					<p className='self-stretch text-muted-foreground text-xs'>
						{t('profile:security.access.two_factor.secret_label')}{' '}
						<code className='break-all font-mono'>
							{enrollment.secret}
						</code>
					</p>
					<Controller
						control={codeForm.control}
						name='code'
						render={({ field, fieldState }) => (
							<Field
								className='items-center border-t pt-4 text-center'
								data-invalid={fieldState.invalid}
							>
								<FieldLabel>
									{t(
										'profile:security.access.two_factor.verify_label'
									)}
								</FieldLabel>
								<OtpInput
									disabled={verify.isPending}
									onChange={field.onChange}
									value={field.value}
								/>
								<FieldDescription>
									{t(
										'profile:security.access.two_factor.verify_hint'
									)}
								</FieldDescription>
							</Field>
						)}
					/>
					<DialogFooter className='self-stretch'>
						<Button
							disabled={isBusy}
							onClick={props.onClose}
							type='button'
							variant='ghost'
						>
							{t(
								'profile:security.access.two_factor.dismiss_setup'
							)}
						</Button>
						<Button disabled={verify.isPending} type='submit'>
							{verify.isPending && <Spinner />}
							{t('profile:security.access.two_factor.verify')}
						</Button>
					</DialogFooter>
				</form>
			) : (
				<form
					className='flex flex-col gap-4'
					onSubmit={nameForm.handleSubmit((data) =>
						register.mutate(data.name.trim())
					)}
				>
					<Controller
						control={nameForm.control}
						name='name'
						render={({ field }) => (
							<Field>
								<FieldLabel htmlFor='two-factor-device-name'>
									{t(
										'profile:security.access.two_factor.device_name_label'
									)}
								</FieldLabel>
								<Input
									{...field}
									id='two-factor-device-name'
									placeholder={t(
										'profile:security.access.two_factor.device_name_placeholder'
									)}
								/>
							</Field>
						)}
					/>
					<DialogFooter>
						<Button
							disabled={register.isPending}
							onClick={props.onClose}
							type='button'
							variant='ghost'
						>
							{t(
								'profile:security.access.two_factor.dismiss_setup'
							)}
						</Button>
						<Button disabled={register.isPending} type='submit'>
							{register.isPending && <Spinner />}
							{t(
								'profile:security.access.two_factor.continue_setup'
							)}
						</Button>
					</DialogFooter>
				</form>
			)}
		</>
	)
}

export { AddAuthenticatorDialog }
