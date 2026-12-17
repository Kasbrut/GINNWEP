import {
	Fragment,
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useRef,
	useState
} from 'react'
import { cn } from '#lib/utils'
import { Badge, badgeVariants } from '#ui/badge'
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger
} from '#ui/tooltip'

/** gap-1 between badges, in px. */
const BADGE_GAP = 4

/**
 * useLayoutEffect measures before paint to avoid a flash; fall back to useEffect
 * on the server so SSR does not log "useLayoutEffect does nothing on the server".
 */
const useIsomorphicLayoutEffect =
	typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Renders a read-only list of badges on a single line that never wraps, for
 * width-constrained spots where wrapping is not an option: table cells, card
 * metadata rows, toolbars, dense list rows, narrow/mobile layouts. As many
 * WHOLE badges as fit the live container width are shown (no text truncation),
 * the rest collapse into a trailing `+N` badge whose tooltip lists them. The
 * count is measured against the actual width, so it adapts to any resize.
 *
 * Fits its container, so it works anywhere — not just tables. For an editable
 * multi-select use a Combobox instead; this is display-only.
 *
 * `renderBadge` controls the visual badge (variant, icon). `getLabel` is the
 * plain-text label used for the tooltip rows and the `+N` accessible name.
 */
export function BadgeOverflowList<Item>(props: {
	items: Item[]
	getKey: (item: Item) => string
	getLabel: (item: Item) => string
	renderBadge: (item: Item) => ReactNode
	maxVisible?: number
	className?: string
	/** Show a tooltip listing the hidden items on the `+N` badge. Default true. */
	showTooltip?: boolean
	/**
	 * Render the overflow counter yourself (e.g. a facepile avatar or a "+N
	 * more" link). When provided it fully owns the counter, so it must handle
	 * its own tooltip/accessibility; `showTooltip` is then ignored.
	 */
	renderCounter?: (count: number, hidden: Item[]) => ReactNode
}) {
	const showTooltip = props.showTooltip ?? true
	const containerRef = useRef<HTMLDivElement>(null)
	const measureRef = useRef<HTMLDivElement>(null)
	const [visibleCount, setVisibleCount] = useState(props.items.length)

	useIsomorphicLayoutEffect(() => {
		const container = containerRef.current
		const measure = measureRef.current
		if (!(container && measure)) {
			return
		}

		const recompute = () => {
			const available = container.getBoundingClientRect().width
			const badgeWidths = Array.from(
				measure.querySelectorAll('[data-measure="badge"]'),
				(node) => node.getBoundingClientRect().width
			)
			const counterNode = measure.querySelector(
				'[data-measure="counter"]'
			)
			const counterWidth = counterNode
				? counterNode.getBoundingClientRect().width
				: 0

			let used = 0
			let count = 0
			for (let index = 0; index < badgeWidths.length; index++) {
				const next =
					used + (index === 0 ? 0 : BADGE_GAP) + badgeWidths[index]
				// Reserve room for the `+N` badge when items remain after this one.
				const reserve =
					index < badgeWidths.length - 1
						? BADGE_GAP + counterWidth
						: 0
				if (next + reserve > available) {
					break
				}
				used = next
				count = index + 1
			}

			setVisibleCount(Math.min(count, props.maxVisible ?? count))
		}

		// Measure synchronously for the first paint, then keep in sync. The
		// observer callback defers to the next frame: it coalesces bursts and
		// avoids the benign "ResizeObserver loop completed" warning. The measure
		// layer is observed too, so a changed item set (e.g. a reused row) or a
		// late web font re-measures.
		recompute()
		let frame = 0
		const observer = new ResizeObserver(() => {
			cancelAnimationFrame(frame)
			frame = requestAnimationFrame(recompute)
		})
		observer.observe(container)
		observer.observe(measure)
		return () => {
			cancelAnimationFrame(frame)
			observer.disconnect()
		}
	}, [props.maxVisible])

	if (props.items.length === 0) {
		return null
	}

	const hiddenItems = props.items.slice(visibleCount)
	const hiddenLabel = hiddenItems.map(props.getLabel).join(', ')

	let counter: ReactNode = null
	if (hiddenItems.length > 0) {
		if (props.renderCounter) {
			counter = props.renderCounter(hiddenItems.length, hiddenItems)
		} else if (showTooltip) {
			counter = (
				<TooltipProvider delay={300}>
					<Tooltip>
						<TooltipTrigger
							aria-label={hiddenLabel}
							className={cn(
								badgeVariants({ variant: 'secondary' }),
								'cursor-default'
							)}
						>
							+{hiddenItems.length}
						</TooltipTrigger>
						<TooltipContent>
							<div className='flex flex-col gap-0.5'>
								{hiddenItems.map((item) => (
									<span key={props.getKey(item)}>
										{props.getLabel(item)}
									</span>
								))}
							</div>
						</TooltipContent>
					</Tooltip>
				</TooltipProvider>
			)
		} else {
			counter = (
				<Badge aria-label={hiddenLabel} variant='secondary'>
					+{hiddenItems.length}
				</Badge>
			)
		}
	}

	return (
		<div
			className={cn(
				'relative flex w-full min-w-0 items-center gap-1 overflow-hidden',
				props.className
			)}
			ref={containerRef}
		>
			{props.items.slice(0, visibleCount).map((item) => (
				<Fragment key={props.getKey(item)}>
					{props.renderBadge(item)}
				</Fragment>
			))}
			{counter}

			{/* Off-flow layer: measures each badge's natural (whole) width. */}
			<div
				aria-hidden
				className='pointer-events-none invisible absolute top-0 left-0 flex gap-1'
				ref={measureRef}
			>
				{props.items.map((item) => (
					<span data-measure='badge' key={props.getKey(item)}>
						{props.renderBadge(item)}
					</span>
				))}
				<span data-measure='counter'>
					{props.renderCounter ? (
						props.renderCounter(props.items.length, props.items)
					) : (
						<Badge variant='secondary'>+{props.items.length}</Badge>
					)}
				</span>
			</div>
		</div>
	)
}
