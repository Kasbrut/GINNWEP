import type { ReactNode } from 'react'

interface PageHeaderProps {
	title: ReactNode
	description?: ReactNode
	endSlot?: ReactNode
}

function PageHeader({ title, description, endSlot }: PageHeaderProps) {
	return (
		<header className='flex items-start justify-between gap-4 px-6 py-4'>
			<div className='min-w-0'>
				<h1 className='font-semibold text-2xl tracking-tight'>
					{title}
				</h1>
				{description ? (
					<p className='mt-1 text-muted-foreground text-sm'>
						{description}
					</p>
				) : null}
			</div>
			{endSlot}
		</header>
	)
}

export { PageHeader }
