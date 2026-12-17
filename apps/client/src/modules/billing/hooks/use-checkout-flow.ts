import {
	type BillingCreateOneOffCheckoutData,
	type BillingCreateOneOffCheckoutResponse,
	billingCreateOneOffCheckout
} from '@repo/sdk/gen'
import { formatError, getErrorCode } from '@repo/ui/utils'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { retryOnRateLimit } from '@/modules/billing/lib/backoff'
import { redirectToHostedPage } from '@/modules/billing/lib/hosted-redirect'
import {
	clearIdempotencyKey,
	getOrCreateIdempotencyKey,
	hashPayload
} from '@/modules/billing/lib/idempotency-key'

/** The buyer's basket + fiscal choices — amounts are never sent, only choices. */
type CheckoutInput = BillingCreateOneOffCheckoutData['body']['data']

/**
 * The invariant one-off checkout orchestration (the screen that collects the
 * basket is per-project). It derives a payload-bound idempotency key (so a retry
 * replays instead of double-charging), creates the checkout behind the 429
 * backoff, then either redirects to the hosted page or — when a coupon settled
 * the order to zero — is left for the caller to show the direct success
 * (`order.status` is already `paid`, `session.url` is null). The return page
 * recovers the order from the `order_id` Stripe puts in the return URL, so no
 * client-side correlation is stashed here. Errors surface as a translated toast.
 *
 * Key lifecycle lives here: the key only covers the lost-response window, so
 * ANY received response retires it. Browser-back + resubmit of the same basket
 * is still safe with a fresh key — the BE resumes the live hosted session via
 * its intent signature — while a deliberate re-purchase after payment mints a
 * fresh order instead of dead-ending on `billing_checkout_already_paid`.
 */
export function useCheckoutFlow(options?: {
	onNoRedirect?: (result: BillingCreateOneOffCheckoutResponse['data']) => void
}) {
	return useMutation({
		mutationFn: (input: CheckoutInput) => {
			const idempotencyKey = getOrCreateIdempotencyKey(hashPayload(input))
			return retryOnRateLimit(() =>
				billingCreateOneOffCheckout({
					body: { data: input, idempotencyKey }
				}).then((response) => response.data)
			)
		},
		onSuccess: (result, input) => {
			clearIdempotencyKey(hashPayload(input))
			// A non-null session url means redirect to the hosted page; a null url
			// is an on-session outcome (coupon-settled success, requires_action,
			// declined) the caller owns via `onNoRedirect`. Both branches run at
			// the useMutation level so they survive an unmount mid-charge — a
			// per-call `mutate` callback would be dropped, leaving a charged buyer
			// unrouted with a stale cache.
			if (result.session.url) {
				redirectToHostedPage(result.session.url)
				return
			}
			options?.onNoRedirect?.(result)
		},
		onError: (error, input) => {
			// A stale stored key replaying a finished checkout is unrecoverable
			// by design (BE rejects until the key row expires) — drop it so the
			// next submit starts a fresh checkout instead of looping the error.
			const code = getErrorCode(error)
			if (
				code === 'billing_checkout_expired' ||
				code === 'billing_checkout_already_paid'
			) {
				clearIdempotencyKey(hashPayload(input))
			}
			toast.error(formatError(error))
		}
	})
}
