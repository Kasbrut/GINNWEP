import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GrandchildId } from '@/routes/(pina)/-lib/grandchildren'

interface ShiftState {
	grandchildId: GrandchildId | null
}

/** Who is using the app. Stands in for a login, since there is no backend. */
export const useShiftStore = create(
	persist<ShiftState>(() => ({ grandchildId: null }), { name: 'pina-shift' })
)
