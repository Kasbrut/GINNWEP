---
description: "Use when editing/reviewing TanStack Router routes, URL state, navigation, redirects, SSR, or browser-only code."
paths:
  - "apps/**/src/routes/**/*.ts"
  - "apps/**/src/routes/**/*.tsx"
  - "apps/**/src/router.tsx"
  - "apps/**/src/start.ts"
  - "apps/**/src/server.ts"
  - "packages/config/vite.ts"
---

# Routing Threshold

## Sources

- Generated route tree files are read-only.

## Route Files

- Routes live in app `src/routes`.
- TanStack `Route` is the first local declaration after imports and required exported route constants.
- Route components own route boundaries, loaders, guards.

## Route Structure

- A plain directory name becomes a URL segment. Only `(group)` directories and `_pathless` layout routes add no segment — never invent a wrapper folder to organise a page, it lands in the URL.
- Directories and files prefixed with `-` are excluded from the route tree. They are the colocation channel: `-components/`, `-hooks/`, `-stores/`, `-translations/`, `-query/`, `-lib/`.
- A page is a directory holding `index.tsx`: `users/index.tsx` serves `/users`, `login/index.tsx` serves `/login`. The router accepts a bare `users.tsx` just as happily; this repo writes the directory anyway, including for a page with nothing colocated yet.
- The reason is that the directory is what gives a page somewhere to put its own parts. Without it the first component a page needs lands in the parent's `-components/`, pooled with its siblings' — and the move that would fix it rarely happens, because it means relocating the page first.
- A detail page is a sub-route directory named after its own segment, with its own `-` folders: `users/$userId/index.tsx` serves `/users/$userId`. Parts shared by list and detail live in the parent's `-` folders.
- `route.tsx` is the layout for that directory's path and renders for the index **and** every child. UI that belongs only to the list goes in `index.tsx`, not `route.tsx`.

## URL State

- URL owns shareable filters, sorting, pagination, tabs, selected ids, reloadable wizard steps.
- URL never holds ephemeral UI toggles or state.
- Components that need URL state read/write it locally with router hooks.
- Own route search and navigation at the leaf/workflow that uses them.
- Never pass search params, search setters, `navigate`, route values only to reach a leaf, or URL-mutating callbacks.
- Internal navigation uses router/link APIs.

## Boundaries

- Route suspense/error boundaries own route-level loading/errors.
- Browser-only code needs an SSR boundary, client-only component, or lazy import.

## Guards

- Session guards live inline in the layout route's `beforeLoad` (the TanStack pattern); no separate guard files or `-route-guards` folders. To protect several subtrees, wrap them in a pathless layout route instead of extracting the function.
- Domain guards (RBAC) live in their feature module (e.g. `modules/permissions/lib/require-admin-permission.ts`) and are passed as `beforeLoad`.
- Guards read session state through `context.queryClient`: `fetchQuery` at the auth gate, `ensureQueryData` below it; guards cannot suspend.
- `beforeLoad` decides and redirects; it does not return data. Route context carries no session-derived values — components re-read the same queryOptions from the cache (`useSuspenseQuery`), which stays subscribed while context snapshots go stale.
- Private guards redirect only on empty session; backend/network failures hit route error boundaries.

```tsx
// Session gate — inline in the private shell layout route
export const Route = createFileRoute('/(private)')({
	ssr: false,
	beforeLoad: async ({ context, location }) => {
		const session = await context.queryClient.fetchQuery(sessionQueryOptions())
		if (session.sessionType !== 'authenticated') {
			throw redirect({ to: '/login', search: { redirect: location.href } })
		}
	}
})
```

## SSR

- SSR needs a concrete first-response, crawler, SEO, preview, share, or public-content reason; default profile is SPA shell.
- Private/auth shells set explicit `ssr: false`; browser-only loaders and request-scoped guards stay CSR.
- Parent `ssr: false` is restrictive: children cannot opt back into `ssr: true` under a CSR parent.
- Profiles: `pnpm dev`/`build` (SPA), `pnpm dev:ssr`/`build:ssr` (selective), `pnpm dev:ssr-all`/`build:ssr-all` (SSR-first).
- SSR changes require matching build/preview and a first-response HTML check (`curl`), then a browser pass for hydration and navigation.
