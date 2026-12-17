import { Badge } from '@repo/ui/badge'
import { DetailField } from '@repo/ui/components/detail-field'
import {
	DetailFields,
	DetailFieldsSkeleton
} from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import { formatLocaleDate } from '@repo/ui/dates'
import { useQuery } from '@tanstack/react-query'
import { IdCard } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { userDetailQueryOptions } from '@/routes/(private)/users/-query/query-options'

function UserAccountSection({ userId }: { userId: string }) {
	const { t } = useTranslation()
	const { data: user, isPending } = useQuery(userDetailQueryOptions(userId))

	let statusBadge = <Badge variant='secondary'>{t('common:active')}</Badge>
	if (user?.status === 'deleted') {
		statusBadge = <Badge variant='outline'>{t('common:deleted')}</Badge>
	} else if (user?.status === 'banned') {
		statusBadge = (
			<Badge variant='destructive'>
				{user.banExpires
					? t('admin-users:columns.ban_temporary')
					: t('admin-users:columns.ban_permanent')}
			</Badge>
		)
	}

	function renderBody() {
		if (isPending) {
			return <DetailFieldsSkeleton />
		}
		if (!user) {
			return (
				<p className='text-muted-foreground text-sm'>
					{t('common:detail_section.error')}
				</p>
			)
		}
		return (
			<DetailFields>
				<DetailField label={t('common:email')} value={user.email} />
				<DetailField
					label={t('admin-users:columns.status')}
					value={statusBadge}
				/>
				<DetailField
					label={t('admin-users:columns.email_verified')}
					value={
						<Badge
							variant={
								user.emailVerified ? 'secondary' : 'destructive'
							}
						>
							{user.emailVerified
								? t('common:verified')
								: t('common:unverified')}
						</Badge>
					}
				/>
				<DetailField
					label={t('admin-users:columns.signup_source')}
					value={
						<Badge variant='outline'>
							{t(
								`admin-users:signup_source.${user.signupSource}`
							)}
						</Badge>
					}
				/>
				<DetailField
					label={t('common:created_at')}
					value={formatLocaleDate(user.createdAt, 'P HH:mm')}
				/>
				<DetailField
					label={t('admin-users:detail.user_id')}
					value={<span className='font-mono text-xs'>{user.id}</span>}
				/>
			</DetailFields>
		)
	}

	return (
		<DetailSection
			icon={IdCard}
			title={t('admin-users:detail.account.title')}
		>
			{renderBody()}
		</DetailSection>
	)
}

export { UserAccountSection }
