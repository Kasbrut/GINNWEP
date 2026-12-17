import { zodResolver } from '@hookform/resolvers/zod'
import type { AuthSignInWithEmailData } from '@repo/sdk/gen'
import { authSignInWithEmail } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { ButtonLink } from '@repo/ui/components/button-link'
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
import { SocialSignIn } from './-components/social-sign-in'

const LoginSchema = z.object({
	email: z.email({ error: () => i18n.t('auth:validation.email_invalid') }),
	password: z
		.string()
		.min(1, { error: () => i18n.t('auth:validation.password_invalid') })
})

export const Route = createFileRoute('/(auth)/login/')({
	validateSearch: z.object({
		redirect: z.string().startsWith('/').optional(),
		error: z.string().optional()
	}),
	loader: ({ context }) =>
		context.queryClient.ensureQueryData(socialProvidersQueryOptions()),
	component: ClientLogin
})

function ClientLogin() {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const queryClient = useQueryClient()
	const { redirect, error } = Route.useSearch()

	const form = useForm<z.infer<typeof LoginSchema>>({
		resolver: zodResolver(LoginSchema),
		defaultValues: { email: '', password: '' }
	})

	const signIn = useMutation({
		mutationFn: (body: AuthSignInWithEmailData['body']) =>
			authSignInWithEmail({ body }),
		onError: () => form.resetField('password'),
		onSuccess: async (data) => {
			// Auth state just changed server-side (session or pending MFA
			// challenge): revalidate the cached session before navigating so
			// the target route's guard reads the fresh state.
			await fetchFreshSession(queryClient)
			// A requires_mfa result is not yet an authenticated session; the
			// two-factor subtree completes the challenge.
			if (data.status === 'requires_mfa') {
				await navigate({ to: '/two-factor', search: { redirect } })
				return
			}
			await navigate({ to: redirect ?? '/' })
		}
	})

	return (
		<AuthCard>
			<AuthCardHeader
				description={t('auth:login.description')}
				icon={
					<img
						alt=''
						className='size-14 drop-shadow-md'
						height={56}
						src={authLogo}
						width={56}
					/>
				}
				title={t('auth:login.title')}
			/>
			<AuthCardBody>
				{error != null && (
					<AuthErrorAlert
						onClose={() =>
							navigate({
								replace: true,
								search: { redirect },
								to: '/login'
							})
						}
						title={t('auth:login.sso_error')}
					/>
				)}
				<form
					onSubmit={form.handleSubmit((data) => signIn.mutate(data))}
				>
					<FieldGroup>
						{signIn.isError && (
							<AuthErrorAlert
								onClose={() => signIn.reset()}
								title={formatError(signIn.error)}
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
						<Controller
							control={form.control}
							name='password'
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<div className='flex items-center justify-between'>
										<FieldLabel htmlFor={field.name}>
											{t('common:password')}
										</FieldLabel>
										<ButtonLink
											size='xs'
											to='/forgot-password'
											variant='link'
										>
											{t('auth:login.forgot_password')}
										</ButtonLink>
									</div>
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
							<Button disabled={signIn.isPending} type='submit'>
								{signIn.isPending ? (
									<Spinner />
								) : (
									t('auth:log_in')
								)}
							</Button>
						</Field>
					</FieldGroup>
				</form>
				<FieldSeparator>{t('auth:login.or')}</FieldSeparator>
				<div className='flex flex-col gap-2'>
					<SocialSignIn />
				</div>
				<p className='text-center text-muted-foreground text-sm'>
					{t('auth:login.no_account')}{' '}
					<Link
						className='underline underline-offset-4 hover:text-foreground'
						to='/signup'
					>
						{t('auth:login.sign_up')}
					</Link>
				</p>
			</AuthCardBody>
		</AuthCard>
	)
}
