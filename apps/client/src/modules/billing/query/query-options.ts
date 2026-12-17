import type {
	BillingListArticlesData,
	BillingListPlansData,
	PreviewQuoteTaxContext
} from '@repo/sdk/gen'
import {
	billingGetEntitlement,
	billingGetFiscalProfile,
	billingGetSubscription,
	billingListArticles,
	billingListOrders,
	billingListPaymentMethods,
	billingListPlans,
	billingListReceipts,
	billingPreviewFiscalProfile,
	billingPreviewPlanDowngrade,
	billingPreviewPlanUpgrade,
	billingPreviewQuote
} from '@repo/sdk/gen'
import { queryOptions } from '@tanstack/react-query'
import { makeQueryKeys } from '@/query/query-keys'

/**
 * The single source of truth for buyer access. Pass `featureKeys` to gate
 * specific features (the response returns one resolution per key, in order, with
 * explicit NONE). Omit it for the "My features" view (only held/in-flight grants).
 * While any resolution is FINALIZING the query short-polls so the
 * FINALIZING→ACTIVE flip is observed; otherwise it does not poll.
 */
export function entitlementQueryOptions(featureKeys?: string[]) {
	return queryOptions({
		queryKey: makeQueryKeys.billing.entitlement(featureKeys),
		queryFn: async ({ signal }) => {
			const response = await billingGetEntitlement({
				body: featureKeys ? { filters: { featureKeys } } : {},
				signal
			})
			return response.data
		},
		refetchInterval: (query) =>
			query.state.data?.some(
				(resolution) => resolution.state === 'FINALIZING'
			)
				? 3000
				: false
	})
}

/** One-off catalog articles. Browsing needs only sign-in. */
export function articlesQueryOptions(
	filters?: BillingListArticlesData['body']['filters']
) {
	return queryOptions({
		queryKey: makeQueryKeys.billing.articles(filters),
		queryFn: async ({ signal }) => {
			const response = await billingListArticles({
				body: filters ? { filters } : {},
				signal
			})
			return response.data
		}
	})
}

/** Recurring plan catalog (articles with `recurring` prices). */
export function plansQueryOptions(
	filters?: BillingListPlansData['body']['filters']
) {
	return queryOptions({
		queryKey: makeQueryKeys.billing.plans(filters),
		queryFn: async ({ signal }) => {
			const response = await billingListPlans({
				body: filters ? { filters } : {},
				signal
			})
			return response.data
		}
	})
}

/** The buyer's subscriptions, newest first. Access is still read from get-entitlement. */
export function subscriptionsQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.billing.subscriptions(),
		queryFn: async ({ signal }) => {
			const response = await billingGetSubscription({ body: {}, signal })
			return response.data
		}
	})
}

/** One subscription by ULID — get-subscription filtered to one id; null when gone. */
export function subscriptionQueryOptions(subscriptionId: string) {
	return queryOptions({
		queryKey: makeQueryKeys.billing.subscription(subscriptionId),
		queryFn: async ({ signal }) => {
			const response = await billingGetSubscription({
				body: { filters: { ids: [subscriptionId] } },
				signal
			})
			return response.data[0] ?? null
		}
	})
}

/** The buyer's saved payment methods. */
export function paymentMethodsQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.billing.paymentMethods(),
		queryFn: async ({ signal }) => {
			const response = await billingListPaymentMethods({
				body: {},
				signal
			})
			return response.data
		}
	})
}

/** The buyer's orders, newest first. */
export function ordersQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.billing.orders(),
		queryFn: async ({ signal }) => {
			const response = await billingListOrders({ body: {}, signal })
			return response.data
		}
	})
}

/**
 * One order by ULID — there is no get-order endpoint; `list-orders.filters.ids`
 * with one id IS how you read one order. While `status` is `pending` the query
 * short-polls (a redirect is never proof of payment: the BE confirms with the
 * provider out of band); every other status is terminal and stops it. The
 * return page reads the ULID straight from the `order_id` return-URL param.
 */
export function orderQueryOptions(orderId: string | null) {
	return queryOptions({
		queryKey: makeQueryKeys.billing.order(orderId ?? ''),
		enabled: orderId !== null,
		queryFn: async ({ signal }) => {
			if (orderId === null) {
				return null
			}
			const response = await billingListOrders({
				body: { filters: { ids: [orderId] } },
				signal
			})
			return response.data[0] ?? null
		},
		refetchInterval: (query) =>
			query.state.data?.status === 'pending' ? 3000 : false
	})
}

/** The buyer's receipts, newest first. */
export function receiptsQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.billing.receipts(),
		queryFn: async ({ signal }) => {
			const response = await billingListReceipts({ body: {}, signal })
			return response.data
		}
	})
}

