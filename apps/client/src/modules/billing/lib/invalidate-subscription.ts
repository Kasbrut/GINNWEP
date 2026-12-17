import type { QueryClient } from '@tanstack/react-query'
import { makeQueryKeys } from '@/query/query-keys'

/**
 * Every subscription mutation (cancel / resume / plan change / accept renewal)
 * invalidates the same slice: the one subscription, the list, and the billing
 * root — entitlement (the access truth) lives under it and a plan change flips
 * it. Shared by the detail page's inline mutations and the change-plan dialog.
 */
export function invalidateSubscription(
	queryClient: QueryClient,
	subscriptionId: string
) {
	queryClient.invalidateQueries({
		queryKey: makeQueryKeys.billing.subscription(subscriptionId)
	})
	queryClient.invalidateQueries({
		queryKey: makeQueryKeys.billing.subscriptions()
	})
	queryClient.invalidateQueries({ queryKey: makeQueryKeys.billing.all() })
}
