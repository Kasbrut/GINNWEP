---
description: "Use when editing/reviewing UI primitives, forms, lists, accessibility, shared UI, shadcn, or UX quality."
paths:
  - "apps/**/*.tsx"
  - "packages/ui/**/*.ts"
  - "packages/ui/**/*.tsx"
  - "packages/ui/components.json"
---

# UI Threshold

## Inventory

- Before custom UI, inspect `packages/ui/src/ui`, `components`, `modules`, `hooks`, `lib`, app shared, sibling modules.
- `packages/ui` repeats the app folder shape at repo scope: `components/` holds the hand-written cross-domain UI, `modules/` the features shared across apps, and `src/ui/` is the shadcn output directory from `components.json`, outside that shape.
- Two names for two things, inside the package and out: `#ui/*` and `@repo/ui/*` reach the generated primitives, `#components/*` and `@repo/ui/components/*` the composites built on them.

## Primitives

- Use shadcn/shared primitives for roles, focus, ARIA, dialogs, menus, forms, lists, common controls.
- `packages/ui/src/ui` holds generated shadcn primitives: compose them. Editing one forks it from upstream, so every later update needs manual reconciliation (`shadcn add --diff`) — do it only when explicitly asked to change that primitive, never as a first-choice fix, cleanup, or restyling. Their hardcoded strings are not translated.
- Installed primitives are source in this repo: read the file, do not look up docs for them.
- For a primitive that is not installed yet, run from `packages/ui`: `pnpm dlx shadcn@latest search @shadcn` to find one, `docs <name>` for its API and examples, `add <name>` to install it when useful.
- Generic presentational UI belongs in `packages/ui`; app SDK orchestration stays app-side.
- Repeated presentational patterns, list/loading UI, and generic support/browser behavior belong to shared primitives: standardize or explicitly reject.
- Replace custom UI with repo primitives when UI/UX stays equivalent or the defect is objective.
- Discuss primitive swaps that change UI/UX, remove behavior, or have unclear product impact.

## Composition

- Local wrappers only when they remove repeated product composition.
- Forms use existing repo field primitives; validation has one owner.
- Theme tokens only; no one-off visual systems without a reason.
- One element owns each role and label.

## UX Quality

- Judging a rendered page — a screenshot, a design pass, a UI review — reads `.impeccable.md` at the repo root first. It states the bar that applies here and, more importantly, what is not a finding: this product's visual neutrality is the specification.
- Domain UX: identify industry reference products, analyze/report behavior, match it; never invent behavior.
- Keep UX minimal: no speculative affordances or features beyond the reference standard and the SDK's capabilities.
- Audit affected flows for UI/UX bugs, non-standard controls, accessibility gaps, mobile/layout issues, confusing disabled states, and missing loading/empty states.
- Fix objective defects directly.
- Discuss subjective UX changes, feature removals, meaningful behavior changes, and high-impact uncertainty before implementation.
