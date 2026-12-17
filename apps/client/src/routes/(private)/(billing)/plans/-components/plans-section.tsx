import type { BillingCatalogArticle, BillingSubscription } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@repo/ui/empty'
import { Tabs, TabsList, TabsTrigger } from '@repo/ui/tabs'
import { useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { PackageIcon } from 'lucide-react'
import { type TKey, useTranslation } from '@/lib/i18n'
import { formatIntervalLabel } from '@/modules/billing/lib/interval-label'
import { formatNet } from '@/modules/billing/lib/money'
import { canChangePlan } from '@/modules/billing/lib/plan-change'
import {
	plansQueryOptions,
	subscriptionsQueryOptions
} from '@/modules/billing/query/query-options'
import { ChangePlanDialog } from '../../-components/change-plan-dialog'
import {
	type PricingAction,
	PricingCard,
	PricingCardSkeleton
} from './pricing-card'
import { SectionError } from './section-error'

const route = getRouteApi('/(private)/(billing)/plans/')

export function PlansSection() {
	const { t } = useTranslation()
	const navigate = route.useNavigate()
	const search = route.useSearch()
	const plansQuery = useQuery(plansQueryOptions())
	const subscriptionsQuery = useQuery(subscriptionsQueryOptions())
	const plans = plansQuery.data
	const subscriptions = subscriptionsQuery.data
	const intervals = availableIntervalTabs(plans ?? [])
	const selectedInterval =
		intervals.find((unit) => unit === search.interval) ?? intervals[0]
	// Standard: the pricing page funnels an existing subscriber into the change
	// flow, never a second checkout. A dropped subscriptions read degrades to the
	// buy CTA (the pre-fix behaviour), it never blocks the plans.
	const subscriptionList = subscriptions ?? []

	if (plansQuery.isPending || subscriptionsQuery.isPending) {
		return (
			<div className='grid w-full gap-4 md:grid-cols-2 lg:grid-cols-3'>
				{SKELETON_SLOTS.map((slot) => (
					<PricingCardSkeleton key={slot} />
				))}
			</div>
		)
	}

	if (plansQuery.isError && plans === undefined) {
		return (
			<SectionError
				onRetry={() => {
					plansQuery.refetch()
				}}
			/>
		)
	}

	if (!plans || plans.length === 0) {
		return (
			<Empty>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<PackageIcon />
					</EmptyMedia>
					<EmptyTitle>{t('billing:catalog.plans_empty')}</EmptyTitle>
				</EmptyHeader>
			</Empty>
		)
	}

	return (
		<>
			{intervals.length > 1 && selectedInterval && (
				<Tabs
					onValueChange={(value) => {
						navigate({
							replace: true,
							search: { interval: value }
						})
					}}
					value={selectedInterval}
				>
					<TabsList className='rounded-full'>
						{intervals.map((unit) => (
							<TabsTrigger
								className='rounded-full'
								key={unit}
								value={unit}
							>
								{formatIntervalLabel(unit, 1)}
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>
			)}
			<div className='grid w-full gap-4 md:grid-cols-2 lg:grid-cols-3'>
				{plans.map((plan) => {
					const price = pickPlanPrice(plan, selectedInterval)
					const cta = planCta(plan, price, subscriptionList)

					return (
						<PricingCard
							action={
								cta.kind === 'action' ? cta.action : undefined
							}
							cta={
								cta.kind === 'change' && price ? (
									<ChangePlanDialog
										isUpgrade={cta.isUpgrade}
										sub={cta.sub}
										targetName={plan.name}
										targetPriceCode={price.priceCode}
										trigger={
											<Button
												className='w-full'
												size='lg'
												variant='secondary'
											>
												{t(
													'billing:catalog.change_plan'
												)}
											</Button>
										}
									/>
								) : undefined
							}
							ctaLabel={
								cta.kind === 'action'
									? t(PLAN_CTA_LABEL[cta.action.kind])
									: undefined
							}
							description={plan.description}
							key={plan.code}
							name={plan.name}
							price={
								price
									? formatNet(
											price.amountMinor,
											price.currency
										)
									: undefined
							}
							priceCaption={
								price
									? `${t('billing:catalog.per_interval', {
											interval: formatIntervalLabel(
												price.recurringIntervalUnit,
												price.recurringIntervalCount ??
													1
											)
										})} ${t('billing:catalog.vat_note')}`
									: undefined
							}
						/>
					)
				})}
			</div>
		</>
	)
}

const SKELETON_SLOTS = [0, 1, 2] as const

// The pricing-page standard is a monthly/annually toggle; other cadences the
// BE contract allows (day/week/multi-month) never become tabs — a plan priced
// only in one of those still shows via the cheapest-recurring fallback.
const INTERVAL_TABS = ['month', 'year'] as const

/** The tabs to offer: month/year, each only if some plan actually prices it. */
function availableIntervalTabs(plans: BillingCatalogArticle[]) {
	const prices = plans.flatMap((plan) => plan.prices)
	return INTERVAL_TABS.filter((unit) =>
		prices.some(
			(price) =>
				price.priceType === 'recurring' &&
				price.recurringIntervalUnit === unit
		)
	)
}

/** The plan's cheapest price on the selected cadence, falling back to its cheapest recurring price. */
function pickPlanPrice(plan: BillingCatalogArticle, selected?: string) {
	const recurring = plan.prices
		.filter((price) => price.priceType === 'recurring')
		.toSorted((a, b) => a.amountMinor - b.amountMinor)
	return (
		recurring.find((price) => price.recurringIntervalUnit === selected) ??
		recurring[0] ??
		null
	)
}

const PLAN_CTA_LABEL = {
	buy: 'billing:catalog.subscribe',
	manage: 'billing:catalog.manage_subscription',
	current: 'billing:catalog.current_plan',
	unavailable: 'billing:catalog.subscribe'
} as const satisfies Record<PricingAction['kind'], TKey>

/**
 * What a plan card offers, given what the buyer already holds. The plan they are
 * on is matched by article (interval switches are not offered here, mirroring the
 * detail page's same-article exclusion): active -> "Current plan", canceled-grace
 * / past-due -> manage that one. A different plan with a single live subscription
 * becomes an inline change (upgrade/downgrade dialog); with several it routes to
 * the list, and with none it is a fresh subscribe (the BE has no "already
 * subscribed" guard).
 */
function planCta(
	plan: BillingCatalogArticle,
	price: BillingCatalogArticle['prices'][number] | null,
	subscriptions: BillingSubscription[]
):
	| { kind: 'change'; sub: BillingSubscription; isUpgrade: boolean }
	| { kind: 'action'; action: PricingAction } {
	if (!price) {
		return { kind: 'action', action: { kind: 'unavailable' } }
	}
	const currentSub = subscriptions.find(
		(sub) => sub.status !== 'canceled' && sub.articleCode === plan.code
	)
	if (currentSub) {
		return {
			kind: 'action',
			action: canChangePlan(currentSub)
				? { kind: 'current' }
				: { kind: 'manage', subscriptionId: currentSub.id }
		}
	}
	const changeable = subscriptions.filter(canChangePlan)
	if (changeable.length > 1) {
		return { kind: 'action', action: { kind: 'manage' } }
	}
	const target = changeable.at(0)
	if (target) {
		return {
			kind: 'change',
			sub: target,
			isUpgrade: price.amountMinor > target.unitAmountMinor
		}
	}
	return {
		kind: 'action',
		action: { kind: 'buy', priceCode: price.priceCode }
	}
}
