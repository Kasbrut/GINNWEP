/**
 * Shared utilities and constants for i18n scripts.
 *
 * These scripts run once per app (`apps/<app>` as the working directory) and
 * scan that app's own `src/`. Translation files live in scattered folders:
 *   - `src/translations/{en,it}.json` (common)
 *   - `src/routes/<domain>/-translations/{en,it}.json`
 *   - `src/routes/(<group>)/-translations/{en,it}.json`
 *   - `src/modules/<module>/translations/{en,it}.json`
 *
 * A "namespace" is identified by the folder that holds the locale JSONs.
 * We use the folder path (relative to `src/`) as the namespace identifier.
 */

import fs from 'node:fs'
import path from 'node:path'

/*
 * Constants
 */

/**
 * Absolute path to the running app's `src/` directory.
 *
 * Resolved from the current working directory, not this file's location: the
 * monorepo runs these scripts once per app (`apps/<app>` is the cwd via each
 * app's `i18n:*` package script, or `turbo run i18n:validate` from the root),
 * so each run scans that app's own `src/`. Running `node scripts/i18n/...`
 * straight from the repo root resolves to a non-existent `<root>/src` and finds
 * nothing.
 */
export const SRC_DIR = path.join(process.cwd(), 'src')

/** Absolute path to the top-level `src/translations/` (common namespace) folder. */
export const TRANSLATIONS_DIR = path.join(SRC_DIR, 'translations')

/** Default locale used as the reference for missing-translation diffs. */
export const DEFAULT_LOCALE = 'en'

/** Locales managed by these scripts. Locale JSONs are named `<locale>.json`. */
export const SUPPORTED_LOCALES = ['en', 'it']

/*
 * File System Utilities
 */

/**
 * Read and parse a JSON file from disk.
 *
 * @param {string} filePath Absolute path to the JSON file.
 * @returns {object | null} Parsed JSON object, or `null` if the file is missing
 *   or unparseable (in which case an error is logged to stderr).
 */
export function loadJsonFile(filePath) {
	if (!fs.existsSync(filePath)) {
		return null
	}

	try {
		const content = fs.readFileSync(filePath, 'utf-8')
		return JSON.parse(content)
	} catch (error) {
		console.error(`Error parsing JSON file: ${filePath}`)
		console.error(error.message)
		return null
	}
}

/**
 * Serialize an object to JSON and write it to disk with tab indentation and a
 * trailing newline (matches Biome's JSON formatter output).
 *
 * @param {string} filePath Absolute path to the JSON file.
 * @param {object} data Plain object to serialize.
 */
export function writeJsonFile(filePath, data) {
	const content = `${JSON.stringify(data, null, '\t')}\n`
	fs.writeFileSync(filePath, content, 'utf-8')
}

/** True when the folder itself holds at least one supported locale JSON. */
function hasLocaleJson(dir) {
	return SUPPORTED_LOCALES.some((locale) =>
		fs.existsSync(path.join(dir, `${locale}.json`))
	)
}

/**
 * Push the translations folder (when it holds locale JSONs directly) and any
 * namespace subfolder that does (e.g. `-translations/client/`).
 */
function collectNamespaceDirs(translationsDir, found) {
	if (hasLocaleJson(translationsDir)) {
		found.push(translationsDir)
	}
	for (const sub of fs.readdirSync(translationsDir, {
		withFileTypes: true
	})) {
		const subDir = path.join(translationsDir, sub.name)
		if (
			sub.isDirectory() &&
			sub.name !== 'missing' &&
			hasLocaleJson(subDir)
		) {
			found.push(subDir)
		}
	}
}

/**
 * Recursively walk a directory, returning the absolute paths of every folder
 * that holds locale JSONs: a `translations`/`-translations` folder itself, or
 * a namespace subfolder inside one (e.g. `-translations/client/`). Skips
 * `node_modules` and the generated `missing` folder.
 *
 * @param {string} root Directory to walk.
 * @returns {string[]} Absolute paths of matching folders.
 */
function findTranslationDirs(root) {
	const found = []
	const stack = [root]

	while (stack.length > 0) {
		const current = stack.pop()
		let entries
		try {
			entries = fs.readdirSync(current, { withFileTypes: true })
		} catch {
			continue
		}

		for (const entry of entries) {
			if (!entry.isDirectory()) {
				continue
			}
			if (entry.name === 'node_modules' || entry.name === 'missing') {
				continue
			}

			const next = path.join(current, entry.name)

			if (
				entry.name === 'translations' ||
				entry.name === '-translations'
			) {
				collectNamespaceDirs(next, found)
				continue
			}

			stack.push(next)
		}
	}

	return found
}

/**
 * @typedef {Object} TranslationNamespace
 * @property {string} namespace Stable namespace identifier (matches the
 *   namespace key in `src/lib/i18n.tsx`).
 * @property {string} dir Absolute path to the folder containing the locale
 *   JSONs for this namespace.
 */

/**
 * Discover every translation folder under `src/` and return one entry per
 * folder.
 *
 * The top-level `src/translations` folder gets the namespace `common`. Every
 * other namespace is derived from the path under `src/routes/` or
 * `src/modules/`: pathless group parens are stripped, the `routes`/`modules`
 * prefix is dropped, and remaining segments are joined with `-`.
 *
 * Examples (cwd = apps/admin):
 *   src/translations                       → common
 *   src/routes/(auth)/-translations        → auth
 *   src/routes/users/-translations         → users
 *   src/modules/web-push/translations      → web-push
 *
 * @returns {TranslationNamespace[]} Namespaces sorted alphabetically by name.
 */
