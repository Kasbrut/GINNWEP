// Pre-commit gate, run by `.husky/pre-commit` -> `lint-staged` on staged files.
//
// Functions return a fixed command with NO appended file paths, for gates that
// must run project-wide rather than per-file:
//   - `turbo` tasks reject stray args (a path would be parsed as a task name).
//   - `tsc --noEmit` must see the whole project; passing explicit files makes
//     it ignore tsconfig and typecheck only those files.
//
// Glob note: lint-staged enables micromatch `matchBase` only for patterns with
// no slash, so the bare globs match by extension anywhere in the repo, while
// the slashed i18n pattern matches by full path (apps only — the shared
// `packages/i18n` translations are not covered here).
export default {
	'*.{js,jsx,ts,tsx,json,jsonc,css,scss,md,mdx}': 'ultracite fix',
	'*.{ts,tsx}': () => 'pnpm types',
	// Keyed on both workspaces: the shared `common` namespace lives in
	// `packages/i18n`, and a locale added there alone used to reach neither the
	// hook nor CI.
	'{apps,packages}/**/{translations,-translations}/*.json': () =>
		'pnpm i18n:validate',
	// Blocks rather than regenerates: lint-staged only re-stages files it passed
	// to the task, so a generated `.codex/agents/*.toml` would stay out of the
	// commit and drift silently.
	'.claude/agents/*.md': () => 'pnpm agents:check',
	// Keyed on the source tree as well as on the documents: a documented path
	// goes stale when a folder is renamed or removed, which is a commit that
	// never touches the document. The check is a list of `existsSync` calls.
	'{apps,packages}/**': () => 'pnpm docs:check',
	'{.claude/**,.impeccable.md,docs/adopting-agent-rules.md}': () =>
		'pnpm docs:check'
}
