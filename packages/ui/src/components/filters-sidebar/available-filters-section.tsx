import { useTranslation } from '@repo/i18n'
import type { ReactNode } from 'react'
import { Accordion } from '#ui/accordion'
import { FieldLegend } from '#ui/field'

interface AvailableFiltersSectionProps {
	children: ReactNode
	defaultValues?: string[]
	className?: string
}

function AvailableFiltersSection({
	children,
	defaultValues,
	className
}: AvailableFiltersSectionProps) {
	const { t } = useTranslation()

	return (
		<div className='flex flex-col gap-2'>
			<FieldLegend variant='label'>
				{t('shared:filters_sidebar.available_filters')}
			</FieldLegend>
			<Accordion
				className={className}
				defaultValue={defaultValues}
				multiple
			>
				{children}
			</Accordion>
		</div>
	)
}

export { AvailableFiltersSection }
