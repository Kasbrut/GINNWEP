import { DetailField } from '@repo/ui/components/detail-field'
import {
	DetailFields,
	DetailFieldsSkeleton
} from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import { useQuery } from '@tanstack/react-query'
import { MessagesSquare } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { userChatStatsQueryOptions } from '@/routes/(private)/users/-query/query-options'

function UserChatStatsCard({ userId }: { userId: string }) {
	const { t } = useTranslation()
	const query = useQuery(userChatStatsQueryOptions(userId))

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
					label={t('admin-users:detail.chat.conversations')}
					value={query.data.conversationsCount}
				/>
				<DetailField
					label={t('admin-users:detail.chat.messages_sent')}
					value={query.data.messagesSentCount}
				/>
			</DetailFields>
		)
	}

	return (
		<DetailSection
			icon={MessagesSquare}
			title={t('admin-users:detail.chat.title')}
		>
			{renderBody()}
		</DetailSection>
	)
}

export { UserChatStatsCard }
