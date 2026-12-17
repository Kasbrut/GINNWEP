import { cn } from '#lib/utils'

/**
 * Presentational wrapper for inline list filters.
 * Keeps filters visible by wrapping beside other controls in compact rows.
 */
export function InlineFilters(props: {
	children: React.ReactNode
	className?: string
}) {
	return (
		<div
			className={cn(
				'flex min-w-0 flex-wrap items-center gap-2',
				props.className
			)}
		>
			{props.children}
		</div>
	)
}
