# @repo/client

Frontoffice (end-user) app. One of the two deployable apps in the monorepo — see the [root README](../../README.md) for the workspace overview, shared `@repo/*` packages, rendering profiles, and deployment.

## Layout

```
src/
├── routes/        # file-based TanStack routes: (auth), (private), …
├── modules/       # non-route features: chat, impersonation, web-push
├── components/    # app-only cross-domain UI (mirrors @repo/ui components/)
├── stores/        # Zustand client state
├── query/         # query keys and app-global queryOptions factories
├── lib/           # app facades: i18n, pagination, monitoring
├── translations/  # locale files
├── start.ts       # TanStack Start: defaultSsr + SSR request middleware
└── router.tsx     # router + query client setup
```

Shared design system, i18n engine, SDK bootstrap, and SSR helpers come from `@repo/ui`, `@repo/i18n`, `@repo/sdk`, and `@repo/ssr`. The Vite config is `createAppViteConfig` from `@repo/config`.

## Commands

```shell
pnpm --filter @repo/client dev          # SPA shell, port 5173
pnpm --filter @repo/client dev:ssr      # selective SSR
pnpm --filter @repo/client build        # production SPA build
pnpm --filter @repo/client types        # type-check
```

Agent conventions live in the root `AGENTS.md` symlink and path-scoped `.claude/rules/`.
</content>
