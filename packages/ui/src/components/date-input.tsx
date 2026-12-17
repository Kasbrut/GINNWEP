import i18n, { useTranslation } from '@repo/i18n'
import { isAfter, isBefore, isSameDay, startOfDay } from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { type ChangeEvent, type Ref, useEffect, useRef, useState } from 'react'
import { isMatch, type Matcher } from 'react-day-picker'
import { flushSync } from 'react-dom'
import { z } from 'zod'
import { SingleDatePicker } from '#components/date-picker'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput
} from '#ui/input-group'

type DatePart = 'day' | 'month' | 'year'
type DateInputInvalidReason = 'incomplete' | 'invalid' | 'disabled'

interface InvalidDateInputValue {
	value: string
	isValid: false
	reason: DateInputInvalidReason
}

type DateInputValue = Date | null | InvalidDateInputValue

const NON_DIGITS = /\D/g

function isInvalidDateInputValue(
	value: DateInputValue | undefined
): value is InvalidDateInputValue {
	return Boolean(value && !(value instanceof Date) && !value.isValid)
}

/**
 * Gets the date order and separator for the current locale.
 */
function getDateFormat(locale: string) {
	const parts = new Intl.DateTimeFormat(locale).formatToParts(
		new Date(2001, 10, 22)
	)
	const order = parts.flatMap((part) =>
		part.type === 'day' || part.type === 'month' || part.type === 'year'
			? [part.type]
			: []
	) satisfies DatePart[]
	const separator =
		parts.find((part) => part.type === 'literal')?.value.trim() || '/'

	return {
		order,
		separator,
		placeholder: order
			.map((part) => ({ day: 'dd', month: 'mm', year: 'yyyy' })[part])
			.join(separator)
	}
}

function dateToText(
	date: Date,
	format: ReturnType<typeof getDateFormat>
): string {
	const values = {
		day: String(date.getDate()).padStart(2, '0'),
		month: String(date.getMonth() + 1).padStart(2, '0'),
		year: String(date.getFullYear()).padStart(4, '0')
	}
	return format.order.map((p) => values[p]).join(format.separator)
}

/**
 * Formats typed digits and returns a Date only when the value is complete and valid.
 */
function textToDate(text: string, format: ReturnType<typeof getDateFormat>) {
	const digits = text.replace(NON_DIGITS, '').slice(0, 8)
	const groups: string[] = []
	const values: Partial<Record<DatePart, number>> = {}
	let i = 0
	for (const part of format.order) {
		const len = part === 'year' ? 4 : 2
		const slice = digits.slice(i, i + len)
		if (!slice) {
			break
		}
		groups.push(slice)
		values[part] = Number(slice)
		i += len
	}
	const display = groups.join(format.separator)
	if (
		digits.length !== 8 ||
		values.year === undefined ||
		values.month === undefined ||
		values.day === undefined
	) {
		return { display, date: undefined, isComplete: digits.length === 8 }
	}
	const date = new Date(values.year, values.month - 1, values.day)
	const valid =
		date.getFullYear() === values.year &&
		date.getMonth() === values.month - 1 &&
		date.getDate() === values.day
	return { display, date: valid ? date : undefined, isComplete: true }
}

function dateInputValueToText(
	value: DateInputValue | undefined,
	format: ReturnType<typeof getDateFormat>
) {
	if (value instanceof Date) {
		return dateToText(startOfDay(value), format)
	}
	if (isInvalidDateInputValue(value)) {
		return value.value
	}
	return ''
}

function formatDateInputValidationDate(date: Date) {
	return dateToText(startOfDay(date), getDateFormat(i18n.language))
}

function getDateInputValidationDate(value: DateInputValue) {
	if (value instanceof Date) {
		return startOfDay(value)
	}
	if (isInvalidDateInputValue(value) && value.reason === 'disabled') {
		return textToDate(value.value, getDateFormat(i18n.language)).date
	}
}

/**
 * Text date input with a calendar picker button.
 */
