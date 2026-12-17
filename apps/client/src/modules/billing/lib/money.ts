import { formatMinor } from '@repo/ui/money'

/** Gross (VAT-inclusive) amount — the buyer-facing total from preview-quote/order. */
export function formatGross(
	amountMinor: number,
	currency: string,
	locale?: string
) {
	return formatMinor(amountMinor, currency, locale)
}

/**
 * NET (VAT-exclusive) catalog amount. Never render this as a final price on its
 * own — always pair it with a "+ VAT" affordance at the call site. The gross
 * truth lives only in preview-quote.
 */
export function formatNet(
	amountMinor: number,
	currency: string,
	locale?: string
) {
	return formatMinor(amountMinor, currency, locale)
}
