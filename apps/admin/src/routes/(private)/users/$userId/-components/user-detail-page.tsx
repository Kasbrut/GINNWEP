import { DetailLayout } from '@repo/ui/components/detail-layout'
import { UserAccountSection } from './user-account-section'
import { UserChatStatsCard } from './user-chat-stats-card'
import { UserIdentityHeader } from './user-identity-header'
import { UserNotificationPreferencesCard } from './user-notification-preferences-card'
import { UserPushRegistrationsCard } from './user-push-registrations-card'
import { UserSecuritySummaryCard } from './user-security-summary-card'
import { UserSessionsSection } from './user-sessions-section'

function UserDetailPage({ userId }: { userId: string }) {
	return (
		<DetailLayout header={<UserIdentityHeader userId={userId} />}>
			<UserAccountSection userId={userId} />
			<UserSecuritySummaryCard userId={userId} />
			<UserChatStatsCard userId={userId} />
			<UserPushRegistrationsCard userId={userId} />
			<UserNotificationPreferencesCard userId={userId} />
			<UserSessionsSection userId={userId} />
		</DetailLayout>
	)
}

export { UserDetailPage }
