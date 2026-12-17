import { formatLocaleDate } from '@repo/ui/dates'
import { useEffect } from 'react'
import { NOW } from '@/routes/(pina)/-lib/now'
import { useClockStore } from '@/routes/(pina)/-stores/clock-store'

/** The story's clock, on top of every page. It owns the ticking. */
export function Clock() {
	const elapsedMs = useClockStore((state) => state.elapsedMs)
	const now = new Date(NOW.getTime() + elapsedMs)

	useEffect(() => {
		let last = performance.now()
		const timer = setInterval(() => {
			const current = performance.now()
			const delta = current - last
			last = current
			useClockStore.setState((state) => ({
				elapsedMs: state.elapsedMs + delta
			}))
		}, 1000)
		return () => clearInterval(timer)
	}, [])

	return (
		<time
			className='flex items-center justify-center gap-3 bg-poster-ink px-4 pt-[calc(env(safe-area-inset-top)+6px)] pb-1.5 text-poster-foam text-sm'
			dateTime={formatLocaleDate(now, "yyyy-MM-dd'T'HH:mm")}
		>
			<span className='first-letter:uppercase'>
				{formatLocaleDate(now, 'PPPP')}
			</span>
			<strong className='text-base text-poster-sky tabular-nums'>
				{formatLocaleDate(now, 'HH:mm:ss')}
			</strong>
		</time>
	)
}
