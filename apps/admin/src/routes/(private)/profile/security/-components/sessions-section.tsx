import type { BackofficeSessionListItem } from '@repo/sdk/gen'
import { backofficeAuthRevokeSession } from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { Button } from '@repo/ui/button'
import { DetailSection } from '@repo/ui/components/detail-section'
import { formatLocaleDate } from '@repo/ui/dates'
import { Skeleton } from '@repo/ui/skeleton'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
	Globe,
	Laptop,
	LogOut,
	MonitorSmartphone,
	Smartphone
} from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'
import { activeSessionsQueryOptions } from '@/routes/(private)/profile/-query/query-options'

const SKELETON_ROWS = ['a', 'b'] as const

function SessionsSection() {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const sessionsQuery = useQuery(activeSessionsQueryOptions())

	const revokeSession = useMutation({
		mutationFn: (sessionId: string) =>
			backofficeAuthRevokeSession({ body: { sessionId } }),
		onSuccess: async () => {
			toast.success(t('profile:security.sessions.revoke_success'))
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.sessionsAll()
			})
		},
		onError: (error) => {
			toast.error(formatError(error))
		}
	})

	const revokingSessionId = revokeSession.isPending
		? revokeSession.variables
		: undefined

	function renderBody() {
		if (sessionsQuery.isPending) {
			return (
				<ul className='flex flex-col gap-2'>
					{SKELETON_ROWS.map((key) => (
						<Skeleton className='h-20 w-full' key={key} />
					))}
				</ul>
			)
		}
		if (sessionsQuery.isError) {
			return (
				<p className='text-muted-foreground text-sm'>
					{t('profile:security.sessions.error')}
				</p>
			)
		}
		const sessions = sessionsQuery.data ?? []
		if (sessions.length === 0) {
			return (
				<p className='text-muted-foreground text-sm'>
					{t('profile:security.sessions.empty')}
				</p>
			)
		}
		return (
			<ul className='grid grid-cols-1 gap-2 sm:grid-cols-2'>
				{sessions.map((item) => (
					<SessionItem
						isRevoking={revokingSessionId === item.id}
						item={item}
						key={item.id}
						onRevoke={() => revokeSession.mutate(item.id)}
					/>
				))}
			</ul>
		)
	}

	return (
		<DetailSection
			icon={MonitorSmartphone}
			title={t('profile:security.sessions.title')}
		>
			<div className='flex flex-col gap-4'>
				<p className='text-muted-foreground text-sm'>
					{t('profile:security.sessions.description')}
				</p>
				{renderBody()}
			</div>
		</DetailSection>
	)
}

function SessionItem({
	isRevoking,
	item,
	onRevoke
}: {
	isRevoking: boolean
	item: BackofficeSessionListItem
	onRevoke: () => void
}) {
	const { t } = useTranslation()
	const deviceType = item.device?.device.type ?? null
	const DeviceIcon =
		deviceType === 'mobile' || deviceType === 'tablet' ? Smartphone : Laptop

	const browser = item.device?.browser.name ?? null
	const os = item.device?.os.name ?? null
	const deviceLabel = [browser, os].filter(Boolean).join(' · ')

	const city = item.location?.city ?? null
	const country = item.location?.country ?? null
	const locationLabel = [city, country].filter(Boolean).join(', ')

	return (
		<li className='flex items-start justify-between gap-3 rounded-md border border-border p-3'>
			<div className='flex min-w-0 items-start gap-3'>
				<DeviceIcon className='mt-0.5 size-5 shrink-0 text-muted-foreground' />
				<div className='flex min-w-0 flex-col gap-0.5'>
					<div className='flex flex-wrap items-center gap-2'>
						<span className='truncate font-medium text-sm'>
							{deviceLabel ||
								t('profile:security.sessions.unknown_device')}
						</span>
						{item.isCurrent ? (
							<Badge variant='secondary'>
								{t('profile:security.sessions.current_badge')}
							</Badge>
						) : null}
					</div>
					<p className='flex items-center gap-1 truncate text-muted-foreground text-xs'>
						<Globe className='size-3 shrink-0' />
						{locationLabel ||
							t('profile:security.sessions.unknown_location')}
						{item.ipAddress ? ` · ${item.ipAddress}` : ''}
					</p>
					<p className='text-muted-foreground text-xs'>
						{t('profile:security.sessions.signed_in', {
							date: formatLocaleDate(item.createdAt, 'PPpp')
						})}
					</p>
				</div>
			</div>
			{!item.isCurrent && (
				<Button
					disabled={isRevoking}
					onClick={onRevoke}
					size='xs'
					variant='outline'
				>
					{isRevoking ? <Spinner /> : <LogOut />}
					<span className='hidden sm:inline'>
						{t('profile:security.sessions.revoke')}
					</span>
				</Button>
			)}
		</li>
	)
}

export { SessionsSection }
