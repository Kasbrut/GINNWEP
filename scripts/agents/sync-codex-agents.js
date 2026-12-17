/**
 * Codex Agent Sync
 *
 * `.claude/agents/*.md` is the single source for subagent definitions.
 * Codex reads TOML instead, so `.codex/agents/*.toml` is generated from it:
 * frontmatter `name`/`description` become TOML keys and the markdown body
 * becomes `developer_instructions`. Claude-only frontmatter (`tools`, `color`)
 * is dropped — Codex declares tool access in `.codex/config.toml`.
 *
 * Usage:
 *   node scripts/agents/sync-codex-agents.js            regenerate the TOML files
 *   node scripts/agents/sync-codex-agents.js --check    fail if they are stale
 *
 * Exit codes:
 *   0 - Files written, or already in sync under `--check`
 *   1 - Stale files under `--check`, or a definition that cannot be converted
 */

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const ensureTargetDir = () =>
	mkdirSync(join(ROOT, '.codex/agents'), { recursive: true })
const SOURCE_DIR = join(ROOT, '.claude/agents')
const TARGET_DIR = join(ROOT, '.codex/agents')

const LEADING_BLANK_LINES = /^\n+/
const SURROUNDING_QUOTES = /^["']|["']$/g
const TOML_EXTENSION = /\.toml$/

/** Split a `---` frontmatter block from the markdown body. */
function parseAgent(file) {
	const raw = readFileSync(join(SOURCE_DIR, file), 'utf8')
	const end = raw.indexOf('\n---', 3)
	if (!raw.startsWith('---') || end === -1) {
		throw new Error(`${file}: missing frontmatter`)
	}
	const frontmatter = raw.slice(3, end)
	const body = raw
		.slice(end + 4)
		.replace(LEADING_BLANK_LINES, '')
		.trimEnd()
	const read = (key) =>
		frontmatter.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1].trim()

	const name = read('name')
	const description = read('description')?.replace(SURROUNDING_QUOTES, '')
	if (!(name && description)) {
		throw new Error(`${file}: frontmatter needs both name and description`)
	}
	if (body.includes('"""')) {
		throw new Error(
			`${file}: body contains \`"""\`, which cannot be nested`
		)
	}
	return { name, description, body }
}

function toToml({ name, description, body }) {
	return `# Generated from .claude/agents/${name}.md — edit that file, then run \`pnpm agents:sync\`.
name = ${JSON.stringify(name)}
description = ${JSON.stringify(description)}
developer_instructions = """
${body}"""
`
}

const checkOnly = process.argv.includes('--check')
/** A repo adopting this setup has neither directory yet; that is not an error. */
const list = (dir) => {
	try {
		return readdirSync(dir)
	} catch {
		return []
	}
}
if (!checkOnly) {
	ensureTargetDir()
}
const sources = list(SOURCE_DIR)
	.filter((file) => file.endsWith('.md'))
	.sort()
const stale = []

for (const file of sources) {
	const agent = parseAgent(file)
	const target = join(TARGET_DIR, `${agent.name}.toml`)
	const next = toToml(agent)
	let current = null
	try {
		current = readFileSync(target, 'utf8')
	} catch {
		current = null
	}
	if (current === next) {
		continue
	}
	if (checkOnly) {
		stale.push(`${agent.name}.toml`)
		continue
	}
	writeFileSync(target, next)
	console.log(`updated .codex/agents/${agent.name}.toml`)
}

const orphans = list(TARGET_DIR)
	.filter((file) => file.endsWith('.toml'))
	.filter((file) => !sources.includes(file.replace(TOML_EXTENSION, '.md')))
if (orphans.length) {
	console.error(
		`\n❌ .codex/agents has files with no source in .claude/agents: ${orphans.join(', ')}`
	)
	process.exit(1)
}

if (checkOnly && stale.length) {
	console.error(
		`\n❌ Codex agents are stale: ${stale.join(', ')}\n   Run \`pnpm agents:sync\` and stage the result.`
	)
	process.exit(1)
}

console.log(
	checkOnly
		? `✅ Codex agents match .claude/agents (${sources.length} checked)`
		: `✅ Synced ${sources.length} agent${sources.length === 1 ? '' : 's'}`
)
