import { useEffect, useRef } from 'react'

export function useDebouncedCallback<Args extends unknown[]>(
	callback: (...args: Args) => void,
	delay: number
) {
	const callbackRef = useRef(callback)
	const timeoutRef = useRef<Parameters<typeof clearTimeout>[0] | null>(null)

	callbackRef.current = callback

	function cancel() {
		if (timeoutRef.current !== null) {
			clearTimeout(timeoutRef.current)
			timeoutRef.current = null
		}
	}

	function run(...args: Args) {
		cancel()
		timeoutRef.current = setTimeout(() => {
			timeoutRef.current = null
			callbackRef.current(...args)
		}, delay)
	}

	useEffect(
		() => () => {
			if (timeoutRef.current !== null) {
				clearTimeout(timeoutRef.current)
			}
		},
		[]
	)

	return { cancel, run }
}
