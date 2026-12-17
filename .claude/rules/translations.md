---
description: "Use when editing/reviewing user-facing text, i18n facades, keys, namespaces, locale parity, or Trans."
paths:
  - "apps/**/*.tsx"
  - "**/translations/**"
  - "**/-translations/**"
  - "packages/i18n/**/*.ts"
  - "packages/i18n/**/*.tsx"
---

# Translation Threshold

## APIs

- Durable user-facing product text is translated.
- App i18n imports from `@/lib/i18n`.
- Shared UI i18n imports from `@repo/i18n` and uses only shared keys.
- Links and elements inside a sentence use `Trans` from `@/lib/i18n`.
- Never name a `Trans` component slot after an HTML void element (`link`, `img`, `br`, `input`, `source`, …): react-i18next reserves those names, parses the tag as self-closing, and drops its children, so the slot renders empty and nothing errors. Name the slot for its role — `requestLink`, not `link`.

## Keys

- Place keys in the nearest route/module namespace.
- `common` is reserved for shared product meaning.
- New namespaces require distinct route domains or modules. A namespace is a `<name>-translations.ts` re-exporting its `en`/`it` JSON, plus an entry under **every** language in the app facade's `resources`. The engine reads the namespace list from `en` alone and falls back to `en`, so a namespace missing from `it` renders English silently instead of failing, and one missing from `en` does not exist at all.
- Added/changed keys require locale parity.
- `pnpm i18n:validate` sorts keys in place, warns on duplicate strings without failing, and fails on missing locale parity. `pnpm i18n:check` is the same minus the sort, so it never writes; that is the one CI runs.
- No key-only files.

## Dynamic Text

- Keys not known at compile time go through `translateKey` from `@/lib/i18n`; it takes any string, so the caller owns the key being valid. Typed text outside React uses `translateApp`.
- Finite enum/union labels use exhaustive typed key maps, not branches.
- Key maps live at the nearest reusable domain owner.
- Validation error translators only for repeated field-specific behavior; no one-field wrappers.
- Module-level Zod schemas pass `error` as a thunk — `error: () => i18n.t(key)`, never `error: i18n.t(key)`. Zod evaluates it at parse time, so the message follows the current language; the eager form snapshots the language at module load and goes stale after `changeLanguage`.
