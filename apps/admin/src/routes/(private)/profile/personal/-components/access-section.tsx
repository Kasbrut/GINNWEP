import type { BackofficeAuthGetSessionResponse } from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { Button } from '@repo/ui/button'
import { BadgeOverflowList } from '@repo/ui/components/badge-overflow-list'
import { DetailField } from '@repo/ui/components/detail-field'
import { DetailFields } from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import { formatError } from '@repo/ui/utils'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Check, Copy, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { type TKey, useTranslation } from '@/lib/i18n'
import { adminSessionQueryOptions, meQueryOptions } from '@/query/query-options'

type Ability = NonNullable<
	BackofficeAuthGetSessionResponse['abilities']
>[number]
type CreationSource = NonNullable<
	BackofficeAuthGetSessionResponse['session']
>['creationSource']

const ABILITY_LABEL = {
	'users.manage': 'profile:access.ability.users_manage',
	'users.impersonate': 'profile:access.ability.users_impersonate',
	'admins.manage': 'profile:access.ability.admins_manage',
	'notifications.manage': 'profile:access.ability.notifications_manage',
	'billing.view': 'profile:access.ability.billing_view',
	'billing.manage': 'profile:access.ability.billing_manage',
	'billing.pii.reveal': 'profile:access.ability.billing_pii_reveal'
} as const satisfies Record<Ability, TKey>

const SOURCE_LABEL = {
	password: 'profile:access.source.password',
	oauth: 'profile:access.source.oauth',
	passkey: 'profile:access.source.passkey',
	magic_link: 'profile:access.source.magic_link',
	email_otp: 'profile:access.source.email_otp',
	password_reset: 'profile:access.source.password_reset',
	invite_accept: 'profile:access.source.invite_accept'
} as const satisfies Record<CreationSource, TKey>

function AccessSection() {
	const { t } = useTranslation()
	const { data: me } = useSuspenseQuery(meQueryOptions())
	const { data: session } = useSuspenseQuery(adminSessionQueryOptions())
	const authenticated =
		session.sessionType === 'authenticated' ? session : null
	const abilities = authenticated?.abilities ?? []
	const source = authenticated?.session.creationSource

	const [copied, setCopied] = useState(false)

	const copyUserId = async () => {
		try {
			await navigator.clipboard.writeText(me.id)
			setCopied(true)
			setTimeout(() => setCopied(false), 1500)
		} catch (error) {
			toast.error(formatError(error))
		}
	}

	return (
		<DetailSection icon={ShieldCheck} title={t('profile:access.title')}>
			<DetailFields columns={3}>
				<DetailField
					label={t('profile:access.user_id')}
					value={
						<span className='flex min-w-0 items-center gap-2'>
							<code className='min-w-0 truncate font-mono text-xs'>
								{me.id}
							</code>
							<Button
								aria-label={t('profile:access.copy_user_id')}
								className='size-6 shrink-0'
								onClick={copyUserId}
								size='icon'
								type='button'
								variant='ghost'
							>
								{copied ? (
									<Check className='size-3.5' />
								) : (
									<Copy className='size-3.5' />
								)}
							</Button>
						</span>
					}
				/>
				<DetailField
					label={t('profile:access.permissions')}
					value={
						abilities.length > 0 ? (
							<BadgeOverflowList
								getKey={(ability) => ability}
								getLabel={(ability) =>
									t(ABILITY_LABEL[ability])
								}
								items={abilities}
								renderBadge={(ability) => (
									<Badge variant='secondary'>
										{t(ABILITY_LABEL[ability])}
									</Badge>
								)}
							/>
						) : (
							t('profile:access.no_permissions')
						)
					}
				/>
				{source ? (
					<DetailField
						label={t('profile:access.sign_in_method')}
						value={t(SOURCE_LABEL[source])}
					/>
				) : null}
			</DetailFields>
		</DetailSection>
	)
}

export { AccessSection }
