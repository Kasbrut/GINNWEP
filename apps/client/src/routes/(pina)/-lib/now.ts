import { format } from 'date-fns'
import { useClockStore } from '@/routes/(pina)/-stores/clock-store'

/**
 * When the story starts, as fixed by the brief. The current time is this plus the
 * clock store's elapsed time, never the device clock.
 */
export const NOW = new Date(2026, 11, 17, 15, 0)

/** The story's current time, re-read whenever the clock ticks. */
export function useNow() {
	const elapsedMs = useClockStore((state) => state.elapsedMs)

	return new Date(NOW.getTime() + elapsedMs)
}

/** The story's current time, for code that runs outside a component. */
export function getNow() {
	return new Date(NOW.getTime() + useClockStore.getState().elapsedMs)
}

/** A local `yyyy-MM-ddTHH:mm` string, the format the dose log stores. */
export function toLocalIso(date: Date) {
	return format(date, "yyyy-MM-dd'T'HH:mm")
}
