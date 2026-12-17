import { DetailField } from '@repo/ui/components/detail-field'
import {
	DetailFields,
	DetailFieldsSkeleton
} from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import { useQuery } from '@tanstack/react-query'
import { BellRing } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { userPushRegistrationsQueryOptions } from '@/routes/(private)/users/-query/query-options'

function UserPushRegistrationsCard({ userId }: { userId: string }) {
	const { t } = useTranslation()
	const query = useQuery(userPushRegistrationsQueryOptions(userId))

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
		return (
			<DetailFields>
				<DetailField
					label={t('admin-users:detail.push.fcm_tokens')}
					value={query.data.fcmTokensCount}
				/>
				<DetailField
					label={t('admin-users:detail.push.web_push')}
					value={query.data.webPushSubscriptionsCount}
				/>
			</DetailFields>
		)
	}

	return (
		<DetailSection
			icon={BellRing}
			title={t('admin-users:detail.push.title')}
		>
			{renderBody()}
		</DetailSection>
	)
}

export { UserPushRegistrationsCard }
