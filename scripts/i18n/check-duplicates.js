/**
 * Duplicate Translation Strings Checker
 *
 * Scans every translation JSON for a given locale and warns when two keys
 * resolve to the same string. Duplicates are usually a sign that a string
 * should be promoted to the `common` namespace.
 *
 * Usage: node scripts/i18n/check-duplicates.js [locale]
 *        Default locale is 'en' if not specified
 *
 * Exit codes:
 *   0 - Script completed (warnings don't cause failure)
 */

import path from 'node:path'
import {
	DEFAULT_LOCALE,
	extractStrings,
	getLocaleFilesInDir,
	getTranslationNamespaces,
	loadJsonFile,
	printSeparator,
	truncateString
} from './utils.js'

const LOCALE_FILENAME_REGEX = /^([a-z]{2})\.json$/

/**
 * Resolve the locale to scan from a raw argv entry. Accepts either a plain
 * locale code (e.g. `en`) or a JSON file path (e.g. as passed by lint-staged),
 * in which case the locale is parsed from the filename (`en.json` → `en`).
 *
 * @param {string} input Raw argv value.
 * @returns {string} Resolved locale code (falls back to the raw input when no
 *   filename match is found).
 */
function extractLocaleFromInput(input) {
	if (input.includes(path.sep) || input.includes('/')) {
		const filename = path.basename(input.replace(/\\/g, '/'))
		const match = filename.match(LOCALE_FILENAME_REGEX)
		if (match) {
			return match[1]
		}
	}
	return input
}

/**
 * Scan every translation JSON for the chosen locale and report strings that
 * appear in more than one place (across namespaces or within a single
 * namespace). Always exits with code 0 — warnings do not fail the script.
 *
 * @returns {void} Calls `process.exit` directly.
 */
function checkDuplicateStrings() {
	const locale = extractLocaleFromInput(process.argv[2] || DEFAULT_LOCALE)

	console.log(`🔍 Checking for duplicate strings in locale: ${locale}\n`)

	const namespaces = getTranslationNamespaces()

	if (namespaces.length === 0) {
		console.log('ℹ️  No translation folders found')
		process.exit(0)
	}

	// Map: string value -> Array of {namespace, key}
	const stringLocations = new Map()
	let filesAnalyzed = 0

	for (const { namespace, dir } of namespaces) {
		const locales = getLocaleFilesInDir(dir)
		const filePath = locales[locale]
		if (!filePath) {
			continue
		}

		const data = loadJsonFile(filePath)
		if (!data) {
			console.warn(`⚠️  Could not load file: ${filePath}`)
			continue
		}

		filesAnalyzed++

		for (const { key, value } of extractStrings(data)) {
			if (!stringLocations.has(value)) {
				stringLocations.set(value, [])
			}
			stringLocations.get(value).push({ namespace, key })
		}
	}

	console.log(
		`📊 Analyzed ${filesAnalyzed} file(s), ${stringLocations.size} unique string(s)\n`
	)

	let warnCount = 0

	for (const [value, locations] of stringLocations) {
		if (locations.length > 1) {
			warnCount++
			console.warn(`⚠️  WARN: String duplicated ${locations.length} times`)
			console.warn(`   Value: "${truncateString(value, 60)}"`)
			console.warn('   Locations:')
			for (const loc of locations) {
				console.warn(`     - ${loc.namespace}:${loc.key}`)
			}
			console.warn('')
		}
	}

	printSeparator()
	console.log('')
	console.log('📋 Summary:')
	console.log(`   Warnings: ${warnCount}`)
	console.log('')

	if (warnCount > 0) {
		console.log(
			'💡 Tip: Consider consolidating duplicated strings into the common namespace.\n'
		)
	} else {
		console.log('✅ No duplicate strings found!\n')
	}

	process.exit(0)
}

checkDuplicateStrings()