/** One receipt by ULID — list-receipts filtered to one id; null when gone. */
export function receiptQueryOptions(receiptId: string) {
	return queryOptions({
		queryKey: makeQueryKeys.billing.receipt(receiptId),
		queryFn: async ({ signal }) => {
			const response = await billingListReceipts({
				body: { filters: { ids: [receiptId] } },
				signal
			})
			return response.data[0] ?? null
		}
	})
}

/**
 * The buyer's saved fiscal profile, used to prefill the checkout. A first-time
 * buyer has no profile until they reach a checkout — the BE returns a not-found
 * error, which we translate to `null` (no prefill, not a failure).
 */
export function fiscalProfileQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.billing.fiscalProfile(),
		queryFn: async ({ signal }) => {
			const response = await billingGetFiscalProfile({
				body: {},
				signal,
				throwOnError: false
			})
			return response?.data ?? null
		}
	})
}

/**
 * Live VAT-inclusive quote for a single basket line. The caller debounces
 * `input` (see `useDebouncedValue`) and passes `null` until a `priceCode` plus a
 * complete `taxContext` are present. A rejected coupon surfaces as the query
 * error — the checkout maps a `billing_coupon_*` code to a coupon field error.
 */
export function previewQuoteQueryOptions(
	input: {
		priceCode: string
		quantity: number
		taxContext: PreviewQuoteTaxContext
		couponCode?: string
	} | null
) {
	return queryOptions({
		queryKey: makeQueryKeys.billing.previewQuote(
			input
				? {
						priceCode: input.priceCode,
						quantity: input.quantity,
						customerType: input.taxContext.customerType,
						country: input.taxContext.country,
						vatId: input.taxContext.vatId,
						couponCode: input.couponCode
					}
				: null
		),
		enabled: input !== null,
		// A quote rejection (bad coupon, unsupported country) is deterministic —
		// retrying only delays the field feedback. Any input change refetches the
		// preview anyway, so the default transient-error retry buys nothing here.
		retry: false,
		queryFn: async ({ signal }) => {
			if (input === null) {
				return null
			}
			const response = await billingPreviewQuote({
				body: {
					lines: [
						{ priceCode: input.priceCode, quantity: input.quantity }
					],
					taxContext: input.taxContext,
					...(input.couponCode
						? { couponCode: input.couponCode }
						: {})
				},
				signal
			})
			return response.data
		}
	})
}

/**
 * Write-free endpoint that returns the recomputed tax treatment and per-active-
 * subscription new recurring total under the PROPOSED fiscal profile. The caller
 * debounces `input` (see `useDebouncedValue`) and passes `null` to disable the
 * query when no preview is needed (e.g. proposed values match the saved profile).
 */
export function previewFiscalProfileQueryOptions(
	input: {
		customerType?: 'individual' | 'business'
		country?: string
		vatId?: string
	} | null
) {
	return queryOptions({
		queryKey: makeQueryKeys.billing.previewFiscalProfile(input),
		enabled: input !== null,
		queryFn: async ({ signal }) => {
			if (input === null) {
				return null
			}
			const response = await billingPreviewFiscalProfile({
				body: {
					...(input.customerType
						? { customerType: input.customerType }
						: {}),
					...(input.country ? { country: input.country } : {}),
					...(input.vatId ? { vatId: input.vatId } : {})
				},
				signal
			})
			return response.data
		}
	})
}

/** Preview a plan upgrade: shows dueTodayTotalMinor and newRecurringTotalMinor. */
export function previewPlanUpgradeQueryOptions(
	subscriptionId: string,
	targetPriceCode: string | null
) {
	return queryOptions({
		queryKey: makeQueryKeys.billing.previewUpgrade(
			subscriptionId,
			targetPriceCode
		),
		enabled: Boolean(targetPriceCode),
		queryFn: async ({ signal }) => {
			const response = await billingPreviewPlanUpgrade({
				body: {
					subscriptionId,
					targetPriceCode: targetPriceCode ?? ''
				},
				signal
			})
			return response.data
		}
	})
}

/** Preview a plan downgrade: shows applyAt and newRecurringTotalMinor. */
export function previewPlanDowngradeQueryOptions(
	subscriptionId: string,
	targetPriceCode: string | null
) {
	return queryOptions({
		queryKey: makeQueryKeys.billing.previewDowngrade(
			subscriptionId,
			targetPriceCode
		),
		enabled: Boolean(targetPriceCode),
		queryFn: async ({ signal }) => {
			const response = await billingPreviewPlanDowngrade({
				body: {
					subscriptionId,
					targetPriceCode: targetPriceCode ?? ''
				},
				signal
			})
			return response.data
		}
	})
}
