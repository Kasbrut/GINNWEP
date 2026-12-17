import { DetailField } from '@repo/ui/components/detail-field'
import {
	DetailFields,
	DetailFieldsSkeleton
} from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import { useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { userSecuritySummaryQueryOptions } from '@/routes/(private)/users/-query/query-options'

function UserSecuritySummaryCard({ userId }: { userId: string }) {
	const { t } = useTranslation()
	const query = useQuery(userSecuritySummaryQueryOptions(userId))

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
					label={t('admin-users:detail.security.mfa')}
					value={
						query.data.mfaEnabled
							? t('common:enabled')
							: t('common:disabled')
					}
				/>
				<DetailField
					label={t('admin-users:detail.security.totp_devices')}
					value={query.data.totpDevicesCount}
				/>
				<DetailField
					label={t('admin-users:detail.security.passkeys')}
					value={query.data.passkeysCount}
				/>
				<DetailField
					label={t('admin-users:detail.security.recovery_codes')}
					value={query.data.recoveryCodesRemaining}
				/>
				<DetailField
					label={t('admin-users:detail.security.social_accounts')}
					value={query.data.linkedSocialAccountsCount}
				/>
			</DetailFields>
		)
	}

	return (
		<DetailSection
			icon={ShieldCheck}
			title={t('admin-users:detail.security.title')}
		>
			{renderBody()}
		</DetailSection>
	)
}

export { UserSecuritySummaryCard }
