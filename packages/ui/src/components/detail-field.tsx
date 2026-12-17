import type { ReactNode } from 'react'

interface DetailFieldProps {
	label: ReactNode
	value: ReactNode
}

/** A label/value pair for a definition list inside a {@link DetailSection}. */
function DetailField({ label, value }: DetailFieldProps) {
	return (
		<div className='flex min-w-0 flex-col gap-1.5'>
			<dt className='font-semibold text-[13px] text-foreground'>
				{label}
			</dt>
			<dd className='wrap-break-word text-muted-foreground text-sm'>
				{value}
			</dd>
		</div>
	)
}

export { DetailField }
