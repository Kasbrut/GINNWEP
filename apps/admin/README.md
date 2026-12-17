# @repo/admin

Backoffice (admin) app. Keeps `/admin/*` paths and admin-only RBAC. One of the two deployable apps in the monorepo — see the [root README](../../README.md) for the workspace overview, shared `@repo/*` packages, rendering profiles, and deployment.

## Layout

```
src/
├── routes/        # file-based TanStack routes: (auth), (private), users, admins, exports
├── modules/       # non-route features: permissions (RBAC — see modules/permissions/README.md)
├── components/    # app-only cross-domain UI (mirrors @repo/ui components/)
├── stores/        # Zustand client state
├── query/         # query keys and app-global queryOptions factories
├── lib/           # app facades: i18n, pagination, monitoring
├── translations/  # locale files
├── start.ts       # TanStack Start: defaultSsr + SSR request middleware
└── router.tsx     # router + query client setup
```

Admin RBAC (`useCan`, `<Can>`, route guards) drives off the admin auth session and the `AdminAbility` source of truth from `@repo/sdk/backoffice-abilities` — see `src/modules/permissions/README.md`. Shared UI/i18n/SDK/SSR come from the `@repo/*` packages; the Vite config is `createAppViteConfig` from `@repo/config`.

## Commands

```shell
pnpm --filter @repo/admin dev          # SPA shell
pnpm --filter @repo/admin dev:ssr      # selective SSR
pnpm --filter @repo/admin build        # production SPA build
pnpm --filter @repo/admin types        # type-check
```

Agent conventions live in the root `AGENTS.md` symlink and path-scoped `.claude/rules/`.
</content>
