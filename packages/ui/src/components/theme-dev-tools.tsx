/** biome-ignore-all lint/performance/useTopLevelRegex: regex */
import {
	Check,
	ChevronRight,
	ClipboardPaste,
	Copy,
	Crosshair,
	Moon,
	Palette,
	RotateCcw,
	Sun,
	Upload
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTheme } from '#components/theme-provider'
import { objectEntries, objectKeys, objectValues } from '#lib/object-utils'
import { cn } from '#lib/utils'
import { Button } from '#ui/button'
import { Sheet, SheetContent, SheetTrigger } from '#ui/sheet'
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger
} from '#ui/tooltip'

const STORAGE_KEY = 'theme-dev-tools'
const ROOT_FONT_SIZE = 16

/**
 * Color CSS variables grouped by semantic category.
 * These are mode-specific (different values for light and dark).
 */
const COLOR_GROUPS = {
	Base: [
		'--background',
		'--foreground',
		'--card',
		'--card-foreground',
		'--popover',
		'--popover-foreground'
	],
	Brand: [
		'--primary',
		'--primary-foreground',
		'--secondary',
		'--secondary-foreground',
		'--muted',
		'--muted-foreground',
		'--accent',
		'--accent-foreground',
		'--destructive'
	],
	Controls: ['--border', '--input', '--ring'],
	Chart: ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5'],
	Sidebar: [
		'--sidebar',
		'--sidebar-foreground',
		'--sidebar-primary',
		'--sidebar-primary-foreground',
		'--sidebar-accent',
		'--sidebar-accent-foreground',
		'--sidebar-border',
		'--sidebar-ring'
	]
} as const

/**
 * Global CSS variables grouped by category with slider config.
 * These are shared across light and dark modes.
 */
const GLOBAL_GROUPS = {
	Layout: [
		{ variable: '--radius', min: 0, max: 2, step: 0.05, unit: 'rem' },
		{ variable: '--spacing', min: 0.1, max: 0.5, step: 0.01, unit: 'rem' }
	],
	'Font sizes': [
		{
			variable: '--text-xs',
			min: 0.5,
			max: 1.5,
			step: 0.0625,
			unit: 'rem'
		},
		{
			variable: '--text-sm',
			min: 0.5,
			max: 1.5,
			step: 0.0625,
			unit: 'rem'
		},
		{
			variable: '--text-base',
			min: 0.75,
			max: 2,
			step: 0.0625,
			unit: 'rem'
		},
		{ variable: '--text-lg', min: 0.75, max: 2, step: 0.0625, unit: 'rem' },
		{ variable: '--text-xl', min: 1, max: 3, step: 0.0625, unit: 'rem' },
		{ variable: '--text-2xl', min: 1, max: 4, step: 0.125, unit: 'rem' },
		{ variable: '--text-3xl', min: 1, max: 5, step: 0.125, unit: 'rem' },
		{ variable: '--text-4xl', min: 1.5, max: 6, step: 0.25, unit: 'rem' },
		{ variable: '--text-5xl', min: 2, max: 8, step: 0.25, unit: 'rem' },
		{ variable: '--text-6xl', min: 2, max: 10, step: 0.25, unit: 'rem' },
		{ variable: '--text-7xl', min: 3, max: 12, step: 0.5, unit: 'rem' },
		{ variable: '--text-8xl', min: 4, max: 14, step: 0.5, unit: 'rem' },
		{ variable: '--text-9xl', min: 5, max: 16, step: 0.5, unit: 'rem' }
	]
} as const

/** Font CSS variables that can be overridden. */
const FONT_VARIABLES = ['--font-sans', '--font-heading', '--font-mono'] as const
type FontVariable = (typeof FONT_VARIABLES)[number]
type FontOverrides = Partial<Record<FontVariable, string>>

/** Injected stylesheet elements keyed by font name for cleanup. */
const injectedFontSheets = new Map<string, HTMLElement>()

/** Shadow variable names in order of intensity. */
const SHADOW_VARIABLES = [
	'--shadow-2xs',
	'--shadow-xs',
	'--shadow-sm',
	'--shadow',
	'--shadow-md',
	'--shadow-lg',
	'--shadow-xl',
	'--shadow-2xl'
] as const

type ShadowVariable = (typeof SHADOW_VARIABLES)[number]

/** Flat list of all range-slider global variable configs. */
const ALL_RANGE_CONFIGS = objectValues(GLOBAL_GROUPS).flat()

/** All global variable names including shadows. */
type GlobalVariable =
	| (typeof ALL_RANGE_CONFIGS)[number]['variable']
	| ShadowVariable

/** Flat list of all color theme variables. */
const COLOR_VARIABLES = objectValues(COLOR_GROUPS).flat()

type ColorVariable = (typeof COLOR_VARIABLES)[number]
type ColorOverrides = Partial<Record<ColorVariable, string>>
type GlobalOverrides = Partial<Record<GlobalVariable, string>>

interface StoredOverrides {
	light: ColorOverrides
	dark: ColorOverrides
	global: GlobalOverrides
	fonts: FontOverrides
}

/**
 * Tailwind v4 default values for global variables.
 * Used as fallback when getComputedStyle returns empty (Tailwind theme layer vars).
 */
const GLOBAL_DEFAULTS: Record<string, string> = {
	'--radius': '0.625rem',
	'--spacing': '0.25rem',
	'--text-xs': '0.75rem',
	'--text-sm': '0.875rem',
	'--text-base': '1rem',
	'--text-lg': '1.125rem',
	'--text-xl': '1.25rem',
	'--text-2xl': '1.5rem',
	'--text-3xl': '1.875rem',
	'--text-4xl': '2.25rem',
	'--text-5xl': '3rem',
	'--text-6xl': '3.75rem',
	'--text-7xl': '4.5rem',
	'--text-8xl': '6rem',
	'--text-9xl': '8rem',
	'--shadow-2xs': '0 1px rgb(0 0 0 / 0.05)',
	'--shadow-xs': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
	'--shadow-sm':
		'0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
	'--shadow': '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
	'--shadow-md':
		'0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
	'--shadow-lg':
		'0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
	'--shadow-xl':
		'0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
	'--shadow-2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
	'--font-sans': '"Inter Variable", sans-serif',
	'--font-heading': 'var(--font-sans)',
	'--font-mono':
		'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
}

/** Parsed representation of a single shadow layer for the visual editor. */
interface ShadowLayer {
	x: number
	y: number
	blur: number
	spread: number
	color: string
	opacity: number
}

// ── Conversion utilities ──────────────────────────────────────────────

/**
 * Converts a hex color (#rrggbb) to an oklch() CSS string
 * using the sRGB → linear-sRGB → LMS → OKLab → OKLCH pipeline.
 */
