import type {
	BillingCatalogArticle,
	BillingSubscription,
	EntitlementResolution
} from '@repo/sdk/gen'
import {
	billingAcceptRenewalTotal,
	billingCancelScheduledPlanChange,
	billingCancelSubscription,
	billingResumeSubscription
} from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { Button } from '@repo/ui/button'
import { ButtonLink } from '@repo/ui/components/button-link'
import { DetailField } from '@repo/ui/components/detail-field'
import { DetailFields } from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from '@repo/ui/dialog'
import { formatError } from '@repo/ui/utils'
import {
	useMutation,
	useQuery,
	useQueryClient,
	useSuspenseQuery
} from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { CalendarDays } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { formatIntervalLabel } from '@/modules/billing/lib/interval-label'
import { invalidateSubscription } from '@/modules/billing/lib/invalidate-subscription'
import { formatGross } from '@/modules/billing/lib/money'
import { canChangePlan } from '@/modules/billing/lib/plan-change'
import {
	ENTITLEMENT_STATE_LABEL,
	ENTITLEMENT_STATE_VARIANT,
	SUBSCRIPTION_STATUS_LABEL,
	SUBSCRIPTION_STATUS_VARIANT
} from '@/modules/billing/lib/status-variant'
import {
	entitlementQueryOptions,
	plansQueryOptions,
	subscriptionQueryOptions
} from '@/modules/billing/query/query-options'
import { ChangePlanDialog } from '../../../-components/change-plan-dialog'

export const Route = createFileRoute(
	'/(private)/(billing)/billing/subscriptions/$id/'
)({
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.ensureQueryData(
				subscriptionQueryOptions(params.id)
			),
			context.queryClient.ensureQueryData(plansQueryOptions())
		]),
	component: SubscriptionDetailPage
})

// Page owns its own flow: read the subscription / plans / entitlement directly.
// Access is read ONLY from the entitlement query (never inferred from
// subscription status). Each mutation is defined inline in the subcomponent that
// fires it; the plan change itself is the shared ChangePlanDialog.
function SubscriptionDetailPage() {
	const { id } = Route.useParams()
	const { t } = useTranslation()

	const subscriptionQuery = useSuspenseQuery(subscriptionQueryOptions(id))
	const sub = subscriptionQuery.data
	const plansQuery = useSuspenseQuery(plansQueryOptions())
	// Dependent on the loaded subscription's article code — no loader can warm
	// it, so it stays a plain query.
	const entitlementQuery = useQuery(
		entitlementQueryOptions(sub ? [sub.articleCode] : undefined)
	)

	if (!sub) {
		return (
			<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
				<p className='mx-auto w-full max-w-3xl text-muted-foreground'>
					{t('billing:subscriptions.detail.not_found')}
				</p>
			</main>
		)
	}

	// Access from entitlement only, never from subscription status.
	const accessState =
		entitlementQuery.data?.find((r) => r.featureKey === sub.articleCode)
			?.state ?? null

	const otherPlans = plansQuery.data.filter(
		(article) =>
			article.code !== sub.articleCode && recurringPrice(article) !== null
	)

	return (
		<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
			<div className='mx-auto flex w-full max-w-3xl flex-col gap-6'>
				<div className='flex flex-col gap-1'>
					<div className='flex items-center gap-3'>
						<h1 className='font-semibold text-3xl tracking-tight'>
							{plansQuery.data.find(
								(article) => article.code === sub.articleCode
							)?.name ?? sub.articleCode}
						</h1>
						<Badge
							variant={SUBSCRIPTION_STATUS_VARIANT[sub.status]}
						>
							{t(SUBSCRIPTION_STATUS_LABEL[sub.status])}
						</Badge>
					</div>
					<p className='text-muted-foreground'>
						{t('billing:subscriptions.price_per_interval', {
							price: formatGross(
								sub.unitAmountMinor * sub.quantity,
								sub.currency
							),
							interval: formatIntervalLabel(
								sub.intervalUnit,
								sub.intervalCount
							)
						})}
					</p>
				</div>

				<div className='flex flex-col gap-8'>
					<SubscriptionInfoSection
						accessState={accessState}
						sub={sub}
					/>

					<AutoRenewOffBanner sub={sub} />

					<HeldRenewalBanner sub={sub} />

					<ScheduledChangeBanner sub={sub} />

					<SubscriptionActions sub={sub} />

					{canChangePlan(sub) &&
						otherPlans.length > 0 &&
						!sub.scheduledPlanChange && (
							<ChangePlanSection
								otherPlans={otherPlans}
								sub={sub}
							/>
						)}
				</div>
			</div>
		</main>
	)
}

