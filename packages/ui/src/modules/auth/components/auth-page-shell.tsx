import type { ReactNode } from 'react'
import { cn } from '#lib/utils'

// Two-column split when `aside` is provided (form left, aside right, hidden
// below `md`). The grid is pinned to the viewport (`h-svh`) so the aside cell
// has a definite height its `size-full` node fills, and the form column scrolls
// internally when it outgrows a short viewport instead of pushing the aside.
// Pass a background node, not an <img>: a replaced element keeps its intrinsic
// aspect ratio and overflows the cell. The aside cell owns only placement/inset
// — background, radius and content belong to the passed node. Without `aside`
// it degrades to a single centered column.
export function AuthPageShell(props: {
	children: ReactNode
	aside?: ReactNode
}) {
	return (
		<div
			className={cn(
				'grid h-svh grid-cols-1 bg-background',
				props.aside !== undefined && 'md:grid-cols-2'
			)}
		>
			<div className='flex flex-col overflow-y-auto p-6 md:p-10'>
				{/* `m-auto` centers the card when it fits and collapses to the
				top when it is taller than the column, keeping it scrollable —
				`justify-center` would clip the overflowing top instead. */}
				<div className='m-auto flex w-full flex-col items-center'>
					{props.children}
				</div>
			</div>
			{props.aside !== undefined && (
				<div className='hidden p-2 md:block'>{props.aside}</div>
			)}
		</div>
	)
}