function hexToOklch(hex: string): string {
	const r = Number.parseInt(hex.slice(1, 3), 16) / 255
	const g = Number.parseInt(hex.slice(3, 5), 16) / 255
	const b = Number.parseInt(hex.slice(5, 7), 16) / 255

	const toLinear = (c: number) =>
		c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4

	const lr = toLinear(r)
	const lg = toLinear(g)
	const lb = toLinear(b)

	const l = 0.412_221_470_8 * lr + 0.536_332_536_3 * lg + 0.051_445_992_9 * lb
	const m = 0.211_903_498_2 * lr + 0.680_699_545_1 * lg + 0.107_396_956_6 * lb
	const s = 0.088_302_461_9 * lr + 0.281_718_837_6 * lg + 0.629_978_700_5 * lb

	const lCbrt = Math.cbrt(l)
	const mCbrt = Math.cbrt(m)
	const sCbrt = Math.cbrt(s)

	const okL =
		0.210_454_255_3 * lCbrt +
		0.793_617_785 * mCbrt -
		0.004_072_046_8 * sCbrt
	const okA =
		1.977_998_495_1 * lCbrt -
		2.428_592_205 * mCbrt +
		0.450_593_709_9 * sCbrt
	const okB =
		0.025_904_037_1 * lCbrt +
		0.782_771_766_2 * mCbrt -
		0.808_675_766 * sCbrt

	const C = Math.sqrt(okA * okA + okB * okB)
	const H = (Math.atan2(okB, okA) * 180) / Math.PI
	const hue = H < 0 ? H + 360 : H

	const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d

	if (C < 0.002) {
		return `oklch(${round(okL, 3)} 0 0)`
	}
	return `oklch(${round(okL, 3)} ${round(C, 3)} ${round(hue, 3)})`
}

/**
 * Converts an rgb(r, g, b) or rgba(r, g, b, a) string to oklch().
 * Falls back to returning the original value if parsing fails.
 */
function rgbToOklch(rgb: string): string {
	const match = rgb.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
	if (!match) {
		return rgb
	}

	const hex = `#${Number(match[1]).toString(16).padStart(2, '0')}${Number(match[2]).toString(16).padStart(2, '0')}${Number(match[3]).toString(16).padStart(2, '0')}`
	return hexToOklch(hex)
}

/** Normalizes any supported color format (hex, rgb, oklch) to oklch. */
function normalizeColorToOklch(value: string): string {
	const trimmed = value.trim()
	if (trimmed.startsWith('oklch')) {
		return trimmed
	}
	if (
		trimmed.startsWith('#') &&
		(trimmed.length === 7 || trimmed.length === 4)
	) {
		const fullHex =
			trimmed.length === 4
				? `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`
				: trimmed
		return hexToOklch(fullHex)
	}
	if (trimmed.startsWith('rgb')) {
		return rgbToOklch(trimmed)
	}
	return trimmed
}

/** Converts a px value to rem (e.g. "16px" → "1rem"). */
function pxToRem(value: string): string {
	const match = value.match(/^([\d.]+)\s*px$/i)
	if (!match) {
		return value
	}
	const px = Number.parseFloat(match[1])
	const rem = Math.round((px / ROOT_FONT_SIZE) * 10_000) / 10_000
	return `${rem}rem`
}

/**
 * Normalizes a size value on blur:
 * - "16px" → "1rem"
 * - "1.5" (plain number) → "1.5rem"
 * - "1.5rem" → unchanged
 */
function normalizeSizeToRem(value: string): string {
	const trimmed = value.trim()
	if (/^[\d.]+\s*px$/i.test(trimmed)) {
		return pxToRem(trimmed)
	}
	if (/^[\d.]+$/.test(trimmed)) {
		return `${trimmed}rem`
	}
	return trimmed
}

// ── Shadow parsing/serialization ──────────────────────────────────────

/** Parses a CSS box-shadow value into structured layers. */
function parseShadow(raw: string): ShadowLayer[] {
	if (!raw) {
		return [
			{ x: 0, y: 1, blur: 3, spread: 0, color: '0 0 0', opacity: 0.1 }
		]
	}

	const layers: ShadowLayer[] = []
	let depth = 0
	let current = ''

	for (const char of raw) {
		if (char === '(') {
			depth++
		}
		if (char === ')') {
			depth--
		}
		if (char === ',' && depth === 0) {
			layers.push(parseSingleLayer(current.trim()))
			current = ''
		} else {
			current += char
		}
	}
	if (current.trim()) {
		layers.push(parseSingleLayer(current.trim()))
	}

	return layers.length > 0
		? layers
		: [{ x: 0, y: 1, blur: 3, spread: 0, color: '0 0 0', opacity: 0.1 }]
}

/** Parses a single shadow layer string into structured data. */
function parseSingleLayer(layer: string): ShadowLayer {
	const rgbMatch = layer.match(
		/rgb\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\/\s*([\d.]+%?)\s*\)/
	)
	let color = '0 0 0'
	let opacity = 0.1
	let rest = layer

	if (rgbMatch) {
		color = `${rgbMatch[1]} ${rgbMatch[2]} ${rgbMatch[3]}`
		const opVal = rgbMatch[4]
		opacity = opVal.endsWith('%')
			? Number.parseFloat(opVal) / 100
			: Number.parseFloat(opVal)
		rest = layer.replace(rgbMatch[0], '').trim()
	}

	const nums = rest
		.split(/\s+/)
		.map((s) => Number.parseFloat(s))
		.filter((n) => !Number.isNaN(n))

	return {
		x: nums[0] ?? 0,
		y: nums[1] ?? 1,
		blur: nums[2] ?? 3,
		spread: nums[3] ?? 0,
		color,
		opacity
	}
}

/** Serializes structured shadow layers back to a CSS value. */
function serializeShadow(layers: ShadowLayer[]): string {
	return layers
		.map(
			(l) =>
				`${l.x}px ${l.y}px ${l.blur}px ${l.spread}px rgb(${l.color} / ${l.opacity})`
		)
		.join(', ')
}

// ── Font loading ──────────────────────────────────────────────────────

/** Common font weight keywords found in filenames. */
const WEIGHT_MAP: Record<string, number> = {
	thin: 100,
	hairline: 100,
	extralight: 200,
	ultralight: 200,
	light: 300,
	regular: 400,
	normal: 400,
	medium: 500,
	semibold: 600,
	demibold: 600,
	bold: 700,
	extrabold: 800,
	ultrabold: 800,
	black: 900,
	heavy: 900
}

/**
 * Detects font-weight and font-style from a filename.
 * E.g. "Roboto-BoldItalic.ttf" → { weight: 700, style: "italic" }
 */
function detectFontVariant(filename: string): {
	weight: number
	style: string
} {
	const lower = filename.replace(/\.[^.]+$/, '').toLowerCase()
	const isItalic = lower.includes('italic')
	let weight = 400

	for (const [keyword, w] of Object.entries(WEIGHT_MAP)) {
		if (lower.includes(keyword)) {
			weight = w
			break
		}
	}

	return { weight, style: isItalic ? 'italic' : 'normal' }
}

/**
 * Loads one or more local font files and injects @font-face rules.
 * All files share the same font-family name (derived from the first file
 * with weight/style suffixes stripped). Each file gets its own @font-face
 * with weight and style detected from the filename.
 * Returns the font-family string to use in CSS.
 */
function loadLocalFonts(files: File[]): string {
	const baseName =
		files[0].name
			.replace(/\.[^.]+$/, '')
			.replace(
				/[-_]?(thin|hairline|extralight|ultralight|light|regular|normal|medium|semibold|demibold|bold|extrabold|ultrabold|black|heavy|italic)/gi,
				''
			)
			.trim() || 'CustomFont'

	const id = `devtools-local-${baseName.replace(/\s+/g, '-').toLowerCase()}`
	const existing = document.getElementById(id)
	if (existing) {
		existing.remove()
	}

	const rules = files.map((file) => {
		const url = URL.createObjectURL(file)
		const { weight, style } = detectFontVariant(file.name)
		return `@font-face { font-family: "${baseName}"; src: url("${url}"); font-weight: ${weight}; font-style: ${style}; }`
	})

	const style = document.createElement('style')
	style.id = id
	style.textContent = rules.join('\n')
	document.head.appendChild(style)
	injectedFontSheets.set(baseName, style)

	return `"${baseName}", sans-serif`
}

