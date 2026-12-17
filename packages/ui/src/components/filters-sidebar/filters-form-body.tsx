import type { ReactNode } from 'react'
import {
	type FieldValues,
	type Path,
	useFormContext,
	useWatch
} from 'react-hook-form'
import { FieldSet } from '#ui/field'
import {
	AppliedFiltersSection,
	type FilterToBadgeMap,
	getAppliedFilters
} from './applied-filters-section'

interface FiltersFormBodyProps<T extends FieldValues> {
	filterToBadge: FilterToBadgeMap<T>
	availableFilters: ReactNode
	defaultValues: T
}

function FiltersFormBody<T extends FieldValues>({
	filterToBadge,
	availableFilters,
	defaultValues
}: FiltersFormBodyProps<T>) {
	const form = useFormContext<T>()
	const formValues = useWatch<T>({ control: form.control }) as T

	const handleRemoveFilter = <K extends Path<T>>(filterName: K) => {
		const defaultValue = defaultValues[filterName]
		form.setValue(filterName, defaultValue, { shouldDirty: true })
	}

	const handleRemoveFilterWrapper = (filterName: string) => {
		if (filterName in filterToBadge) {
			handleRemoveFilter(filterName as Path<T>)
		}
	}

	const appliedFilters = getAppliedFilters(formValues, filterToBadge)

	return (
		<div className='flex flex-col gap-6 p-4'>
			<FieldSet>
				{appliedFilters.length > 0 && (
					<AppliedFiltersSection
						filters={appliedFilters}
						onRemoveFilter={handleRemoveFilterWrapper}
					/>
				)}
				{availableFilters}
			</FieldSet>
		</div>
	)
}

export { FiltersFormBody }
