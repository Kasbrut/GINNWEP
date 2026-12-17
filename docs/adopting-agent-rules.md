# Adopting this agent setup in another project

For an agent migrating a different repository to the instruction setup this starter uses.
Work through the phases in order; each one is independently landable.

## Scope

**In scope:** `.claude/` — the always-on file, path-scoped rules, skills — plus the checks
that keep them honest, and the documents an agent needs that no repo states out loud.

**Out of scope, deliberately:** folder structure, file moves, renames, and application code.
Whoever owns that work will do it separately. Touching it here turns a half-day of
configuration into a repo-wide refactor, and the two fail for different reasons — a bad
rule misleads one agent, a bad move breaks the build for everyone.

If you find a structural problem while doing this, write it down as a pending deviation in
the rules and move on. Naming it is the deliverable; fixing it is not.

## Why you must not copy the rules from here

Two rules in this repo were measured during this work, and both had already drifted from
the code they described:

- a 300–450 line file-length threshold, violated by 17 of the repo's own files, with no
  rationale in the commit that introduced it
- a closed set of commit types, violated by **the very commit that introduced it**, and
  then by four different authors over three months

Nothing checked either one, so nobody noticed. Copying this repo's rules into yours
reproduces exactly that failure on day one: rules that describe a different codebase.

**What transfers is the method and the mechanisms. The content is derived per repo.**

| Copies as-is | Derive in your repo |
|---|---|
| `scripts/docs/check-doc-paths.js` | the feature map itself |
| `.husky/commit-msg` (structure) | the type list inside it |
| `.github/workflows/validate.yml` (adapt script names) | — |
| the `permissions.deny` shape in `.claude/settings.json` | which paths are generated |
| `.impeccable.md` (skeleton and the neutrality clause) | the product's own design bar |
| the rules/skills split | every rule's text and globs |

## Phase 0 — Measure before you change anything

**How instructions load.** `.claude/CLAUDE.md` is read on every request. A file in
`.claude/rules/` with a `paths:` frontmatter list loads only when a file matching one of
its globs is read; **without `paths` it loads at launch, every time**. A skill contributes
only its `name` and `description` until it is invoked. `@path` imports do not save
anything — imported files load at launch.

**Find the rules that scope nothing.** The common failure is several rules sharing one
broad glob, so opening any source file loads all of them. List each rule's globs and check
for overlap; if three rules all match `src/**/*.tsx`, path-scoping is decorative.

**Get a baseline.** For every tracked source file, sum the bytes it causes to load: the
always-on file plus every rule whose globs match it. Use a real matcher — `picomatch` or
`micromatch` from `node_modules`, never a hand-rolled glob — and report the median and the
worst case, not the mean. The mean hides the files that hurt.

Escape `(` and `)` in a glob before handing it to the matcher. The harness treats them as
literal path characters; picomatch reads them as a regex group, so a rule scoped to a
route group silently matches nothing and its files measure as free. That is every rule in
a repo whose routes use `(group)` directories.

```js
// sketch: run per file, over `git ls-files` filtered to source
const rules = /* [{ bytes, globs }] parsed from .claude/rules/*.md frontmatter */
const cost = (file) =>
  alwaysOnBytes + rules.filter((r) => pm(r.globs)(file)).reduce((n, r) => n + r.bytes, 0)
```

Keep the numbers. Every later decision is a trade against them, and without a baseline
"this feels lighter" is the only thing anyone can say.

## Phase 1 — Restructure what loads when

- Move depth into skills. A rule keeps the invariant — what must always hold. The how-to,
  the examples and the API surface go into `.claude/skills/<name>/SKILL.md`, which costs a
  one-line description until something invokes it.
- Narrow every glob to the files the rule actually governs. i18n rules do not belong on
  every `.json`; UI rules do not belong on every `.ts`.
- Deny reads of generated output in `.claude/settings.json`: build directories, caches,
  generated clients and route trees, the lockfile. These are the largest files in most
  repos and nothing good comes from reading them.
- **`Write(...)` deny rules are never matched by file permission checks — only `Edit(...)`
  is.** A `Write(...)` rule looks like protection and provides none; worse, one in this
  repo aborted an agent session outright. Use `Edit(...)`.

Re-measure, and expect the win to be concentrated rather than uniform. Here this phase
moved the median down 13%, while the files that had been worst — a module whose rule alone
weighed 10 KB, now a five-line pointer to a skill — dropped by more than half. Phases 2
and 4 hand part of the median back: rationale a rule needs, then the feature map on every
request. That is a trade made with the numbers in front of you, not a regression, and it
is why the median alone is a poor headline for this work.

## Phase 2 — Make the rules true

Read every rule and ask what would happen if it were enforced tomorrow. For each one:

- **Can you name the reason?** Trace it with `git log -S`. A threshold or a ban with no
  rationale in its introducing commit, and no external standard behind it, is someone's
  preference that hardened into a rule. Remove it or write down why it stays.
