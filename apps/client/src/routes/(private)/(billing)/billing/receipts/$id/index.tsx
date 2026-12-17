import { Badge } from '@repo/ui/badge'
import { DetailField } from '@repo/ui/components/detail-field'
import { DetailFields } from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Calendar, Mail, Receipt } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import {
	SummaryRow,
	SummaryRows
} from '@/modules/billing/components/summary-rows'
import { formatGross } from '@/modules/billing/lib/money'
import {
	RECEIPT_DELIVERY_LABEL,
	RECEIPT_DELIVERY_VARIANT,
	RECEIPT_KIND_LABEL,
	RECEIPT_KIND_VARIANT
} from '@/modules/billing/lib/status-variant'
import {
	orderQueryOptions,
	receiptQueryOptions
} from '@/modules/billing/query/query-options'

export const Route = createFileRoute(
	'/(private)/(billing)/billing/receipts/$id/'
)({
	// The receipt is header-only by contract: its line items live on the ORDER
	// it documents, so the loader chains the two list-by-ids reads (there are
	// no get-one endpoints).
	loader: async ({ context, params }) => {
		const receipt = await context.queryClient.ensureQueryData(
			receiptQueryOptions(params.id)
		)
		if (receipt) {
			await context.queryClient.ensureQueryData(
				orderQueryOptions(receipt.orderId)
			)
		}
	},
	component: ReceiptDetailPage
})

// Page owns its own flow: suspense on the receipt, then the backing order as a
// dependent read (its lines are the snapshot frozen at checkout — descriptions
// never change when the catalog does).
function ReceiptDetailPage() {
	const { id } = Route.useParams()
	const { t } = useTranslation()
	const receiptQuery = useSuspenseQuery(receiptQueryOptions(id))
	const receipt = receiptQuery.data
	const orderQuery = useQuery(orderQueryOptions(receipt?.orderId ?? null))
	const order = orderQuery.data ?? null

	if (!receipt) {
		return (
			<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
				<p className='mx-auto w-full max-w-3xl text-muted-foreground'>
					{t('billing:receipts.detail.not_found')}
				</p>
			</main>
		)
	}

	return (
		<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
			<div className='mx-auto flex w-full max-w-3xl flex-col gap-6'>
				<div className='flex flex-wrap items-center justify-between gap-3'>
					<div className='flex items-center gap-3'>
						<h1 className='font-semibold text-2xl'>
							{t('billing:receipts.detail.title', {
								ref: receipt.receiptRef
							})}
						</h1>
						<Badge variant={RECEIPT_KIND_VARIANT[receipt.kind]}>
							{t(RECEIPT_KIND_LABEL[receipt.kind])}
						</Badge>
					</div>
					<p className='text-muted-foreground text-sm'>
						{t('billing:receipts.detail.issued_at_label')}{' '}
						{new Date(receipt.issuedAt).toLocaleDateString()}
					</p>
				</div>

				<div className='flex flex-col gap-8'>
					{/* Receipt-style money breakdown: subtotal → coupon (only when
					    the backing order names one) → tax → total. */}
					<DetailSection
						icon={Receipt}
						title={t('billing:receipts.detail.summary')}
					>
						<SummaryRows>
							<SummaryRow
								label={t('billing:receipts.detail.subtotal')}
								value={formatGross(
									receipt.subtotalMinor,
									receipt.currency
								)}
							/>
							{receipt.discountMinor > 0 && (
								<SummaryRow
									label={
										order?.couponCode
											? t(
													'billing:receipts.detail.coupon',
													{ code: order.couponCode }
												)
											: t(
													'billing:receipts.detail.discount'
												)
									}
									value={`−${formatGross(receipt.discountMinor, receipt.currency)}`}
								/>
							)}
							<SummaryRow
								label={t('billing:receipts.detail.tax')}
								value={formatGross(
									receipt.taxMinor,
									receipt.currency
								)}
							/>
							<SummaryRow
								emphasis
								label={t('billing:receipts.detail.total')}
								value={formatGross(
									receipt.totalMinor,
									receipt.currency
								)}
							/>
						</SummaryRows>
					</DetailSection>

					{/* Line items from the backing order — the frozen purchase
					    snapshot the receipt documents. */}
					{order && order.lines.length > 0 && (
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

					{/* Delivery status */}
					<DetailSection
						icon={Mail}
						title={t('billing:receipts.detail.delivery_section')}
					>
						<DetailFields columns={2}>
							<DetailField
								label={t('billing:receipts.detail.delivery')}
								value={
									<Badge
										variant={
											RECEIPT_DELIVERY_VARIANT[
												receipt.deliveryStatus
											]
										}
									>
										{t(
											RECEIPT_DELIVERY_LABEL[
												receipt.deliveryStatus
											]
										)}
									</Badge>
								}
							/>
						</DetailFields>
					</DetailSection>
				</div>
			</div>
		</main>
	)
}
