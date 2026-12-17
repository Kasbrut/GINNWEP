import type { AdminUserSessionItem } from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { Button } from '@repo/ui/button'
import { DetailSection } from '@repo/ui/components/detail-section'
import { formatLocaleDate } from '@repo/ui/dates'
import { Skeleton } from '@repo/ui/skeleton'
import { useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import {
	ChevronLeft,
	ChevronRight,
	Globe,
	Monitor,
	MonitorSmartphone,
	Smartphone
} from 'lucide-react'
import { type TKey, useTranslation } from '@/lib/i18n'
import { userSessionsQueryOptions } from '@/routes/(private)/users/-query/query-options'

const SKELETON_ROWS = ['a', 'b', 'c'] as const
const MOBILE_DEVICE_RE = /mobile|tablet|phone/i

const routeApi = getRouteApi('/(private)/users/$userId/')

const STATUS_VARIANT = {
	active: 'secondary',
	revoked: 'destructive',
	expired: 'outline'
} as const satisfies Record<
	AdminUserSessionItem['status'],
	'secondary' | 'outline' | 'destructive'
>

const STATUS_LABEL = {
	active: 'admin-users:detail.sessions.status.active',
	revoked: 'admin-users:detail.sessions.status.revoked',
	expired: 'admin-users:detail.sessions.status.expired'
} as const satisfies Record<AdminUserSessionItem['status'], TKey>

const SOURCE_LABEL = {
	password: 'admin-users:detail.sessions.source.password',
	oauth: 'admin-users:detail.sessions.source.oauth',
	passkey: 'admin-users:detail.sessions.source.passkey',
	magic_link: 'admin-users:detail.sessions.source.magic_link',
	email_otp: 'admin-users:detail.sessions.source.email_otp',
	password_reset: 'admin-users:detail.sessions.source.password_reset',
	impersonate: 'admin-users:detail.sessions.source.impersonate',
	anonymous: 'admin-users:detail.sessions.source.anonymous'
} as const satisfies Record<AdminUserSessionItem['creationSource'], TKey>

function isMobileDevice(type: string | null | undefined) {
	return type ? MOBILE_DEVICE_RE.test(type) : false
}

function SessionItem({ session }: { session: AdminUserSessionItem }) {
	const { t } = useTranslation()

	const DeviceIcon = isMobileDevice(session.device?.device?.type)
		? Smartphone
		: Monitor
	const deviceName =
		[session.device?.browser?.name, session.device?.os?.name]
			.filter(Boolean)
			.join(' · ') || t('admin-users:detail.sessions.unknown_device')
	const locationLine =
		[
			[session.location?.city, session.location?.country]
				.filter(Boolean)
				.join(', '),
			session.ipAddress
		]
			.filter(Boolean)
			.join(' · ') || t('admin-users:detail.sessions.unknown_location')

	return (
		<li className='flex items-start justify-between gap-3 rounded-md border border-border p-3'>
			<div className='flex min-w-0 items-start gap-3'>
				<DeviceIcon className='mt-0.5 size-5 shrink-0 text-muted-foreground' />
				<div className='min-w-0'>
					<div className='flex flex-wrap items-center gap-2'>
						<span className='font-medium text-sm'>
							{deviceName}
						</span>
						<Badge variant={STATUS_VARIANT[session.status]}>
							{t(STATUS_LABEL[session.status])}
						</Badge>
						{session.impersonatedBy ? (
							<Badge variant='outline'>
								{t('admin-users:detail.sessions.impersonated')}
							</Badge>
						) : null}
					</div>
					<div className='mt-0.5 flex items-center gap-1 text-muted-foreground text-xs'>
						<Globe className='size-3 shrink-0' />
						<span className='truncate'>{locationLine}</span>
					</div>
					<div className='mt-0.5 text-muted-foreground text-xs'>
						{t(SOURCE_LABEL[session.creationSource])} ·{' '}
						{t('admin-users:detail.sessions.columns.last_activity')}{' '}
						{formatLocaleDate(session.lastActivityAt, 'P HH:mm')}
					</div>
				</div>
			</div>
		</li>
	)
}

function SessionItemSkeleton() {
	return (
		<li className='flex items-start gap-3 rounded-md border border-border p-3'>
			<Skeleton className='size-5 shrink-0 rounded-md' />
			<div className='flex flex-col gap-1.5'>
				<Skeleton className='h-3.5 w-40' />
				<Skeleton className='h-3 w-52' />
				<Skeleton className='h-3 w-44' />
			</div>
		</li>
	)
}

function UserSessionsSection({ userId }: { userId: string }) {
	const { t } = useTranslation()
	const { sessionsPage } = routeApi.useSearch()
	const navigate = routeApi.useNavigate()

	const query = useQuery(
		userSessionsQueryOptions(userId, { page: sessionsPage, limit: 10 })
	)

	function goToPage(page: number) {
		navigate({
			search: (prev) => ({ ...prev, sessionsPage: page }),
			replace: true
		})
	}

	function renderBody() {
		if (query.isPending) {
			return (
				<ul className='grid grid-cols-1 gap-2 sm:grid-cols-2'>
					{SKELETON_ROWS.map((key) => (
						<SessionItemSkeleton key={key} />
					))}
				</ul>
			)
		}
		if (!query.data) {
			return (
				<p className='text-muted-foreground text-sm'>
					{t('common:detail_section.error')}
				</p>
			)
		}
		if (query.data.data.length === 0) {
			return (
				<p className='text-muted-foreground text-sm'>
					{t('admin-users:detail.sessions.empty')}
				</p>
			)
		}

		const totalPages = query.data.meta.totalPages

		return (
			<div className='flex flex-col gap-4'>
				<ul className='grid grid-cols-1 gap-2 sm:grid-cols-2'>
					{query.data.data.map((session) => (
						<SessionItem key={session.id} session={session} />
					))}
				</ul>
				{totalPages > 1 ? (
					<div className='flex items-center justify-end gap-2'>
						<Button
							disabled={sessionsPage <= 1}
							onClick={() => goToPage(sessionsPage - 1)}
							size='icon'
							variant='outline'
						>
							<ChevronLeft />
						</Button>
						<span className='text-muted-foreground text-sm'>
							{sessionsPage} / {totalPages}
						</span>
						<Button
							disabled={sessionsPage >= totalPages}
							onClick={() => goToPage(sessionsPage + 1)}
							size='icon'
							variant='outline'
						>
							<ChevronRight />
						</Button>
					</div>
				) : null}
			</div>
		)
	}

	return (
		<DetailSection
			icon={MonitorSmartphone}
			title={t('admin-users:detail.sessions.title')}
		>
			{renderBody()}
		</DetailSection>
	)
}

export { UserSessionsSection }
