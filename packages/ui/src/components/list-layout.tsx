import type { ReactNode } from 'react'
import { PageHeader } from '#components/page-header'

interface ListLayoutProps {
	title: ReactNode
	description?: ReactNode
	headEndSlot?: ReactNode
	controlsSlot?: ReactNode
	listSlot: ReactNode
}

/**
 * Index-page content: a header, optional controls row, and a height-constrained
 * list region (the table fills the remaining space). The card frame is provided
 * by the app shell.
 */
function ListLayout({
	title,
	description,
	headEndSlot,
	controlsSlot,
	listSlot
}: ListLayoutProps) {
	return (
		<div className='flex h-full min-h-0 flex-col gap-4'>
			<PageHeader
				description={description}
				endSlot={headEndSlot}
				title={title}
			/>
			{controlsSlot && (
				<div className='flex flex-col items-stretch gap-2 px-6 md:flex-row md:items-center'>
					{controlsSlot}
				</div>
			)}
			<section className='flex min-h-0 flex-1 flex-col overflow-hidden px-6 pb-6'>
				{listSlot}
			</section>
		</div>
	)
}

export { ListLayout }
