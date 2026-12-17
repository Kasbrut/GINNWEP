import {
	AsYouType,
	type CountryCode,
	getCountries,
	getCountryCallingCode,
	isValidPhoneNumber,
	parsePhoneNumberFromString,
	parsePhoneNumberWithError
} from 'libphonenumber-js'

export type { CountryCode } from 'libphonenumber-js'

import i18n, { useTranslation } from '@repo/i18n'
import { ChevronsUpDown } from 'lucide-react'
import { type ChangeEvent, type Ref, useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { useMediaQuery } from '#hooks/use-media-query'
import { cn } from '#lib/utils'
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList
} from '#ui/command'
import { Drawer, DrawerContent, DrawerTitle } from '#ui/drawer'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput
} from '#ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '#ui/popover'

const COUNTRY_CODES = getCountries()
const DEFAULT_PREFIXES = [
	...new Set(
		COUNTRY_CODES.map((country) => `+${getCountryCallingCode(country)}`)
	)
]

interface InvalidPhoneInputValue {
	value: string
	isValid: false
	countryCode: CountryCode
}

type PhoneInputValue = string | null | InvalidPhoneInputValue

function isInvalidPhoneInputValue(
	value: PhoneInputValue | undefined
): value is InvalidPhoneInputValue {
	return Boolean(value && typeof value === 'object' && !value.isValid)
}

function getSystemCountry(locale?: string): CountryCode {
	const locales = [locale, navigator.language]

	for (const entry of locales) {
		if (!entry) {
			continue
		}
		try {
			const region = new Intl.Locale(entry).maximize().region
			if (COUNTRY_CODES.includes(region as CountryCode)) {
				return region as CountryCode
			}
		} catch {
			// Ignore malformed locale values from the browser and try the next one.
		}
	}

	return COUNTRY_CODES[0]
}

function buildE164(countryCode: CountryCode, nationalNumber: string) {
	const digits = [...nationalNumber]
		.filter((char) => char >= '0' && char <= '9')
		.join('')
	if (!digits) {
		return ''
	}
	// Parse as national for the given country so trunk prefixes are normalized.
	const parsed = parsePhoneNumberFromString(nationalNumber, countryCode)
	if (parsed?.isValid()) {
		return parsed.number
	}
	return `+${getCountryCallingCode(countryCode)}${digits}`
}

function buildValidE164(countryCode: CountryCode, nationalNumber: string) {
	const parsed = parsePhoneNumberFromString(nationalNumber, countryCode)
	return parsed?.isValid() ? parsed.number : ''
}

function buildPhoneInputValue(
	countryCode: CountryCode,
	nationalNumber: string
): PhoneInputValue {
	if (!nationalNumber.trim()) {
		return null
	}

	const e164 = buildValidE164(countryCode, nationalNumber)
	if (e164) {
		return e164
	}

	return {
		value: nationalNumber,
		isValid: false,
		countryCode
	}
}

function formatNational(countryCode: CountryCode, nationalNumber: string) {
	if (!nationalNumber) {
		return ''
	}
	return new AsYouType(countryCode).input(nationalNumber)
}

function formatParsedNational(
	countryCode: CountryCode,
	nationalNumber: string
) {
	if (!nationalNumber) {
		return ''
	}
	const countryCallingCode = getCountryCallingCode(countryCode)
	const parsed = parsePhoneNumberWithError(
		`+${countryCallingCode}${nationalNumber}`
	)
	const nationalFormat = parsed.format('NATIONAL', {
		nationalPrefix: false
	})
	const nationalFormatDigits = [...nationalFormat]
		.filter((char) => char >= '0' && char <= '9')
		.join('')
	if (nationalFormatDigits === nationalNumber) {
		return nationalFormat
	}

	return parsed
		.format('INTERNATIONAL')
		.slice(countryCallingCode.length + 1)
		.trim()
}

function normalizePrefix(prefix: string) {
	const digits = [...prefix]
		.filter((char) => char >= '0' && char <= '9')
		.join('')
	return digits ? `+${digits}` : ''
}

