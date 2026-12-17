import { useTranslation } from '@repo/i18n'
import { X } from 'lucide-react'
import { Badge } from '#ui/badge'
import { Button } from '#ui/button'
import { FieldLegend } from '#ui/field'

export interface FilterBadge {
	key: string
	label: string
}

export type FilterToBadgeMap<T> = {
	[K in keyof T]: (value: T[K]) => FilterBadge | null
}

export function getAppliedFilters<T extends Record<string, unknown>>(
	formValues: T,
	filterToBadge: FilterToBadgeMap<T>
): FilterBadge[] {
	const badges: Array<FilterBadge | null> = []

	for (const key in filterToBadge) {
		if (!Object.hasOwn(filterToBadge, key)) {
			continue
		}
		const converter = filterToBadge[key]
		if (converter) {
			badges.push(converter(formValues[key]))
		}
	}

	return badges.filter((badge): badge is FilterBadge => badge !== null)
}

interface FilterBadgeItemProps {
	filter: FilterBadge
	onRemove: () => void
}

function FilterBadgeItem({ filter, onRemove }: FilterBadgeItemProps) {
	const { t } = useTranslation()

	return (
		<Badge
			className='h-auto max-w-full whitespace-normal'
			variant='secondary'
		>
			<span className='min-w-0 break-all'>{filter.label}</span>
			<Button
				aria-label={`${t('shared:filters_sidebar.remove_filters', { count: 1 })} ${filter.label}`}
				onClick={onRemove}
				size='icon-xs'
				type='button'
				variant='ghost'
			>
				<X />
			</Button>
		</Badge>
	)
}

interface AppliedFiltersSectionProps {
	filters: FilterBadge[]
	onRemoveFilter: (filterName: string) => void
}

function AppliedFiltersSection({
	filters,
	onRemoveFilter
}: AppliedFiltersSectionProps) {
	const { t } = useTranslation()

	return (
		<div className='flex flex-col gap-2'>
			<FieldLegend variant='label'>
				{t('shared:filters_sidebar.applied_filters')}
			</FieldLegend>
			<div className='flex flex-wrap gap-2'>
				{filters.map((filter) => (
					<FilterBadgeItem
						filter={filter}
						key={filter.key}
						onRemove={() => onRemoveFilter(filter.key)}
					/>
				))}
			</div>
		</div>
	)
}

export { AppliedFiltersSection }
