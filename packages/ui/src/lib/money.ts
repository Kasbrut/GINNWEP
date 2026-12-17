/**
 * Format an integer minor-units amount as a localized currency string.
 * The per-currency exponent (EUR→2, JPY→0, …) is derived from Intl, so the
 * single minor→major division is the only arithmetic and runs once, at format
 * time, on a bounded integer. Never do money math in float elsewhere.
 */
export function formatMinor(
	amountMinor: number,
	currency: string,
	locale = 'it-IT'
) {
	const formatter = new Intl.NumberFormat(locale, {
		style: 'currency',
		currency
	})
	const fractionDigits =
		formatter.resolvedOptions().maximumFractionDigits ?? 2
	return formatter.format(amountMinor / 10 ** fractionDigits)
}
