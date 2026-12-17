import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GrandchildId } from '@/routes/(pina)/-lib/grandchildren'
import type { Medicine } from '@/routes/(pina)/-stores/medicine-store'

/**
 * One line of the log. It copies name, look and dose so the history survives
 * later changes to the plan. Dates are local `yyyy-MM-ddTHH:mm` strings;
 * `dueAt` is null for as-needed medicines.
 */
export type DoseEntry = Pick<Medicine, 'dose' | 'look' | 'name'> & {
	id: string
	medicineId: string
	at: string
	dueAt: string | null
} & (
		| { status: 'given' | 'skipped'; grandchildId: GrandchildId }
		| { status: 'missed' }
	)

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
