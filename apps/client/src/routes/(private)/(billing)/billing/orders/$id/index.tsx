import type { BillingOrder } from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { ButtonLink } from '@repo/ui/components/button-link'
import { DetailField } from '@repo/ui/components/detail-field'
import { DetailFields } from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Calendar, FileText, Receipt } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import {
	SummaryRow,
	SummaryRows
} from '@/modules/billing/components/summary-rows'
import { formatGross } from '@/modules/billing/lib/money'
import {
	ORDER_STATUS_LABEL,
	ORDER_STATUS_VARIANT
} from '@/modules/billing/lib/status-variant'
import {
	orderQueryOptions,
	receiptsQueryOptions
} from '@/modules/billing/query/query-options'

export const Route = createFileRoute(
	'/(private)/(billing)/billing/orders/$id/'
)({
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.ensureQueryData(orderQueryOptions(params.id)),
			context.queryClient.ensureQueryData(receiptsQueryOptions())
		]),
	component: OrderDetailPage
})

// Page owns its own flow: the loader warms the single order (there is no
// get-order endpoint — `list-orders.filters.ids` with one id IS how you read
// one), the page reads it back with suspense and branches on not-found.
function OrderDetailPage() {
	const { id } = Route.useParams()
	const { t } = useTranslation()
	const orderQuery = useSuspenseQuery(orderQueryOptions(id))
	const receipts = useSuspenseQuery(receiptsQueryOptions()).data

	const order = orderQuery.data
	if (!order) {
		return (
			<p className='text-muted-foreground'>
				{t('billing:orders.detail.not_found')}
			</p>
		)
	}

	// The documents issued for this order — a payment receipt, plus a credit note
	// when it was refunded. Reachable from here so the order detail and the
	// history row's document links agree.
	const documents = receipts.filter((receipt) => receipt.orderId === order.id)

	return (
		<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
			<div className='mx-auto flex w-full max-w-3xl flex-col gap-6'>
				<div className='flex flex-wrap items-center justify-between gap-3'>
					<div className='flex items-center gap-3'>
						<h1 className='font-semibold text-2xl'>
							{t('billing:orders.detail.title', {
								ref: order.orderRef
							})}
						</h1>
						<Badge variant={ORDER_STATUS_VARIANT[order.status]}>
							{t(ORDER_STATUS_LABEL[order.status])}
						</Badge>
					</div>
					<p className='text-muted-foreground text-sm'>
						{t('billing:orders.detail.placed_at', {
							date: new Date(order.createdAt).toLocaleDateString()
						})}
					</p>
				</div>

				<FrozenNote order={order} />

				<div className='flex flex-col gap-8'>
					{/* Money breakdown */}
					<DetailSection
						icon={Receipt}
						title={t('billing:orders.detail.summary')}
					>
						<div className='flex flex-col gap-4'>
							{order.paidAt && (
								<DetailFields columns={2}>
									<DetailField
										label={t(
											'billing:orders.detail.paid_at_label'
										)}
										value={new Date(
											order.paidAt
										).toLocaleDateString()}
									/>
								</DetailFields>
							)}
							<SummaryRows>
								<SummaryRow
									label={t('billing:orders.detail.subtotal')}
									value={formatGross(
										order.subtotalMinor,
										order.currency
									)}
								/>
								{order.discountMinor > 0 && (
									<SummaryRow
										label={
											order.couponCode
												? t(
														'billing:orders.detail.coupon',
														{
															code: order.couponCode
														}
													)
												: t(
														'billing:orders.detail.discount'
													)
										}
										value={`−${formatGross(order.discountMinor, order.currency)}`}
									/>
								)}
								<SummaryRow
									label={t('billing:orders.detail.tax')}
									value={formatGross(
										order.taxMinor,
										order.currency
									)}
								/>
								<SummaryRow
									emphasis
									label={t('billing:orders.detail.total')}
									value={formatGross(
										order.totalMinor,
										order.currency
									)}
								/>
							</SummaryRows>
						</div>
					</DetailSection>

					{/* Order lines */}
					{order.lines.length > 0 && (
						<DetailSection
							flush
							icon={Calendar}
							title={t('billing:orders.detail.lines_title')}
						>
							<div className='flex flex-col gap-2'>
								{order.lines.map((line) => (
									<div
										className='flex items-center justify-between border-border border-b px-4 py-3 last:border-0'
										key={line.id}
									>
										<div className='flex flex-col gap-0.5'>
											<span className='text-sm'>
												{line.description}
											</span>
											<span className='text-muted-foreground text-xs'>
												{t(
													'billing:orders.detail.line_qty'
												)}
												: {line.quantity}
											</span>
										</div>
										<span className='font-medium text-sm'>
											{formatGross(
												line.totalMinor,
												order.currency
											)}
										</span>
									</div>
								))}
							</div>
						</DetailSection>
					)}

					{/* Documents — the fiscal receipts issued for this order */}
					{documents.length > 0 && (
						<DetailSection
							flush
							icon={FileText}
							title={t('billing:documents.title')}
						>
							<div className='flex flex-col gap-2'>
								{documents.map((receipt) => (
									<div
										className='flex items-center justify-between border-border border-b px-4 py-3 last:border-0'
										key={receipt.id}
									>
										<span className='text-sm'>
											{t(
												receipt.kind === 'refund'
													? 'billing:documents.credit_note'
													: 'billing:documents.receipt'
											)}
										</span>
										<ButtonLink
											className='h-auto p-0'
											params={{ id: receipt.id }}
											size='sm'
											to='/billing/receipts/$id'
											variant='link'
										>
											{receipt.receiptRef}
										</ButtonLink>
									</div>
								))}
							</div>
						</DetailSection>
					)}
				</div>
			</div>
		</main>
	)
}

function FrozenNote(props: { order: BillingOrder }) {
	const { t } = useTranslation()
	const { order } = props
	if (order.status !== 'refunded' && order.status !== 'disputed') {
		return null
	}
	return (
		<div className='rounded-lg border border-destructive/50 bg-destructive/10 p-4'>
			<p className='text-sm'>
				{order.status === 'refunded'
					? t('billing:orders.detail.refunded')
					: t('billing:orders.detail.disputed')}
			</p>
		</div>
	)
}