/** Removes all injected font stylesheets. */
function clearInjectedFonts() {
	for (const el of injectedFontSheets.values()) {
		el.remove()
	}
	injectedFontSheets.clear()
}

// ── CSS preset parsing ────────────────────────────────────────────────

interface ParsedPreset {
	light: Record<string, string>
	dark: Record<string, string>
}

/**
 * Parses a CSS preset string (e.g. from shadcn themes or the copy button output)
 * and extracts variables from :root and .dark blocks.
 */
function parseCssPreset(css: string): ParsedPreset {
	const result: ParsedPreset = { light: {}, dark: {} }

	const blockRegex = /([^{]+)\{([^}]+)\}/g
	let match: RegExpExecArray | null

	// biome-ignore lint/suspicious/noAssignInExpressions: intentional assignment in loop condition
	while ((match = blockRegex.exec(css)) !== null) {
		const selector = match[1].trim()
		const body = match[2]
		const isDark = selector.includes('.dark')
		const target = isDark ? result.dark : result.light

		const varRegex = /(--[\w-]+)\s*:\s*([^;]+);/g
		let varMatch: RegExpExecArray | null

		// biome-ignore lint/suspicious/noAssignInExpressions: intentional assignment in loop condition
		while ((varMatch = varRegex.exec(body)) !== null) {
			target[varMatch[1].trim()] = varMatch[2].trim()
		}
	}

	return result
}

/**
 * Applies a parsed CSS preset to overrides, distributing variables
 * into the correct categories (colors, global, fonts).
 */
function presetToOverrides(
	preset: ParsedPreset,
	existing: StoredOverrides
): StoredOverrides {
	const colorSet = new Set<string>(COLOR_VARIABLES)
	const globalSet = new Set<string>([
		...ALL_RANGE_CONFIGS.map((c) => c.variable),
		...SHADOW_VARIABLES
	])
	const fontSet = new Set<string>(FONT_VARIABLES)

	const categorize = (vars: Record<string, string>) => {
		const colors: ColorOverrides = {}
		const globals: GlobalOverrides = {}
		const fonts: FontOverrides = {}

		for (const [key, value] of Object.entries(vars)) {
			if (colorSet.has(key)) {
				colors[key as ColorVariable] = value
			} else if (globalSet.has(key)) {
				globals[key as GlobalVariable] = value
			} else if (fontSet.has(key)) {
				fonts[key as FontVariable] = value
			}
		}

		return { colors, globals, fonts }
	}

	const light = categorize(preset.light)
	const dark = categorize(preset.dark)

	return {
		light: { ...existing.light, ...light.colors },
		dark: { ...existing.dark, ...dark.colors },
		global: { ...existing.global, ...light.globals, ...dark.globals },
		fonts: { ...existing.fonts, ...light.fonts, ...dark.fonts }
	}
}

// ── CSS variable reading ──────────────────────────────────────────────

/**
 * Temporarily switches the root class to the target mode,
 * reads all computed CSS color variable values, then restores the original class.
 */
function getComputedColorVariables(
	mode: 'light' | 'dark'
): Record<ColorVariable, string> {
	const root = document.documentElement
	const currentClasses = root.className

	root.classList.remove('light', 'dark')
	root.classList.add(mode)

	const computed = getComputedStyle(root)
	const variables = {} as Record<ColorVariable, string>
	for (const v of COLOR_VARIABLES) {
		variables[v] = computed.getPropertyValue(v).trim()
	}

	root.className = currentClasses
	return variables
}

/**
 * Reads the current computed values for global variables.
 * Falls back to GLOBAL_DEFAULTS for Tailwind theme-layer vars that
 * don't appear as inline computed properties.
 */
function getComputedGlobalVariables(): Record<GlobalVariable, string> {
	const computed = getComputedStyle(document.documentElement)
	const variables = {} as Record<GlobalVariable, string>

	for (const { variable } of ALL_RANGE_CONFIGS) {
		const value = computed.getPropertyValue(variable).trim()
		variables[variable] = value || GLOBAL_DEFAULTS[variable] || ''
	}
	for (const v of SHADOW_VARIABLES) {
		const value = computed.getPropertyValue(v).trim()
		variables[v] = value || GLOBAL_DEFAULTS[v] || ''
	}

	return variables
}

// ── Storage ───────────────────────────────────────────────────────────

/** Loads persisted theme overrides from localStorage, migrating old formats. */
function loadOverrides(): StoredOverrides {
	try {
		const stored = localStorage.getItem(STORAGE_KEY)
		if (stored) {
			const parsed = JSON.parse(stored) as Partial<StoredOverrides>
			return {
				light: parsed.light ?? {},
				dark: parsed.dark ?? {},
				global: parsed.global ?? {},
				fonts: parsed.fonts ?? {}
			}
		}
		// biome-ignore lint/suspicious/noEmptyBlockStatements: Fail silently
	} catch {}
	return { light: {}, dark: {}, global: {}, fonts: {} }
}

/** Persists theme overrides to localStorage. */
function saveOverrides(overrides: StoredOverrides) {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides))
}

// ── DOM manipulation ──────────────────────────────────────────────────

/** Applies mode-specific color overrides and global overrides as inline styles. */
function applyOverrides(overrides: StoredOverrides) {
	const root = document.documentElement
	const isDark = root.classList.contains('dark')
	const activeColors = isDark ? overrides.dark : overrides.light

	for (const key of objectKeys(activeColors)) {
		const value = activeColors[key]
		if (value) {
			root.style.setProperty(key, value)
		}
	}

	for (const key of objectKeys(overrides.global)) {
		const value = overrides.global[key]
		if (value) {
			root.style.setProperty(key, value)
		}
	}

	for (const key of objectKeys(overrides.fonts)) {
		const value = overrides.fonts[key]
		if (value) {
			root.style.setProperty(key, value)
		}
	}

	if (overrides.fonts['--font-sans']) {
		root.style.fontFamily = overrides.fonts['--font-sans']
	}
}

/** Removes all theme variable inline styles from the root element. */
function clearInlineStyles() {
	const root = document.documentElement
	for (const v of COLOR_VARIABLES) {
		root.style.removeProperty(v)
	}
	for (const { variable } of ALL_RANGE_CONFIGS) {
		root.style.removeProperty(variable)
	}
	for (const v of SHADOW_VARIABLES) {
		root.style.removeProperty(v)
	}
	for (const v of FONT_VARIABLES) {
		root.style.removeProperty(v)
	}
	root.style.removeProperty('font-family')
}

/** Resolves a theme value (which may be 'system') to 'light' or 'dark'. */
function resolveMode(theme: string): 'light' | 'dark' {
	if (theme === 'system') {
		return window.matchMedia('(prefers-color-scheme: dark)').matches
			? 'dark'
			: 'light'
	}
	return theme as 'light' | 'dark'
}

/**
 * Converts any CSS color value to a hex string using a canvas.
 * This allows the native color picker to work with oklch values.
 */
