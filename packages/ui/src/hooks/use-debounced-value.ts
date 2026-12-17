import { useEffect, useState } from 'react'

/**
 * Returns `value` delayed by `delayMs`. A change that arrives before the delay
 * elapses cancels the pending update, so only the latest value is emitted.
 */
export function useDebouncedValue<T>(value: T, delayMs = 400) {
	const [debounced, setDebounced] = useState(value)
	useEffect(() => {
		const timer = setTimeout(() => setDebounced(value), delayMs)
		return () => clearTimeout(timer)
	}, [value, delayMs])
	return debounced
}
