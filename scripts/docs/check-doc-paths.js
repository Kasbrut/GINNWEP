/**
 * Doc Path Check
 *
 * Agent-facing documents name repo paths, and a path that no longer exists
 * misdirects every agent that reads it. Nothing else verifies them — a renamed
 * folder rots there silently — so this resolves each one against the working
 * tree.
 *
 * Checked: the always-on file, the path-scoped rules, the skills, the subagent
 * definitions, the design context, and the adoption guide. A rule that names a
 * folder the repo does not have is the failure this catches.
 *
 * A backticked token counts as a path when it starts at a repo root directory.
 * `<app>` expands over `apps/*`, `<name>` over the skills, and `{a,b}` expands
 * to both branches; tokens holding a glob, another placeholder, or
 * `node_modules` are prose or install output and are skipped.
 *
 * The always-on file also routes agents to rules and skills by bare name, which
 * no path check can see rot: rename a rule and the map points at nothing while
 * every path in the repo still resolves. Those names are compared against the
 * directories in both directions instead.
 *
 * Usage:
 *   node scripts/docs/check-doc-paths.js
 *
 * Exit codes:
 *   0 - Every path resolves and the rule/skill map matches the directories
 *   1 - At least one path is missing, the map is stale, or the feature map
 *       section is gone
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const CLAUDE_MD = '.claude/CLAUDE.md'

const ROOT_DIRS = [
	'apps/',
	'packages/',
	'scripts/',
	'docs/',
	'.claude/',
	'.codex/',
	'.agents/',
	'.github/',
	'.husky/'
]
const BACKTICKED = /`([^`]+)`/g
const PLACEHOLDER = /<([a-z-]+)>/g
const BRACES = /\{([^}]+)\}/
const TRAILING_SLASH = /\/$/
// A dotted root file such as `.impeccable.md`. The second dot is what keeps a
// bare extension like `.tsx`, which prose uses constantly, out of the check.
const ROOT_DOTFILE = /^\.[a-z0-9_-]+\.[a-z]+$/
// A bare `<name>.md` in the always-on file is always one of the rules; nothing
// else there is written that way.
const RULE_FILE = /^[a-z0-9-]+\.md$/
const MAP_HEADING = /^## Feature Map$/m

const read = (file) => readFileSync(join(ROOT, file), 'utf8')
/** Missing directories are the adopting repo's normal state, not a failure. */
const listDir = (dir) => {
	try {
		return readdirSync(join(ROOT, dir))
	} catch {
		return []
	}
}

const sources = [
	CLAUDE_MD,
	'.impeccable.md',
	'README.md',
	'docs/adopting-agent-rules.md',
	...listDir('apps').map((app) => `apps/${app}/README.md`),
	...listDir('.claude/rules').map((file) => `.claude/rules/${file}`),
	...listDir('.claude/agents').map((file) => `.claude/agents/${file}`),
	...listDir('.claude/skills').map((dir) => `.claude/skills/${dir}/SKILL.md`)
]

const rules = listDir('.claude/rules').filter((file) => file.endsWith('.md'))
const skills = listDir('.claude/skills').filter((dir) =>
	existsSync(join(ROOT, '.claude/skills', dir, 'SKILL.md'))
)
/** Placeholders a document may write in place of a real path segment. */
const EXPANDABLE = { app: listDir('apps'), name: skills }

/** One token can stand for several paths: placeholders and `{a,b}` both fan out. */
function expand(token) {
	let expanded = [token]
	for (const [placeholder, values] of Object.entries(EXPANDABLE)) {
		expanded = expanded.flatMap((path) =>
			path.includes(`<${placeholder}>`)
				? values.map((value) => path.replace(`<${placeholder}>`, value))
				: [path]
		)
	}
	return expanded.flatMap((path) => {
		const braces = path.match(BRACES)
		if (!braces) {
			return [path]
		}
		return braces[1]
			.split(',')
			.map((branch) => path.replace(braces[0], branch.trim()))
	})
}

function pathsIn(file) {
	return [...read(file).matchAll(BACKTICKED)]
		.map((match) => match[1])
		.filter(
			(token) =>
				ROOT_DIRS.some((dir) => token.startsWith(dir)) ||
				ROOT_DOTFILE.test(token)
		)
		.filter(
			(token) => !(token.includes('*') || token.includes('node_modules'))
		)
		.filter((token) =>
			[...token.matchAll(PLACEHOLDER)].every((match) =>
				Object.hasOwn(EXPANDABLE, match[1])
			)
		)
		.flatMap(expand)
		.map((path) => path.replace(TRAILING_SLASH, ''))
}

// The rule map and the skill list route by bare name, and a rename breaks them
// in two directions at once: the old name points nowhere and the new one is
// never announced. Only the directories can say which, so both are compared
// against them.
function mapProblems() {
	const named = new Set(
		[...read(CLAUDE_MD).matchAll(BACKTICKED)].map((match) => match[1])
	)
	const problems = []
	for (const rule of rules) {
		if (!named.has(rule)) {
			problems.push(`${CLAUDE_MD}: rule ${rule} is not in the rule map`)
		}
	}
	for (const skill of skills) {
		if (!named.has(skill)) {
			problems.push(
				`${CLAUDE_MD}: skill ${skill} is not in the skill list`
			)
		}
	}
	// A stale skill name cannot be recognised coming back the other way — it
	// reads exactly like a feature name — so it is caught by its replacement
	// going unannounced above.
	for (const token of named) {
		if (RULE_FILE.test(token) && !rules.includes(token)) {
			problems.push(`${CLAUDE_MD}: rule ${token} does not exist`)
		}
	}
	return problems
}

// The feature map is the one section whose absence is itself a failure: it is
// what an agent reads instead of searching, so an empty one is not a pass.
if (!MAP_HEADING.test(read(CLAUDE_MD))) {
	process.stdout.write(
		`check-doc-paths: no "## Feature Map" in ${CLAUDE_MD}\n`
	)
	process.exit(1)
}

let checked = 0
const missing = mapProblems()

for (const file of sources) {
	// A source that vanished is the loudest kind of stale reference, so it fails
	// here rather than being quietly skipped.
	if (!existsSync(join(ROOT, file))) {
		missing.push(`${file}: the document itself is gone`)
		continue
	}
	for (const path of pathsIn(file)) {
		checked += 1
		if (!existsSync(join(ROOT, path))) {
			missing.push(`${file}: ${path}`)
		}
	}
}

if (missing.length > 0) {
	process.stdout.write(
		`check-doc-paths: ${missing.length} broken reference(s) across ${sources.length} documents.\n`
	)
	for (const entry of missing) {
		process.stdout.write(`  ${entry}\n`)
	}
	process.stdout.write('Update the document, or restore the path.\n')
	process.exit(1)
}

process.stdout.write(
	`check-doc-paths: ${checked} paths resolve across ${sources.length} documents, ${rules.length} rules and ${skills.length} skills mapped\n`
)