function cssColorToHex(cssColor: string): string {
	const canvas = document.createElement('canvas')
	canvas.width = 1
	canvas.height = 1
	const ctx = canvas.getContext('2d')
	if (!ctx) {
		return '#000000'
	}
	ctx.fillStyle = cssColor
	ctx.fillRect(0, 0, 1, 1)
	const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
	return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

/** Extracts the numeric value from a CSS value string (e.g. "0.625rem" → 0.625). */
function parseNumericValue(value: string): number {
	return Number.parseFloat(value) || 0
}

// ── CSS output generation ─────────────────────────────────────────────

/**
 * Generates a complete CSS string with :root and .dark selectors,
 * merging current overrides with original computed values.
 * Global variables are included in :root only.
 */
function generateCssOutput(
	overrides: StoredOverrides,
	originalLight: Record<ColorVariable, string>,
	originalDark: Record<ColorVariable, string>,
	originalGlobal: Record<GlobalVariable, string>
): string {
	const buildColorVars = (
		modeOverrides: ColorOverrides,
		originals: Record<ColorVariable, string>
	) =>
		COLOR_VARIABLES.map(
			(v) => `  ${v}: ${modeOverrides[v] ?? originals[v]};`
		).join('\n')

	const globalVarNames = [
		...ALL_RANGE_CONFIGS.map((c) => c.variable),
		...SHADOW_VARIABLES
	]
	const globalLines = [
		...globalVarNames
			.map((variable) => {
				const value =
					overrides.global[variable] ?? originalGlobal[variable]
				return value ? `  ${variable}: ${value};` : null
			})
			.filter(Boolean),
		...FONT_VARIABLES.map((variable) => {
			const value = overrides.fonts[variable]
			return value ? `  ${variable}: ${value};` : null
		}).filter(Boolean)
	]

	const rootVars = buildColorVars(overrides.light, originalLight)
	const globalBlock =
		globalLines.length > 0 ? `\n${globalLines.join('\n')}` : ''

	return [
		`:root {\n${rootVars}${globalBlock}\n}`,
		'',
		`.dark {\n${buildColorVars(overrides.dark, originalDark)}\n}`
	].join('\n')
}

// ── Inspector ─────────────────────────────────────────────────────────

/** CSS properties to inspect and their human-readable labels. */
const INSPECTED_PROPERTIES = [
	{ prop: 'color', label: 'color', type: 'color' },
	{ prop: 'background-color', label: 'bg', type: 'color' },
	{ prop: 'border-color', label: 'border', type: 'color' },
	{ prop: 'border-top-color', label: 'border-top', type: 'color' },
	{ prop: 'border-right-color', label: 'border-right', type: 'color' },
	{ prop: 'border-bottom-color', label: 'border-bottom', type: 'color' },
	{ prop: 'border-left-color', label: 'border-left', type: 'color' },
	{ prop: 'outline-color', label: 'outline', type: 'color' },
	{ prop: 'font-size', label: 'font-size', type: 'size' },
	{ prop: 'font-family', label: 'font', type: 'text' },
	{ prop: 'border-top-left-radius', label: 'radius', type: 'size' },
	{ prop: 'box-shadow', label: 'shadow', type: 'text' }
] as const

/** All radius scale variables derived from --radius. */
const RADIUS_VARIABLES = [
	'--radius-sm',
	'--radius-md',
	'--radius-lg',
	'--radius-xl',
	'--radius-2xl',
	'--radius-3xl',
	'--radius-4xl'
] as const

interface InspectorMatch {
	property: string
	variable: string
	value: string
	inherited: boolean
}

/**
 * Resolves a CSS length value (rem, calc, etc.) to its computed pixel string.
 * Uses a temporary element to let the browser resolve it.
 */
function resolveToPixels(value: string): string {
	const el = document.createElement('div')
	el.style.position = 'absolute'
	el.style.visibility = 'hidden'
	el.style.width = value
	document.body.appendChild(el)
	const px = getComputedStyle(el).width
	el.remove()
	return px
}

/**
 * Builds a reverse map: computed CSS value → theme variable name.
 * For color variables, stores the raw oklch/rgb value.
 * For size variables (font-size, radius), also stores the resolved pixel value
 * so they can be matched against an element's computed style.
 */
function buildValueToVariableMap(): Map<string, string> {
	const map = new Map<string, string>()
	const computed = getComputedStyle(document.documentElement)

	const setIfAbsent = (key: string, variable: string) => {
		if (key && !map.has(key)) {
			map.set(key, variable)
		}
	}

	for (const v of COLOR_VARIABLES) {
		setIfAbsent(computed.getPropertyValue(v).trim(), v)
	}

	for (const { variable } of ALL_RANGE_CONFIGS) {
		const value = computed.getPropertyValue(variable).trim()
		if (value) {
			setIfAbsent(value, variable)
			const px = resolveToPixels(value)
			if (px && px !== value) {
				setIfAbsent(px, variable)
			}
		}
	}

	for (const v of RADIUS_VARIABLES) {
		const value = computed.getPropertyValue(v).trim()
		if (value) {
			setIfAbsent(value, v)
			const px = resolveToPixels(value)
			if (px && px !== value) {
				setIfAbsent(px, v)
			}
		}
	}

	for (const v of SHADOW_VARIABLES) {
		setIfAbsent(computed.getPropertyValue(v).trim(), v)
	}

	for (const v of FONT_VARIABLES) {
		setIfAbsent(computed.getPropertyValue(v).trim(), v)
	}

	return map
}

/**
 * Resolves a CSS color to a normalized string for comparison.
 * Uses a canvas to convert any format to a consistent rgb() form.
 */
function normalizeColor(color: string): string {
	if (!color || color === 'transparent' || color === 'rgba(0, 0, 0, 0)') {
		return ''
	}
	const canvas = document.createElement('canvas')
	canvas.width = 1
	canvas.height = 1
	const ctx = canvas.getContext('2d')
	if (!ctx) {
		return color
	}
	ctx.fillStyle = color
	ctx.fillRect(0, 0, 1, 1)
	const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
	if (a === 0) {
		return ''
	}
	return `rgb(${r}, ${g}, ${b})`
}

/**
 * Inspects an element and returns the theme variables it uses.
 * Compares the element's computed style values against known theme variable values.
 * Marks each match as inherited (same value as parent) or explicit (set on this element).
 */
function inspectElement(
	el: Element,
	variableMap: Map<string, string>
): InspectorMatch[] {
	const matches: InspectorMatch[] = []
	const computed = getComputedStyle(el)
	const parentComputed = el.parentElement
		? getComputedStyle(el.parentElement)
		: null
	const seen = new Set<string>()

	const normalizedVarMap = new Map<string, string>()
	for (const [value, variable] of variableMap) {
		const normalized = normalizeColor(value)
		if (normalized && !normalizedVarMap.has(normalized)) {
			normalizedVarMap.set(normalized, variable)
		}
	}

	for (const { prop, label, type } of INSPECTED_PROPERTIES) {
		const rawValue = computed.getPropertyValue(prop).trim()
		if (!rawValue || rawValue === 'none' || rawValue === 'normal') {
			continue
		}

		const parentRaw = parentComputed
			? parentComputed.getPropertyValue(prop).trim()
			: ''

		let variable: string | undefined

		if (type === 'color') {
			const normalized = normalizeColor(rawValue)
			if (!normalized) {
				continue
			}
			variable = normalizedVarMap.get(normalized)
		} else {
			variable = variableMap.get(rawValue)
		}

		if (variable && !seen.has(variable)) {
			seen.add(variable)
			const inherited = rawValue === parentRaw
			matches.push({
				property: label,
				variable,
				value: rawValue,
				inherited
			})
		}
	}

	return matches
}

/** Returns true if the variable is a color variable (shows a swatch). */
function isColorVariable(variable: string): boolean {
	return !(
		variable.startsWith('--shadow') ||
		variable.startsWith('--font') ||
		variable.startsWith('--text') ||
		variable.startsWith('--radius') ||
		variable.startsWith('--spacing')
	)
}

interface InspectorMatchRowProps {
	match: InspectorMatch
}

/** Single row in the inspector panel. Clicking copies the variable name. */
const InspectorMatchRow = ({ match }: InspectorMatchRowProps) => {
	const [copied, setCopied] = useState(false)

	const handleCopy = async () => {
		await navigator.clipboard.writeText(match.variable)
		setCopied(true)
		setTimeout(() => setCopied(false), 1500)
	}

	return (
		<div className='flex w-full items-center gap-2 rounded px-1 py-0.5'>
			{isColorVariable(match.variable) && (
				<div
					className='size-3 shrink-0 rounded-sm border border-foreground/20'
					style={{ backgroundColor: match.value }}
				/>
			)}
			<span className='shrink-0 text-[10px] text-muted-foreground'>
				{match.property}
			</span>
			<span className='min-w-0 flex-1 truncate text-right font-mono text-[10px] text-blue-500'>
				{match.variable.replace('--', '')}
			</span>
			<button
				aria-label={`Copy ${match.variable}`}
				className='shrink-0 rounded p-0.5 hover:bg-foreground/10'
				onClick={handleCopy}
				type='button'
			>
				{copied ? (
					<Check className='size-2.5 text-green-500' />
				) : (
					<Copy className='size-2.5 text-muted-foreground' />
				)}
			</button>
		</div>
	)
}

interface InspectorPanelProps {
	matches: InspectorMatch[]
	position: { x: number; y: number }
	pinned: boolean
	panelRef: React.RefObject<HTMLDivElement | null>
}

/**
 * Floating inspector panel showing theme variables used by the hovered element.
 * Explicit variables (from the element itself) are shown first,
 * inherited ones (from parent) below. Each row is clickable to copy.
 * Click an element to pin the panel, click outside or press Escape to unpin.
 */
const InspectorPanel = ({
	matches,
	position,
	pinned,
	panelRef
}: InspectorPanelProps) => {
	const clampedX = Math.min(position.x + 16, window.innerWidth - 320)
	const clampedY = Math.min(position.y + 16, window.innerHeight - 300)

	const explicit = matches.filter((m) => !m.inherited)
	const inherited = matches.filter((m) => m.inherited)

	return (
		<div
			className={cn(
				'fixed z-[9999] min-w-64 max-w-80 rounded-lg border bg-popover p-3 text-popover-foreground shadow-xl',
				pinned ? 'border-blue-500' : 'border-foreground/20'
			)}
			data-inspector-panel
			ref={panelRef}
			style={{ left: clampedX, top: clampedY }}
		>
			{explicit.length > 0 && (
				<div className='mb-1'>
					<p className='mb-1 font-medium text-[9px] text-muted-foreground uppercase tracking-wider'>
						Explicit
					</p>
					{explicit.map((m) => (
						<InspectorMatchRow
							key={`${m.property}-${m.variable}`}
							match={m}
						/>
					))}
				</div>
			)}
			{inherited.length > 0 && (
				<div>
					{explicit.length > 0 && (
						<div className='my-1.5 border-foreground/10 border-t' />
					)}
					<p className='mb-1 font-medium text-[9px] text-muted-foreground uppercase tracking-wider'>
						Inherited
					</p>
					{inherited.map((m) => (
						<InspectorMatchRow
							key={`${m.property}-${m.variable}`}
							match={m}
						/>
					))}
				</div>
			)}
			{matches.length === 0 && (
				<p className='text-[10px] text-muted-foreground'>
					No theme variables detected
				</p>
			)}
		</div>
	)
}

// ── Sub-components ────────────────────────────────────────────────────

interface CollapsibleSectionProps {
	title: string
	defaultOpen?: boolean
	children: React.ReactNode
}

/** Collapsible section with a chevron toggle. */
const CollapsibleSection = ({
	title,
	defaultOpen = false,
	children
}: CollapsibleSectionProps) => {
	const [isOpen, setIsOpen] = useState(defaultOpen)

	return (
		<div className='mb-1'>
			<button
				className='flex w-full items-center gap-1 py-1.5 text-left'
				onClick={() => setIsOpen(!isOpen)}
				type='button'
			>
				<ChevronRight
					className={cn(
						'size-3 text-muted-foreground transition-transform',
						isOpen && 'rotate-90'
					)}
				/>
				<span className='font-medium text-muted-foreground text-xs uppercase tracking-wider'>
					{title}
				</span>
			</button>
			{isOpen && <div className='pb-1'>{children}</div>}
		</div>
	)
}

interface ColorSwatchProps {
	variable: ColorVariable
	value: string
	isOverridden: boolean
	onValueChange: (variable: ColorVariable, value: string) => void
}

/**
 * Single color row with a native color picker swatch and a text input.
 * Accepts hex, rgb, or oklch input — hex and rgb are auto-converted to oklch on blur.
 */
const ColorSwatch = ({
	variable,
	value,
	isOverridden,
	onValueChange
}: ColorSwatchProps) => {
	const hexValue = useMemo(() => cssColorToHex(value), [value])

	const handleTextBlur = (e: React.FocusEvent<HTMLInputElement>) => {
		const normalized = normalizeColorToOklch(e.target.value)
		if (normalized !== e.target.value) {
			onValueChange(variable, normalized)
		}
	}

	const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		onValueChange(variable, hexToOklch(e.target.value))
	}

	return (
		<div className='flex items-center gap-2 py-1'>
			<label
				className={cn(
					'relative size-7 shrink-0 cursor-pointer rounded-md border border-foreground/20',
					isOverridden && 'ring-2 ring-blue-500'
				)}
				style={{ backgroundColor: value }}
			>
				<input
					className='absolute inset-0 cursor-pointer opacity-0'
					onChange={handlePickerChange}
					type='color'
					value={hexValue}
				/>
			</label>
			<p className='min-w-0 flex-1 truncate font-mono text-xs'>
				{variable.replace('--', '')}
			</p>
			<input
				className='h-7 w-44 shrink-0 rounded-md border border-foreground/20 bg-transparent px-2 font-mono text-xs focus:border-ring focus:outline-none'
				onBlur={handleTextBlur}
				onChange={(e) => onValueChange(variable, e.target.value)}
				type='text'
				value={value}
			/>
		</div>
	)
}

