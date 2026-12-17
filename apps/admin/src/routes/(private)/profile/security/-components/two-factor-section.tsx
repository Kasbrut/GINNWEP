import {
	type BackofficeTotpAuthenticator,
	backofficeAuthDeleteTotpAuthenticator,
	backofficeAuthEnableTwoFactor,
	backofficeAuthGenerateBackupCodes
} from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { Button } from '@repo/ui/button'
import { DetailSection } from '@repo/ui/components/detail-section'
import { formatLocaleDate } from '@repo/ui/dates'
import { Skeleton } from '@repo/ui/skeleton'
import { Spinner } from '@repo/ui/spinner'
import { cn, formatError } from '@repo/ui/utils'
import {
	useMutation,
	useQuery,
	useQueryClient,
	useSuspenseQuery
} from '@tanstack/react-query'
import { KeyRound, Plus, RefreshCw, ShieldCheck, ShieldOff } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'
import { meQueryOptions } from '@/query/query-options'
import { twoFactorAuthenticatorsQueryOptions } from '@/routes/(private)/profile/-query/query-options'
import { AddAuthenticatorDialog } from './two-factor-add-authenticator-dialog'
import { BackupCodesDialog } from './two-factor-backup-codes-dialog'
import { DisableDialog } from './two-factor-disable-dialog'
import { RemoveAuthenticatorDialog } from './two-factor-remove-authenticator-dialog'

function AuthenticatorCard(props: {
	authenticator: BackofficeTotpAuthenticator
	canRemove: boolean
	isRemoving: boolean
	inactive?: boolean
	onRemove: () => void
}) {
	const { t } = useTranslation()
	return (
		<li
			className={cn(
				'flex items-center justify-between gap-3 rounded-md border border-border p-3',
				props.inactive && 'bg-muted/30'
			)}
		>
			<div className='flex min-w-0 items-center gap-3'>
				<KeyRound className='size-5 shrink-0 text-muted-foreground' />
				<div className='min-w-0'>
					<div className='flex min-w-0 items-center gap-2'>
						<p className='truncate font-medium text-sm'>
							{props.authenticator.name ||
								t(
									'profile:security.access.two_factor.device_unnamed'
								)}
						</p>
						{props.inactive ? (
							<Badge variant='outline'>
								{t(
									'profile:security.access.two_factor.status_inactive'
								)}
							</Badge>
						) : null}
					</div>
					<p className='text-muted-foreground text-xs'>
						{props.inactive
							? t(
									'profile:security.access.two_factor.device_saved_inactive',
									{
										date: formatLocaleDate(
											props.authenticator.createdAt
										)
									}
								)
							: t(
									'profile:security.access.two_factor.device_added',
									{
										date: formatLocaleDate(
											props.authenticator.createdAt
										)
									}
								)}
					</p>
				</div>
			</div>
			{props.canRemove && (
				<Button
					disabled={props.isRemoving}
					onClick={props.onRemove}
					size='xs'
					type='button'
					variant='outline'
				>
					{props.isRemoving ? <Spinner /> : null}
					{t('profile:security.access.two_factor.remove_device')}
				</Button>
			)}
		</li>
	)
}

function useAuthenticatorMutations(callbacks: {
	onBackupCodes: (codes: string[]) => void
	onRemoved: () => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const remove = useMutation({
		mutationFn: (id: string) =>
			backofficeAuthDeleteTotpAuthenticator({ body: { id } }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.authenticatorsAll()
			})
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.me()
			})
			toast.success(
				t('profile:security.access.two_factor.device_removed')
			)
			callbacks.onRemoved()
		},
		onError: (error) => toast.error(formatError(error))
	})

	const regenerate = useMutation({
		mutationFn: () => backofficeAuthGenerateBackupCodes({ body: {} }),
		onSuccess: (data) => callbacks.onBackupCodes(data.backupCodes),
		onError: (error) => toast.error(formatError(error))
	})

	const enable = useMutation({
		mutationFn: () => backofficeAuthEnableTwoFactor({ body: {} }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.me()
			})
			toast.success(t('profile:security.access.two_factor.enabled'))
		},
		onError: (error) => toast.error(formatError(error))
	})

	return { enable, remove, regenerate }
}

function SectionActions(props: {
	protectedNow: boolean
	hasTotp: boolean
	isEnabling: boolean
	isRegenerating: boolean
	onAdd: () => void
	onDisable: () => void
	onEnable: () => void
	onRegenerate: () => void
}) {
	const { t } = useTranslation()
	return (
		<div className='flex items-center gap-3'>
			<div className='flex items-center gap-1'>
				{props.hasTotp && !props.protectedNow && (
					<Button
						className='gap-1.5 text-muted-foreground'
						disabled={props.isEnabling}
						onClick={props.onEnable}
						size='sm'
						type='button'
						variant='link'
					>
						{props.isEnabling ? (
							<Spinner />
						) : (
							<ShieldCheck className='size-3.5' />
						)}
						{t('profile:security.access.two_factor.enable')}
					</Button>
				)}
				<Button
					className='gap-1.5 text-muted-foreground'
					onClick={props.onAdd}
					size='sm'
					type='button'
					variant='link'
				>
					<Plus className='size-3.5' />
					{t(
						props.hasTotp
							? 'profile:security.access.two_factor.add_authenticator'
							: 'profile:security.access.two_factor.set_up'
					)}
				</Button>
				{props.protectedNow && (
					<Button
						className='gap-1.5 text-muted-foreground'
						disabled={props.isRegenerating}
						onClick={props.onRegenerate}
						size='sm'
						type='button'
						variant='link'
					>
						{props.isRegenerating ? (
							<Spinner />
						) : (
							<RefreshCw className='size-3.5' />
						)}
						{t(
							'profile:security.access.two_factor.regenerate_backup_codes'
						)}
					</Button>
				)}
			</div>
			{props.protectedNow && (
				<Button
					className='gap-1.5 text-destructive'
					onClick={props.onDisable}
					size='sm'
					type='button'
					variant='link'
				>
					<ShieldOff className='size-3.5' />
					{t('profile:security.access.two_factor.disable')}
				</Button>
			)}
		</div>
	)
}

