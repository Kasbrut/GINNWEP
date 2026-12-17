import { useTranslation } from '@repo/i18n'
import { ChevronDown, X } from 'lucide-react'
import type { DateRange } from 'react-day-picker'
import { DateRangePicker, SingleDatePicker } from '#components/date-picker'
import { formatLocaleDate } from '#lib/dates'
import { Button } from '#ui/button'
import { ButtonGroup } from '#ui/button-group'

/**
 * Inline filter shell for the shared DateInput control.
 */
export function InlineFilterDateInput(props: {
	label: React.ReactNode
	value?: Date | null
	onValueChange: (value?: Date) => void
}) {
	const translation = useTranslation()

	return (
		<ButtonGroup className='min-w-0 shrink-0'>
			<SingleDatePicker
				setValue={props.onValueChange}
				trigger={
					<Button className='min-w-0' type='button' variant='outline'>
						<span className='min-w-0 truncate'>
							{props.value ? (
								<>
									<span>{props.label}</span>
									<span aria-hidden='true'>: </span>
									<span>{formatLocaleDate(props.value)}</span>
								</>
							) : (
								props.label
							)}
						</span>
						<ChevronDown data-icon='inline-end' />
					</Button>
				}
				value={props.value ?? undefined}
			/>
			{props.value && (
				<Button
					aria-label={translation.t('shared:inline_filters.clear')}
					onClick={() => props.onValueChange(undefined)}
					size='icon'
					type='button'
					variant='outline'
				>
					<X />
				</Button>
			)}
		</ButtonGroup>
	)
}

/**
 * Inline filter shell for the shared DateRangePicker control.
 * Uses the date-range picker popover directly so the calendar is not nested
 * inside another popover.
 */
export function InlineFilterDateRange(props: {
	label: React.ReactNode
	value?: DateRange
	onValueChange: (value?: DateRange) => void
	presets?: Array<'last_7_days' | 'this_month' | 'last_month'>
}) {
	const translation = useTranslation()
	let chipValue: React.ReactNode

	if (props.value?.from && props.value.to) {
		chipValue = `${formatLocaleDate(props.value.from)} - ${formatLocaleDate(
			props.value.to
		)}`
	} else if (props.value?.from) {
		chipValue = translation.t('shared:inline_filter_date.from', {
			date: formatLocaleDate(props.value.from)
		})
	} else if (props.value?.to) {
		chipValue = translation.t('shared:inline_filter_date.to', {
			date: formatLocaleDate(props.value.to)
		})
	}

	return (
		<ButtonGroup className='min-w-0 shrink-0'>
			<DateRangePicker
				desktopNumberOfMonths={2}
				hasConfirm
				presets={
					props.presets ?? ['last_7_days', 'this_month', 'last_month']
				}
				setValue={props.onValueChange}
				trigger={
					<Button className='min-w-0' type='button' variant='outline'>
						<span className='min-w-0 truncate'>
							{props.value?.from || props.value?.to ? (
								<>
									<span>{props.label}</span>
									<span aria-hidden='true'>: </span>
									<span>{chipValue}</span>
								</>
							) : (
								props.label
							)}
						</span>
						<ChevronDown data-icon='inline-end' />
					</Button>
				}
				value={props.value}
			/>
			{(props.value?.from || props.value?.to) && (
				<Button
					aria-label={translation.t('shared:inline_filters.clear')}
					onClick={() => props.onValueChange(undefined)}
					size='icon'
					type='button'
					variant='outline'
				>
					<X />
				</Button>
			)}
		</ButtonGroup>
	)
}
