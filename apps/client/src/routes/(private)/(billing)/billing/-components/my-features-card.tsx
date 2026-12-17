import { Badge } from '@repo/ui/badge'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@repo/ui/card'
import { ButtonLink } from '@repo/ui/components/button-link'
import {
	Empty,
	EmptyContent,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle
} from '@repo/ui/empty'
import { useSuspenseQuery } from '@tanstack/react-query'
import { SparklesIcon } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import {
	ENTITLEMENT_STATE_LABEL,
	ENTITLEMENT_STATE_VARIANT
} from '@/modules/billing/lib/status-variant'
import {
	articlesQueryOptions,
	entitlementQueryOptions,
	plansQueryOptions
} from '@/modules/billing/query/query-options'

/**
 * The "My features" section of the billing settings page: the buyer's
 * entitlements — the access truth (invariant: access is read ONLY from
 * get-entitlement). One-off unlocks have no other surface, this is where a
 * purchased package shows up as owned. The factory polls while a grant is
 * FINALIZING, so the webhook flip lands here on its own.
 */
export function MyFeaturesCard() {
	const { t } = useTranslation()
	const entitlementQuery = useSuspenseQuery(entitlementQueryOptions())
	const articlesQuery = useSuspenseQuery(articlesQueryOptions())
	const plansQuery = useSuspenseQuery(plansQueryOptions())
	const features = entitlementQuery.data

	// `featureKey` IS the catalog article code — the buyer-facing name lives in
	// the catalogs (one-off articles + plans), fall back to the raw key.
	const featureName = (featureKey: string) =>
		[...articlesQuery.data, ...plansQuery.data].find(
			(article) => article.code === featureKey
		)?.name ?? featureKey

	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('billing:settings.features_title')}</CardTitle>
				<CardDescription>
					{t('billing:settings.features_description')}
				</CardDescription>
			</CardHeader>
			<CardContent className='flex flex-col gap-3'>
				{features.length === 0 && (
					<Empty>
						<EmptyHeader>
							<EmptyMedia variant='icon'>
								<SparklesIcon />
							</EmptyMedia>
							<EmptyTitle>
								{t('billing:settings.features_empty')}
							</EmptyTitle>
						</EmptyHeader>
						<EmptyContent>
							<ButtonLink to='/plans'>
								{t('billing:subscriptions.browse_plans')}
							</ButtonLink>
						</EmptyContent>
					</Empty>
				)}
				{features.map((feature) => (
					<div
						className='flex items-center justify-between gap-4 rounded-lg border border-border p-4'
						key={feature.featureKey}
					>
						<div className='flex flex-col gap-0.5'>
							<span className='font-medium text-sm'>
								{featureName(feature.featureKey)}
							</span>
							<span className='font-mono text-muted-foreground text-xs'>
								{feature.featureKey}
							</span>
						</div>
						<Badge
							variant={ENTITLEMENT_STATE_VARIANT[feature.state]}
						>
							{t(ENTITLEMENT_STATE_LABEL[feature.state])}
						</Badge>
					</div>
				))}
			</CardContent>
		</Card>
	)
}
