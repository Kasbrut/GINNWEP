import { useEffect, useRef } from 'react'

/**
 * Notifies when a bottom sentinel scrolls near the viewport, for non-virtualized
 * lists. Returns the ref to spread on that sentinel:
 * `const ref = useInfiniteScroll({ onReachEnd: query.fetchNextPage })` then
 * `<div ref={ref} />` at the list end.
 *
 * Pure detector: it only fires `onReachEnd` on intersection — guarding and
 * fetching are the caller's job (`query.fetchNextPage` no-ops on an exhausted
 * query). The observer is stable, so it will not re-fire while the sentinel
 * stays continuously in view; a list whose page is shorter than the viewport
 * does not self-fill. Big or short-page lists use `InfiniteVirtualList`, which
 * pages count-driven and fills itself.
 *
 * `rootMargin` gives a prefetch runway by firing before the sentinel reaches the
 * viewport edge. It is viewport-relative, so inside a capped inner scroll
 * container (a popup list) the runway shrinks to that container's own edge.
 */
export function useInfiniteScroll(options: {
	onReachEnd: () => void
	rootMargin?: string
}) {
	const sentinelRef = useRef<HTMLDivElement>(null)
	const onReachEndRef = useRef(options.onReachEnd)
	onReachEndRef.current = options.onReachEnd

	const rootMargin = options.rootMargin ?? '300px'

	useEffect(() => {
		const sentinel = sentinelRef.current
		if (!sentinel) {
			return
		}
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries[0]?.isIntersecting) {
					onReachEndRef.current()
				}
			},
			{ rootMargin }
		)
		observer.observe(sentinel)
		return () => observer.disconnect()
	}, [rootMargin])

	return sentinelRef
}
