import i18n, { useTranslation } from '@repo/i18n'
import {
	converter,
	formatCss,
	formatHex,
	formatHex8,
	parse,
	toGamut
} from 'culori'
import { Pipette, X } from 'lucide-react'
import {
	createContext,
	use,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState
} from 'react'
import { HexAlphaColorPicker, HexColorPicker } from 'react-colorful'
import { z } from 'zod'
import { cn } from '#lib/utils'
import { Button } from '#ui/button'
import { Input } from '#ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '#ui/popover'

/* ------------------------------ Color Helpers ----------------------------- */

const toOklch = converter('oklch')
const toHsl = converter('hsl')
const gamutRgb = toGamut('rgb', 'oklch')

const DEFAULT_OKLCH = 'oklch(0 0 0)'

function colorToOklch(input: string): string | null {
	const parsed = parse(input.trim())
	if (!parsed) {
		return null
	}
	const oklch = toOklch(parsed)
	return formatCss(oklch)
}

function oklchToHex(oklch: string): string {
	const parsed = parse(oklch)
	if (!parsed) {
		return '#000000'
	}
	return formatHex(gamutRgb(parsed))
}

function oklchToHex8(oklch: string): string {
	const parsed = parse(oklch)
	if (!parsed) {
		return '#000000ff'
	}
	return formatHex8(gamutRgb(parsed))
}

type ColorFormat = 'hex' | 'rgb' | 'hsl' | 'oklch'

const FORMAT_ORDER: ColorFormat[] = ['hex', 'rgb', 'hsl', 'oklch']

function formatForDisplay(oklch: string, format: ColorFormat): string {
	const parsed = parse(oklch)
	if (!parsed) {
		return oklch
	}

	// biome-ignore lint/style/useDefaultSwitchClause: exaustive switch
	switch (format) {
		case 'hex': {
			const rgb = gamutRgb(parsed)
			return parsed.alpha != null && parsed.alpha < 1
				? formatHex8(rgb)
				: formatHex(rgb)
		}
		case 'rgb': {
			const rgb = gamutRgb(parsed)
			const r = Math.round(rgb.r * 255)
			const g = Math.round(rgb.g * 255)
			const b = Math.round(rgb.b * 255)
			return rgb.alpha != null && rgb.alpha < 1
				? `rgb(${r} ${g} ${b} / ${Math.round(rgb.alpha * 100)}%)`
				: `rgb(${r} ${g} ${b})`
		}
		case 'hsl': {
			const hsl = toHsl(gamutRgb(parsed))
			const h = Math.round(hsl.h ?? 0)
			const s = Math.round(hsl.s * 100)
			const l = Math.round(hsl.l * 100)
			return hsl.alpha != null && hsl.alpha < 1
				? `hsl(${h} ${s}% ${l}% / ${Math.round(hsl.alpha * 100)}%)`
				: `hsl(${h} ${s}% ${l}%)`
		}
		case 'oklch':
			return oklch
	}
}

/* --------------------------------- Context -------------------------------- */

interface ColorPickerContextValue {
	state: {
		oklchValue: string
		hexValue: string
		hasValue: boolean
		invalidInput: string | null
	}
	actions: {
		setFromHex: (hex: string) => void
		setFromInput: (value: string) => boolean
		setFromPalette: (oklch: string) => void
		setFromEyeDropper: (srgbHex: string) => void
		clear: () => void
		clearInvalidInput: () => void
	}
	meta: {
		alpha: boolean
		disabled: boolean
	}
}

const ColorPickerContext = createContext<ColorPickerContextValue | null>(null)

/**
 * Hook to access the ColorPicker context from within a `<ColorPicker>` tree.
 * Throws if called outside a `<ColorPicker>` root.
 */
function useColorPicker(): ColorPickerContextValue {
	const ctx = use(ColorPickerContext)
	if (!ctx) {
		throw new Error('useColorPicker must be used within a <ColorPicker>')
	}
	return ctx
}

/* ------------------------------- ColorPicker ------------------------------ */

interface ColorPickerProps {
	value?: string | null
	onValueChange?: (oklch: string | null) => void
	onInvalidInput?: (event: { value: string }) => void
	defaultValue?: string
	clearValue?: string | null
	alpha?: boolean
	disabled?: boolean
	name?: string
	className?: string
	children: React.ReactNode
}

