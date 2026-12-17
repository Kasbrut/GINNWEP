---
description: "Use when editing/reviewing TS/TSX architecture, ownership, state, effects, props, types, file shape, or refactors."
paths:
  - "apps/**/*.ts"
  - "apps/**/*.tsx"
  - "packages/**/*.ts"
  - "packages/**/*.tsx"
---

# Architecture Threshold

## Imports

- Use direct repo aliases: app `@/`, shared UI `@repo/ui/*`.

## Structure

- Colocate single-use hooks, helpers, and UI state with their owner: same file or the owner's folder, never distant ownerless files.
- Prefer shallow folders; avoid redundant prefixes and folders invented to hold a single file. A route page directory is not one of those: its name is the URL segment, so it earns its place before it holds anything.

## Ownership

- One owner per state, effect, subscription, and imperative bridge.
- Props carry render data or stable domain ids only; never pass owner/control handles through product components.
- Top components are layout/composition shells; local state lives at the lowest component/workflow that mutates it.
- Prefer compound components and composability over prop-heavy components.
- Many props are not a defect: explicit data flow is worth the verbosity. The defect is an intermediate layer forwarding data it does not use — that is a missing split, so pass JSX as `children` instead.
- Context needs a narrow compound owner or durable distant consumers; never use context as prop transport.

## State

- Make impossible states unrepresentable: one source of truth, discriminated unions/single status values over parallel booleans that can contradict or optional fields that must co-vary.
- Ephemeral UI state (open flags, transient modes) is local component state, never lifted without a consumer.
- Derive values during render; never mirror props/data into state.
- Uncontrolled components own values: read refs on demand; store only UI projections such as `empty`.
- Effects only for external sync, subscriptions, timers, imperative bridges.

## Types

- Infer implementation types.
- Derive from existing contracts (`typeof`, indexed access, generics) instead of declaring parallel shapes.
- Name types only for public/generated/source contracts, recursive shapes, repeated cross-boundary contracts.
- Avoid `as`: prefer type guards, `satisfies`, and generics. Cast only when strictly necessary and there is no alternative (DOM `EventTarget` narrowing, `unknown`/`JSON.parse` results, third-party generic escapes). Never `as` to relabel or widen a type; `as const` is always fine.
- No return annotations, `ReturnType`, or type-only files by default.

## Shape

- Newspaper file order: main export first, subcomponents in usage order below it, hooks/helpers/constants last.
- One review unit per file. Length is a symptom, not the rule: split when the file stops being reviewable in one pass or a part earns its own name, never at a line count.
- Decomposition does not require reuse. Extract a part when it has its own nameable responsibility, or when working out what a block does costs effort. If no clear name fits, it is still too coupled to its surroundings: leave it inline.
- A section that owns logic — state, queries, effects, handlers, forms — becomes its own file in its owner's folder. A block that only puts a name on markup stays a top-level component in the same file and moves out when the file gets crowded.
- Abstraction is the other operation and does need justification: parameterising one thing for several cases requires a real named concept, not a resemblance in shape.
- Inline aggressively: single-use helpers, types, constants, and config objects die into their only consumer; no one-function files.
- Remove thin wrappers that only rename, forward, default, slice, or chain simple checks.
- No defensive `try`/`catch`: wrap only failures that are real and handled meaningfully.
- No top-level mutable state in server-reachable code — under SSR it leaks across requests. Client-only module singletons for cross-instance coordination (dedup locks, refcounts, external stores read via `useSyncExternalStore`) are fine, never as a shortcut around component/query state.

## React

- Never define a component inside another component's body: it is remounted on every parent render, which resets its state. Declare components at top level and pass data by props.
- No manual `useMemo`, `useCallback`, `memo`, or `forwardRef` without nearby source-backed identity/perf/compiler proof.
- Callbacks with branching, state changes, async work, or side effects use block bodies.
- Build conditional render output inline (`condition && (...)` siblings, flat ternaries), never by accumulating into `let` variables with branching.

## Refactors

- Fix causes, not symptoms: shared structural cause means one finding and one cause fix.
- Refactors and simplification preserve behavior and UI by default.
- No additive behavior, features, props, or UI/a11y changes during refactors unless explicitly requested or approved.
- No moved complexity: splits must reduce state, props, branches, callback chains, concept count, root ownership, or review burden.
- Reviewer burden is first-class: avoid oversized files, distant one-owner helpers, and flows that require jumping across files for local behavior.
- Deletion is part of refactoring: remove wrappers, secondary shortcuts, duplicated flows, and custom code when workflow stays clear and product impact is accepted.
- Before deleting or renaming a file/export, search its basename and exported symbols repo-wide and confirm zero remaining importers.
- No debug statements; comments explain invisible constraints only.