interface RangeInputProps {
	variable: GlobalVariable
	value: string
	isOverridden: boolean
	min: number
	max: number
	step: number
	unit: string
	onValueChange: (variable: GlobalVariable, value: string) => void
}

/**
 * Range slider row for global CSS variables.
 * Uses local state during drag and commits on pointer release.
 * Accepts px or plain numbers — auto-converts to rem on blur.
 */
const RangeInput = ({
	variable,
	value,
	isOverridden,
	min,
	max,
	step,
	unit,
	onValueChange
}: RangeInputProps) => {
	const [localValue, setLocalValue] = useState<string | null>(null)
	const isDragging = useRef(false)
	const displayValue = localValue ?? value
	const numericValue = parseNumericValue(displayValue)

	const handleTextBlur = (e: React.FocusEvent<HTMLInputElement>) => {
		if (unit === 'rem') {
			const normalized = normalizeSizeToRem(e.target.value)
			if (normalized !== e.target.value) {
				onValueChange(variable, normalized)
			}
		}
	}

	return (
		<div className='flex items-center gap-2 py-1'>
			<p
				className={cn(
					'min-w-0 flex-1 truncate font-mono text-xs',
					isOverridden && 'text-blue-500'
				)}
			>
				{variable.replace('--', '')}
			</p>
			<input
				className='h-7 w-24 shrink-0'
				max={max}
				min={min}
				onChange={(e) => {
					const next = `${e.target.value}${unit}`
					if (isDragging.current) {
						setLocalValue(next)
					} else {
						onValueChange(variable, next)
					}
				}}
				onPointerDown={() => {
					isDragging.current = true
				}}
				onPointerUp={() => {
					isDragging.current = false
					if (localValue) {
						onValueChange(variable, localValue)
						setLocalValue(null)
					}
				}}
				step={step}
				type='range'
				value={numericValue}
			/>
			<input
				className='h-7 w-20 shrink-0 rounded-md border border-foreground/20 bg-transparent px-2 font-mono text-xs focus:border-ring focus:outline-none'
				onBlur={handleTextBlur}
				onChange={(e) => onValueChange(variable, e.target.value)}
				type='text'
				value={displayValue}
			/>
		</div>
	)
}

