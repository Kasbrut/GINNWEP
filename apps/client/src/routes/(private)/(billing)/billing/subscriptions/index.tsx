import { Badge } from '@repo/ui/badge'
import {
	Card,
	CardAction,
	CardContent,
	CardFooter,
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
import { createFileRoute } from '@tanstack/react-router'
import { RefreshCwIcon } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { formatIntervalLabel } from '@/modules/billing/lib/interval-label'
import { formatGross } from '@/modules/billing/lib/money'
import {
	SUBSCRIPTION_STATUS_LABEL,
	SUBSCRIPTION_STATUS_VARIANT
} from '@/modules/billing/lib/status-variant'
import {
	plansQueryOptions,
	subscriptionsQueryOptions
} from '@/modules/billing/query/query-options'

export const Route = createFileRoute(
	'/(private)/(billing)/billing/subscriptions/'
)({
	loader: ({ context }) =>
		Promise.all([
			context.queryClient.ensureQueryData(subscriptionsQueryOptions()),
			context.queryClient.ensureQueryData(plansQueryOptions())
		]),
	component: SubscriptionsPage
})

// Page owns its own flow: the loader warms the subscriptions query, the page
// reads it back with suspense, derives view flags inline, renders.
function SubscriptionsPage() {
	const { t } = useTranslation()
	const subscriptionsQuery = useSuspenseQuery(subscriptionsQueryOptions())
	const subscriptions = subscriptionsQuery.data
	const plansQuery = useSuspenseQuery(plansQueryOptions())
	// Subscriptions carry only the article CODE; the buyer-facing name lives in
	// the plan catalog — resolve it there, fall back to the raw code.
	const planName = (code: string) =>
		plansQuery.data.find((article) => article.code === code)?.name ?? code

	return (
		<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
			<div className='mx-auto flex w-full max-w-3xl flex-col gap-6'>
				<h1 className='font-semibold text-3xl tracking-tight'>
					{t('billing:subscriptions.title')}
				</h1>

				{subscriptions.length === 0 && (
					<Empty>
						<EmptyHeader>
							<EmptyMedia variant='icon'>
								<RefreshCwIcon />
							</EmptyMedia>
							<EmptyTitle>
								{t('billing:subscriptions.empty')}
							</EmptyTitle>
						</EmptyHeader>
						<EmptyContent>
							<ButtonLink to='/plans'>
								{t('billing:subscriptions.browse_plans')}
							</ButtonLink>
						</EmptyContent>
					</Empty>
				)}

				<div className='flex flex-col gap-4'>
					{subscriptions.map((sub) => (
						<Card key={sub.id}>
							<CardHeader>
								<CardTitle>
									{planName(sub.articleCode)}
								</CardTitle>
								<CardAction>
									<Badge
										variant={
											SUBSCRIPTION_STATUS_VARIANT[
												sub.status
											]
										}
									>
										{t(
											SUBSCRIPTION_STATUS_LABEL[
												sub.status
											]
										)}
									</Badge>
								</CardAction>
							</CardHeader>
							<CardContent>
								<div className='grid gap-4 sm:grid-cols-2'>
									<div className='flex flex-col gap-1'>
										<p className='text-muted-foreground text-xs'>
											{t(
												'billing:subscriptions.price_label'
											)}
										</p>
										<p className='font-semibold text-lg'>
											{t(
												'billing:subscriptions.price_per_interval',
												{
													price: formatGross(
														sub.unitAmountMinor *
															sub.quantity,
														sub.currency
													),
													interval:
														formatIntervalLabel(
															sub.intervalUnit,
															sub.intervalCount
														)
												}
											)}
										</p>
									</div>
									{sub.nextRenewalAt && (
										<div className='flex flex-col gap-1'>
											<p className='text-muted-foreground text-xs'>
												{t(
													'billing:subscriptions.detail.next_renewal'
												)}
											</p>
											<p className='font-semibold text-lg'>
												{new Date(
													sub.nextRenewalAt
												).toLocaleDateString()}
											</p>
										</div>
									)}
								</div>
							</CardContent>
							<CardFooter className='justify-end border-border border-t pt-6'>
								<ButtonLink
									params={{ id: sub.id }}
									to='/billing/subscriptions/$id'
									variant='outline'
								>
									{t('billing:subscriptions.manage')}
								</ButtonLink>
							</CardFooter>
						</Card>
					))}
				</div>
			</div>
		</main>
	)
}
