import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GrandchildId } from '@/routes/(pina)/-lib/grandchildren'
import { postDoseEvent } from '@/routes/(pina)/-stores/chat-store'
import {
	type Medicine,
	useMedicineStore
} from '@/routes/(pina)/-stores/medicine-store'

/**
 * One line of the log. It copies name, look and dose so the history survives
 * later changes to the plan. Dates are local `yyyy-MM-ddTHH:mm` strings;
 * `dueAt` is null for as-needed medicines.
 */
type EntryBase = Pick<Medicine, 'dose' | 'look' | 'name'> & {
	id: string
	medicineId: string
	at: string
	dueAt: string | null
}

/** A dose someone answered for: given or skipped. */
export type SettledEntry = EntryBase & {
	status: 'given' | 'skipped'
	grandchildId: GrandchildId
	/** Why it was skipped, when someone said. */
	note?: string
}

export type DoseEntry = SettledEntry | (EntryBase & { status: 'missed' })

export function isSettled(entry: DoseEntry): entry is SettledEntry {
	return entry.status !== 'missed'
}

interface DoseState {
	entries: DoseEntry[]
}

const CANNABIS = {
	medicineId: 'cannabis',
	look: 'cannabis',
	name: 'Cannabis',
	dose: 1
} as const
const XANAX = {
	medicineId: 'xanax',
	look: 'xanax',
	name: 'Xanax',
	dose: 1
} as const
const LEXOTAN = {
	medicineId: 'lexotan',
	look: 'lexotan',
	name: 'Lexotan',
	dose: 1
} as const
const VALIUM = {
	medicineId: 'valium',
	look: 'valium',
	name: 'Valium',
	dose: 1,
	dueAt: null
} as const
const ECSTASY = {
	medicineId: 'ecstasy',
	look: 'ecstasy',
	name: 'Ecstasy',
	dose: 1,
	dueAt: null
} as const

/** Every recorded dose. Its initial state is the sample data the reset restores. */
export const useDoseStore = create(
	persist<DoseState>(
		() => ({
			entries: [
				{
					...CANNABIS,
					id: 's1',
					status: 'given',
					grandchildId: 'anna',
					dueAt: '2026-12-17T08:00',
					at: '2026-12-17T08:05'
				},
				{
					...XANAX,
					id: 's2',
					status: 'given',
					grandchildId: 'luca',
					dueAt: '2026-12-16T14:00',
					at: '2026-12-16T15:20'
				},
				{
					...CANNABIS,
					id: 's3',
					status: 'given',
					grandchildId: 'anna',
					dueAt: '2026-12-16T08:00',
					at: '2026-12-16T08:00'
				},
				{
					...LEXOTAN,
					id: 's4',
					status: 'given',
					grandchildId: 'paolo',
					dueAt: '2026-12-15T21:00',
					at: '2026-12-15T21:10'
				},
				{
					...XANAX,
					id: 's5',
					status: 'missed',
					dueAt: '2026-12-15T14:00',
					at: '2026-12-15T14:00'
				},
				{
					...CANNABIS,
					id: 's6',
					status: 'given',
					grandchildId: 'anna',
					dueAt: '2026-12-15T08:00',
					at: '2026-12-15T08:02'
				},
				{
					...VALIUM,
					id: 's7',
					status: 'given',
					grandchildId: 'paolo',
					at: '2026-12-14T18:40'
				},
				{
					...XANAX,
					id: 's8',
					status: 'given',
					grandchildId: 'anna',
					dueAt: '2026-12-14T14:00',
					at: '2026-12-14T14:00'
				},
				{
					...CANNABIS,
					id: 's9',
					status: 'given',
					grandchildId: 'paolo',
					dueAt: '2026-12-14T08:00',
					at: '2026-12-14T09:12'
				},
				{
					...LEXOTAN,
					id: 's10',
					status: 'given',
					grandchildId: 'luca',
					dueAt: '2026-12-13T21:00',
					at: '2026-12-13T21:05'
				},
				{
					...XANAX,
					id: 's11',
					status: 'given',
					grandchildId: 'anna',
					dueAt: '2026-12-13T14:00',
					at: '2026-12-13T14:03'
				},
				{
					...CANNABIS,
					id: 's12',
					status: 'skipped',
					grandchildId: 'luca',
					dueAt: '2026-12-13T08:00',
					at: '2026-12-13T11:30'
				},
				{
					...ECSTASY,
					id: 's13',
					status: 'given',
					grandchildId: 'luca',
					at: '2026-12-12T22:45'
				},
				{
					...XANAX,
					id: 's14',
					status: 'given',
					grandchildId: 'paolo',
					dueAt: '2026-12-12T14:00',
					at: '2026-12-12T14:08'
				},
				{
					...CANNABIS,
					id: 's15',
					status: 'given',
					grandchildId: 'anna',
					dueAt: '2026-12-12T08:00',
					at: '2026-12-12T08:01'
				},
				{
					...ECSTASY,
					id: 's16',
					status: 'given',
					grandchildId: 'paolo',
					at: '2026-12-05T23:30'
				}
			]
		}),
		{ name: 'pina-doses' }
	)
)

interface SettleInput {
	/** The `yyyy-MM-ddTHH:mm` the plan asked for; null when as-needed. */
	dueAt: string | null
	/** The `yyyy-MM-ddTHH:mm` it was actually settled. */
	at: string
	grandchildId: GrandchildId
	medicine: Medicine
	note?: string
}

function settle(status: 'given' | 'skipped', input: SettleInput): SettledEntry {
	const { medicine } = input

	return {
		id: `d${Date.now().toString(36)}${medicine.id}`,
		medicineId: medicine.id,
		look: medicine.look,
		name: medicine.name,
		dose: medicine.dose,
		dueAt: input.dueAt,
		at: input.at,
		status,
		grandchildId: input.grandchildId,
		note: input.note
	}
}

function addToStock(medicineId: string, change: number) {
	useMedicineStore.setState((state) => ({
		medicines: state.medicines.map((medicine) =>
			medicine.id === medicineId
				? { ...medicine, stock: Math.max(0, medicine.stock + change) }
				: medicine
		)
	}))
}

/** Logs the dose, takes the pills out of the box and tells the chat. */
export function giveDose(input: SettleInput) {
	useDoseStore.setState((state) => ({
		entries: [...state.entries, settle('given', input)]
	}))
	addToStock(input.medicine.id, -input.medicine.dose)
	postDoseEvent(input.grandchildId, 'given', input.medicine.name)
}

/** Logs the skip; the pills stay where they are. */
export function skipDose(input: SettleInput) {
	useDoseStore.setState((state) => ({
		entries: [...state.entries, settle('skipped', input)]
	}))
	postDoseEvent(input.grandchildId, 'skipped', input.medicine.name)
}

/** Takes a dose back out of the log, and the pills back into the box. */
export function undoDose(
	medicineId: string,
	dueAt: string | null,
	grandchildId: GrandchildId
) {
	const undone = useDoseStore
		.getState()
		.entries.findLast(
			(entry) =>
				isSettled(entry) &&
				entry.medicineId === medicineId &&
				entry.dueAt === dueAt
		)

	if (!undone) {
		return
	}

	useDoseStore.setState((state) => ({
		entries: state.entries.filter((entry) => entry !== undone)
	}))

	if (undone.status === 'given') {
		addToStock(medicineId, undone.dose)
	}

	postDoseEvent(grandchildId, 'undone', undone.name)
}
