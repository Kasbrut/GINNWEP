import type { ReactNode } from 'react'

/** A bordered settings row: title + description on the left, a control on the right. */
function SetRow(props: {
	title: ReactNode
	description?: ReactNode
	control?: ReactNode
}) {
	return (
		<div className='flex min-h-7 items-center justify-between gap-6 border-border border-t py-3.5 first:border-t-0'>
			<div className='flex min-w-0 flex-col gap-0.5'>
				<span className='flex items-center gap-2 font-medium text-sm'>
					{props.title}
				</span>
				{props.description ? (
					<span className='text-muted-foreground text-xs'>
						{props.description}
					</span>
				) : null}
			</div>
			{props.control ? (
				<div className='shrink-0'>{props.control}</div>
			) : null}
		</div>
	)
}

export { SetRow }
