import type { BillingOrder, BillingReceipt } from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { ButtonLink } from '@repo/ui/components/button-link'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@repo/ui/empty'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '@repo/ui/table'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ReceiptTextIcon } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { formatGross } from '@/modules/billing/lib/money'
import {
	ORDER_STATUS_LABEL,
	ORDER_STATUS_VARIANT,
	RECEIPT_KIND_LABEL,
	RECEIPT_KIND_VARIANT
} from '@/modules/billing/lib/status-variant'
import {
	ordersQueryOptions,
	receiptsQueryOptions
} from '@/modules/billing/query/query-options'

export const Route = createFileRoute('/(private)/(billing)/billing/history/')({
	loader: ({ context }) =>
		Promise.all([
			context.queryClient.ensureQueryData(ordersQueryOptions()),
			context.queryClient.ensureQueryData(receiptsQueryOptions())
		]),
	component: HistoryPage
})

// One "Billing history" surface the way famous SaaS self-service portals ship it
// (Stripe, GitHub, Vercel): a single chronological list keyed on the order (the
// payment event), with the fiscal document (receipt / credit note) as a per-row
// action — not the two parallel Orders/Receipts tables we used to show, which
// leaked the BE's order-vs-receipt data split into the UI. The loader warms both
// queries; the page joins receipts onto their order and renders one table.
function HistoryPage() {
	const { t } = useTranslation()
	const orders = useSuspenseQuery(ordersQueryOptions()).data
	const receipts = useSuspenseQuery(receiptsQueryOptions()).data

	// A refund issues its own `refund` receipt on top of the order's `payment`
	// one, so an order can carry several documents — index them by order. A
	// receipt with no `orderId` (legacy/rare) becomes its own row so no document
	// is unreachable.
	const receiptsByOrder = new Map<string, BillingReceipt[]>()
	const orphanReceipts: BillingReceipt[] = []
	for (const receipt of receipts) {
		if (receipt.orderId) {
			const documents = receiptsByOrder.get(receipt.orderId)
			if (documents) {
				documents.push(receipt)
			} else {
				receiptsByOrder.set(receipt.orderId, [receipt])
			}
		} else {
			orphanReceipts.push(receipt)
		}
	}

	// One time-sorted feed: orders by their placed date, orphan receipts by their
	// issue date, newest first.
	const rows = [
		...orders.map((order) => ({
			date: order.createdAt,
			order,
			receipt: null
		})),
		...orphanReceipts.map((receipt) => ({
			date: receipt.issuedAt,
			order: null,
			receipt
		}))
	].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

	return (
		<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
			<div className='mx-auto flex w-full max-w-3xl flex-col gap-6'>
				<h1 className='font-semibold text-3xl tracking-tight'>
					{t('billing:history.title')}
				</h1>

				{rows.length === 0 ? (
					<Empty>
						<EmptyHeader>
							<EmptyMedia variant='icon'>
								<ReceiptTextIcon />
							</EmptyMedia>
							<EmptyTitle>
								{t('billing:history.empty')}
							</EmptyTitle>
						</EmptyHeader>
					</Empty>
				) : (
					<div className='rounded-lg border border-border'>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>
										{t('billing:history.date')}
									</TableHead>
									<TableHead>
										{t('billing:history.description')}
									</TableHead>
									<TableHead className='text-right'>
										{t('billing:history.total')}
									</TableHead>
									<TableHead>
										{t('billing:history.status')}
									</TableHead>
									<TableHead>
										{t('billing:documents.title')}
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{rows.map((row) =>
									row.order ? (
										<OrderRow
											documents={receiptsByOrder.get(
												row.order.id
											)}
											key={row.order.id}
											order={row.order}
										/>
									) : (
										<OrphanReceiptRow
											key={row.receipt.id}
											receipt={row.receipt}
										/>
									)
								)}
							</TableBody>
						</Table>
					</div>
				)}
			</div>
		</main>
	)
}

function OrderRow(props: {
	order: BillingOrder
	documents: BillingReceipt[] | undefined
}) {
	const { t } = useTranslation()
	const { order, documents } = props
	// The frozen line label is the human "what was bought"; the raw orderRef sits
	// under it. `+N` flags the extra lines the row does not spell out.
	const firstLine = order.lines[0]
	const extraLines = order.lines.length - 1

	return (
		<TableRow>
			<TableCell className='whitespace-nowrap text-muted-foreground tabular-nums'>
				{new Date(order.createdAt).toLocaleDateString()}
			</TableCell>
			<TableCell className='max-w-56'>
				<Link
					className='block truncate font-medium hover:underline'
					params={{ id: order.id }}
					to='/billing/orders/$id'
				>
					{firstLine ? firstLine.description : order.orderRef}
					{extraLines > 0 && (
						<span className='text-muted-foreground'>
							{' '}
							+{extraLines}
						</span>
					)}
				</Link>
				{firstLine && (
					<span
						className='block truncate font-mono text-muted-foreground text-xs'
						title={order.orderRef}
					>
						{order.orderRef}
					</span>
				)}
			</TableCell>
			<TableCell className='text-right font-medium tabular-nums'>
				{formatGross(order.totalMinor, order.currency)}
			</TableCell>
			<TableCell>
				<Badge variant={ORDER_STATUS_VARIANT[order.status]}>
					{t(ORDER_STATUS_LABEL[order.status])}
				</Badge>
			</TableCell>
			<TableCell>
				<DocumentLinks documents={documents} />
			</TableCell>
		</TableRow>
	)
}

function OrphanReceiptRow(props: { receipt: BillingReceipt }) {
	const { t } = useTranslation()
	const { receipt } = props

	return (
		<TableRow>
			<TableCell className='whitespace-nowrap text-muted-foreground tabular-nums'>
				{new Date(receipt.issuedAt).toLocaleDateString()}
			</TableCell>
			<TableCell className='max-w-56'>
				<span className='block truncate font-medium'>
					{t(documentLabelKey(receipt))}
				</span>
				<span
					className='block truncate font-mono text-muted-foreground text-xs'
					title={receipt.receiptRef}
				>
					{receipt.receiptRef}
				</span>
			</TableCell>
			<TableCell className='text-right font-medium tabular-nums'>
				{formatGross(receipt.totalMinor, receipt.currency)}
			</TableCell>
			<TableCell>
				<Badge variant={RECEIPT_KIND_VARIANT[receipt.kind]}>
					{t(RECEIPT_KIND_LABEL[receipt.kind])}
				</Badge>
			</TableCell>
			<TableCell>
				<DocumentLinks documents={[receipt]} />
			</TableCell>
		</TableRow>
	)
}

function DocumentLinks(props: { documents: BillingReceipt[] | undefined }) {
	const { t } = useTranslation()
	const { documents } = props
	if (!documents || documents.length === 0) {
		return <span className='text-muted-foreground'>—</span>
	}
	return (
		<div className='flex flex-wrap gap-x-3 gap-y-1'>
			{documents.map((receipt) => (
				<ButtonLink
					className='h-auto p-0'
					key={receipt.id}
					params={{ id: receipt.id }}
					size='sm'
					to='/billing/receipts/$id'
					variant='link'
				>
					{t(documentLabelKey(receipt))}
				</ButtonLink>
			))}
		</div>
	)
}

// A `payment` receipt reads as a "Receipt", a `refund` one as a "Credit note" —
// the document names buyers expect, distinct from the `kind` badge label.
const documentLabelKey = (receipt: BillingReceipt) =>
	receipt.kind === 'refund'
		? ('billing:documents.credit_note' as const)
		: ('billing:documents.receipt' as const)
