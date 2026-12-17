import type { ReactNode } from 'react'
import { cn } from '#lib/utils'
import { Skeleton } from '#ui/skeleton'

type Columns = 1 | 2 | 3 | 4

const GRID_BASE = 'grid gap-x-6 gap-y-6'
const COLUMNS_CLASSNAME: Record<Columns, string> = {
	1: 'grid-cols-1',
	2: 'grid-cols-1 sm:grid-cols-2',
	3: 'grid-cols-2 sm:grid-cols-3',
	4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
}
const SKELETON_FIELDS = ['a', 'b', 'c', 'd'] as const

/**
 * A responsive grid of {@link DetailField} pairs inside a {@link DetailSection}.
 * `columns` caps the column count for sparse sections (default 4).
 */
function DetailFields({
	children,
	columns = 4
}: {
	children: ReactNode
	columns?: Columns
}) {
	return (
		<dl className={cn(GRID_BASE, COLUMNS_CLASSNAME[columns])}>
			{children}
		</dl>
	)
}

/** Placeholder that mirrors a {@link DetailFields} grid while loading. */
function DetailFieldsSkeleton({ columns = 4 }: { columns?: Columns }) {
	return (
		<div className={cn(GRID_BASE, COLUMNS_CLASSNAME[columns])}>
			{SKELETON_FIELDS.map((key) => (
				<div className='flex flex-col gap-1.5' key={key}>
					<Skeleton className='h-3.5 w-24' />
					<Skeleton className='h-3.5 w-14' />
				</div>
			))}
		</div>
	)
}

export { DetailFields, DetailFieldsSkeleton }