/**
 * Root wrapper for the color picker. Value is always an OKLCH CSS string.
 * Internally converts to/from HEX for the picker canvas using `culori`.
 *
 * @example
 * ```tsx
 * <ColorPicker value={color} onValueChange={setColor}>
 *   <ColorPickerTrigger />
 *   <ColorPickerContent>
 *     <ColorPickerArea />
 *     <ColorPickerFormatInput />
 *   </ColorPickerContent>
 * </ColorPicker>
 * ```
 */
function ColorPicker({
	value,
	onValueChange,
	onInvalidInput,
	defaultValue = DEFAULT_OKLCH,
	clearValue = null,
	alpha = false,
	disabled = false,
	name,
	className,
	children
}: ColorPickerProps) {
	const [colorValue, setColorValue] = useState<string | null>(() =>
		value === undefined ? defaultValue : value
	)
	const [invalidInput, setInvalidInput] = useState<string | null>(null)

	const onValueChangeRef = useRef(onValueChange)
	onValueChangeRef.current = onValueChange
	const onInvalidInputRef = useRef(onInvalidInput)
	onInvalidInputRef.current = onInvalidInput
	const colorValueRef = useRef(colorValue)
	colorValueRef.current = colorValue

	useEffect(() => {
		if (value === undefined) {
			return
		}
		const nextValue = value ?? null
		if (nextValue === colorValueRef.current) {
			return
		}
		setColorValue(nextValue)
		setInvalidInput(null)
	}, [value])

	const oklchValue = colorValue ?? defaultValue
	const hasValue = colorValue !== null
	const hexValue = useMemo(
		() => (alpha ? oklchToHex8(oklchValue) : oklchToHex(oklchValue)),
		[oklchValue, alpha]
	)

	const updateColor = useCallback((newOklch: string) => {
		setColorValue(newOklch)
		setInvalidInput(null)
		onValueChangeRef.current?.(newOklch)
	}, [])

	const setFromHex = useCallback(
		(hex: string) => {
			const oklch = colorToOklch(hex)
			if (oklch) {
				updateColor(oklch)
			}
		},
		[updateColor]
	)

	const setFromInput = useCallback(
		(input: string) => {
			const oklch = colorToOklch(input)
			if (oklch) {
				updateColor(oklch)
				return true
			}
			setInvalidInput(input)
			onInvalidInputRef.current?.({ value: input })
			return false
		},
		[updateColor]
	)

	const setFromPalette = useCallback(
		(paletteColor: string) => {
			// Normalize to oklch: palette items may be in any CSS color format
			// (#hex, rgb(), hsl()…) and internal state must stay oklch so the
			// API contract with `onValueChange` and the selected-swatch equality
			// check in `ColorPickerPalette` both work consistently.
			const oklch = colorToOklch(paletteColor)
			if (oklch) {
				updateColor(oklch)
			}
		},
		[updateColor]
	)

	const setFromEyeDropper = useCallback(
		(srgbHex: string) => {
			const oklch = colorToOklch(srgbHex)
			if (oklch) {
				updateColor(oklch)
			}
		},
		[updateColor]
	)

	const clear = useCallback(() => {
		setColorValue(clearValue)
		setInvalidInput(null)
		onValueChangeRef.current?.(clearValue)
	}, [clearValue])

	const clearInvalidInput = useCallback(() => {
		setInvalidInput(null)
	}, [])

	const actions = useMemo(
		() => ({
			setFromHex,
			setFromInput,
			setFromPalette,
			setFromEyeDropper,
			clear,
			clearInvalidInput
		}),
		[
			setFromHex,
			setFromInput,
			setFromPalette,
			setFromEyeDropper,
			clear,
			clearInvalidInput
		]
	)

	const meta = useMemo(() => ({ alpha, disabled }), [alpha, disabled])

	const ctx: ColorPickerContextValue = useMemo(
		() => ({
			state: { oklchValue, hexValue, hasValue, invalidInput },
			actions,
			meta
		}),
		[oklchValue, hexValue, hasValue, invalidInput, actions, meta]
	)

	return (
		<ColorPickerContext value={ctx}>
			<Popover>
				<div className={cn('inline-flex', className)}>
					{children}
					{name && colorValue !== null && (
						<input name={name} type='hidden' value={colorValue} />
					)}
				</div>
			</Popover>
		</ColorPickerContext>
	)
}

/* --------------------------- ColorPickerTrigger --------------------------- */

interface ColorPickerTriggerProps {
	placeholder?: string
	className?: string
}

/**
 * Button trigger that shows the current color swatch and opens the picker popover.
 */
