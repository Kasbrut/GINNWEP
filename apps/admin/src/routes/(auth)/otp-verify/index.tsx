import { zodResolver } from '@hookform/resolvers/zod'
import type { BackofficeAuthSignInWithEmailOtpData } from '@repo/sdk/gen'
import {
	backofficeAuthSendSignInOtp,
	backofficeAuthSignInWithEmailOtp
} from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { ButtonLink } from '@repo/ui/components/button-link'
import { Field, FieldError, FieldGroup } from '@repo/ui/field'
import { startCooldown, useCooldown } from '@repo/ui/hooks/use-cooldown'
import {
	AuthCard,
	AuthCardBody,
	AuthCardHeader
} from '@repo/ui/modules/auth/components/auth-card'
import { AuthErrorAlert } from '@repo/ui/modules/auth/components/auth-error-alert'
import { OtpInput } from '@repo/ui/modules/auth/components/otp-input'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import authLogo from '@/assets/auth-logo.svg'
import i18n, { useTranslation } from '@/lib/i18n'
import { fetchFreshSession } from '@/query/query-options'

const OtpVerifySchema = z.object({
	code: z
		.string()
		.length(6, { error: () => i18n.t('auth:validation.otp_length') })
})

export const Route = createFileRoute('/(auth)/otp-verify/')({
	validateSearch: z.object({
		redirect: z.string().startsWith('/').optional()
	}),
	// The challenge only exists in-flight: the address and the single-use
	// token travel in history state set by /otp — never the URL. Without them
	// (direct visit, expired history) the step cannot complete — restart at
	// /otp.
	beforeLoad: ({ search, location }) => {
		const { email, emailOtpToken } = location.state
		if (!(email && emailOtpToken)) {
			throw redirect({
				search: { redirect: search.redirect },
				to: '/otp'
			})
		}
		return { otpChallenge: { email, emailOtpToken } }
	},
	component: AdminOtpVerify
})

function AdminOtpVerify() {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const queryClient = useQueryClient()
	const { otpChallenge } = Route.useRouteContext()
	const { redirect: redirectTo } = Route.useSearch()

	// Resending invalidates the previous code, so the token must follow it.
	const [emailOtpToken, setEmailOtpToken] = useState(
		otpChallenge.emailOtpToken
	)

	const form = useForm<z.infer<typeof OtpVerifySchema>>({
		resolver: zodResolver(OtpVerifySchema),
		defaultValues: { code: '' }
	})

	const resendOtp = useMutation({
		mutationFn: () =>
			backofficeAuthSendSignInOtp({
				body: { email: otpChallenge.email }
			}),
		onSuccess: (data) => {
			setEmailOtpToken(data.emailOtpToken)
			toast.success(t('auth:otp.resent'))
			startCooldown('otp-sign-in')
		},
		onError: (error) => toast.error(formatError(error))
	})

	const verify = useMutation({
		mutationFn: (body: BackofficeAuthSignInWithEmailOtpData['body']) =>
			backofficeAuthSignInWithEmailOtp({ body }),
		onError: () => form.resetField('code'),
		onSuccess: async (data) => {
			// Auth state just changed server-side (session or pending MFA
			// challenge): revalidate the cached session before navigating so
			// the target route's guard reads the fresh state.
			await fetchFreshSession(queryClient)
			// A requires_mfa result is not yet an authenticated session; the
			// two-factor subtree completes the challenge.
			if (data.status === 'requires_mfa') {
				await navigate({
					search: { redirect: redirectTo },
					to: '/two-factor'
				})
				return
			}
			await navigate({ to: redirectTo ?? '/' })
		}
	})

	return (
		<AuthCard>
			<AuthCardHeader
				description={t('auth:otp.verify_description', {
					email: otpChallenge.email
				})}
				icon={
					<img
						alt=''
						className='size-14 drop-shadow-md'
						height={56}
						src={authLogo}
						width={56}
					/>
				}
				title={t('auth:otp.verify_title')}
			/>
			<AuthCardBody>
				<form
					onSubmit={form.handleSubmit((data) =>
						verify.mutate({
							emailOtpToken,
							otp: data.code
						})
					)}
				>
					<FieldGroup>
						{verify.isError && (
							<AuthErrorAlert
								onClose={() => verify.reset()}
								title={formatError(verify.error)}
							/>
						)}
						<Controller
							control={form.control}
							name='code'
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<OtpInput
										disabled={verify.isPending}
										onChange={field.onChange}
										value={field.value}
									/>
									{fieldState.invalid && (
										<FieldError
											errors={[fieldState.error]}
										/>
									)}
								</Field>
							)}
						/>
						<ResendRow
							onResend={() => resendOtp.mutate()}
							pending={resendOtp.isPending}
						/>
						<Field>
							<Button disabled={verify.isPending} type='submit'>
								{verify.isPending ? (
									<Spinner />
								) : (
									t('auth:otp.verify')
								)}
							</Button>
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

// Isolated leaf so the per-second cooldown tick re-renders only this row,
// never the card.
function ResendRow(props: { pending: boolean; onResend: () => void }) {
	const { t } = useTranslation()
	const cooldown = useCooldown('otp-sign-in')

	return (
		<div className='flex items-center justify-center gap-1 text-muted-foreground text-sm'>
			<span>{t('auth:otp.resend_prompt')}</span>
			{cooldown.isCoolingDown && (
				<span>
					{t('auth:otp.resend_cooldown', {
						time: `${String(
							Math.floor(cooldown.secondsLeft / 60)
						).padStart(2, '0')}:${String(
							cooldown.secondsLeft % 60
						).padStart(2, '0')}`
					})}
				</span>
			)}
			{!cooldown.isCoolingDown && (
				<Button
					className='h-auto p-0 text-sm'
					disabled={props.pending}
					onClick={props.onResend}
					size='sm'
					type='button'
					variant='link'
				>
					{t('auth:otp.resend')}
				</Button>
			)}
		</div>
	)
}
