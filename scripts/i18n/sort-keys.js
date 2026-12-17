/**
 * Translation Keys Sorter
 *
 * Sorts keys alphabetically (recursively) in every translation JSON across
 * the project. Translation files live under `src/translations` and under any
 * `translations` / `-translations` folder.
 *
 * Usage: node scripts/i18n/sort-keys.js
 *
 * Exit codes:
 *   0 - All files processed successfully (with or without changes)
 *   1 - Error occurred during processing
 */

import path from 'node:path'
import {
	getLocaleFilesInDir,
	getTranslationNamespaces,
	isDeepEqual,
	loadJsonFile,
	printSeparator,
	sortObjectKeys,
	writeJsonFile
} from './utils.js'

/**
 * Sort keys alphabetically (recursively) in every translation JSON across the
 * project. Logs a per-namespace summary, then prints aggregate counts and
 * exits with code 0 on success or 1 if any file failed to load.
 *
 * @returns {void} Calls `process.exit` directly.
 */
function sortTranslationKeys() {
	console.log('🔤 Sorting translation keys alphabetically...\n')

	const namespaces = getTranslationNamespaces()

	if (namespaces.length === 0) {
		console.error('❌ Error: No translation folders found')
		process.exit(1)
	}

	let filesProcessed = 0
	let filesModified = 0
	let errors = 0

	for (const { namespace, dir } of namespaces) {
		const locales = getLocaleFilesInDir(dir)
		console.log(
			`📁 Namespace: ${namespace} (${path.relative(process.cwd(), dir)})`
		)

		for (const [locale, filePath] of Object.entries(locales)) {
			const data = loadJsonFile(filePath)

			if (data === null) {
				console.log(`   ❌ [${locale}.json] Failed to load`)
				errors++
				continue
			}

			const sortedData = sortObjectKeys(data)
			filesProcessed++

			if (isDeepEqual(data, sortedData)) {
				console.log(`   ✅ [${locale}.json] Already sorted`)
			} else {
				writeJsonFile(filePath, sortedData)
				console.log(`   ✏️  [${locale}.json] Keys sorted`)
				filesModified++
			}
		}
	}

	printSeparator()
	console.log('')
	console.log('📋 Summary:')
	console.log(`   Files processed: ${filesProcessed}`)
	console.log(`   Files modified: ${filesModified}`)
	if (errors > 0) {
		console.log(`   Errors: ${errors}`)
	}
	console.log('')

	if (errors > 0) {
		console.error('❌ Translation key sorting completed with errors\n')
		process.exit(1)
	}

	if (filesModified > 0) {
		console.log(
			'✅ Translation key sorting COMPLETE - Files have been updated\n'
		)
	} else {
		console.log(
			'✅ Translation key sorting COMPLETE - All files already sorted\n'
		)
	}

	process.exit(0)
}

sortTranslationKeys()