function buildCountryEntries(language: string, prefixes?: string[]) {
	const normalizedPrefixes = prefixes?.map(normalizePrefix).filter(Boolean)
	const allowedPrefixes = normalizedPrefixes
		? new Set(normalizedPrefixes)
		: undefined
	const regionDisplayNames = new Intl.DisplayNames([language], {
		type: 'region'
	})
	return COUNTRY_CODES.map((code) => ({
		code,
		dialCode: `+${getCountryCallingCode(code)}`,
		flag: String.fromCodePoint(
			...code
				.split('')
				.map(
					(char) => char.charCodeAt(0) + 0x1_f1_e6 - 'A'.charCodeAt(0)
				)
		),
		name: regionDisplayNames.of(code) ?? code
	}))
		.filter(
			(country) =>
				!allowedPrefixes || allowedPrefixes.has(country.dialCode)
		)
		.sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Phone number input with a country selector.
 */
function InputPhone(props: {
	value?: PhoneInputValue
	onChange: (value: PhoneInputValue) => void
	onBlur?: () => void
	defaultCountry?: CountryCode
	prefixes?: string[] | ((defaultPrefixes: string[]) => string[])
	name: string
	disabled?: boolean
	className?: string
	placeholder?: string
	'aria-invalid'?: boolean
	ref?: Ref<HTMLInputElement>
}) {
	const { t, i18n: i18nInstance } = useTranslation()
	const prefixes =
		typeof props.prefixes === 'function'
			? props.prefixes(DEFAULT_PREFIXES)
			: props.prefixes
	const countries = buildCountryEntries(i18nInstance.language, prefixes)
	const preferredCountry =
		props.defaultCountry ?? getSystemCountry(i18nInstance.language)
	const fallbackCountry = countries.some(
		(country) => country.code === preferredCountry
	)
		? preferredCountry
		: (countries[0]?.code ?? preferredCountry)
	const [isFocused, setIsFocused] = useState(false)
	const [open, setOpen] = useState(false)
	const isDesktop = useMediaQuery({ breakpoint: 'md' })
	const selectedCountryRef = useRef<HTMLDivElement | null>(null)
	const [countryCode, setCountryCode] = useState<CountryCode>(() => {
		const parsed =
			typeof props.value === 'string'
				? parsePhoneNumberFromString(props.value)
				: undefined
		return isInvalidPhoneInputValue(props.value)
			? props.value.countryCode
			: (parsed?.country ?? fallbackCountry)
	})
	const [phoneInput, setPhoneInput] = useState(() => {
		if (isInvalidPhoneInputValue(props.value)) {
			return props.value.value
		}

		const parsed =
			typeof props.value === 'string'
				? parsePhoneNumberFromString(props.value)
				: undefined
		return parsed
			? formatParsedNational(
					parsed.country ?? fallbackCountry,
					parsed.nationalNumber
				)
			: ''
	})

	useEffect(() => {
		if (isFocused || props.value === buildE164(countryCode, phoneInput)) {
			return
		}
		if (isInvalidPhoneInputValue(props.value)) {
			setCountryCode(props.value.countryCode)
			setPhoneInput(props.value.value)
			return
		}
		if (!props.value) {
			setPhoneInput('')
			return
		}
		const parsed = parsePhoneNumberFromString(props.value)
		if (!parsed) {
			return
		}
		if (parsed.country) {
			setCountryCode(parsed.country)
		}
		setPhoneInput(
			formatParsedNational(
				parsed.country ?? fallbackCountry,
				parsed.nationalNumber
			)
		)
	}, [props.value, fallbackCountry, countryCode, isFocused, phoneInput])

	useEffect(() => {
		if (countries.some((entry) => entry.code === countryCode)) {
			return
		}
		setCountryCode(fallbackCountry)
		setPhoneInput((currentPhoneInput) =>
			currentPhoneInput.startsWith('+')
				? currentPhoneInput
				: formatNational(fallbackCountry, currentPhoneInput)
		)
	}, [countries, countryCode, fallbackCountry])

	const selectedCountry =
		countries.find((entry) => entry.code === countryCode) ??
		countries.find((entry) => entry.code === fallbackCountry)
	const activeCountryCode = selectedCountry?.code ?? fallbackCountry

	useEffect(() => {
		if (!open) {
			return
		}

		const frame = window.requestAnimationFrame(() => {
			selectedCountryRef.current?.scrollIntoView({
				block: 'center'
			})
		})

		return () => window.cancelAnimationFrame(frame)
	}, [open])

	function handleCountryChange(nextCountryCode: CountryCode) {
		const nextPhoneInput = formatNational(nextCountryCode, phoneInput)
		setCountryCode(nextCountryCode)
		setPhoneInput(nextPhoneInput)
		setOpen(false)
		props.onChange(buildPhoneInputValue(nextCountryCode, nextPhoneInput))
	}

	function handleChange(event: ChangeEvent<HTMLInputElement>) {
		const input = event.currentTarget.value
		if (!input) {
			setPhoneInput('')
			props.onChange(null)
			return
		}
		if (input.startsWith('+')) {
			const parsed = parsePhoneNumberFromString(input)
			if (
				parsed?.country &&
				parsed.isValid() &&
				countries.some((entry) => entry.code === parsed.country)
			) {
				setCountryCode(parsed.country)
				const nextPhoneInput = formatParsedNational(
					parsed.country,
					parsed.nationalNumber
				)
				setPhoneInput(nextPhoneInput)
				props.onChange(parsed.number)
				return
			}
			const nextPhoneInput = new AsYouType().input(input) || input
			setPhoneInput(nextPhoneInput)
			props.onChange({
				value: nextPhoneInput,
				isValid: false,
				countryCode: activeCountryCode
			})
			return
		}

		const parsed = parsePhoneNumberFromString(input, activeCountryCode)
		const digits = [...input]
			.filter((char) => char >= '0' && char <= '9')
			.join('')
		const parsedNationalNumber = parsed?.nationalNumber
		const hasTrunkPrefix = Boolean(
			parsed?.isValid() &&
				parsedNationalNumber &&
				digits.length > parsedNationalNumber.length &&
				digits.endsWith(parsedNationalNumber)
		)
		const nextNationalNumber =
			hasTrunkPrefix && parsedNationalNumber
				? formatParsedNational(activeCountryCode, parsedNationalNumber)
				: formatNational(activeCountryCode, input)
		setPhoneInput(nextNationalNumber)
		props.onChange(
			buildPhoneInputValue(activeCountryCode, nextNationalNumber)
		)
	}

	const trigger = (
		<InputGroupButton
			aria-label={t('shared:input_phone.select_country')}
			className='h-8 font-normal md:h-6'
			disabled={props.disabled}
			onClick={isDesktop ? undefined : () => setOpen(true)}
		>
			<span className='text-base leading-none'>
				{selectedCountry?.flag}
			</span>
			<span className='text-muted-foreground text-xs'>
				+{getCountryCallingCode(activeCountryCode)}
			</span>
			<ChevronsUpDown data-icon='inline-end' />
		</InputGroupButton>
	)

	const countryCommand = (
		<Command
			className='pb-0'
			defaultValue={activeCountryCode}
			key={String(open)}
		>
			<CommandInput
				autoFocus={isDesktop}
				inputMode='search'
				placeholder={t('shared:input_phone.search')}
			/>
			<CommandList className='max-h-none md:max-h-60'>
				<CommandEmpty>{t('shared:input_phone.empty')}</CommandEmpty>
				<CommandGroup className='pb-0'>
					{countries.map((country) => (
						<CommandItem
							className='min-h-11 justify-start font-normal md:min-h-8'
							data-checked={countryCode === country.code}
							key={country.code}
							keywords={[country.name, country.dialCode]}
							onSelect={() => handleCountryChange(country.code)}
							ref={
								activeCountryCode === country.code
									? selectedCountryRef
									: undefined
							}
							value={country.code}
						>
							<span className='text-base leading-none'>
								{country.flag}
							</span>
							<span className='flex-1 truncate text-left'>
								{country.name}
							</span>
							<span className='text-muted-foreground text-xs'>
								{country.dialCode}
							</span>
						</CommandItem>
					))}
				</CommandGroup>
			</CommandList>
		</Command>
	)

	return (
		<InputGroup
			className={cn('h-11 md:h-9', props.className)}
			data-disabled={props.disabled || undefined}
		>
			<InputGroupAddon align='inline-start'>
				{isDesktop ? (
					<Popover onOpenChange={setOpen} open={open}>
						<PopoverTrigger render={trigger} />
						<PopoverContent align='start' className='w-72 p-0'>
							{countryCommand}
						</PopoverContent>
					</Popover>
				) : (
					<>
						{trigger}
						<Drawer onOpenChange={setOpen} open={open}>
							<DrawerContent className='p-0'>
								<DrawerTitle className='sr-only'>
									{t('shared:input_phone.select_country')}
								</DrawerTitle>
								{countryCommand}
							</DrawerContent>
						</Drawer>
					</>
				)}
			</InputGroupAddon>
			<InputGroupInput
				aria-invalid={props['aria-invalid']}
				disabled={props.disabled}
				id={props.name}
				inputMode='tel'
				name={props.name}
				onBlur={() => {
					setIsFocused(false)
					props.onBlur?.()
				}}
				onChange={handleChange}
				onFocus={() => setIsFocused(true)}
				placeholder={props.placeholder}
				ref={props.ref}
				type='tel'
				value={phoneInput}
			/>
		</InputGroup>
	)
}

/**
 * Creates a Zod schema for a required E.164 phone number string.
 */
function phoneSchema() {
	return z
		.union(
			[
				z.string(),
				z.object({
					value: z.string(),
					isValid: z.literal(false),
					countryCode: z.string()
				})
			],
			{
				error: i18n.t(
					'shared:input_phone.validation.invalid_phone_number'
				)
			}
		)
		.refine(
			(value) => typeof value === 'string' && isValidPhoneNumber(value),
			{
				message: i18n.t(
					'shared:input_phone.validation.invalid_phone_number'
				)
			}
		)
}

/**
 * Creates a Zod schema for an optional E.164 phone number string.
 */
function optionalPhoneSchema() {
	return z
		.union([
			z.string(),
			z.null(),
			z.object({
				value: z.string(),
				isValid: z.literal(false),
				countryCode: z.string()
			})
		])
		.optional()
		.refine(
			(value) =>
				!value ||
				(typeof value === 'string' && isValidPhoneNumber(value)),
			{
				message: i18n.t(
					'shared:input_phone.validation.invalid_phone_number'
				)
			}
		)
}

export {
	InputPhone,
	buildE164,
	phoneSchema,
	optionalPhoneSchema,
	isInvalidPhoneInputValue,
	type InvalidPhoneInputValue,
	type PhoneInputValue
}
