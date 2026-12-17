/**
 * Missing Translations Generator
 *
 * For every namespace, compares each non-default locale against the default
 * locale and writes the missing key tree to
 * `src/translations/missing/<locale>.<namespace>.json`.
 *
 * Output files are gitignored.
 *
 * Usage: node scripts/i18n/generate-missing.js
 *
 * Exit codes:
 *   0 - Always exits successfully (informational script)
 */

import fs from 'node:fs'
import path from 'node:path'
import {
	buildNestedObject,
	DEFAULT_LOCALE,
	extractKeysWithValues,
	getLocaleFilesInDir,
	getTranslationNamespaces,
	loadJsonFile,
	printSeparator,
	SUPPORTED_LOCALES,
	TRANSLATIONS_DIR
} from './utils.js'

/** Folder where missing-translation diffs are written. Gitignored. */
const MISSING_DIR = path.join(TRANSLATIONS_DIR, 'missing')

/**
 * @typedef {Object} LocaleStats
 * @property {number} totalMissing Number of missing keys across all namespaces.
 * @property {number} filesGenerated Number of missing diff files written.
 * @property {number} filesRemoved Number of previously-existing diff files
 *   deleted because the namespace is now complete.
 */

/** Create `MISSING_DIR` if it doesn't exist yet. */
function ensureMissingDir() {
	if (!fs.existsSync(MISSING_DIR)) {
		fs.mkdirSync(MISSING_DIR, { recursive: true })
	}
}

/**
 * Compute the entries present in `defaultKeys` but missing from `localeKeys`.
 *
 * @param {Map<string, unknown>} defaultKeys Flattened key map for the default
 *   locale.
 * @param {Map<string, unknown>} localeKeys Flattened key map for the locale
 *   being checked.
 * @returns {Map<string, unknown>} Keys (and their default-locale values) that
 *   the target locale is missing.
 */
function findMissingKeys(defaultKeys, localeKeys) {
	const missingKeys = new Map()
	for (const [key, value] of defaultKeys) {
		if (!localeKeys.has(key)) {
			missingKeys.set(key, value)
		}
	}
	return missingKeys
}

/**
 * Serialize the missing-keys map into a nested object and write it to
 * `MISSING_DIR/<locale>.<namespace>.json`. Logs progress to stdout.
 *
 * @param {Map<string, unknown>} missingKeys
 * @param {string} missingFilePath Absolute output path.
 * @param {string} namespace
 * @param {string} locale
 */
function writeMissingFile(missingKeys, missingFilePath, namespace, locale) {
	const missingData = buildNestedObject(missingKeys)
	const content = `${JSON.stringify(missingData, null, '\t')}\n`
	fs.writeFileSync(missingFilePath, content, 'utf-8')
	console.log(
		`   📝 [${namespace}] ${missingKeys.size} missing → ${locale}.${namespace}.json`
	)
}

/**
 * If a stale missing-keys file exists for a namespace that is now complete,
 * delete it. Logs the action to stdout.
 *
 * @param {string} missingFilePath Absolute path that would have held the diff.
 * @param {string} namespace
 * @param {string} locale
 * @returns {boolean} `true` if a file was removed, `false` otherwise.
 */
function clearCompleteNamespace(missingFilePath, namespace, locale) {
	if (fs.existsSync(missingFilePath)) {
		fs.unlinkSync(missingFilePath)
		console.log(
			`   🗑️  [${namespace}] Complete → removed ${locale}.${namespace}.json`
		)
		return true
	}
	console.log(`   ✅ [${namespace}] Complete`)
	return false
}

/**
 * Diff one namespace's locale JSON against the default locale and either write
 * a missing-keys file or clear the stale one. Mutates `stats` with the result.
 *
 * @param {string} namespace
 * @param {string} dir Absolute path to the translation folder for this
 *   namespace.
 * @param {string} locale Target locale being compared against `DEFAULT_LOCALE`.
 * @param {LocaleStats} stats Aggregator updated in place.
 */
function processNamespace(namespace, dir, locale, stats) {
	const locales = getLocaleFilesInDir(dir)
	const defaultPath = locales[DEFAULT_LOCALE]
	const localePath = locales[locale]
	const missingFilePath = path.join(
		MISSING_DIR,
		`${locale}.${namespace}.json`
	)

	if (!defaultPath) {
		console.log(`   ⚠️  [${namespace}] Missing default locale file`)
		return
	}

	const defaultData = loadJsonFile(defaultPath)
	if (!defaultData) {
		console.log(`   ⚠️  [${namespace}] Could not load default file`)
		return
	}

	const localeData = localePath ? loadJsonFile(localePath) : null

	const defaultKeys = extractKeysWithValues(defaultData)
	const localeKeys = localeData
		? extractKeysWithValues(localeData)
		: new Map()

	const missingKeys = findMissingKeys(defaultKeys, localeKeys)

	if (missingKeys.size > 0) {
		writeMissingFile(missingKeys, missingFilePath, namespace, locale)
		stats.totalMissing += missingKeys.size
		stats.filesGenerated++
	} else if (clearCompleteNamespace(missingFilePath, namespace, locale)) {
		stats.filesRemoved++
	}
}

/**
 * Run {@link processNamespace} over every namespace for a single locale and
 * print a per-locale summary.
 *
 * @param {string} locale
 * @param {import('./utils.js').TranslationNamespace[]} namespaces
 */
function processLocale(locale, namespaces) {
	console.log(`\n🌍 Processing locale: ${locale}`)

	const stats = {
		totalMissing: 0,
		filesGenerated: 0,
		filesRemoved: 0
	}

	for (const { namespace, dir } of namespaces) {
		processNamespace(namespace, dir, locale, stats)
	}

	if (stats.totalMissing > 0) {
		console.log(
			`\n   📊 Total: ${stats.totalMissing} missing keys in ${stats.filesGenerated} file(s)`
		)
	} else {
		console.log('\n   ✅ No missing translations')
	}
	if (stats.filesRemoved > 0) {
		console.log(
			`   🗑️  Removed ${stats.filesRemoved} file(s) (now complete)`
		)
	}
}

/**
 * Entry point: iterate every non-default locale, run {@link processLocale} for
 * each, and exit with code 0. Exits with code 1 only when no translation
 * folders are discovered.
 *
 * @returns {void} Calls `process.exit` directly.
 */
function generateMissingTranslations() {
	console.log('🔍 Generating missing translations...\n')

	const namespaces = getTranslationNamespaces()

	if (namespaces.length === 0) {
		console.error('❌ Error: No translation folders found')
		process.exit(1)
	}

	const otherLocales = SUPPORTED_LOCALES.filter((l) => l !== DEFAULT_LOCALE)

	if (otherLocales.length === 0) {
		console.log('ℹ️  No other locales to compare against')
		process.exit(0)
	}

	console.log(`📁 Default locale: ${DEFAULT_LOCALE}`)
	console.log(
		`📄 Namespaces: ${namespaces.map((n) => n.namespace).join(', ')}\n`
	)

	ensureMissingDir()

	for (const locale of otherLocales) {
		processLocale(locale, namespaces)
	}

	printSeparator()
	console.log('\n✅ Missing translations generation complete')
	console.log('📂 Output directory: src/translations/missing/\n')
	process.exit(0)
}

generateMissingTranslations()
