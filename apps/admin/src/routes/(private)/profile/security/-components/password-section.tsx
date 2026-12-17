import { zodResolver } from '@hookform/resolvers/zod'
import {
	backofficeAuthChangePassword,
	backofficeAuthSendChangePasswordOtp
} from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { DetailSection } from '@repo/ui/components/detail-section'
import { InputPassword } from '@repo/ui/components/input-password'
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { OtpInput } from '@repo/ui/modules/auth/components/otp-input'
import { TwoFactorDevicePicker } from '@repo/ui/modules/auth/components/two-factor-device-picker'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import {
	useMutation,
	useQuery,
	useQueryClient,
	useSuspenseQuery
} from '@tanstack/react-query'
import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import i18n, { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'
import { meQueryOptions } from '@/query/query-options'
import {
	passwordFormAuthenticatorsQueryOptions,
	totpPasswordAuthenticatorsQueryOptions
} from '@/routes/(private)/profile/-query/query-options'
import { EditButton } from '../../-components/edit-button'

const makePasswordSchema = () =>
	z.object({
		currentPassword: z
			.string()
			.min(
				1,
				i18n.t('profile:security.access.validation.current_required')
			),
		newPassword: z
			.string()
			.min(8, i18n.t('common:password_min'))
			.max(255, i18n.t('profile:security.access.validation.max'))
	})
type PasswordSchema = z.infer<ReturnType<typeof makePasswordSchema>>

const makeCodePasswordSchema = () =>
	z.object({
		code: z.string().length(6),
		newPassword: z
			.string()
			.min(8, i18n.t('common:password_min'))
			.max(255, i18n.t('profile:security.access.validation.max'))
	})
type CodePasswordSchema = z.infer<ReturnType<typeof makeCodePasswordSchema>>

// The emailed change-password code is a longer alphanumeric string (not the
// 6-digit TOTP), so its field is a free-length text input, not a fixed OTP box.
const makeOtpPasswordSchema = () =>
	z.object({
		code: z.string().trim().min(1),
		newPassword: z
			.string()
			.min(8, i18n.t('common:password_min'))
			.max(255, i18n.t('profile:security.access.validation.max'))
	})
type OtpPasswordSchema = z.infer<ReturnType<typeof makeOtpPasswordSchema>>

function PasswordSection() {
	const { t } = useTranslation()
	const [isEditing, setIsEditing] = useState(false)

	return (
		<DetailSection
			action={
				isEditing ? null : (
					<EditButton onClick={() => setIsEditing(true)} />
				)
			}
			icon={KeyRound}
			title={t('profile:security.password.title')}
		>
			{isEditing ? (
				<PasswordForm onClose={() => setIsEditing(false)} />
			) : (
				<p className='text-muted-foreground text-sm'>
					{t('profile:security.access.description')}
				</p>
			)}
		</DetailSection>
	)
}

function PasswordForm({ onClose }: { onClose: () => void }) {
	const { data: me } = useSuspenseQuery(meQueryOptions())
	const twoFactorEnabled = me.mfaEnabled ?? false
	const [useEmailCode, setUseEmailCode] = useState(false)

	// With 2FA on the backend requires a second-factor step-up. Use a TOTP code
	// when a TOTP authenticator is enrolled, otherwise fall back to an emailed
	// code (the backend's fallback for accounts with no TOTP/passkey). Without
	// this branch a 2FA account with no TOTP device renders the TOTP form with an
	// empty deviceId and a submit button that can never enable.
	const authenticatorsQuery = useQuery({
		...passwordFormAuthenticatorsQueryOptions(),
		enabled: twoFactorEnabled
	})

	if (twoFactorEnabled) {
		if (authenticatorsQuery.isPending) {
			return (
				<div className='flex justify-center py-4'>
					<Spinner />
				</div>
			)
		}
		if ((authenticatorsQuery.data ?? []).length > 0) {
			return <TotpPasswordForm onClose={onClose} />
		}
		return <OtpPasswordForm onClose={onClose} />
	}

	if (useEmailCode) {
		return (
			<OtpPasswordForm
				onClose={onClose}
				onUsePassword={() => setUseEmailCode(false)}
			/>
		)
	}

	return (
		<CurrentPasswordForm
			onClose={onClose}
			onUseEmailCode={() => setUseEmailCode(true)}
		/>
	)
}

function CurrentPasswordForm({
	onClose,
	onUseEmailCode
}: {
	onClose: () => void
	onUseEmailCode: () => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const form = useForm<PasswordSchema>({
		resolver: zodResolver(makePasswordSchema()),
		defaultValues: { currentPassword: '', newPassword: '' }
	})

	const changePassword = useMutation({
		mutationFn: (input: PasswordSchema) =>
			backofficeAuthChangePassword({
				body: {
					type: 'current-password',
					currentPassword: input.currentPassword,
					newPassword: input.newPassword,
					revokeOtherSessions: false
				}
			}),
		onSuccess: async () => {
			toast.success(t('profile:security.access.success'))
			form.reset()
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.sessionsAll()
			})
			onClose()
		},
		onError: (error) => {
			toast.error(formatError(error))
		}
	})

	const onSubmit = (data: PasswordSchema) => changePassword.mutate(data)

	return (
		<form onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<Controller
					control={form.control}
					name='currentPassword'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor='access-password-current'>
								{t('common:current_password')}
							</FieldLabel>
							<InputPassword
								{...field}
								aria-invalid={fieldState.invalid}
								autoComplete='current-password'
								id='access-password-current'
							/>
							{fieldState.invalid && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>
				<Controller
					control={form.control}
					name='newPassword'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor='access-password-new'>
								{t('common:new_password')}
							</FieldLabel>
							<InputPassword
								{...field}
								aria-invalid={fieldState.invalid}
								autoComplete='new-password'
								id='access-password-new'
							/>
							{fieldState.invalid && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>
				<div className='flex justify-end gap-2'>
					<Button
						disabled={changePassword.isPending}
						onClick={onClose}
						type='button'
						variant='ghost'
					>
						{t('common:cancel')}
					</Button>
					<Button disabled={changePassword.isPending} type='submit'>
						{changePassword.isPending && <Spinner />}
						{t('common:change_password')}
					</Button>
				</div>
				<Button
					className='self-start px-0'
					onClick={onUseEmailCode}
					type='button'
					variant='link'
				>
					{t('profile:security.access.use_email_code')}
				</Button>
			</FieldGroup>
		</form>
	)
}

function TotpPasswordForm({ onClose }: { onClose: () => void }) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()
	const [selectedDeviceId, setSelectedDeviceId] = useState('')

	const authenticatorsQuery = useQuery(
		totpPasswordAuthenticatorsQueryOptions()
	)
	const devices = (authenticatorsQuery.data ?? []).map((authenticator) => ({
		deviceId: authenticator.id,
		name: authenticator.name
	}))
	const deviceId = selectedDeviceId || devices[0]?.deviceId || ''

	const form = useForm<CodePasswordSchema>({
		resolver: zodResolver(makeCodePasswordSchema()),
		mode: 'onChange',
		defaultValues: { code: '', newPassword: '' }
	})

	const changePassword = useMutation({
		mutationFn: (input: CodePasswordSchema) =>
			backofficeAuthChangePassword({
				body: {
					type: 'totp',
					deviceId,
					code: input.code,
					newPassword: input.newPassword,
					revokeOtherSessions: false
				}
			}),
		onSuccess: async () => {
			toast.success(t('profile:security.access.success'))
			form.reset()
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.sessionsAll()
			})
			onClose()
		},
		onError: (error) => {
			toast.error(formatError(error))
			form.resetField('code')
		}
	})

	const onSubmit = (data: CodePasswordSchema) => {
		if (!deviceId) {
			return
		}
		changePassword.mutate(data)
	}

	return (
		<form onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<Controller
					control={form.control}
					name='newPassword'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor='access-password-new'>
								{t('common:new_password')}
							</FieldLabel>
							<InputPassword
								{...field}
								aria-invalid={fieldState.invalid}
								autoComplete='new-password'
								id='access-password-new'
							/>
							{fieldState.invalid && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>
				{devices.length > 1 && (
					<TwoFactorDevicePicker
						devices={devices}
						onChange={setSelectedDeviceId}
						value={deviceId}
					/>
				)}
				<Controller
					control={form.control}
					name='code'
					render={({ field }) => (
						<Field>
							<FieldLabel>
								{t(
									'profile:security.access.two_factor.verify_label'
								)}
							</FieldLabel>
							<OtpInput
								disabled={changePassword.isPending}
								onChange={field.onChange}
								value={field.value}
							/>
						</Field>
					)}
				/>
				<p className='text-muted-foreground text-sm'>
					{t('profile:security.access.totp_hint')}
				</p>
				<div className='flex justify-end gap-2'>
					<Button
						disabled={changePassword.isPending}
						onClick={onClose}
						type='button'
						variant='ghost'
					>
						{t('common:cancel')}
					</Button>
					<Button
						disabled={
							changePassword.isPending ||
							!deviceId ||
							!form.formState.isValid
						}
						type='submit'
					>
						{changePassword.isPending && <Spinner />}
						{t('common:change_password')}
					</Button>
				</div>
			</FieldGroup>
		</form>
	)
}

