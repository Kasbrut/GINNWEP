import { useTranslation } from '@repo/i18n'
import { CircleX } from 'lucide-react'
import {
	type FieldValues,
	useFormContext,
	useFormState,
	useWatch
} from 'react-hook-form'
import { Button } from '#ui/button'
import { SheetFooter } from '#ui/sheet'

interface FiltersFormFooterProps<T extends FieldValues> {
	filterFields: Array<keyof T>
	onReset: () => void
}

function FiltersFormFooter<T extends FieldValues>({
	filterFields,
	onReset
}: FiltersFormFooterProps<T>) {
	const { t } = useTranslation()
	const form = useFormContext<T>()
	const { isDirty, isValid } = useFormState({ control: form.control })
	const values = useWatch<T>({ control: form.control }) as T

	const hasAppliedFilters = filterFields.some((field) => {
		const value = values?.[field]
		return value !== undefined && value !== null
	})

	return (
		<SheetFooter className='flex-row justify-between border-t'>
			<Button
				disabled={!(isDirty || hasAppliedFilters)}
				onClick={onReset}
				type='button'
				variant='destructive'
			>
				<CircleX />
				{t('shared:filters_sidebar.remove_filters', { count: 2 })}
			</Button>
			<Button disabled={!isValid} type='submit'>
				{t('shared:filters_sidebar.apply_filters')}
			</Button>
		</SheetFooter>
	)
}

export { FiltersFormFooter }