function DateInput(props: {
	value?: DateInputValue
	onChange: (value: DateInputValue) => void
	onBlur?: () => void
	name: string
	disabled?: boolean
	disabledDates?: Matcher | Matcher[]
	'aria-invalid'?: boolean
	ref?: Ref<HTMLInputElement>
}) {
	const { i18n, t } = useTranslation()
	const format = getDateFormat(i18n.language)
	const [text, setText] = useState(() =>
		dateInputValueToText(props.value, format)
	)
	const lastManualTextRef = useRef<string | null>(null)

	useEffect(() => {
		setText((current) => {
			const fmt = getDateFormat(i18n.language)
			const currentDate = textToDate(current, fmt).date
			if (isInvalidDateInputValue(props.value)) {
				return props.value.value
			}
			if (!props.value && lastManualTextRef.current === current) {
				return current
			}
			lastManualTextRef.current = null
			if (
				currentDate &&
				props.value instanceof Date &&
				isSameDay(currentDate, props.value)
			) {
				return current
			}
			return props.value instanceof Date
				? dateToText(startOfDay(props.value), fmt)
				: ''
		})
	}, [props.value, i18n.language])

	function emitDate(date: Date, display: string) {
		const day = startOfDay(date)
		if (props.disabledDates && isMatch(day, props.disabledDates)) {
			props.onChange({
				value: display,
				isValid: false,
				reason: 'disabled'
			})
			return
		}
		props.onChange(day)
	}

	function handleChange(event: ChangeEvent<HTMLInputElement>) {
		const input = event.currentTarget
		const raw = input.value
		const rawCursor = input.selectionStart ?? raw.length
		const digitsBefore = raw
			.slice(0, rawCursor)
			.replace(NON_DIGITS, '').length
		const { display, date, isComplete } = textToDate(raw, format)
		let cursor = 0
		let count = 0
		for (let i = 0; i < display.length && count < digitsBefore; i++) {
			cursor = i + 1
			if (display[i] >= '0' && display[i] <= '9') {
				count++
			}
		}
		lastManualTextRef.current = display
		flushSync(() => setText(display))
		input.setSelectionRange(cursor, cursor)
		if (!display) {
			props.onChange(null)
			return
		}
		if (!date) {
			props.onChange({
				value: display,
				isValid: false,
				reason: isComplete ? 'invalid' : 'incomplete'
			})
			return
		}
		emitDate(date, display)
	}

	function handleCalendarChange(date?: Date) {
		const nextDate = date ? startOfDay(date) : undefined
		lastManualTextRef.current = null
		setText(nextDate ? dateToText(nextDate, format) : '')
		if (!nextDate) {
			props.onChange(null)
			return
		}
		emitDate(nextDate, dateToText(nextDate, format))
	}

	return (
		<InputGroup data-disabled={props.disabled || undefined}>
			<InputGroupInput
				aria-invalid={
					props['aria-invalid'] ||
					isInvalidDateInputValue(props.value) ||
					undefined
				}
				disabled={props.disabled}
				id={props.name}
				inputMode='numeric'
				name={props.name}
				onBlur={props.onBlur}
				onChange={handleChange}
				placeholder={format.placeholder}
				ref={props.ref}
				type='text'
				value={text}
			/>
			<InputGroupAddon align='inline-end'>
				<SingleDatePicker
					disabled={props.disabledDates}
					setValue={handleCalendarChange}
					trigger={
						<InputGroupButton
							aria-label={t('shared:date_input.open_calendar')}
							disabled={props.disabled}
							size='icon-xs'
						>
							<CalendarIcon />
						</InputGroupButton>
					}
					value={
						props.value instanceof Date
							? startOfDay(props.value)
							: undefined
					}
				/>
			</InputGroupAddon>
		</InputGroup>
	)
}

const dateInputUnion = () =>
	z.union(
		[
			z.date(),
			z.object({
				value: z.string(),
				isValid: z.literal(false),
				reason: z.enum(['incomplete', 'invalid', 'disabled'])
			})
		],
		{ error: i18n.t('shared:date_input.validation.invalid_date') }
	)

/**
 * Required date schema. Rejects null and invalid payloads with a translated message.
 */
const dateInputSchema = dateInputUnion().refine(
	(value) => value instanceof Date,
	{ message: i18n.t('shared:date_input.validation.invalid_date') }
)

/**
 * Required date schema with a minimum allowed date.
 */
function withDateInputMinDate(minDate: Date) {
	const minDay = startOfDay(minDate)
	return dateInputUnion().superRefine((value, ctx) => {
		const day = getDateInputValidationDate(value)
		if (!day) {
			ctx.addIssue({
				code: 'custom',
				message: i18n.t('shared:date_input.validation.invalid_date')
			})
			return
		}
		if (isBefore(day, minDay)) {
			ctx.addIssue({
				code: 'custom',
				message: i18n.t('shared:date_input.validation.min_date', {
					minDate: formatDateInputValidationDate(minDay)
				})
			})
		}
	})
}

/**
 * Required date schema with a maximum allowed date.
 */
function withDateInputMaxDate(maxDate: Date) {
	const maxDay = startOfDay(maxDate)
	return dateInputUnion().superRefine((value, ctx) => {
		const day = getDateInputValidationDate(value)
		if (!day) {
			ctx.addIssue({
				code: 'custom',
				message: i18n.t('shared:date_input.validation.invalid_date')
			})
			return
		}
		if (isAfter(day, maxDay)) {
			ctx.addIssue({
				code: 'custom',
				message: i18n.t('shared:date_input.validation.max_date', {
					maxDate: formatDateInputValidationDate(maxDay)
				})
			})
		}
	})
}

/**
 * Required date schema with a minimum and maximum allowed date.
 */
function withDateInputRange(minDate: Date, maxDate: Date) {
	const minDay = startOfDay(minDate)
	const maxDay = startOfDay(maxDate)
	return dateInputUnion().superRefine((value, ctx) => {
		const day = getDateInputValidationDate(value)
		if (!day) {
			ctx.addIssue({
				code: 'custom',
				message: i18n.t('shared:date_input.validation.invalid_date')
			})
			return
		}
		if (isBefore(day, minDay) || isAfter(day, maxDay)) {
			ctx.addIssue({
				code: 'custom',
				message: i18n.t('shared:date_input.validation.range', {
					minDate: formatDateInputValidationDate(minDay),
					maxDate: formatDateInputValidationDate(maxDay)
				})
			})
		}
	})
}

/**
 * Required date schema that blocks specific dates.
 */
function withDateInputDisabledDates(disabledDates: Date[]) {
	const disabledDays = disabledDates.map((date) => startOfDay(date))
	return dateInputUnion().superRefine((value, ctx) => {
		if (!(value instanceof Date)) {
			ctx.addIssue({
				code: 'custom',
				message: i18n.t('shared:date_input.validation.invalid_date')
			})
			return
		}
		const day = startOfDay(value)
		if (disabledDays.some((disabled) => isSameDay(day, disabled))) {
			ctx.addIssue({
				code: 'custom',
				message: i18n.t('shared:date_input.validation.disabled_date')
			})
		}
	})
}

export {
	DateInput,
	dateInputSchema,
	isInvalidDateInputValue,
	withDateInputDisabledDates,
	withDateInputMaxDate,
	withDateInputMinDate,
	withDateInputRange,
	type DateInputInvalidReason,
	type DateInputValue,
	type InvalidDateInputValue
}