- **Does the repo obey it?** Count the violations. A rule the codebase breaks in 17 places
  is not a rule, and an agent reading both the rule and the code will follow the code.
- **Is it a real choice or a preference between equivalents?** Rules that say *where* code
  goes transfer to an agent's output. Rules that pick between two working APIs mostly do
  not — that was tested here with two agents on the same task. Spend the words on the
  first kind.

Prefer describing the boundary over prescribing the outcome: "a file splits when it stops
reading as one review unit" survives; "split at 400 lines" does not.

## Phase 3 — Turn rules into checks

This is the phase that makes the rest durable. Anything that can fail mechanically should.

**Commit convention.** Derive the type set from your own history before writing it down:

```shell
git log -300 --no-merges --format='%s' | sed -E 's/^([a-z]+)(\([^)]*\))?!?:.*/\1/' \
  | sort | uniq -c | sort -rn
```

Types the team actually uses go in; types nobody uses come out. Then add a `commit-msg`
hook — and decide what it is allowed to do to a commit. Skip merges, reverts and
`fixup!`/`squash!` messages: git runs this hook for `git merge` too.

**Sort your checks by what a violation costs, not by how mechanical they are.** A check
earns the right to reject a commit when breaking it means something is *wrong*: a
generated file that no longer matches its source, a documented path that resolves
nowhere, a locale missing a key its sibling has. A check that only enforces how
something reads — a commit subject, a folder shape — states the convention and lets the
commit through. Both kinds are worth writing; only the first kind should block.

The trap is that mechanical and consequential feel like the same thing. Subject format
is perfectly mechanical and costs nothing to violate here, because nothing downstream
reads it. Check that before you gate on it: if a changelog or a release pipeline parses
your commit types, the same rule moves into the first group.

Write shell hooks with `case`, not `grep`: on some machines `grep` is `ugrep`, which reads
a pattern beginning with `-` as an option and silently changes the result.

**Generated artefacts.** If a file is generated from another, add a `--check` mode that
fails when they diverge, and wire it into `lint-staged` as a **blocker** rather than a
regenerator — lint-staged only re-stages files it passed to the task, so a regenerated
file stays out of the commit and drifts anyway.

**Documented paths.** A rule that names a folder makes a claim about the repo, and it
rots the same way a feature map does — harder to spot, because nobody re-reads a rule.
Scan every agent-facing document for backticked repo paths and resolve each one. That is
what caught the worst drift here: three rules and a skill named a `query/` folder that
existed in none of the 12 files supposed to be in it.

**CI must repeat the pre-commit checks.** `git commit --no-verify` skips a hook; it does
not skip CI. And check the lint command actually fails: if your lint script auto-fixes, a
CI gate running it repairs what it was meant to catch and passes forever. Use the
non-writing variant.

## Phase 4 — Give agents what the repo never said

**A feature map.** One line per feature naming the folder that owns it, in the always-on
file, so an agent opens the owner instead of searching for it. Two warnings:

- It is a constant on every request. Measure it. Here the compact form (name plus folder)
  cost 1.3 KB and 9% of the median; the verbose form with a sentence and 2–5 entry files
  per feature cost 4.3 KB and 30% — which would have given back most of Phase 1.
- Add a check that every path in it resolves, wired to source edits and not only to edits
  of the map. It goes stale when a folder is renamed, which is a commit that never touches
  the map. `scripts/docs/check-doc-paths.js` copies over directly.

**A design context** (`.impeccable.md` at the root) if anything reviews the UI. The load-
bearing part is what is *not* a finding: if the product is deliberately neutral, say so, or
every review reports "looks generic" on every page. Everything else — token adherence,
required states, keyboard reachability, both themes — is the bar that does apply.

**How to run the app.** The command that gives a known port, the environment variable
without which the app looks broken, and what that failure looks like. An agent that
cannot start the app correctly reports its own misconfiguration as a bug.

**Bundle merges, not copies.** If you drop in an external agent bundle, `settings.json`
must be merged: bundles register their own hooks, and a copy silently drops yours.

## Verify before you call it done

- [ ] Baseline and post numbers exist, median and worst case, over every tracked source file
- [ ] No rule loads at launch that does not need to
- [ ] Every remaining rule has a reason you can state and a codebase that obeys it
- [ ] Every rule whose violation breaks something has a check, and every such check runs in CI as well as pre-commit
- [ ] The lint used as a gate does not write
- [ ] Structural problems found along the way are written down as pending, not fixed here

## Do not

- Do not move folders, rename files, or touch application code.
- Do not copy this repo's rule text, type list, feature map or globs.
- Do not add a rule you cannot justify.
- Do not reject a commit over how something reads. State the convention; let it through.
- Do not add a feature map without measuring what it costs per request.
- Do not make a subjective threshold fail a build.
