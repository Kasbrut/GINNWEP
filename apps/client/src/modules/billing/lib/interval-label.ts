import type { BillingSubscription } from '@repo/sdk/gen'
import { type TKey, translateKey } from '@/lib/i18n'

// Interval unit → singular / plural label key. `satisfies` keeps it exhaustive
// over the unit union and validates every key at compile time.
const INTERVAL_LABEL = {
	day: {
		one: 'billing:catalog.interval.day',
		other: 'billing:catalog.interval.n_day'
	},
	week: {
		one: 'billing:catalog.interval.week',
		other: 'billing:catalog.interval.n_week'
	},
	month: {
		one: 'billing:catalog.interval.month',
		other: 'billing:catalog.interval.n_month'
	},
	year: {
		one: 'billing:catalog.interval.year',
		other: 'billing:catalog.interval.n_year'
	}
} as const satisfies Record<
	BillingSubscription['intervalUnit'],
	{ one: TKey; other: TKey }
>

/** Translated interval chunk ("month", "3 months") shared by plan cards and subscription cadence. */
export function formatIntervalLabel(
	unit: BillingSubscription['intervalUnit'],
	count: number
) {
	const label = INTERVAL_LABEL[unit]
	return count === 1
		? translateKey(label.one)
		: translateKey(label.other, { count })
}
