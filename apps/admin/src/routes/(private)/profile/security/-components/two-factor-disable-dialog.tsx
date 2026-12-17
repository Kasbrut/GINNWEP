import { zodResolver } from '@hookform/resolvers/zod'
import type { BackofficeAuthDisableTwoFactorData } from '@repo/sdk/gen'
import { backofficeAuthDisableTwoFactor } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '@repo/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { OtpInput } from '@repo/ui/modules/auth/components/otp-input'
import { TwoFactorDevicePicker } from '@repo/ui/modules/auth/components/two-factor-device-picker'
import { Spinner } from '@repo/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@repo/ui/tabs'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { type TKey, useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'

type DisableMethod = 'totp' | 'recovery-code'
type DisableSubmit = (
	body: BackofficeAuthDisableTwoFactorData['body']
) => Promise<unknown>

const DISABLE_METHOD_TAB = {
	totp: 'profile:security.access.two_factor.disable_tab_totp',
	'recovery-code': 'profile:security.access.two_factor.disable_tab_recovery'
} as const satisfies Record<DisableMethod, TKey>

function DisableDialog(props: {
	devices: { deviceId: string; name: string | null }[]
	open: boolean
	onOpenChange: (open: boolean) => void
}) {
	return (
		<Dialog onOpenChange={props.onOpenChange} open={props.open}>
			<DialogContent>
				<DisableDialogContent
					devices={props.devices}
					onClose={() => props.onOpenChange(false)}
				/>
			</DialogContent>
		</Dialog>
	)
}

function DisableDialogContent(props: {
	devices: { deviceId: string; name: string | null }[]
	onClose: () => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const hasTotp = props.devices.length > 0
	const methods: DisableMethod[] = [
		...(hasTotp ? (['totp'] as const) : []),
		'recovery-code'
	]

	const [method, setMethod] = useState<DisableMethod>(
		hasTotp ? 'totp' : 'recovery-code'
	)

	const disable = useMutation({
		mutationFn: (body: BackofficeAuthDisableTwoFactorData['body']) =>
			backofficeAuthDisableTwoFactor({ body }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.authenticatorsAll()
			})
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.me()
			})
			toast.success(t('profile:security.access.two_factor.disabled'))
			props.onClose()
		},
		onError: (error) => toast.error(formatError(error))
	})

	const forms: Record<DisableMethod, ReactNode> = {
		totp: (
			<DisableTotpForm
				devices={props.devices}
				isPending={disable.isPending}
				onClose={props.onClose}
				submit={disable.mutateAsync}
			/>
		),
		'recovery-code': (
			<DisableRecoveryForm
				isPending={disable.isPending}
				onClose={props.onClose}
				submit={disable.mutateAsync}
			/>
		)
	}

	return (
		<>
			<DialogHeader>
				<DialogTitle>
					{t('profile:security.access.two_factor.disable_title')}
				</DialogTitle>
				<DialogDescription>
					{t('profile:security.access.two_factor.disable_prompt')}
				</DialogDescription>
			</DialogHeader>
			{methods.length > 1 ? (
				<Tabs
					onValueChange={(value) => {
						if (value === 'totp' || value === 'recovery-code') {
							setMethod(value)
						}
					}}
					value={method}
				>
					<TabsList className='w-full'>
						{methods.map((m) => (
							<TabsTrigger key={m} value={m}>
								{t(DISABLE_METHOD_TAB[m])}
							</TabsTrigger>
						))}
					</TabsList>
					{methods.map((m) => (
						<TabsContent className='pt-2' key={m} value={m}>
							{forms[m]}
						</TabsContent>
					))}
				</Tabs>
			) : (
				forms['recovery-code']
			)}
		</>
	)
}

function DisableFormFooter(props: { isPending: boolean; onClose: () => void }) {
	const { t } = useTranslation()
	return (
		<DialogFooter>
			<Button
				disabled={props.isPending}
				onClick={props.onClose}
				type='button'
				variant='ghost'
			>
				{t('profile:security.access.two_factor.dismiss_setup')}
			</Button>
			<Button
				disabled={props.isPending}
				type='submit'
				variant='destructive'
			>
				{props.isPending && <Spinner />}
				{t('profile:security.access.two_factor.disable')}
			</Button>
		</DialogFooter>
	)
}

function DisableTotpForm(props: {
	devices: { deviceId: string; name: string | null }[]
	isPending: boolean
	submit: DisableSubmit
	onClose: () => void
}) {
	const { t } = useTranslation()
	const [deviceId, setDeviceId] = useState(props.devices[0]?.deviceId ?? '')
	const form = useForm({
		resolver: zodResolver(z.object({ code: z.string().length(6) })),
		defaultValues: { code: '' }
	})

	return (
		<form
			className='flex flex-col gap-4'
			onSubmit={form.handleSubmit(async (data) => {
				try {
					await props.submit({
						type: 'totp',
						deviceId,
						code: data.code
					})
				} catch {
					form.setValue('code', '')
				}
			})}
		>
			<FieldGroup>
				{props.devices.length > 1 && (
					<TwoFactorDevicePicker
						devices={props.devices}
						onChange={setDeviceId}
						value={deviceId}
					/>
				)}
				<Controller
					control={form.control}
					name='code'
					render={({ field, fieldState }) => (
						<Field
							className='items-center text-center'
							data-invalid={fieldState.invalid}
						>
							<FieldLabel>
								{t(
									'profile:security.access.two_factor.verify_label'
								)}
							</FieldLabel>
							<OtpInput
								disabled={props.isPending}
								onChange={field.onChange}
								value={field.value}
							/>
							{fieldState.invalid && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>
			</FieldGroup>
			<DisableFormFooter
				isPending={props.isPending}
				onClose={props.onClose}
			/>
		</form>
	)
}

function DisableRecoveryForm(props: {
	isPending: boolean
	submit: DisableSubmit
	onClose: () => void
}) {
	const { t } = useTranslation()
	const form = useForm({
		resolver: zodResolver(z.object({ code: z.string().trim().min(1) })),
		defaultValues: { code: '' }
	})

	return (
		<form
			className='flex flex-col gap-4'
			onSubmit={form.handleSubmit(async (data) => {
				try {
					await props.submit({
						type: 'recovery-code',
						code: data.code
					})
				} catch {
					form.setValue('code', '')
				}
			})}
		>
			<Controller
				control={form.control}
				name='code'
				render={({ field, fieldState }) => (
					<Field data-invalid={fieldState.invalid}>
						<FieldLabel htmlFor={field.name}>
							{t(
								'profile:security.access.two_factor.recovery_code_label'
							)}
						</FieldLabel>
						<Input
							{...field}
							aria-invalid={fieldState.invalid}
							autoComplete='one-time-code'
							id={field.name}
							placeholder={t(
								'profile:security.access.two_factor.recovery_code_placeholder'
							)}
						/>
						{fieldState.error && (
							<FieldError errors={[fieldState.error]} />
						)}
					</Field>
				)}
			/>
			<DisableFormFooter
				isPending={props.isPending}
				onClose={props.onClose}
			/>
		</form>
	)
}

export { DisableDialog }