function recurringPrice(article: BillingCatalogArticle) {
	return article.prices.find((p) => p.priceType === 'recurring') ?? null
}

/** Destructive cancel confirm dialog — form state lives inside the content subcomponent. */
function CancelDialogContent(props: {
	onConfirm: () => void
	isPending: boolean
}) {
	const { t } = useTranslation()
	return (
		<>
			<DialogHeader>
				<DialogTitle>
					{t('billing:subscriptions.detail.cancel_title')}
				</DialogTitle>
				<DialogDescription>
					{t('billing:subscriptions.detail.cancel_body')}
				</DialogDescription>
			</DialogHeader>
			<DialogFooter showCloseButton>
				<Button
					disabled={props.isPending}
					onClick={props.onConfirm}
					variant='destructive'
				>
					{props.isPending
						? t('billing:subscriptions.detail.canceling')
						: t('billing:subscriptions.detail.cancel_confirm')}
				</Button>
			</DialogFooter>
		</>
	)
}

function SubscriptionInfoSection(props: {
	sub: BillingSubscription
	accessState: EntitlementResolution['state'] | null
}) {
	const { t } = useTranslation()
	const { sub } = props
	return (
		<DetailSection
			icon={CalendarDays}
			title={t('billing:subscriptions.detail.info')}
		>
			<DetailFields columns={2}>
				<DetailField
					label={t('billing:subscriptions.detail.cadence')}
					value={t('billing:subscriptions.cadence', {
						interval: formatIntervalLabel(
							sub.intervalUnit,
							sub.intervalCount
						)
					})}
				/>
				<DetailField
					label={t('billing:subscriptions.detail.current_period')}
					value={`${new Date(
						sub.currentPeriodStart
					).toLocaleDateString()} – ${new Date(
						sub.currentPeriodEnd
					).toLocaleDateString()}`}
				/>
				{sub.nextRenewalAt && (
					<DetailField
						label={t('billing:subscriptions.detail.next_renewal')}
						value={new Date(sub.nextRenewalAt).toLocaleDateString()}
					/>
				)}
				<DetailField
					label={t('billing:subscriptions.detail.access')}
					value={
						props.accessState ? (
							<Badge
								variant={
									ENTITLEMENT_STATE_VARIANT[props.accessState]
								}
							>
								{t(ENTITLEMENT_STATE_LABEL[props.accessState])}
							</Badge>
						) : (
							t('billing:subscriptions.detail.unknown')
						)
					}
				/>
			</DetailFields>
		</DetailSection>
	)
}

// Cancel keeps the subscription row `status: succeeded/scheduled` with
// `autoRenew: false` — without this banner the only trace of a cancel is the
// swapped action button, which reads as "nothing happened".
function AutoRenewOffBanner(props: { sub: BillingSubscription }) {
	const { t } = useTranslation()
	const { sub } = props

	if (sub.autoRenew || sub.status === 'canceled' || sub.status === 'failed') {
		return null
	}
	return (
		<div className='rounded-lg border border-border bg-muted/40 p-4 text-sm'>
			{t('billing:subscriptions.detail.auto_renew_off', {
				date: new Date(sub.currentPeriodEnd).toLocaleDateString()
			})}
		</div>
	)
}

function HeldRenewalBanner(props: { sub: BillingSubscription }) {
	const { t } = useTranslation()
	const { sub } = props
	const queryClient = useQueryClient()

	const acceptRenewalTotal = useMutation({
		mutationFn: (input: { expectedRecurringTotalMinor: number }) =>
			billingAcceptRenewalTotal({
				body: { subscriptionId: sub.id, ...input }
			}),
		onSuccess: () => invalidateSubscription(queryClient, sub.id),
		onError: (error) => toast.error(formatError(error))
	})

	if (!sub.invalidTaxForRenewal) {
		return null
	}
	// Local const so the narrowing to `number` holds inside the onClick closure.
	const acceptedTotal = sub.acceptedRecurringTotalMinor
	return (
		<div className='flex flex-col gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4'>
			<p className='font-medium text-sm'>
				{t('billing:subscriptions.detail.held_renewal_title')}
			</p>
			<p className='text-muted-foreground text-sm'>
				{sub.invalidTaxReason ??
					t('billing:subscriptions.detail.held_renewal_body')}
			</p>
			{acceptedTotal === null ? (
				<ButtonLink to='/billing' variant='outline'>
					{t('billing:subscriptions.detail.fix_fiscal')}
				</ButtonLink>
			) : (
				<div className='flex gap-2'>
					<Button
						disabled={acceptRenewalTotal.isPending}
						onClick={() =>
							acceptRenewalTotal.mutate({
								expectedRecurringTotalMinor: acceptedTotal
							})
						}
						size='sm'
					>
						{t('billing:subscriptions.detail.accept_renewal', {
							total: formatGross(acceptedTotal, sub.currency)
						})}
					</Button>
					<ButtonLink to='/billing' variant='outline'>
						{t('billing:subscriptions.detail.fix_fiscal')}
					</ButtonLink>
				</div>
			)}
		</div>
	)
}

