import { useSyncExternalStore } from 'react'

function remaining(key: string) {
	const stored = sessionStorage.getItem(key)
	if (!stored) {
		return 0
	}
	const left = Math.ceil((Number.parseInt(stored, 10) - Date.now()) / 1000)
	return left > 0 ? left : 0
}

function subscribe(notify: () => void) {
	const interval = setInterval(notify, 1000)
	return () => clearInterval(interval)
}

/** One-shot read for non-reactive guards (e.g. skip an auto-send on mount). */
export function isCoolingDown(key: string) {
	return remaining(key) > 0
}

export function startCooldown(key: string, seconds = 30) {
	sessionStorage.setItem(key, String(Date.now() + seconds * 1000))
}

/**
 * Reads the cooldown from sessionStorage via useSyncExternalStore so the
 * per-second tick re-renders only the component that calls this hook — writers
 * use startCooldown and stay off the subscription.
 */
export function useCooldown(key: string) {
	const secondsLeft = useSyncExternalStore(
		subscribe,
		() => remaining(key),
		() => 0
	)
	return { secondsLeft, isCoolingDown: secondsLeft > 0 }
}