interface ShadowEditorProps {
	variable: ShadowVariable
	value: string
	onValueChange: (variable: GlobalVariable, value: string) => void
}

/**
 * Visual shadow editor for a single shadow variable.
 * Provides sliders for Y offset, blur, spread, and opacity per layer,
 * plus a text input showing the raw CSS value.
 * Shadows are CSS-export only — Tailwind v4 compiles shadow utilities
 * at build time, so runtime overrides require a rebuild.
 */
const ShadowEditor = ({
	variable,
	value,
	onValueChange
}: ShadowEditorProps) => {
	const layers = useMemo(() => parseShadow(value), [value])
	const first = layers[0]
	const label =
		variable === '--shadow' ? 'default' : variable.replace('--shadow-', '')
	const serialized = useMemo(() => serializeShadow(layers), [layers])

	const updateLayer = (field: keyof ShadowLayer, fieldValue: number) => {
		const updated = layers.map((l, i) =>
			i === 0 ? { ...l, [field]: fieldValue } : l
		)
		onValueChange(variable, serializeShadow(updated))
	}

	return (
		<div className='mb-2 rounded-md border border-foreground/10 p-2'>
			<p className='mb-2 font-medium font-mono text-xs'>{label}</p>
			<div className='flex flex-col gap-1'>
				{(
					[
						{ label: 'Y', field: 'y', min: 0, max: 50, step: 1 },
						{
							label: 'Blur',
							field: 'blur',
							min: 0,
							max: 50,
							step: 1
						},
						{
							label: 'Spread',
							field: 'spread',
							min: -20,
							max: 20,
							step: 1
						},
						{
							label: 'Opacity',
							field: 'opacity',
							min: 0,
							max: 1,
							step: 0.01
						}
					] as const
				).map((ctrl) => (
					<div className='flex items-center gap-2' key={ctrl.field}>
						<span className='w-12 text-[10px] text-muted-foreground'>
							{ctrl.label}
						</span>
						<input
							className='h-5 flex-1'
							max={ctrl.max}
							min={ctrl.min}
							onChange={(e) =>
								updateLayer(ctrl.field, Number(e.target.value))
							}
							step={ctrl.step}
							type='range'
							value={first[ctrl.field]}
						/>
						<span className='w-8 text-right font-mono text-[10px]'>
							{ctrl.field === 'opacity'
								? `${Math.round(first.opacity * 100)}%`
								: first[ctrl.field]}
						</span>
					</div>
				))}
			</div>
			<input
				className='mt-2 h-7 w-full rounded-md border border-foreground/20 bg-transparent px-2 font-mono text-[10px] focus:border-ring focus:outline-none'
				onChange={(e) => onValueChange(variable, e.target.value)}
				type='text'
				value={serialized}
			/>
		</div>
	)
}

interface FontEditorProps {
	fonts: FontOverrides
	onFontChange: (variable: FontVariable, value: string) => void
}

/**
 * Font editor section.
 * Allows uploading local font files (including multiple variants like bold, italic)
 * and applying the font to --font-sans or --font-heading.
 */
const FontEditor = ({ fonts, onFontChange }: FontEditorProps) => {
	const [targetVariable, setTargetVariable] =
		useState<FontVariable>('--font-sans')
	const fileInputRef = useRef<HTMLInputElement>(null)

	const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = e.target.files
		if (!files?.length) {
			return
		}
		const fontFamily = loadLocalFonts(Array.from(files))
		onFontChange(targetVariable, fontFamily)
		if (fileInputRef.current) {
			fileInputRef.current.value = ''
		}
	}

	return (
		<div className='flex flex-col gap-2'>
			<div className='flex items-center gap-2'>
				<span className='text-[10px] text-muted-foreground'>
					Target
				</span>
				<select
					className='h-7 flex-1 rounded-md border border-foreground/20 bg-transparent px-2 font-mono text-xs focus:border-ring focus:outline-none'
					onChange={(e) =>
						setTargetVariable(e.target.value as FontVariable)
					}
					value={targetVariable}
				>
					<option value='--font-sans'>font-sans</option>
					<option value='--font-heading'>font-heading</option>
					<option value='--font-mono'>font-mono</option>
				</select>
			</div>

			<div className='flex items-center gap-2'>
				<input
					accept='.ttf,.otf,.woff,.woff2'
					className='hidden'
					multiple
					onChange={handleFileUpload}
					ref={fileInputRef}
					type='file'
				/>
				<Button
					className='w-full'
					onClick={() => fileInputRef.current?.click()}
					size='xs'
					variant='outline'
				>
					<Upload className='size-3' />
					Upload font files
				</Button>
			</div>

			{FONT_VARIABLES.map((variable) => {
				const value = fonts[variable]
				if (!value) {
					return null
				}
				return (
					<div className='flex items-center gap-2' key={variable}>
						<p className='font-mono text-blue-500 text-xs'>
							{variable.replace('--font-', '')}
						</p>
						<p className='min-w-0 flex-1 truncate text-right font-mono text-[10px]'>
							{value}
						</p>
					</div>
				)
			})}
		</div>
	)
}

// ── Main component ────────────────────────────────────────────────────

interface ThemeDevToolsProps {
	/**
	 * Toggles rendering of the dev tool. Useful to disable it globally from
	 * the app entrypoint without changing the component.
	 * @default true
	 */
	isVisible?: boolean
}