function OtpPasswordForm({
	onClose,
	onUsePassword
}: {
	onClose: () => void
	onUsePassword?: () => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()
	const [emailOtpToken, setEmailOtpToken] = useState<string | null>(null)

	const form = useForm<OtpPasswordSchema>({
		resolver: zodResolver(makeOtpPasswordSchema()),
		mode: 'onChange',
		defaultValues: { code: '', newPassword: '' }
	})

	const sendOtp = useMutation({
		mutationFn: async () => {
			const response = await backofficeAuthSendChangePasswordOtp({
				body: {}
			})
			return { emailOtpToken: response.emailOtpToken }
		},
		onSuccess: (data) => {
			setEmailOtpToken(data.emailOtpToken)
			toast.success(
				t('profile:security.access.two_factor.email_code_sent')
			)
		},
		onError: (error) => toast.error(formatError(error))
	})

	const changePassword = useMutation({
		mutationFn: (input: {
			code: string
			newPassword: string
			token: string
		}) =>
			backofficeAuthChangePassword({
				body: {
					type: 'otp',
					code: input.code,
					emailOtpToken: input.token,
					newPassword: input.newPassword,
					revokeOtherSessions: false
				}
			}),
		onSuccess: async () => {
			toast.success(t('profile:security.access.success'))
			form.reset()
			setEmailOtpToken(null)
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.sessionsAll()
			})
			onClose()
		},
		onError: (error) => {
			toast.error(formatError(error))
			form.resetField('code')
		}
	})

	const onSubmit = (data: OtpPasswordSchema) => {
		if (!emailOtpToken) {
			return
		}
		changePassword.mutate({
			code: data.code,
			newPassword: data.newPassword,
			token: emailOtpToken
		})
	}

	return (
		<form onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<p className='text-muted-foreground text-sm'>
					{t('profile:security.access.otp_hint')}
				</p>
				<Controller
					control={form.control}
					name='newPassword'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor='access-password-new'>
								{t('common:new_password')}
							</FieldLabel>
							<InputPassword
								{...field}
								aria-invalid={fieldState.invalid}
								autoComplete='new-password'
								id='access-password-new'
							/>
							{fieldState.invalid && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>
				{emailOtpToken && (
					<Controller
						control={form.control}
						name='code'
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor='access-password-otp'>
									{t(
										'profile:security.access.two_factor.verify_label'
									)}
								</FieldLabel>
								<Input
									{...field}
									aria-invalid={fieldState.invalid}
									autoComplete='one-time-code'
									disabled={changePassword.isPending}
									id='access-password-otp'
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>
				)}
				<div className='flex flex-wrap justify-end gap-2'>
					<Button
						disabled={changePassword.isPending}
						onClick={onClose}
						type='button'
						variant='ghost'
					>
						{t('common:cancel')}
					</Button>
					<Button
						disabled={sendOtp.isPending}
						onClick={() => sendOtp.mutate()}
						type='button'
						variant='outline'
					>
						{sendOtp.isPending && <Spinner />}
						{emailOtpToken
							? t(
									'profile:security.access.two_factor.email_resend_code'
								)
							: t(
									'profile:security.access.two_factor.email_send_code'
								)}
					</Button>
					{emailOtpToken && (
						<Button
							disabled={
								changePassword.isPending ||
								!form.formState.isValid
							}
							type='submit'
						>
							{changePassword.isPending && <Spinner />}
							{t('common:change_password')}
						</Button>
					)}
				</div>
				{onUsePassword ? (
					<Button
						className='self-start px-0'
						onClick={onUsePassword}
						type='button'
						variant='link'
					>
						{t('profile:security.access.use_current_password')}
					</Button>
				) : null}
			</FieldGroup>
		</form>
	)
}

export { PasswordSection }
