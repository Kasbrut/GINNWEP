import { zodResolver } from '@hookform/resolvers/zod'
import type { BackofficeAuthSendSignInOtpData } from '@repo/sdk/gen'
import { backofficeAuthSendSignInOtp } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { ButtonLink } from '@repo/ui/components/button-link'
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/field'
import { startCooldown, useCooldown } from '@repo/ui/hooks/use-cooldown'
import { Input } from '@repo/ui/input'
import {
	AuthCard,
	AuthCardBody,
	AuthCardHeader
} from '@repo/ui/modules/auth/components/auth-card'
import { AuthErrorAlert } from '@repo/ui/modules/auth/components/auth-error-alert'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import { useMutation } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import authLogo from '@/assets/auth-logo.svg'
import i18n, { useTranslation } from '@/lib/i18n'

const OtpSchema = z.object({
	email: z.email({ error: () => i18n.t('auth:validation.email_invalid') })
})

export const Route = createFileRoute('/(auth)/otp/')({
	validateSearch: z.object({
		redirect: z.string().startsWith('/').optional()
	}),
	component: AdminOtp
})

function AdminOtp() {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const { redirect } = Route.useSearch()

	const form = useForm<z.infer<typeof OtpSchema>>({
		resolver: zodResolver(OtpSchema),
		defaultValues: { email: '' }
	})

	const sendOtp = useMutation({
		mutationFn: (body: BackofficeAuthSendSignInOtpData['body']) =>
			backofficeAuthSendSignInOtp({ body }),
		onSuccess: async (data, variables) => {
			startCooldown('otp-sign-in')
			await navigate({
				search: { redirect },
				state: {
					email: variables.email,
					emailOtpToken: data.emailOtpToken
				},
				to: '/otp-verify'
			})
		}
	})

	return (
		<AuthCard>
			<AuthCardHeader
				description={t('auth:otp.description')}
				icon={
					<img
						alt=''
						className='size-14 drop-shadow-md'
						height={56}
						src={authLogo}
						width={56}
					/>
				}
				title={t('auth:otp.title')}
			/>
			<AuthCardBody>
				<form
					onSubmit={form.handleSubmit((data) => sendOtp.mutate(data))}
				>
					<FieldGroup>
						{sendOtp.isError && (
							<AuthErrorAlert
								onClose={() => sendOtp.reset()}
								title={formatError(sendOtp.error)}
							/>
						)}
						<Controller
							control={form.control}
							name='email'
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor={field.name}>
										{t('common:email')}
									</FieldLabel>
									<Input
										{...field}
										aria-invalid={fieldState.invalid}
										id={field.name}
										placeholder={t(
											'auth:email_placeholder'
										)}
										type='email'
									/>
									{fieldState.invalid && (
										<FieldError
											errors={[fieldState.error]}
										/>
									)}
								</Field>
							)}
						/>
						<Field>
							<SubmitButton isPending={sendOtp.isPending} />
						</Field>
					</FieldGroup>
				</form>
				<div className='flex justify-center'>
					<ButtonLink to='/login' variant='link'>
						{t('auth:back_to_login')}
					</ButtonLink>
				</div>
			</AuthCardBody>
		</AuthCard>
	)
}

// Isolated leaf so the per-second cooldown tick re-renders only the button,
// never the card. The page writes the cooldown via startCooldown; only this
// reads it.
function SubmitButton(props: { isPending: boolean }) {
	const { t } = useTranslation()
	const cooldown = useCooldown('otp-sign-in')

	return (
		<Button
			disabled={props.isPending || cooldown.isCoolingDown}
			type='submit'
		>
			{props.isPending && <Spinner />}
			{!props.isPending &&
				cooldown.isCoolingDown &&
				t('auth:cooldown', { seconds: cooldown.secondsLeft })}
			{!(props.isPending || cooldown.isCoolingDown) && t('auth:continue')}
		</Button>
	)
}