export function getTranslationNamespaces() {
	const dirs = findTranslationDirs(SRC_DIR)
	const results = []

	for (const dir of dirs) {
		if (dir === TRANSLATIONS_DIR) {
			results.push({ namespace: 'common', dir })
			continue
		}

		// The `<namespace>-translations.ts` module colocated with the JSONs is
		// the authoritative name (matches the key registered in lib/i18n).
		const registrationFile = fs
			.readdirSync(dir)
			.find((file) => file.endsWith('-translations.ts'))
		if (registrationFile) {
			results.push({
				namespace: registrationFile.replace('-translations.ts', ''),
				dir
			})
			continue
		}

		const ownerDir = path.dirname(dir)
		const rel = path.relative(SRC_DIR, ownerDir)
		const segments = rel
			.split(path.sep)
			.filter((seg) => seg !== 'routes' && seg !== 'modules')
			.map((seg) => seg.replace(/^\(|\)$/g, ''))
		const namespace = segments.join('-')
		results.push({ namespace, dir })
	}

	results.sort((a, b) => a.namespace.localeCompare(b.namespace))
	return results
}

/**
 * Return the absolute paths of every locale JSON present inside a translation
 * folder, keyed by locale.
 *
 * @param {string} dir Absolute path to a translation folder.
 * @returns {Record<string, string>} Map of locale → absolute file path.
 */
export function getLocaleFilesInDir(dir) {
	const result = {}
	for (const locale of SUPPORTED_LOCALES) {
		const filePath = path.join(dir, `${locale}.json`)
		if (fs.existsSync(filePath)) {
			result[locale] = filePath
		}
	}
	return result
}

/*
 * Object Utilities
 */

/**
 * Return a deep clone of the input with every object's keys sorted
 * alphabetically (via `localeCompare`). Arrays and primitives are returned
 * unchanged.
 *
 * @template T
 * @param {T} obj
 * @returns {T}
 */
export function sortObjectKeys(obj) {
	if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
		return obj
	}

	const sortedKeys = Object.keys(obj).sort((a, b) => a.localeCompare(b))
	const sortedObj = {}

	for (const key of sortedKeys) {
		sortedObj[key] = sortObjectKeys(obj[key])
	}

	return sortedObj
}

/**
 * Cheap structural equality check based on JSON serialization.
 *
 * Limitations: relies on key order, can't compare `undefined`, functions, or
 * circular structures. Sufficient for comparing parsed JSON shapes.
 *
 * @param {unknown} obj1
 * @param {unknown} obj2
 * @returns {boolean}
 */
export function isDeepEqual(obj1, obj2) {
	return JSON.stringify(obj1) === JSON.stringify(obj2)
}

/**
 * @typedef {Object} ExtractedString
 * @property {string} key Dot-separated path to the value (e.g. `foo.bar.baz`).
 * @property {string} value The string at that path.
 */

/**
 * Walk an arbitrary JSON tree and collect every string leaf, returning a flat
 * list of `{ key, value }` records. Non-string and array values are ignored.
 *
 * @param {Record<string, unknown>} obj Object to walk.
 * @param {string} [prefix=''] Internal recursion accumulator.
 * @returns {ExtractedString[]}
 */
export function extractStrings(obj, prefix = '') {
	const strings = []

	for (const key of Object.keys(obj)) {
		const fullKey = prefix ? `${prefix}.${key}` : key
		const value = obj[key]

		if (
			value !== null &&
			typeof value === 'object' &&
			!Array.isArray(value)
		) {
			strings.push(...extractStrings(value, fullKey))
		} else if (typeof value === 'string') {
			strings.push({ key: fullKey, value })
		}
	}

	return strings
}

/**
 * Flatten a nested object into a `Map` keyed by dot-separated paths, preserving
 * non-object values (including arrays and non-string primitives).
 *
 * @param {Record<string, unknown>} obj Object to flatten.
 * @param {string} [prefix=''] Internal recursion accumulator.
 * @returns {Map<string, unknown>}
 */
export function extractKeysWithValues(obj, prefix = '') {
	const result = new Map()

	for (const key of Object.keys(obj)) {
		const fullKey = prefix ? `${prefix}.${key}` : key
		const value = obj[key]

		if (
			value !== null &&
			typeof value === 'object' &&
			!Array.isArray(value)
		) {
			for (const [nestedKey, nestedValue] of extractKeysWithValues(
				value,
				fullKey
			)) {
				result.set(nestedKey, nestedValue)
			}
		} else {
			result.set(fullKey, value)
		}
	}

	return result
}

/**
 * Inverse of {@link extractKeysWithValues}: rebuild a nested object from a
 * `Map` of dot-separated paths → leaf values.
 *
 * @param {Map<string, unknown>} flatMap
 * @returns {Record<string, unknown>}
 */
export function buildNestedObject(flatMap) {
	const result = {}

	for (const [key, value] of flatMap) {
		const parts = key.split('.')
		let current = result

		for (let i = 0; i < parts.length - 1; i++) {
			const part = parts[i]
			if (!(part in current)) {
				current[part] = {}
			}
			current = current[part]
		}

		current[parts.at(-1)] = value
	}

	return result
}

/*
 * String Utilities
 */

/**
 * Truncate a string to `maxLength` characters, appending `...` when truncated.
 * Returns the input unchanged when it fits within the budget.
 *
 * @param {string} str
 * @param {number} maxLength
 * @returns {string}
 */
export function truncateString(str, maxLength) {
	if (str.length <= maxLength) {
		return str
	}
	return `${str.substring(0, maxLength - 3)}...`
}

/*
 * Console Utilities
 */

/**
 * Print a horizontal rule made of `─` characters, preceded by a blank line, to
 * visually separate sections of script output.
 *
 * @param {number} [length=60] Number of `─` characters to print.
 */
export function printSeparator(length = 60) {
	console.log(`\n${'─'.repeat(length)}`)
}
