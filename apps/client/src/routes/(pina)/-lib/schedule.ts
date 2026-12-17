import {
	addDays,
	addHours,
	differenceInMinutes,
	format,
	parseISO,
	startOfDay
} from 'date-fns'
import i18n from '@/lib/i18n'
import {
	type DoseEntry,
	isSettled,
	type SettledEntry
} from '@/routes/(pina)/-stores/dose-store'
import type { Medicine } from '@/routes/(pina)/-stores/medicine-store'

/** Fewest days of stock left before the medicine gets flagged. */
export const LOW_STOCK_DAYS = 3

/** "20min", "1h", "1h 30min", in the current language. */
export function formatDuration(totalMinutes: number) {
	const hours = Math.floor(totalMinutes / 60)
	const minutes = totalMinutes % 60

	if (hours === 0) {
		return i18n.t('pina:duration.minutes', { count: minutes })
	}

	const hoursText = i18n.t('pina:duration.hours', { count: hours })

	return minutes === 0
		? hoursText
		: `${hoursText} ${i18n.t('pina:duration.minutes', { count: minutes })}`
}

function isActiveOn(medicine: Medicine, day: Date) {
	const start = startOfDay(parseISO(medicine.startsOn))

	if (day < start) {
		return false
	}

	return (
		medicine.duration.type === 'ongoing' ||
		day < addDays(start, medicine.duration.days)
	)
}

/** The planned moments of one day, as `yyyy-MM-ddTHH:mm`. As-needed medicines have none. */
function plannedMoments(medicine: Medicine, day: Date) {
	if (!isActiveOn(medicine, day)) {
		return []
	}

	const { frequency } = medicine

	if (frequency.type === 'fixed') {
		const dayKey = format(day, 'yyyy-MM-dd')

		return frequency.times.map(({ time }) => `${dayKey}T${time}`)
	}

	if (frequency.type === 'interval') {
		const first = parseISO(`${medicine.startsOn}T${frequency.firstTime}`)
		const end = addDays(day, 1)
		const moments: string[] = []
		// Skip straight to the first dose that can fall on this day.
		let step = Math.max(
			0,
			Math.floor(differenceInMinutes(day, first) / (frequency.hours * 60))
		)

		for (
			let moment = addHours(first, step * frequency.hours);
			moment < end;
			moment = addHours(first, ++step * frequency.hours)
		) {
			if (moment >= day) {
				moments.push(format(moment, "yyyy-MM-dd'T'HH:mm"))
			}
		}

		return moments
	}

	return []
}

/** The planned doses of today, in time order, each matched to what was logged for it. */
export function buildSlots(
	medicines: readonly Medicine[],
	entries: readonly DoseEntry[],
	now: Date
) {
	return medicines
		.flatMap((medicine) =>
			plannedMoments(medicine, startOfDay(now)).map((dueAt) => ({
				key: `${medicine.id}@${dueAt}`,
				medicine,
				dueAt,
				time: dueAt.slice(11),
				entry: entries.find(
					(entry): entry is SettledEntry =>
						isSettled(entry) &&
						entry.medicineId === medicine.id &&
						entry.dueAt === dueAt
				),
				// Minutes the dose is past due; negative while it is still ahead.
				lateBy: differenceInMinutes(now, parseISO(dueAt))
			}))
		)
		.sort((a, b) => a.dueAt.localeCompare(b.dueAt))
}

export type Slot = ReturnType<typeof buildSlots>[number]

/** Whole days the stock lasts at the planned pace; `null` for as-needed medicines. */
export function daysOfStockLeft(medicine: Medicine) {
	const { frequency, dose, stock } = medicine

	if (frequency.type === 'as_needed') {
		return null
	}

	const perDay =
		frequency.type === 'fixed'
			? dose * frequency.times.length
			: (dose * 24) / frequency.hours

	return Math.floor(stock / perDay)
}

/** Fewest hours allowed between two doses: half the planned spacing. */
export function minGapHours(medicine: Medicine) {
	const { frequency } = medicine

	if (frequency.type === 'fixed') {
		return 12 / frequency.times.length
	}

	return frequency.type === 'interval' ? frequency.hours / 2 : 4
}

/** The latest dose of this medicine given within its minimum gap of `at`. */
export function findRecentDose(
	entries: readonly DoseEntry[],
	medicineId: string,
	gapHours: number,
	at: string
) {
	return entries
		.filter(
			(entry): entry is SettledEntry =>
				entry.medicineId === medicineId &&
				entry.status === 'given' &&
				Math.abs(differenceInMinutes(at, entry.at)) < gapHours * 60
		)
		.sort((a, b) => b.at.localeCompare(a.at))[0]
}