function ColorPickerTrigger({
	placeholder,
	className
}: ColorPickerTriggerProps) {
	const { t } = useTranslation()
	const { state, meta } = useColorPicker()

	return (
		<PopoverTrigger
			render={
				<Button
					className={cn('justify-start gap-2 font-normal', className)}
					disabled={meta.disabled}
					variant='outline'
				/>
			}
		>
			<span
				className='size-4 shrink-0 rounded-sm border border-border'
				style={{ backgroundColor: state.oklchValue }}
			/>
			<span
				className={cn(
					'truncate text-sm',
					!state.hasValue && 'text-muted-foreground'
				)}
			>
				{state.hasValue
					? formatForDisplay(state.oklchValue, 'hex')
					: (placeholder ?? t('shared:color_picker.placeholder'))}
			</span>
		</PopoverTrigger>
	)
}

/* --------------------------- ColorPickerContent --------------------------- */

interface ColorPickerContentProps {
	className?: string
	align?: 'start' | 'center' | 'end'
	side?: 'top' | 'bottom'
	children: React.ReactNode
}

/**
 * Popover wrapper for the picker content.
 */
function ColorPickerContent({
	className,
	align = 'start',
	side = 'bottom',
	children
}: ColorPickerContentProps) {
	return (
		<PopoverContent
			align={align}
			className={cn('w-64 p-3', className)}
			side={side}
		>
			{children}
		</PopoverContent>
	)
}

/* ----------------------------- ColorPickerArea ---------------------------- */

interface ColorPickerAreaProps {
	className?: string
}

/**
 * Saturation/brightness picker area using react-colorful.
 */
function ColorPickerArea({ className }: ColorPickerAreaProps) {
	const { state, actions, meta } = useColorPicker()

	const Picker = meta.alpha ? HexAlphaColorPicker : HexColorPicker

	return (
		<div
			className={cn(
				'[&_.react-colorful]:!w-full [&_.react-colorful]:rounded-lg [&_.react-colorful]:border-0 [&_.react-colorful]:shadow-none',
				'[&_.react-colorful__saturation]:!rounded-t-lg [&_.react-colorful__last-control]:!rounded-b-lg',
				'[&_.react-colorful__pointer]:!h-4 [&_.react-colorful__pointer]:!w-4 [&_.react-colorful__pointer]:border-2 [&_.react-colorful__pointer]:border-white [&_.react-colorful__pointer]:shadow-md',
				'[&_.react-colorful__hue]:!h-2.5 [&_.react-colorful__alpha]:!h-2.5',
				className
			)}
		>
			<Picker color={state.hexValue} onChange={actions.setFromHex} />
		</div>
	)
}

/* --------------------------- ColorPickerSliders --------------------------- */

interface ColorPickerSlidersProps {
	className?: string
}

/**
 * Hue and alpha sliders rendered below the picker area.
 * Already included in `<ColorPickerArea />` via react-colorful.
 */
function ColorPickerSliders({ className }: ColorPickerSlidersProps) {
	const { t } = useTranslation()
	const { state, actions, meta } = useColorPicker()
	const parsed = useMemo(() => parse(state.oklchValue), [state.oklchValue])

	const hue =
		parsed?.mode === 'oklch'
			? Math.round((parsed as { h?: number }).h ?? 0)
			: 0
	const alphaValue = parsed?.alpha ?? 1

	const handleHueChange = useCallback(
		(e: React.ChangeEvent<HTMLInputElement>) => {
			if (!parsed) {
				return
			}
			// Clone before mutating: culori's converter returns the same
			// reference when input is already in target mode, and `parsed`
			// is memoized — mutating it would corrupt the next render.
			const oklch = { ...toOklch(parsed), h: Number(e.target.value) }
			const css = formatCss(oklch)
			actions.setFromInput(css)
		},
		[parsed, actions]
	)

	const handleAlphaChange = useCallback(
		(e: React.ChangeEvent<HTMLInputElement>) => {
			if (!parsed) {
				return
			}
			const oklch = {
				...toOklch(parsed),
				alpha: Number(e.target.value) / 100
			}
			const css = formatCss(oklch)
			actions.setFromInput(css)
		},
		[parsed, actions]
	)

	return (
		<div className={cn('flex flex-col gap-2', className)}>
			<div className='flex items-center gap-2'>
				<span className='w-6 text-[10px] text-muted-foreground'>
					{t('shared:color_picker.hue_short')}
				</span>
				<input
					aria-label={t('shared:color_picker.hue')}
					className='h-2.5 flex-1 cursor-pointer appearance-none rounded-full bg-gradient-to-r from-red-500 via-blue-500 via-cyan-500 via-green-500 via-purple-500 via-yellow-500 to-red-500 accent-white [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-md'
					disabled={meta.disabled}
					max={360}
					min={0}
					onChange={handleHueChange}
					type='range'
					value={hue}
				/>
			</div>
			{meta.alpha && (
				<div className='flex items-center gap-2'>
					<span className='w-6 text-[10px] text-muted-foreground'>
						{t('shared:color_picker.alpha_short')}
					</span>
					<input
						aria-label={t('shared:color_picker.alpha')}
						className='h-2.5 flex-1 cursor-pointer appearance-none rounded-full accent-white [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-md'
						disabled={meta.disabled}
						max={100}
						min={0}
						onChange={handleAlphaChange}
						style={{
							background: `linear-gradient(to right, transparent, ${oklchToHex(state.oklchValue)})`
						}}
						type='range'
						value={Math.round(alphaValue * 100)}
					/>
				</div>
			)}
		</div>
	)
}

