---
description: "Use when creating, moving, naming, or promoting files and folders inside an app."
paths:
  - "apps/**/*.ts"
  - "apps/**/*.tsx"
---

# Structure Threshold

- Six folders repeat at every level — app, module, route: `components/`, `hooks/`, `stores/`, `translations/`, `query/`, `lib/`. Under `routes/` they take a `-` prefix.
- `components/` is flat; a subfolder only for a composite whose parts are meaningless alone (`data-table`). `query/` holds `query-options.ts` and only hooks wrapping TanStack Query directly. `lib/` holds constants, schemas, pure helpers. Other logic goes to `hooks/`.
- A module is a feature not confined to one route (permissions, command palette, impersonation). A feature that lives on a page is a route folder, not a module.
- Promote vertically through the identically named folders: route → parent route → app → `packages/ui`. Promote by domain, not by consumer count — code naming no domain concept belongs to the shared layer immediately.
- App-global infra lives in `apps/<app>/src/query/` (keys, app-global options) and `apps/<app>/src/lib/` (i18n facade, pagination, monitoring).
- Migration pending, on `chat` alone: it is route-bound but still a module, and its page still lives in `route.tsx` instead of `index.tsx`. Both are left until its planned rewrite lands in the route folder directly. Do not add new deviations.
