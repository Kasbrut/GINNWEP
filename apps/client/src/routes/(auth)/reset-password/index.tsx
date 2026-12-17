import { zodResolver } from '@hookform/resolvers/zod'
import type { AuthResetPasswordData } from '@repo/sdk/gen'
import { authResetPassword } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { ButtonLink } from '@repo/ui/components/button-link'
import { InputPassword } from '@repo/ui/components/input-password'
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/field'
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
import i18n, { Trans, useTranslation } from '@/lib/i18n'
import { fetchFreshSession } from '@/query/query-options'

const SetPasswordSchema = z
	.object({
		newPassword: z
			.string()
			.min(8, { error: () => i18n.t('common:password_min') }),
		confirmPassword: z
			.string()
			.min(8, { error: () => i18n.t('common:password_min') })
	})
	.refine((data) => data.newPassword === data.confirmPassword, {
		error: () => i18n.t('auth:validation.passwords_mismatch'),
		path: ['confirmPassword']
	})

export const Route = createFileRoute('/(auth)/reset-password/')({
	validateSearch: z.object({
		token: z.string().optional()
	}),
	component: ClientResetPassword
})

function ClientResetPassword() {
	const { t } = useTranslation()
	const { token } = Route.useSearch()

	if (!token) {
		return (
			<AuthCard>
				<AuthCardHeader
					description={t('auth:reset_password.invalid_token')}
					icon={
						<img
							alt=''
							className='size-14 drop-shadow-md'
							height={56}
							src={authLogo}
							width={56}
						/>
					}
					title={t('auth:reset_password.title')}
				/>
				<AuthCardBody>
					<div className='flex flex-col items-center'>
						<ButtonLink to='/forgot-password' variant='link'>
							{t('auth:reset_password.request_new_link')}
						</ButtonLink>
						<ButtonLink to='/login' variant='link'>
							{t('auth:back_to_login')}
						</ButtonLink>
					</div>
				</AuthCardBody>
			</AuthCard>
		)
	}

	return (
		<AuthCard>
			<AuthCardHeader
				description={t('auth:reset_password.description')}
				icon={
					<img
						alt=''
						className='size-14 drop-shadow-md'
						height={56}
						src={authLogo}
						width={56}
					/>
				}
				title={t('auth:reset_password.title')}
			/>
			<AuthCardBody>
				<ResetPasswordForm token={token} />
				<p className='text-center text-muted-foreground text-sm'>
					<Trans
						components={{
							requestLink: (
								<Link
									className='underline'
									to='/forgot-password'
								>
									placeholder
								</Link>
							)
						}}
						i18nKey='auth:reset_password.request_another'
					/>
				</p>
			</AuthCardBody>
		</AuthCard>
	)
}

function ResetPasswordForm(props: { token: string }) {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const queryClient = useQueryClient()

	const form = useForm<z.infer<typeof SetPasswordSchema>>({
		resolver: zodResolver(SetPasswordSchema),
		defaultValues: { newPassword: '', confirmPassword: '' }
	})

	const resetPassword = useMutation({
		mutationFn: (body: AuthResetPasswordData['body']) =>
			authResetPassword({ body }),
		onSuccess: async () => {
			// The reset link signs the user in: revalidate the cached session
			// before navigating so the private guard reads the fresh state.
			await fetchFreshSession(queryClient)
			await navigate({ to: '/' })
		}
	})

	return (
		<form
			onSubmit={form.handleSubmit((data) =>
				resetPassword.mutate({
					type: 'magic-link',
					value: props.token,
					newPassword: data.newPassword
				})
			)}
		>
			<FieldGroup>
				{resetPassword.isError && (
					<AuthErrorAlert
						onClose={() => resetPassword.reset()}
						title={formatError(resetPassword.error)}
					/>
				)}
				<Controller
					control={form.control}
					name='newPassword'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor={field.name}>
								{t('common:new_password')}
							</FieldLabel>
							<InputPassword
								{...field}
								aria-invalid={fieldState.invalid}
								id={field.name}
							/>
							{fieldState.invalid && (
								<FieldError errors={[fieldState.error]} />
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
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>
				<Field>
					<Button disabled={resetPassword.isPending} type='submit'>
						{resetPassword.isPending ? (
							<Spinner />
						) : (
							t('auth:reset_password.submit')
						)}
					</Button>
				</Field>
			</FieldGroup>
		</form>
	)
}
