import { useEffect, useRef } from 'react'

export function useLongPress(onLongPress: () => void, delayMs = 500) {
	const timerRef = useRef<number | null>(null)
	const fired = useRef(false)

	useEffect(
		() => () => {
			if (timerRef.current !== null) {
				window.clearTimeout(timerRef.current)
			}
		},
		[]
	)

	function cancel() {
		if (timerRef.current !== null) {
			window.clearTimeout(timerRef.current)
			timerRef.current = null
		}
	}

	return {
		fired,
		handlers: {
			onPointerCancel: cancel,
			onPointerDown: () => {
				fired.current = false
				timerRef.current = window.setTimeout(() => {
					fired.current = true
					onLongPress()
				}, delayMs)
			},
			onPointerLeave: cancel,
			onPointerUp: cancel
		}
	}
}