/**
 * Development-only floating theme editor.
 *
 * Opens a side sheet with collapsible sections for every CSS theme variable
 * (colors per light/dark mode, layout, font sizes, shadows, fonts). Changes
 * are applied in real-time via inline styles on `document.documentElement`
 * and persisted to `localStorage` under the `theme-dev-tools` key.
 *
 * Features:
 * - Per-mode color overrides with a native color picker and text input.
 * - Global range-slider controls for radius, spacing, and font sizes.
 * - Visual shadow editor with Y/blur/spread/opacity sliders per layer.
 * - Local font upload (ttf/otf/woff/woff2) with automatic `@font-face`
 *   injection and weight/style detection from filenames.
 * - Inspector mode: hover any element to see which theme variables it uses,
 *   click to pin the panel, Escape or click-away to unpin.
 * - CSS preset import: paste a `:root` / `.dark` block to bulk-apply.
 * - Copy button exports the merged CSS output; reset clears all overrides.
 * - Search box filters variables by name across all sections.
 *
 * Input format conversion:
 * - Colors: accepts hex (#rrggbb), rgb(r,g,b), or oklch — auto-converts to
 *   oklch on blur via an sRGB → linear → LMS → OKLab → OKLCH pipeline.
 * - Sizes: accepts px or plain numbers — auto-converts to rem on blur
 *   (based on a 16px root).
 *
 * Rendering is gated on both `isVisible` and the build mode: the component
 * only renders in `import.meta.env.DEV` or when `MODE === 'staging'`.
 *
 * @example
 * ```tsx
 * // Enabled (default) in dev/staging
 * <ThemeDevTools />
 *
 * // Explicitly disabled from the app entrypoint
 * <ThemeDevTools isVisible={false} />
 * ```
 */
