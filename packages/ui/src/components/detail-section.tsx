import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '#lib/utils'

interface DetailSectionProps {
	title: ReactNode
	icon: LucideIcon
	/** Optional control rendered at the trailing edge of the header bar. */
	action?: ReactNode
	/** Drop the horizontal body padding (e.g. for a full-width table). */
	flush?: boolean
	children: ReactNode
}

/**
 * A titled section inside a detail page: a header bar on top, content below.
 * Presentational only — data-aware callers render their own loading, error,
 * and empty states as children.
 */
function DetailSection({
	title,
	icon: Icon,
	action,
	flush,
	children
}: DetailSectionProps) {
	return (
		<section className='flex flex-col'>
			<header className='flex min-h-10 items-center gap-2 rounded-md bg-secondary px-4 py-2'>
				<Icon className='size-4 text-muted-foreground' />
				<h3 className='font-semibold text-[15px]'>{title}</h3>
				{action ? <div className='ml-auto'>{action}</div> : null}
			</header>
			<div className={cn('pt-5', !flush && 'px-4')}>{children}</div>
		</section>
	)
}

export { DetailSection }