function ScheduledChangeBanner(props: { sub: BillingSubscription }) {
	const { t } = useTranslation()
	const { sub } = props
	const queryClient = useQueryClient()

	const cancelScheduledChange = useMutation({
		mutationFn: () =>
			billingCancelScheduledPlanChange({
				body: { subscriptionId: sub.id }
			}),
		onSuccess: () => invalidateSubscription(queryClient, sub.id),
		onError: (error) => toast.error(formatError(error))
	})

	if (!sub.scheduledPlanChange) {
		return null
	}
	return (
		<div className='flex items-center justify-between rounded-lg border border-border bg-muted/40 p-4'>
			<p className='text-sm'>
				{t('billing:subscriptions.detail.scheduled_change', {
					date: new Date(
						sub.scheduledPlanChange.applyAt
					).toLocaleDateString()
				})}
			</p>
			<Dialog>
				<DialogTrigger render={<Button size='sm' variant='outline' />}>
					{t('billing:subscriptions.detail.cancel_scheduled_change')}
				</DialogTrigger>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{t(
								'billing:subscriptions.detail.cancel_scheduled_title'
							)}
						</DialogTitle>
						<DialogDescription>
							{t(
								'billing:subscriptions.detail.cancel_scheduled_body'
							)}
						</DialogDescription>
					</DialogHeader>
					<DialogFooter showCloseButton>
						<Button
							disabled={cancelScheduledChange.isPending}
							onClick={() => cancelScheduledChange.mutate()}
							variant='destructive'
						>
							{cancelScheduledChange.isPending
								? t('billing:subscriptions.detail.canceling')
								: t(
										'billing:subscriptions.detail.cancel_scheduled_confirm'
									)}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	)
}

function SubscriptionActions(props: { sub: BillingSubscription }) {
	const { t } = useTranslation()
	const { sub } = props
	const queryClient = useQueryClient()

	const cancel = useMutation({
		mutationFn: () =>
			billingCancelSubscription({
				body: { subscriptionId: sub.id }
			}),
		onSuccess: () => invalidateSubscription(queryClient, sub.id),
		onError: (error) => toast.error(formatError(error))
	})

	const resume = useMutation({
		mutationFn: () =>
			billingResumeSubscription({
				body: { subscriptionId: sub.id }
			}),
		onSuccess: () => invalidateSubscription(queryClient, sub.id),
		onError: (error) => toast.error(formatError(error))
	})

	return (
		<div className='flex flex-col gap-3'>
			<h2 className='font-medium'>
				{t('billing:subscriptions.detail.actions')}
			</h2>
			<div className='flex flex-wrap gap-2'>
				{!sub.autoRenew && sub.status !== 'failed' && (
					<Button
						disabled={resume.isPending}
						onClick={() => resume.mutate()}
						variant='outline'
					>
						{resume.isPending
							? t('billing:subscriptions.detail.resuming')
							: t('billing:subscriptions.detail.resume')}
					</Button>
				)}
				{sub.autoRenew && (
					<Dialog>
						<DialogTrigger
							render={<Button variant='destructive' />}
						>
							{t('billing:subscriptions.detail.cancel')}
						</DialogTrigger>
						<DialogContent>
							<CancelDialogContent
								isPending={cancel.isPending}
								onConfirm={() => cancel.mutate()}
							/>
						</DialogContent>
					</Dialog>
				)}
			</div>
		</div>
	)
}

function ChangePlanSection(props: {
	sub: BillingSubscription
	otherPlans: BillingCatalogArticle[]
}) {
	const { t } = useTranslation()
	return (
		<div className='flex flex-col gap-3'>
			<h2 className='font-medium'>
				{t('billing:subscriptions.detail.change_plan')}
			</h2>
			<div className='flex flex-wrap gap-2'>
				{props.otherPlans.map((article) => {
					const price = recurringPrice(article)
					if (!price) {
						return null
					}
					return (
						<ChangePlanDialog
							isUpgrade={
								price.amountMinor > props.sub.unitAmountMinor
							}
							key={article.code}
							sub={props.sub}
							targetName={article.name}
							targetPriceCode={price.priceCode}
							trigger={
								<Button variant='outline'>
									{article.name}
								</Button>
							}
						/>
					)
				})}
			</div>
		</div>
	)
}