const ThemeDevTools = ({ isVisible = true }: ThemeDevToolsProps) => {
	const { theme, setTheme } = useTheme()
	const [overrides, setOverrides] = useState<StoredOverrides>(loadOverrides)
	const [copied, setCopied] = useState(false)
	const [showPresetInput, setShowPresetInput] = useState(false)
	const [presetCss, setPresetCss] = useState('')
	const [searchQuery, setSearchQuery] = useState('')
	const [sheetOpen, setSheetOpen] = useState(false)
	const [inspectorActive, setInspectorActive] = useState(false)
	const [inspectorPinned, setInspectorPinned] = useState(false)
	const [inspectorData, setInspectorData] = useState<{
		matches: InspectorMatch[]
		position: { x: number; y: number }
		rect: DOMRect | null
	} | null>(null)
	const inspectorPanelRef = useRef<HTMLDivElement>(null)

	const resolvedMode = resolveMode(theme)
	const [editingMode, setEditingMode] = useState<'light' | 'dark'>(
		resolvedMode
	)

	useEffect(() => {
		setEditingMode(resolvedMode)
	}, [resolvedMode])

	const originalLight = useMemo(() => getComputedColorVariables('light'), [])
	const originalDark = useMemo(() => getComputedColorVariables('dark'), [])
	const originalGlobal = useMemo(() => getComputedGlobalVariables(), [])

	const originals = editingMode === 'light' ? originalLight : originalDark
	const activeColorOverrides = overrides[editingMode]

	useEffect(() => {
		clearInlineStyles()
		applyOverrides(overrides)
	}, [overrides])

	useEffect(() => {
		const observer = new MutationObserver(() => {
			clearInlineStyles()
			applyOverrides(overrides)
		})
		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['class']
		})
		return () => observer.disconnect()
	}, [overrides])

	useEffect(() => {
		if (!inspectorActive) {
			setInspectorData(null)
			setInspectorPinned(false)
			return
		}

		const variableMap = buildValueToVariableMap()
		let lastTarget: Element | null = null

		const handleMouseMove = (e: MouseEvent) => {
			if (inspectorPinned) {
				return
			}

			const target = document.elementFromPoint(e.clientX, e.clientY)
			if (
				!target ||
				target === lastTarget ||
				target.closest('[data-slot="sheet-content"]') ||
				target.closest('[data-slot="sheet-trigger"]') ||
				target.closest('[data-inspector-panel]')
			) {
				return
			}

			lastTarget = target
			const matches = inspectElement(target, variableMap)
			setInspectorData({
				matches,
				position: { x: e.clientX, y: e.clientY },
				rect: target.getBoundingClientRect()
			})
		}

		const handleClick = (e: MouseEvent) => {
			const panel = inspectorPanelRef.current
			if (panel?.contains(e.target as Node)) {
				return
			}

			if (inspectorPinned) {
				setInspectorPinned(false)
				lastTarget = null
			} else if (inspectorData) {
				e.preventDefault()
				e.stopPropagation()
				setInspectorPinned(true)
			}
		}

		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				setInspectorPinned(false)
				lastTarget = null
			}
		}

		document.addEventListener('mousemove', handleMouseMove)
		document.addEventListener('click', handleClick, true)
		document.addEventListener('keydown', handleKeyDown)
		document.body.style.cursor = inspectorPinned ? '' : 'crosshair'

		return () => {
			document.removeEventListener('mousemove', handleMouseMove)
			document.removeEventListener('click', handleClick, true)
			document.removeEventListener('keydown', handleKeyDown)
			document.body.style.cursor = ''
		}
	}, [inspectorActive, inspectorPinned, inspectorData])

	const handleColorChange = useCallback(
		(variable: ColorVariable, value: string) => {
			setOverrides((prev) => {
				const next = {
					...prev,
					[editingMode]: { ...prev[editingMode], [variable]: value }
				}
				saveOverrides(next)
				return next
			})
		},
		[editingMode]
	)

	const handleGlobalChange = useCallback(
		(variable: GlobalVariable, value: string) => {
			setOverrides((prev) => {
				const next = {
					...prev,
					global: { ...prev.global, [variable]: value }
				}
				saveOverrides(next)
				return next
			})
		},
		[]
	)

	const handleFontChange = useCallback(
		(variable: FontVariable, value: string) => {
			setOverrides((prev) => {
				const next = {
					...prev,
					fonts: { ...prev.fonts, [variable]: value }
				}
				saveOverrides(next)
				return next
			})
		},
		[]
	)

	const handleReset = useCallback(() => {
		clearInlineStyles()
		clearInjectedFonts()
		const next: StoredOverrides = {
			light: {},
			dark: {},
			global: {},
			fonts: {}
		}
		setOverrides(next)
		saveOverrides(next)
	}, [])

	const handleCopy = useCallback(async () => {
		await navigator.clipboard.writeText(
			generateCssOutput(
				overrides,
				originalLight,
				originalDark,
				originalGlobal
			)
		)
		setCopied(true)
		setTimeout(() => setCopied(false), 2000)
	}, [overrides, originalLight, originalDark, originalGlobal])

	const handleImportPreset = useCallback(() => {
		if (!presetCss.trim()) {
			return
		}
		const preset = parseCssPreset(presetCss)
		const next = presetToOverrides(preset, overrides)
		setOverrides(next)
		saveOverrides(next)
		setPresetCss('')
		setShowPresetInput(false)
	}, [presetCss, overrides])

	const hasOverrides =
		objectKeys(overrides.light).length > 0 ||
		objectKeys(overrides.dark).length > 0 ||
		objectKeys(overrides.global).length > 0 ||
		objectKeys(overrides.fonts).length > 0

	if (!isVisible) {
		return null
	}
	if (!import.meta.env.DEV && import.meta.env.MODE !== 'staging') {
		return null
	}

	return (
		<>
			<Sheet
				modal={false}
				onOpenChange={(open) => {
					setSheetOpen(open)
					if (open) {
						setInspectorActive(false)
					}
				}}
				open={sheetOpen}
			>
				<SheetTrigger
					className='fixed right-4 bottom-20 z-50'
					render={<Button size='icon' />}
				>
					<Palette />
				</SheetTrigger>
				<SheetContent
					className='flex flex-col p-0 sm:max-w-md'
					showCloseButton={false}
					showOverlay={false}
					side='right'
				>
					<div className='flex items-center justify-between border-foreground/10 border-b px-4 py-3'>
						<h2 className='font-semibold text-sm'>Theme Editor</h2>
						<TooltipProvider delay={300}>
							<div className='flex items-center gap-1'>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												aria-label='Switch editing mode'
												onClick={() => {
													const next =
														editingMode === 'light'
															? 'dark'
															: 'light'
													setEditingMode(next)
													setTheme(next)
												}}
												size='icon-xs'
												variant='ghost'
											/>
										}
									>
										{editingMode === 'light' ? (
											<Moon className='size-3.5' />
										) : (
											<Sun className='size-3.5' />
										)}
									</TooltipTrigger>
									<TooltipContent>
										{editingMode === 'light'
											? 'Switch to dark mode'
											: 'Switch to light mode'}
									</TooltipContent>
								</Tooltip>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												aria-label='Toggle inspector'
												onClick={() => {
													const next =
														!inspectorActive
													setInspectorActive(next)
													if (next) {
														setSheetOpen(false)
													}
												}}
												size='icon-xs'
												variant={
													inspectorActive
														? 'default'
														: 'ghost'
												}
											/>
										}
									>
										<Crosshair className='size-3.5' />
									</TooltipTrigger>
									<TooltipContent>
										Toggle inspector
									</TooltipContent>
								</Tooltip>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												aria-label='Import CSS preset'
												onClick={() =>
													setShowPresetInput(
														!showPresetInput
													)
												}
												size='icon-xs'
												variant='ghost'
											/>
										}
									>
										<ClipboardPaste className='size-3.5' />
									</TooltipTrigger>
									<TooltipContent>
										Import CSS preset
									</TooltipContent>
								</Tooltip>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												aria-label='Copy CSS'
												onClick={handleCopy}
												size='icon-xs'
												variant='ghost'
											/>
										}
									>
										{copied ? (
											<Check className='size-3.5' />
										) : (
											<Copy className='size-3.5' />
										)}
									</TooltipTrigger>
									<TooltipContent>
										{copied ? 'Copied!' : 'Copy CSS'}
									</TooltipContent>
								</Tooltip>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												aria-label='Reset to defaults'
												disabled={!hasOverrides}
												onClick={handleReset}
												size='icon-xs'
												variant='ghost'
											/>
										}
									>
										<RotateCcw className='size-3.5' />
									</TooltipTrigger>
									<TooltipContent>
										Reset to defaults
									</TooltipContent>
								</Tooltip>
							</div>
						</TooltipProvider>
					</div>

					<div className='flex items-center gap-2 border-foreground/10 border-b px-4 py-2'>
						<p className='text-muted-foreground text-xs'>
							{`Editing ${editingMode} mode`}
						</p>
						<input
							className='ml-auto h-6 w-40 rounded-md border border-foreground/20 bg-transparent px-2 font-mono text-[10px] placeholder:text-muted-foreground focus:border-ring focus:outline-none'
							onChange={(e) => setSearchQuery(e.target.value)}
							placeholder='Search variables...'
							type='text'
							value={searchQuery}
						/>
					</div>

					{showPresetInput && (
						<div className='flex flex-col gap-2 border-foreground/10 border-b px-4 py-3'>
							<p className='text-muted-foreground text-xs'>
								Paste a CSS theme preset (:root and .dark
								blocks)
							</p>
							<textarea
								className='w-full rounded-md border border-foreground/20 bg-transparent px-3 py-2 font-mono text-xs placeholder:text-muted-foreground focus:border-ring focus:outline-none'
								onChange={(e) => setPresetCss(e.target.value)}
								placeholder={
									':root {\n  --background: oklch(1 0 0);\n  --primary: oklch(0.205 0 0);\n}\n\n.dark {\n  --background: oklch(0.145 0 0);\n}'
								}
								rows={8}
								value={presetCss}
							/>
							<Button
								disabled={!presetCss.trim()}
								onClick={handleImportPreset}
								size='xs'
								variant='default'
							>
								Apply preset
							</Button>
						</div>
					)}

					<div className='flex-1 overflow-y-auto px-4 py-2'>
						{(() => {
							const q = searchQuery.toLowerCase()
							const matchesVar = (v: string) =>
								!q || v.toLowerCase().includes(q)
							const isSearching = q.length > 0

							const filteredGlobalGroups = objectEntries(
								GLOBAL_GROUPS
							)
								.map(
									([group, configs]) =>
										[
											group,
											configs.filter((c) =>
												matchesVar(c.variable)
											)
										] as const
								)
								.filter(([, configs]) => configs.length > 0)

							const filteredShadows =
								SHADOW_VARIABLES.filter(matchesVar)

							const filteredColorGroups = objectEntries(
								COLOR_GROUPS
							)
								.map(
									([group, variables]) =>
										[
											group,
											variables.filter(matchesVar)
										] as const
								)
								.filter(([, vars]) => vars.length > 0)

							const showFonts =
								!q ||
								'font'.includes(q) ||
								FONT_VARIABLES.some(matchesVar)

							return (
								<>
									{showFonts && (
										<CollapsibleSection
											defaultOpen={isSearching}
											title='Fonts'
										>
											<FontEditor
												fonts={overrides.fonts}
												onFontChange={handleFontChange}
											/>
										</CollapsibleSection>
									)}

									{filteredGlobalGroups.map(
										([group, configs]) => (
											<CollapsibleSection
												defaultOpen={isSearching}
												key={group}
												title={group}
											>
												{configs.map((config) => (
													<RangeInput
														isOverridden={
															config.variable in
															overrides.global
														}
														key={config.variable}
														max={config.max}
														min={config.min}
														onValueChange={
															handleGlobalChange
														}
														step={config.step}
														unit={config.unit}
														value={
															overrides.global[
																config.variable
															] ??
															originalGlobal[
																config.variable
															] ??
															''
														}
														variable={
															config.variable
														}
													/>
												))}
											</CollapsibleSection>
										)
									)}

									{filteredShadows.length > 0 && (
										<CollapsibleSection
											defaultOpen={isSearching}
											title='Shadows'
										>
											{filteredShadows.map((variable) => (
												<ShadowEditor
													key={variable}
													onValueChange={
														handleGlobalChange
													}
													value={
														overrides.global[
															variable
														] ??
														originalGlobal[
															variable
														] ??
														''
													}
													variable={variable}
												/>
											))}
										</CollapsibleSection>
									)}

									{filteredColorGroups.map(
										([group, variables]) => (
											<CollapsibleSection
												defaultOpen={
													isSearching ||
													group === 'Base'
												}
												key={group}
												title={group}
											>
												{variables.map((variable) => (
													<ColorSwatch
														isOverridden={
															variable in
															activeColorOverrides
														}
														key={variable}
														onValueChange={
															handleColorChange
														}
														value={
															activeColorOverrides[
																variable
															] ??
															originals[variable]
														}
														variable={variable}
													/>
												))}
											</CollapsibleSection>
										)
									)}
								</>
							)
						})()}
					</div>
				</SheetContent>
			</Sheet>

			{inspectorActive && inspectorData && (
				<>
					{inspectorData.rect && (
						<div
							className='pointer-events-none fixed z-[9998] border-2 border-blue-500 bg-blue-500/10'
							style={{
								left: inspectorData.rect.left,
								top: inspectorData.rect.top,
								width: inspectorData.rect.width,
								height: inspectorData.rect.height
							}}
						/>
					)}
					<InspectorPanel
						matches={inspectorData.matches}
						panelRef={inspectorPanelRef}
						pinned={inspectorPinned}
						position={inspectorData.position}
					/>
				</>
			)}
		</>
	)
}

export { ThemeDevTools }
