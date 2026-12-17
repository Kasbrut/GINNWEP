/**
 * Translation Key Parity Checker
 *
 * For every translation namespace, asserts that all supported locales declare
 * exactly the same set of keys. A key present in one locale but missing in
 * another renders untranslated text at runtime (or a raw key, depending on the
 * app's fallback), which no other script catches: `sort-keys` only orders keys,
 * `check-duplicates` only warns on repeated strings.
 *
 * The supported locales come from `SUPPORTED_LOCALES` (the scripts' mirror of
 * `APP_LANGUAGES`). Apps share one language set, so every namespace must ship
 * every locale with an identical key set.
 *
 * Usage: node scripts/i18n/check-parity.js
 *
 * Exit codes:
 *   0 - Every namespace has full key parity across all supported locales
 *   1 - A locale file is missing, unparseable, or has missing/extra keys
 */

import path from 'node:path'
import {
	extractKeysWithValues,
	getLocaleFilesInDir,
	getTranslationNamespaces,
	loadJsonFile,
	printSeparator,
	SUPPORTED_LOCALES
} from './utils.js'

/**
 * Load every supported locale's flat key set for one namespace. Logs and counts
 * a problem for each missing or unparseable locale file.
 *
 * @param {string} namespace Namespace identifier (for log lines).
 * @param {string} dir Absolute path to the namespace's translation folder.
 * @returns {{ keysByLocale: Map<string, Set<string>>, problems: number }}
 */
function loadNamespaceKeys(namespace, dir) {
	const locales = getLocaleFilesInDir(dir)
	const keysByLocale = new Map()
	let problems = 0

	for (const locale of SUPPORTED_LOCALES) {
		const filePath = locales[locale]

		if (!filePath) {
			console.error(
				`❌ [${namespace}] Missing locale file: ${locale}.json`
			)
			problems++
			continue
		}

		const data = loadJsonFile(filePath)
		if (!data) {
			console.error(
				`❌ [${namespace}] Could not load ${path.relative(process.cwd(), filePath)}`
			)
			problems++
			continue
		}

		keysByLocale.set(locale, new Set(extractKeysWithValues(data).keys()))
	}

	return { keysByLocale, problems }
}

/**
 * Union of every key across all locales of a namespace.
 *
 * @param {Map<string, Set<string>>} keysByLocale
 * @returns {Set<string>}
 */
function unionOfKeys(keysByLocale) {
	const union = new Set()
	for (const keys of keysByLocale.values()) {
		for (const key of keys) {
			union.add(key)
		}
	}
	return union
}

/**
 * Report, per locale, the keys present in the namespace's union but absent from
 * that locale.
 *
 * @param {string} namespace Namespace identifier (for log lines).
 * @param {Map<string, Set<string>>} keysByLocale
 * @returns {number} Total count of missing keys across locales.
 */
function reportMissingKeys(namespace, keysByLocale) {
	const union = unionOfKeys(keysByLocale)
	let problems = 0

	for (const [locale, keys] of keysByLocale) {
		const missing = [...union]
			.filter((key) => !keys.has(key))
			.sort((a, b) => a.localeCompare(b))

		if (missing.length === 0) {
			continue
		}

		problems += missing.length
		console.error(
			`❌ [${namespace}] ${locale}.json missing ${missing.length} key(s):`
		)
		for (const key of missing) {
			console.error(`     - ${key}`)
		}
	}

	return problems
}

/**
 * Check one namespace for full key parity across all supported locales. Logs
 * an OK line when clean.
 *
 * @param {string} namespace Namespace identifier.
 * @param {string} dir Absolute path to the namespace's translation folder.
 * @returns {number} Total problem count for this namespace.
 */
function checkNamespace(namespace, dir) {
	const { keysByLocale, problems } = loadNamespaceKeys(namespace, dir)
	const total = problems + reportMissingKeys(namespace, keysByLocale)

	if (total === 0) {
		console.log(`✅ [${namespace}] Parity OK`)
	}

	return total
}

/**
 * Check that every namespace declares the same key set across all supported
 * locales, then exit 1 if any locale is missing a file or any key is absent
 * from a locale that another locale defines.
 *
 * @returns {void} Calls `process.exit` directly.
 */
function checkTranslationParity() {
	console.log(
		`🔑 Checking translation key parity across locales: ${SUPPORTED_LOCALES.join(', ')}\n`
	)

	const namespaces = getTranslationNamespaces()

	if (namespaces.length === 0) {
		console.log('ℹ️  No translation folders found')
		process.exit(0)
	}

	let problemCount = 0
	for (const { namespace, dir } of namespaces) {
		problemCount += checkNamespace(namespace, dir)
	}

	printSeparator()
	console.log('')
	console.log('📋 Summary:')
	console.log(`   Problems: ${problemCount}`)
	console.log('')

	if (problemCount > 0) {
		console.error('❌ Translation key parity check FAILED\n')
		process.exit(1)
	}

	console.log('✅ All namespaces have full key parity across locales!\n')
	process.exit(0)
}

checkTranslationParity()
