import { useEffect, useState } from 'react'

/** Tracks whether the tab is the foreground tab, independent of window focus (so devtools or another panel holding focus doesn't read as "away"). */
export function useDocumentVisible() {
	const [visible, setVisible] = useState(
		() =>
			typeof document === 'undefined' ||
			document.visibilityState === 'visible'
	)

	useEffect(() => {
		const update = () => setVisible(document.visibilityState === 'visible')
		document.addEventListener('visibilitychange', update)
		return () => document.removeEventListener('visibilitychange', update)
	}, [])

	return visible
}
