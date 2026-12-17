import { cn } from '@repo/ui/utils'
import type { ReactNode } from 'react'

function SummaryRows(props: { children: ReactNode }) {
	return <dl className='flex flex-col gap-2'>{props.children}</dl>
}

function SummaryRow(props: {
	label: ReactNode
	value: ReactNode
	emphasis?: boolean
}) {
	return (
		<div
			className={cn(
				'flex items-baseline justify-between gap-4 text-sm',
				props.emphasis &&
					'border-border border-t pt-2 font-semibold text-base'
			)}
		>
			<dt className={cn(!props.emphasis && 'text-muted-foreground')}>
				{props.label}
			</dt>
			<dd className='tabular-nums'>{props.value}</dd>
		</div>
	)
}

export { SummaryRows, SummaryRow }
