import { InlineFilterMultiSelect } from '@repo/ui/components/inline-filters/inline-filter-options'
import { InlineFilters } from '@repo/ui/components/inline-filters/inline-filters'
import { InlineFiltersReset } from '@repo/ui/components/inline-filters/inline-filters-reset'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from '@/lib/i18n'
import { useAbilityOptions } from '@/routes/(private)/admins/-components/abilities-field'
import type { AdminAbilityValue } from '@/routes/(private)/admins/-lib/form-schemas'

function AdminsFilters() {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const { abilities } = useSearch({ from: '/(private)/admins/' })
	const abilityOptions = useAbilityOptions()

	const setAbilities = (next: AdminAbilityValue[]) =>
		navigate({
			to: '/admins',
			search: (prev) => ({
				...prev,
				abilities: next.length > 0 ? next : undefined,
				page: 1
			}),
			replace: true
		})

	const resetAll = () =>
		navigate({
			to: '/admins',
			search: (prev) => ({ ...prev, abilities: undefined, page: 1 }),
			replace: true
		})

	const hasFilters = (abilities?.length ?? 0) > 0

	return (
		<InlineFilters className='flex-1'>
			<InlineFilterMultiSelect
				label={t('admin-admins:filters.field.abilities')}
				onValueChange={setAbilities}
				options={abilityOptions}
				value={abilities ?? []}
			/>
			{hasFilters && <InlineFiltersReset onReset={resetAll} />}
		</InlineFilters>
	)
}

export { AdminsFilters }
