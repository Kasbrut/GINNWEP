import { DetailFieldsSkeleton } from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '@repo/ui/table'
import { useQuery } from '@tanstack/react-query'
import { Bell, Check, Minus } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { userNotificationPreferencesQueryOptions } from '@/routes/(private)/users/-query/query-options'

function ChannelCell(props: { enabled: boolean }) {
	return (
		<TableCell className='text-center'>
			{props.enabled ? (
				<Check className='mx-auto size-4 text-primary' />
			) : (
				<Minus className='mx-auto size-4 text-muted-foreground' />
			)}
		</TableCell>
	)
}

function UserNotificationPreferencesCard(props: { userId: string }) {
	const { t } = useTranslation()
	const query = useQuery(
		userNotificationPreferencesQueryOptions(props.userId)
	)

	function renderBody() {
		if (query.isPending) {
			return <DetailFieldsSkeleton />
		}
		if (!query.data) {
			return (
				<p className='text-muted-foreground text-sm'>
					{t('common:detail_section.error')}
				</p>
			)
		}
		const rows = [
			{
				id: 'announcement',
				label: t('admin-users:detail.notifications.types.announcement'),
				preference: query.data.announcement
			},
			{
				id: 'referral_completed',
				label: t(
					'admin-users:detail.notifications.types.referral_completed'
				),
				preference: query.data.referral_completed
			}
		]
		return (
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>
							{t('admin-users:detail.notifications.type')}
						</TableHead>
						<TableHead className='text-center'>
							{t('admin-users:detail.notifications.channel_fcm')}
						</TableHead>
						<TableHead className='text-center'>
							{t(
								'admin-users:detail.notifications.channel_web_push'
							)}
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((row) => (
						<TableRow key={row.id}>
							<TableCell className='font-medium'>
								{row.label}
							</TableCell>
							<ChannelCell enabled={row.preference.fcm} />
							<ChannelCell enabled={row.preference.webPush} />
						</TableRow>
					))}
				</TableBody>
			</Table>
		)
	}

	return (
		<DetailSection
			icon={Bell}
			title={t('admin-users:detail.notifications.title')}
		>
			{renderBody()}
		</DetailSection>
	)
}

export { UserNotificationPreferencesCard }
