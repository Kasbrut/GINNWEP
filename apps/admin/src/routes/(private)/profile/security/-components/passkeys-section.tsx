import type { BackofficePasskey } from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { Button } from '@repo/ui/button'
import { DetailSection } from '@repo/ui/components/detail-section'
import { formatLocaleDate } from '@repo/ui/dates'
import { usePasskeySupport } from '@repo/ui/modules/auth/hooks/use-passkey-support'
import { Skeleton } from '@repo/ui/skeleton'
import { useQuery } from '@tanstack/react-query'
import { Fingerprint, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '@/lib/i18n'
import { passkeysQueryOptions } from '@/routes/(private)/profile/-query/query-options'
import { PasskeyDeleteDialog } from './passkey-delete-dialog'
import { PasskeyEnrollDialog } from './passkey-enroll-dialog'
import { PasskeyRenameDialog } from './passkey-rename-dialog'

function PasskeysSkeleton() {
	return (
		<div className='flex flex-col gap-2'>
			{['a', 'b'].map((key) => (
				<Skeleton className='h-20 w-full' key={key} />
			))}
		</div>
	)
}

function PasskeyRow(props: {
	passkey: BackofficePasskey
	onRename: () => void
	onDelete: () => void
}) {
	const { t } = useTranslation()

	return (
		<li className='flex items-start justify-between gap-3 rounded-md border border-border p-3'>
			<div className='flex min-w-0 items-start gap-3'>
				<Fingerprint className='mt-0.5 size-5 shrink-0 text-muted-foreground' />
				<div className='min-w-0'>
					<div className='flex flex-wrap items-center gap-2'>
						<span className='truncate font-medium text-sm'>
							{props.passkey.name ||
								t('profile:security.access.passkeys.unnamed')}
						</span>
						<Badge variant='secondary'>
							{props.passkey.backedUp
								? t(
										'profile:security.access.passkeys.list.synced'
									)
								: t(
										'profile:security.access.passkeys.list.device_bound'
									)}
						</Badge>
					</div>
					<p className='mt-0.5 text-muted-foreground text-xs'>
						{t('profile:security.access.passkeys.list.created', {
							date: formatLocaleDate(props.passkey.createdAt)
						})}
					</p>
					<p className='mt-0.5 text-muted-foreground text-xs'>
						{props.passkey.lastUsedAt
							? t(
									'profile:security.access.passkeys.list.last_used',
									{
										date: formatLocaleDate(
											props.passkey.lastUsedAt
										)
									}
								)
							: t(
									'profile:security.access.passkeys.list.never_used'
								)}
					</p>
				</div>
			</div>
			<div className='flex shrink-0 gap-1'>
				<Button
					aria-label={t(
						'profile:security.access.passkeys.list.rename'
					)}
					onClick={props.onRename}
					size='icon-xs'
					variant='ghost'
				>
					<Pencil />
				</Button>
				<Button
					aria-label={t(
						'profile:security.access.passkeys.list.delete'
					)}
					onClick={props.onDelete}
					size='icon-xs'
					variant='ghost'
				>
					<Trash2 />
				</Button>
			</div>
		</li>
	)
}

function PasskeysBody(props: {
	onRename: (passkey: BackofficePasskey) => void
	onDelete: (passkey: BackofficePasskey) => void
}) {
	const { t } = useTranslation()
	const passkeysQuery = useQuery(passkeysQueryOptions())

	if (passkeysQuery.isPending) {
		return <PasskeysSkeleton />
	}
	if (passkeysQuery.isError) {
		return (
			<p className='text-muted-foreground text-sm'>
				{t('profile:security.access.passkeys.error')}
			</p>
		)
	}
	if (passkeysQuery.data.length === 0) {
		return (
			<p className='text-muted-foreground text-sm'>
				{t('profile:security.access.passkeys.empty')}
			</p>
		)
	}

	return (
		<ul className='flex flex-col gap-2'>
			{passkeysQuery.data.map((passkey) => (
				<PasskeyRow
					key={passkey.id}
					onDelete={() => props.onDelete(passkey)}
					onRename={() => props.onRename(passkey)}
					passkey={passkey}
				/>
			))}
		</ul>
	)
}

function PasskeysSection() {
	const { t } = useTranslation()
	const supported = usePasskeySupport()
	const [enrollOpen, setEnrollOpen] = useState(false)
	const [renameTarget, setRenameTarget] = useState<BackofficePasskey | null>(
		null
	)
	const [deleteTarget, setDeleteTarget] = useState<BackofficePasskey | null>(
		null
	)

	return (
		<DetailSection
			action={
				supported === true ? (
					<Button
						className='gap-1.5 text-muted-foreground'
						onClick={() => setEnrollOpen(true)}
						size='sm'
						type='button'
						variant='link'
					>
						<Plus className='size-3.5' />
						{t('profile:security.access.passkeys.add')}
					</Button>
				) : undefined
			}
			icon={Fingerprint}
			title={t('profile:security.access.passkeys.title')}
		>
			<div className='flex flex-col gap-4'>
				<p className='text-muted-foreground text-sm'>
					{t('profile:security.access.passkeys.description')}
				</p>
				{supported === null && <PasskeysSkeleton />}
				{supported === true && (
					<PasskeysBody
						onDelete={setDeleteTarget}
						onRename={setRenameTarget}
					/>
				)}
				{supported === false && (
					<p className='text-muted-foreground text-sm'>
						{t('profile:security.access.passkeys.unsupported')}
					</p>
				)}
			</div>

			<PasskeyEnrollDialog
				onOpenChange={setEnrollOpen}
				open={enrollOpen}
			/>
			<PasskeyRenameDialog
				onOpenChange={(open) => {
					if (!open) {
						setRenameTarget(null)
					}
				}}
				passkey={renameTarget}
			/>
			<PasskeyDeleteDialog
				onOpenChange={(open) => {
					if (!open) {
						setDeleteTarget(null)
					}
				}}
				passkey={deleteTarget}
			/>
		</DetailSection>
	)
}

export { PasskeysSection }
