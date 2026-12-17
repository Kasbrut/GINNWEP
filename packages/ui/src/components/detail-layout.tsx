import type { ReactNode } from 'react'
import { ScrollArea } from '#ui/scroll-area'

interface DetailLayoutProps {
	/** Fixed header at the top (e.g. an identity header or PageHeader). */
	header: ReactNode
	/** Scrollable body content, typically a stack of sections. */
	children: ReactNode
}

/**
 * Detail-page content: a fixed header and a scrollable stack of sections. The
 * surrounding card frame is provided by the app shell, not by this layout.
 */
function DetailLayout({ header, children }: DetailLayoutProps) {
	return (
		<div className='flex h-full min-h-0 flex-col gap-4'>
			{header}
			<ScrollArea className='min-h-0 flex-1'>
				<div className='flex flex-col gap-8 px-6 pb-6'>{children}</div>
			</ScrollArea>
		</div>
	)
}

export { DetailLayout }
