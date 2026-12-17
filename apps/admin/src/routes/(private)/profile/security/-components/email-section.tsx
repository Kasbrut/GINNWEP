import { zodResolver } from '@hookform/resolvers/zod'
import {
	backofficeAuthConfirmEmailChange,
	backofficeAuthRequestEmailChange
} from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { DetailField } from '@repo/ui/components/detail-field'
import { DetailFields } from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { OtpInput } from '@repo/ui/modules/auth/components/otp-input'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import {
	useMutation,
	useQueryClient,
	useSuspenseQuery
} from '@tanstack/react-query'
import { Mail } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import i18n, { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'
import { meQueryOptions } from '@/query/query-options'
import { EditButton } from '../../-components/edit-button'

const makeEmailSchema = () =>
	z.object({
		email: z.email(i18n.t('profile:account.email_field.validation.invalid'))
	})
type EmailSchema = z.infer<ReturnType<typeof makeEmailSchema>>

const makeEmailOtpSchema = (currentRequired: boolean) =>
	z.object({
		newOtp: z.string().length(6),
		currentOtp: currentRequired ? z.string().length(6) : z.string()
	})

function EmailSection() {
	const { t } = useTranslation()
	const [isEditing, setIsEditing] = useState(false)
	const { data: me } = useSuspenseQuery(meQueryOptions())
	const email = me.email ?? ''

	return (
		<DetailSection
			action={
				isEditing ? null : (
					<EditButton onClick={() => setIsEditing(true)} />
				)
			}
			icon={Mail}
			title={t('profile:security.email.title')}
		>
			{isEditing ? (
				<EmailForm
					currentEmail={email}
					onDone={() => setIsEditing(false)}
				/>
			) : (
				<DetailFields columns={3}>
					<DetailField label={t('common:email')} value={email} />
				</DetailFields>
			)}
		</DetailSection>
	)
}

interface EmailChallenge {
	newEmail: string
	emailOtpToken: string
	currentRequired: boolean
}

function EmailForm({
	currentEmail,
	onDone
}: {
	currentEmail: string
	onDone: () => void
}) {
	const { t } = useTranslation()
	const [challenge, setChallenge] = useState<EmailChallenge | null>(null)

	const form = useForm<EmailSchema>({
		resolver: zodResolver(makeEmailSchema()),
		defaultValues: { email: currentEmail }
	})

	const requestChange = useMutation({
		mutationFn: (newEmail: string) =>
			backofficeAuthRequestEmailChange({ body: { newEmail } }),
		onSuccess: (data, newEmail) =>
			setChallenge({
				newEmail,
				emailOtpToken: data.emailOtpToken,
				currentRequired: data.currentEmailVerificationRequired
			}),
		onError: (error) => toast.error(formatError(error))
	})

	const onSubmit = (data: EmailSchema) => {
		if (data.email === currentEmail) {
			form.setError('email', {
				message: t('profile:account.email_field.validation.unchanged')
			})
			return
		}
		requestChange.mutate(data.email)
	}

	if (challenge) {
		return (
			<EmailChangeConfirm
				challenge={challenge}
				currentEmail={currentEmail}
				onCancel={() => setChallenge(null)}
				onConfirmed={() => {
					setChallenge(null)
					onDone()
				}}
			/>
		)
	}

	return (
		<form onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<div className='grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3'>
					<Controller
						control={form.control}
						name='email'
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor='access-email'>
									{t('common:email')}
								</FieldLabel>
								<Input
									{...field}
									aria-invalid={fieldState.invalid}
									autoComplete='email'
									id='access-email'
									type='email'
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>
				</div>
				<div className='flex justify-end gap-2'>
					<Button
						disabled={requestChange.isPending}
						onClick={onDone}
						type='button'
						variant='ghost'
					>
						{t('common:cancel')}
					</Button>
					<Button disabled={requestChange.isPending} type='submit'>
						{requestChange.isPending && <Spinner />}
						{t('profile:security.access.change_email')}
					</Button>
				</div>
			</FieldGroup>
		</form>
	)
}

function EmailChangeConfirm({
	challenge,
	currentEmail,
	onCancel,
	onConfirmed
}: {
	challenge: EmailChallenge
	currentEmail: string
	onCancel: () => void
	onConfirmed: () => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const form = useForm<{ newOtp: string; currentOtp: string }>({
		resolver: zodResolver(makeEmailOtpSchema(challenge.currentRequired)),
		mode: 'onChange',
		defaultValues: { newOtp: '', currentOtp: '' }
	})

	const confirm = useMutation({
		mutationFn: (input: { newOtp: string; currentOtp: string }) =>
			backofficeAuthConfirmEmailChange({
				body: {
					newEmail: challenge.newEmail,
					newOtp: input.newOtp,
					currentOtp: challenge.currentRequired
						? input.currentOtp
						: undefined,
					emailOtpToken: challenge.emailOtpToken
				}
			}),
		onSuccess: async () => {
			toast.success(t('profile:account.email_field.change_success'))
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.me()
			})
			onConfirmed()
		},
		onError: (error) => toast.error(formatError(error))
	})

	const onSubmit = (data: { newOtp: string; currentOtp: string }) =>
		confirm.mutate(data)

	return (
		<form onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<p className='text-muted-foreground text-sm'>
					{t(
						challenge.currentRequired
							? 'profile:account.email_field.codes_sent_both'
							: 'profile:account.email_field.code_sent_new',
						{ currentEmail, email: challenge.newEmail }
					)}
				</p>
				{challenge.currentRequired && (
					<Controller
						control={form.control}
						name='currentOtp'
						render={({ field }) => (
							<Field>
								<FieldLabel>
									{t(
										'profile:account.email_field.current_code_label'
									)}
								</FieldLabel>
								<OtpInput
									disabled={confirm.isPending}
									onChange={field.onChange}
									value={field.value}
								/>
							</Field>
						)}
					/>
				)}
				<Controller
					control={form.control}
					name='newOtp'
					render={({ field }) => (
						<Field>
							<FieldLabel>
								{t(
									'profile:account.email_field.new_code_label'
								)}
							</FieldLabel>
							<OtpInput
								disabled={confirm.isPending}
								onChange={field.onChange}
								value={field.value}
							/>
						</Field>
					)}
				/>
				<div className='flex justify-end gap-2'>
					<Button
						disabled={confirm.isPending}
						onClick={onCancel}
						type='button'
						variant='ghost'
					>
						{t('common:cancel')}
					</Button>
					<Button
						disabled={confirm.isPending || !form.formState.isValid}
						type='submit'
					>
						{confirm.isPending && <Spinner />}
						{t('profile:account.email_field.confirm_button')}
					</Button>
				</div>
			</FieldGroup>
		</form>
	)
}

export { EmailSection }
