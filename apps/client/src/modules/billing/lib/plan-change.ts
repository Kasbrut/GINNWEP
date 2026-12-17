import type { BillingSubscription } from '@repo/sdk/gen'

/**
 * FE mirror of the BE `isPlanChangeAllowed` guard
 * (`billing-subscription.service.ts`): an upgrade/downgrade is only accepted on
 * a clean, live, auto-renewing subscription. The BE also rejects
 * dunning / unpaid / frozen-origin-grant states, but those only arise once a
 * renewal charge has failed — the status is then `failed` or `skipped`, never
 * `scheduled` — so `scheduled` + `autoRenew` captures every FE-observable case.
 * A frozen origin grant is invisible here and stays gated by the BE (409
 * `billing_plan_change_state_invalid`, surfaced as a toast).
 */
export function canChangePlan(sub: BillingSubscription) {
	return sub.status === 'scheduled' && sub.autoRenew === true
}