/* ------------------------- ColorPickerEyeDropper -------------------------- */

interface ColorPickerEyeDropperProps {
	className?: string
}

/**
 * Button that opens the browser's native EyeDropper API. Renders nothing
 * if the API is not supported.
 */
function ColorPickerEyeDropper({ className }: ColorPickerEyeDropperProps) {
	const { t } = useTranslation()
	const { actions, meta } = useColorPicker()

	const supported = typeof window !== 'undefined' && 'EyeDropper' in window

	if (!supported) {
		return null
	}

	async function handleClick() {
		try {
			const dropper = new (
				window as unknown as {
					EyeDropper: new () => {
						open(): Promise<{ sRGBHex: string }>
					}
				}
			).EyeDropper()
			const result = await dropper.open()
			actions.setFromEyeDropper(result.sRGBHex)
		} catch {
			// User cancelled or API error — silently ignore
		}
	}

	return (
		<Button
			className={className}
			disabled={meta.disabled}
			onClick={handleClick}
			size='icon-sm'
			title={t('shared:color_picker.eyedropper')}
			type='button'
			variant='outline'
		>
			<Pipette className='size-3.5' />
		</Button>
	)
}

/* ------------------------- ColorPickerFormatInput ------------------------- */

interface ColorPickerFormatInputProps {
	defaultFormat?: ColorFormat
	className?: string
}

/**
 * Text input showing the current color in a user-selected format (HEX, RGB, HSL, OKLCH).
 * Includes a button row to cycle through formats.
 */
function ColorPickerFormatInput({
	defaultFormat = 'hex',
	className
}: ColorPickerFormatInputProps) {
	const { t } = useTranslation()
	const { state, actions, meta } = useColorPicker()
	const [format, setFormat] = useState<ColorFormat>(defaultFormat)
	const [editingValue, setEditingValue] = useState<string | null>(null)

	const displayValue = state.hasValue
		? formatForDisplay(state.oklchValue, format)
		: ''

	function handleBlur() {
		if (editingValue === null) {
			return
		}
		const nextValue = editingValue.trim()
		if (!nextValue) {
			actions.clear()
			setEditingValue(null)
			return
		}
		if (editingValue !== displayValue) {
			const accepted = actions.setFromInput(editingValue)
			if (!accepted) {
				return
			}
		}
		setEditingValue(null)
	}

	function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
		if (e.key === 'Enter') {
			e.currentTarget.blur()
		}
	}

	return (
		<div className={cn('flex flex-col gap-1.5', className)}>
			<div className='flex rounded-md border border-border'>
				{FORMAT_ORDER.map((f) => (
					<button
						className={cn(
							'flex-1 py-1 font-medium text-[10px] uppercase transition-colors first:rounded-l-[calc(var(--radius-md)-1px)] last:rounded-r-[calc(var(--radius-md)-1px)] disabled:pointer-events-none disabled:opacity-50',
							f === format
								? 'bg-muted text-foreground'
								: 'text-muted-foreground hover:text-foreground'
						)}
						disabled={meta.disabled}
						key={f}
						onClick={() => setFormat(f)}
						type='button'
					>
						{t(`shared:color_picker.format.${f}`)}
					</button>
				))}
			</div>
			<Input
				aria-invalid={state.invalidInput ? true : undefined}
				className='h-7 font-mono text-xs'
				disabled={meta.disabled}
				onBlur={handleBlur}
				onChange={(e) => {
					actions.clearInvalidInput()
					setEditingValue(e.target.value)
				}}
				onFocus={() => {
					actions.clearInvalidInput()
					setEditingValue(displayValue)
				}}
				onKeyDown={handleKeyDown}
				value={editingValue ?? displayValue}
			/>
		</div>
	)
}

