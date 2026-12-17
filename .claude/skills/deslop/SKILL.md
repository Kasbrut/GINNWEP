---
name: deslop
description: "Use when /deslop or high-pressure scoped refactor. Needs: goal, scope, invariants, allowed product/UX changes, unknown decisions. Optional: constraints, plan (path or inline comparison source). Default: no input scopes uncommitted changes."
allowed-tools: "Agent, AskUserQuestion, Read, Write, Grep, Glob, Bash"
---

# deslop

Incremental review loop over a scope: fresh independent reviews, judged findings, gated fixes. Root-cause structural moves outrank and supersede local fixes.

## Prepare (once)

- Resolve scope, invariants, allowed changes, and unknown decisions.
- Run one explore sub-agent to extract scope, invariants, affected files, ownership/data-flow, behavior inventory, and plan coverage; do not split this discovery across multiple agents.
- Optional `plan` (path or inline) is a comparison source for removal discussion only, not a feature request: never add missing plan features; map scoped code it omits as out-of-plan.
- Keep an in-session ledger: scope, invariants, behavior, findings, decisions, changed files, validation.

## Loop

Repeat until a pass yields zero new valid findings after dedupe; then run final validation and report.

1. Review — fresh `code-reviewer` passes:
   - One per touched rule surface, always architecture, plus material non-rule focuses: `correctness`, `simplification`, `removal`, `performance`, `ux-flow`, `drift` (compare to `plan` for removal discussion only; never fill gaps).
   - Pass raw scope only — no ledger, no prior conclusions; never reuse agents that designed, implemented, or reviewed the changes.
   - UX findings stay static: never launch the app; the user verifies behavior manually.
2. Judge — merge and decide:
   - Dedupe against the entire ledger, including `rejected`; refute uncertain or high-impact findings via reviewer refute mode.
   - Reject churn: no change without tangible benefit to correctness, behavior preservation, simplicity, maintainability, performance, accessibility, or verified UX quality.
   - Rank structural root causes first; mark symptoms a planned move erases `superseded` — never fix them individually.
   - Decide per finding: fix, reject, defer, or needs-user-decision.
3. Gate — one question round only when the batch has structural moves, any feature/UI removal, user-visible changes, out-of-plan removals, or unsure decisions; nothing in those categories lands unapproved.
4. Fix — structural moves before local fixes; batch by ownership/file overlap; two failed attempts stop cycling with residual risk or a question; validate after material fix batches.
5. Persist — update the in-session ledger with findings (`valid`/`rejected`/`superseded`/`fixed`/`deferred`/`needs-user-decision`), decisions, changed files, validation.

## Agents

- Review, refute, judge: inherit session model; never downgrade.
- Fix batches: use subagents only with exact spec, style constraints, write scope, verification, and independent ownership.

## Output

- intent, ledger summary, landed fixes, rejected/deferred findings, gaps, validation, residual risk.
