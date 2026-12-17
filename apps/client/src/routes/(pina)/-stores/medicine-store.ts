import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { MEDICINE_LOOKS } from '@/routes/(pina)/drugs/-lib/medicine-looks'
import type { MedicineConfig } from '@/routes/(pina)/drugs/-lib/medicine-schema'

export interface Medicine extends MedicineConfig {
	id: string
	look: keyof typeof MEDICINE_LOOKS
}

interface MedicineState {
	medicines: Medicine[]
}

/** The shared plan. Its initial state is the sample data the reset restores. */
export const useMedicineStore = create(
	persist<MedicineState>(
		() => ({
			medicines: [
				{
					id: 'cannabis',
					look: 'cannabis',
					name: 'Cannabis',
					dose: 1,
					frequency: { type: 'fixed', times: [{ time: '08:00' }] },
					startsOn: '2026-12-04',
					duration: { type: 'ongoing' },
					stock: 12
				},
				{
					id: 'xanax',
					look: 'xanax',
					name: 'Xanax',
					dose: 1,
					frequency: { type: 'fixed', times: [{ time: '14:00' }] },
					startsOn: '2026-12-12',
					duration: { type: 'days', days: 10 },
					stock: 5
				},
				{
					id: 'lexotan',
					look: 'lexotan',
					name: 'Lexotan',
					dose: 1,
					frequency: {
						type: 'interval',
						hours: 48,
						firstTime: '21:00'
					},
					startsOn: '2026-12-05',
					duration: { type: 'ongoing' },
					stock: 9
				},
				{
					id: 'valium',
					look: 'valium',
					name: 'Valium',
					dose: 1,
					frequency: { type: 'as_needed', maxPerDay: 2 },
					startsOn: '2026-12-04',
					duration: { type: 'ongoing' },
					stock: 8
				},
				{
					id: 'ecstasy',
					look: 'ecstasy',
					name: 'Ecstasy',
					dose: 1,
					frequency: { type: 'as_needed', maxPerDay: 1 },
					startsOn: '2026-12-04',
					duration: { type: 'ongoing' },
					stock: 2
				}
			]
		}),
		{ name: 'pina-medicines' }
	)
)
