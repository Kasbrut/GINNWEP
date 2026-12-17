import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface ClockState {
	elapsedMs: number
}

/**
 * Time spent with the app open, on top of the brief's fixed start. Persisted so
 * that a reload resumes the clock instead of leaving recorded doses in the future.
 */
export const useClockStore = create(
	persist<ClockState>(() => ({ elapsedMs: 0 }), { name: 'pina-clock' })
)
