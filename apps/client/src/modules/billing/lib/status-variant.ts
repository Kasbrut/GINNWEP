import type {
	BillingOrder,
	BillingPaymentMethod,
	BillingReceipt,
	BillingSubscription,
	EntitlementResolution
} from '@repo/sdk/gen'
import type { Badge } from '@repo/ui/badge'
import type { ComponentProps } from 'react'
import type { TKey } from '@/lib/i18n'

// Two maps per BE status union: one to a Badge variant, one to a translation
// key. Both are `as const satisfies Record<union, …>` so they stay EXHAUSTIVE —
// add a status on the BE and the next SDK bump makes these fail to compile until
// handled (no silent fallback badge, no runtime-built `…${status}` key that
// fails silently if a key moves). Pages call `t(LABEL[value])` +
// `variant={VARIANT[value]}`; the record lives here because each is shared
// across a list page and its detail page.
type BadgeVariant = NonNullable<ComponentProps<typeof Badge>['variant']>

export const ORDER_STATUS_VARIANT = {
	paid: 'secondary',
	pending: 'outline',
	refunded: 'destructive',
	disputed: 'destructive',
	canceled: 'outline',
	expired: 'outline'
} as const satisfies Record<BillingOrder['status'], BadgeVariant>

export const ORDER_STATUS_LABEL = {
	paid: 'billing:orders.status.paid',
	pending: 'billing:orders.status.pending',
	refunded: 'billing:orders.status.refunded',
	disputed: 'billing:orders.status.disputed',
	canceled: 'billing:orders.status.canceled',
	expired: 'billing:orders.status.expired'
} as const satisfies Record<BillingOrder['status'], TKey>

export const SUBSCRIPTION_STATUS_VARIANT = {
	scheduled: 'secondary',
	succeeded: 'secondary',
	processing: 'outline',
	failed: 'destructive',
	canceled: 'outline',
	skipped: 'outline'
} as const satisfies Record<BillingSubscription['status'], BadgeVariant>

export const SUBSCRIPTION_STATUS_LABEL = {
	scheduled: 'billing:subscriptions.status.scheduled',
	succeeded: 'billing:subscriptions.status.succeeded',
	processing: 'billing:subscriptions.status.processing',
	failed: 'billing:subscriptions.status.failed',
	canceled: 'billing:subscriptions.status.canceled',
	skipped: 'billing:subscriptions.status.skipped'
} as const satisfies Record<BillingSubscription['status'], TKey>

export const PAYMENT_METHOD_STATUS_VARIANT = {
	active: 'secondary',
	expired: 'destructive',
	suspended: 'destructive',
	detached: 'outline',
	redacted: 'outline'
} as const satisfies Record<BillingPaymentMethod['status'], BadgeVariant>

export const PAYMENT_METHOD_STATUS_LABEL = {
	active: 'billing:payment_methods.status.active',
	expired: 'billing:payment_methods.status.expired',
	suspended: 'billing:payment_methods.status.suspended',
	detached: 'billing:payment_methods.status.detached',
	redacted: 'billing:payment_methods.status.redacted'
} as const satisfies Record<BillingPaymentMethod['status'], TKey>

export const RECEIPT_KIND_VARIANT = {
	payment: 'default',
	refund: 'secondary'
} as const satisfies Record<BillingReceipt['kind'], BadgeVariant>

export const RECEIPT_KIND_LABEL = {
	payment: 'billing:receipts.kind.payment',
	refund: 'billing:receipts.kind.refund'
} as const satisfies Record<BillingReceipt['kind'], TKey>

export const RECEIPT_DELIVERY_VARIANT = {
	sent: 'secondary',
	queued: 'outline',
	failed: 'destructive',
	not_sent: 'outline'
} as const satisfies Record<BillingReceipt['deliveryStatus'], BadgeVariant>

export const RECEIPT_DELIVERY_LABEL = {
	sent: 'billing:receipts.delivery_status.sent',
	queued: 'billing:receipts.delivery_status.queued',
	failed: 'billing:receipts.delivery_status.failed',
	not_sent: 'billing:receipts.delivery_status.not_sent'
} as const satisfies Record<BillingReceipt['deliveryStatus'], TKey>

export const ENTITLEMENT_STATE_VARIANT = {
	ACTIVE: 'secondary',
	FINALIZING: 'outline',
	PAST_DUE: 'destructive',
	CANCELED: 'outline',
	NONE: 'outline'
} as const satisfies Record<EntitlementResolution['state'], BadgeVariant>

export const ENTITLEMENT_STATE_LABEL = {
	ACTIVE: 'billing:features.state.active',
	FINALIZING: 'billing:features.state.finalizing',
	PAST_DUE: 'billing:features.state.past_due',
	CANCELED: 'billing:features.state.canceled',
	NONE: 'billing:features.state.none'
} as const satisfies Record<EntitlementResolution['state'], TKey>
