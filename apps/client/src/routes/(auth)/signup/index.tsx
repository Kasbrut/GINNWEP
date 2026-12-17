import { zodResolver } from '@hookform/resolvers/zod'
import type { AuthSignUpWithEmailData } from '@repo/sdk/gen'
import { authSignUpWithEmail } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { InputPassword } from '@repo/ui/components/input-password'
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldSeparator
} from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import {
	AuthCard,
	AuthCardBody,
	AuthCardHeader
} from '@repo/ui/modules/auth/components/auth-card'
import { AuthErrorAlert } from '@repo/ui/modules/auth/components/auth-error-alert'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import authLogo from '@/assets/auth-logo.svg'
import i18n, { useTranslation } from '@/lib/i18n'
import { fetchFreshSession } from '@/query/query-options'
import { socialProvidersQueryOptions } from '../-query/query-options'
import { SocialSignUp } from './-components/social-sign-up'

const SignupSchema = z
	.object({
		name: z.string(),
		email: z.email({
			error: () => i18n.t('auth:validation.email_invalid')
		}),
		password: z
			.string()
			.min(8, { error: () => i18n.t('common:password_min') }),
		confirmPassword: z
			.string()
			.min(8, { error: () => i18n.t('common:password_min') })
	})
	.refine((data) => data.password === data.confirmPassword, {
		error: () => i18n.t('auth:validation.passwords_mismatch'),
		path: ['confirmPassword']
	})

export const Route = createFileRoute('/(auth)/signup/')({
	loader: ({ context }) =>
		context.queryClient.ensureQueryData(socialProvidersQueryOptions()),
	component: ClientSignup
})

function ClientSignup() {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const queryClient = useQueryClient()

	const form = useForm<z.infer<typeof SignupSchema>>({
		resolver: zodResolver(SignupSchema),
		defaultValues: {
			name: '',
			email: '',
			password: '',
			confirmPassword: ''
		}
	})

	const signUp = useMutation({
		mutationFn: (body: AuthSignUpWithEmailData['body']) =>
			authSignUpWithEmail({ body }),
		onError: () => {
			form.resetField('password')
			form.resetField('confirmPassword')
		},
		onSuccess: async (data, variables) => {
			// The address must be verified before the account is usable: the
			// backend answers with an OTP challenge that /otp-verify completes.
			if (data.status === 'requires_otp') {
				await navigate({
					state: {
						email: variables.email,
						emailOtpToken: data.emailOtpToken
					},
					to: '/otp-verify'
				})
				return
			}
			// Auth state just changed server-side (session or pending MFA
			// challenge): revalidate the cached session before navigating so
			// the target route's guard reads the fresh state.
			await fetchFreshSession(queryClient)
			// A requires_mfa result is not yet an authenticated session; the
			// two-factor subtree completes the challenge.
			if (data.status === 'requires_mfa') {
				await navigate({ to: '/two-factor', search: {} })
				return
			}
			await navigate({ to: '/' })
		}
	})

	return (
		<AuthCard>
			<AuthCardHeader
				description={t('auth:signup.description')}
				icon={
					<img
						alt=''
						className='size-14 drop-shadow-md'
						height={56}
						src={authLogo}
						width={56}
					/>
				}
				title={t('auth:signup.title')}
			/>
			<AuthCardBody>
				<form
					onSubmit={form.handleSubmit((data) =>
						signUp.mutate({
							name: data.name.trim() || undefined,
							email: data.email,
							password: data.password
						})
					)}
				>
					<FieldGroup>
						{signUp.isError && (
							<AuthErrorAlert
								onClose={() => signUp.reset()}
								title={formatError(signUp.error)}
							/>
						)}
						<Controller
							control={form.control}
							name='name'
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor={field.name}>
										{t('common:name')}
									</FieldLabel>
									<Input
										{...field}
										aria-invalid={fieldState.invalid}
										autoComplete='name'
										id={field.name}
										placeholder={t(
											'auth:signup.name_placeholder'
										)}
									/>
									{fieldState.invalid && (
										<FieldError
											errors={[fieldState.error]}
										/>
									)}
								</Field>
							)}
						/>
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
						<Controller
							control={form.control}
							name='password'
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor={field.name}>
										{t('common:password')}
									</FieldLabel>
									<InputPassword
										{...field}
										aria-invalid={fieldState.invalid}
										id={field.name}
									/>
									{fieldState.invalid && (
										<FieldError
											errors={[fieldState.error]}
										/>
									)}
								</Field>
							)}
						/>
						<Controller
							control={form.control}
							name='confirmPassword'
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor={field.name}>
										{t('auth:confirm_password')}
									</FieldLabel>
									<InputPassword
										{...field}
										aria-invalid={fieldState.invalid}
										id={field.name}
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
							<Button disabled={signUp.isPending} type='submit'>
								{signUp.isPending ? (
									<Spinner />
								) : (
									t('auth:signup.submit')
								)}
							</Button>
						</Field>
					</FieldGroup>
				</form>
				<FieldSeparator>{t('auth:login.or')}</FieldSeparator>
				<div className='flex flex-col gap-2'>
					<SocialSignUp />
				</div>
				<p className='text-center text-muted-foreground text-sm'>
					{t('auth:signup.has_account')}{' '}
					<Link
						className='underline underline-offset-4 hover:text-foreground'
						to='/login'
					>
						{t('auth:log_in')}
					</Link>
				</p>
			</AuthCardBody>
		</AuthCard>
	)
}