function TwoFactorBody(props: {
	resolving: boolean
	protectedNow: boolean
	authenticators: BackofficeTotpAuthenticator[]
	removingId: string | undefined
	onRemove: (id: string) => void
}) {
	const { t } = useTranslation()
	if (props.resolving) {
		return (
			<>
				<Skeleton className='h-5 w-72' />
				<Skeleton className='h-16 w-full' />
			</>
		)
	}

	const hasTotp = props.authenticators.length > 0
	const canRemoveDevices = !(
		props.protectedNow && props.authenticators.length === 1
	)

	return (
		<>
			<p className='text-muted-foreground text-sm'>
				{hasTotp
					? t(
							props.protectedNow
								? 'profile:security.access.two_factor.summary_on'
								: 'profile:security.access.two_factor.saved_authenticators_desc'
						)
					: t('profile:security.access.two_factor.summary_off')}
			</p>

			{hasTotp && (
				<ul className='flex flex-col gap-2'>
					{props.authenticators.map((authenticator) => (
						<AuthenticatorCard
							authenticator={authenticator}
							canRemove={canRemoveDevices}
							inactive={!props.protectedNow}
							isRemoving={props.removingId === authenticator.id}
							key={authenticator.id}
							onRemove={() => props.onRemove(authenticator.id)}
						/>
					))}
				</ul>
			)}
		</>
	)
}

function TwoFactorSection() {
	const { t } = useTranslation()
	const { data: me } = useSuspenseQuery(meQueryOptions())

	const [enrollOpen, setEnrollOpen] = useState(false)
	const [disableOpen, setDisableOpen] = useState(false)
	const [removeId, setRemoveId] = useState<string | null>(null)
	const [backupCodes, setBackupCodes] = useState<string[] | null>(null)

	const authenticatorsQuery = useQuery(twoFactorAuthenticatorsQueryOptions())
	const authenticators = authenticatorsQuery.data ?? []
	const hasTotp = authenticators.length > 0
	const mfaEnabled = me.mfaEnabled ?? false

	const { enable, remove, regenerate } = useAuthenticatorMutations({
		onBackupCodes: setBackupCodes,
		onRemoved: () => setRemoveId(null)
	})

	const protectedNow = mfaEnabled && hasTotp
	const resolving = mfaEnabled && authenticatorsQuery.isPending
	const removeTarget =
		authenticators.find((candidate) => candidate.id === removeId) ?? null

	return (
		<DetailSection
			action={
				resolving ? null : (
					<SectionActions
						hasTotp={hasTotp}
						isEnabling={enable.isPending}
						isRegenerating={regenerate.isPending}
						onAdd={() => setEnrollOpen(true)}
						onDisable={() => setDisableOpen(true)}
						onEnable={() => enable.mutate()}
						onRegenerate={() => regenerate.mutate()}
						protectedNow={protectedNow}
					/>
				)
			}
			icon={ShieldCheck}
			title={t('profile:security.access.two_factor.label')}
		>
			<div className='flex flex-col gap-5'>
				<TwoFactorBody
					authenticators={authenticators}
					onRemove={setRemoveId}
					protectedNow={protectedNow}
					removingId={remove.isPending ? remove.variables : undefined}
					resolving={resolving}
				/>
			</div>

			<AddAuthenticatorDialog
				onEnrolled={(codes) => {
					setEnrollOpen(false)
					setBackupCodes(codes)
				}}
				onOpenChange={setEnrollOpen}
				open={enrollOpen}
				wasEnabled={protectedNow}
			/>
			<DisableDialog
				devices={authenticators.map((authenticator) => ({
					deviceId: authenticator.id,
					name: authenticator.name
				}))}
				onOpenChange={setDisableOpen}
				open={disableOpen}
			/>
			<RemoveAuthenticatorDialog
				authenticator={removeTarget}
				isRemoving={remove.isPending}
				onOpenChange={(open) => {
					if (!open) {
						setRemoveId(null)
					}
				}}
				onRemove={(id) => remove.mutate(id)}
				open={removeId !== null}
			/>
			<BackupCodesDialog
				backupCodes={backupCodes}
				onOpenChange={(open) => {
					if (!open) {
						setBackupCodes(null)
					}
				}}
				open={backupCodes !== null}
			/>
		</DetailSection>
	)
}

export { TwoFactorSection }