/* --------------------------- ColorPickerClear ---------------------------- */

interface ColorPickerClearProps {
	className?: string
}

/**
 * Button that clears the current color to the root `clearValue`.
 */
function ColorPickerClear({ className }: ColorPickerClearProps) {
	const { t } = useTranslation()
	const { actions, meta } = useColorPicker()

	return (
		<Button
			aria-label={t('shared:color_picker.clear')}
			className={className}
			disabled={meta.disabled}
			onClick={actions.clear}
			size='icon-sm'
			title={t('shared:color_picker.clear')}
			type='button'
			variant='outline'
		>
			<X className='size-3.5' />
		</Button>
	)
}

/* --------------------------- ColorPickerPalette --------------------------- */

interface ColorPickerPaletteProps {
	colors: string[]
	className?: string
}

/**
 * Grid of preset color swatches. Clicking a swatch sets it as the current color.
 */
function ColorPickerPalette({ colors, className }: ColorPickerPaletteProps) {
	const { t } = useTranslation()
	const { state, actions, meta } = useColorPicker()

	if (colors.length === 0) {
		return null
	}

	return (
		<div className={cn('flex flex-col gap-1.5', className)}>
			<span className='font-medium text-[10px] text-muted-foreground'>
				{t('shared:color_picker.presets')}
			</span>
			<div className='flex flex-wrap gap-1'>
				{colors.map((color) => {
					// Normalize palette entries to oklch before comparing:
					// palette may be in #hex, rgb(), etc. — raw equality never matches.
					const selected =
						state.hasValue &&
						colorToOklch(color) === state.oklchValue
					return (
						<button
							aria-label={formatForDisplay(color, 'hex')}
							aria-pressed={selected}
							className={cn(
								'size-6 rounded-sm border border-border transition-all hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50',
								selected &&
									'ring-2 ring-ring ring-offset-1 ring-offset-background'
							)}
							disabled={meta.disabled}
							key={color}
							onClick={() => actions.setFromPalette(color)}
							style={{ backgroundColor: color }}
							title={formatForDisplay(color, 'hex')}
							type='button'
						/>
					)
				})}
			</div>
		</div>
	)
}

/* ------------------------------ Zod schemas ------------------------------ */

/**
 * Validates that a string is a parseable OKLCH CSS color.
 * Uses culori's `parse` instead of a regex: regex-based validation rejects
 * valid CSS syntaxes (percent lightness, tight `/alpha`, leading-dot numbers).
 */
function isValidOklch(val: string): boolean {
	return parse(val.trim())?.mode === 'oklch'
}

/**
 * Creates a Zod schema for a required OKLCH color string.
 *
 * WHY factory: `i18n.t()` is evaluated at schema creation time — call inside
 * a component or `useMemo` so the validation message reflects the current locale.
 * If language changes after the schema was created, re-create the schema.
 */
export function colorSchema() {
	return z.string().refine(isValidOklch, {
		message: i18n.t('shared:color_picker.validation.invalid_color')
	})
}

/**
 * Creates a Zod schema for an optional/nullable OKLCH color string.
 */
export function optionalColorSchema() {
	return z
		.string()
		.nullable()
		.refine((val) => !val || isValidOklch(val), {
			message: i18n.t('shared:color_picker.validation.invalid_color')
		})
}

export {
	ColorPicker,
	ColorPickerTrigger,
	ColorPickerContent,
	ColorPickerArea,
	ColorPickerSliders,
	ColorPickerEyeDropper,
	ColorPickerFormatInput,
	ColorPickerClear,
	ColorPickerPalette,
	useColorPicker,
	colorToOklch,
	oklchToHex,
	formatForDisplay,
	type ColorFormat,
	type ColorPickerProps,
	type ColorPickerTriggerProps,
	type ColorPickerContentProps,
	type ColorPickerAreaProps,
	type ColorPickerSlidersProps,
	type ColorPickerEyeDropperProps,
	type ColorPickerFormatInputProps,
	type ColorPickerClearProps,
	type ColorPickerPaletteProps
}
