import { Skeleton } from '@repo/ui/skeleton'
import { type RefObject, useEffect, useEffectEvent, useRef } from 'react'

/**
 * Fixed-height loader pinned at a transcript edge: while more history exists it
 * shows a skeleton and, through an IntersectionObserver against the scroll
 * viewport, requests the next page when the edge scrolls into view.
 *
 * Must be rendered OUTSIDE MessageScrollerContent (as a Viewport sibling):
 * the scroller treats every Content child as a transcript row and detects
 * prepends by the previous first row moving to a later index — a sentinel as a
 * permanent first child masks that shift and disables scroll preservation.
 *
 * The observer only exists while idle (`!fetching`): tearing it down during a
 * fetch and re-creating it on settle re-reads the real geometry after the
 * scroller restored the reader's position, so a still-visible edge (viewport
 * not yet filled) fetches again while a pushed-away edge goes quiet — no state
 * is carried across fetches that could refire on stale positions.
 */
export function ThreadEdgeSentinel(props: {
	fetching: boolean
	hasMore: boolean
	onReach: () => void
	viewportRef: RefObject<HTMLDivElement | null>
}) {
	const ref = useRef<HTMLDivElement | null>(null)
	const reach = useEffectEvent(() => {
		if (props.hasMore && !props.fetching) {
			props.onReach()
		}
	})

	useEffect(() => {
		const element = ref.current
		const root = props.viewportRef.current
		if (!(element && root && props.hasMore) || props.fetching) {
			return
		}

		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					reach()
				}
			},
			{ root, rootMargin: '96px' }
		)
		observer.observe(element)
		return () => observer.disconnect()
	}, [props.fetching, props.hasMore, props.viewportRef])

	if (!(props.hasMore || props.fetching)) {
		return null
	}

	return (
		<div
			aria-hidden
			className='flex h-24 shrink-0 flex-col justify-center gap-2 px-3 md:px-4'
			ref={ref}
		>
			<Skeleton className='h-10 w-2/5 rounded-xl' />
			<Skeleton className='ml-auto h-10 w-1/3 rounded-xl' />
		</div>
	)
}
