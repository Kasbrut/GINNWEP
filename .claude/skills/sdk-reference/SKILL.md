---
name: sdk-reference
description: "Use when writing or reviewing queryOptions factories, mutations, cache invalidation, optimistic writes, realtime reconciliation, pagination helpers, or SSR route loaders. Read BEFORE writing a new query factory or mutation. The invariants live in .claude/rules/sdk.md; this is the depth behind them."
---

# SDK Reference

Depth behind `.claude/rules/sdk.md`. The rule states the invariants; this states how.

## Sources

- Workspace source: `packages/sdk/src`; app links: `apps/*/node_modules/@repo/sdk`.
- Vendored generated source: `packages/sdk/node_modules/@humanstech/humans-backend-backbone-v0-sdk/src`.
- Generated API files: `sdk.gen.ts`, `types.gen.ts`, `zod.gen.ts`, `@tanstack/react-query.gen.ts`.

## Query Options

- Options that are pure functions of factory args (`enabled`, `gcTime`, `getNextPageParam`, `select`) live in the factory; options driven by external React state stay at the call site.
- The `queryFn` decides the cached shape and every consumer sees it — hooks and imperative reads alike. Consumers need only inner `data` → unwrap in the `queryFn` with a statement body (`const response = await apiCall(...); return response.data`). Consumers need `meta`, or the cache is written imperatively (`setQueryData` surgery) → keep the whole envelope.
- Never unwrap via `select`: imperative reads bypass it and get the raw envelope. `select` only derives views the `queryFn` cannot hold (flattening/sorting infinite-query pages).
- Infinite-query pagination uses the `@repo/sdk` helpers, never re-derived per factory: `cursorNextPageParam` (`CursorPaginationMeta` endpoints, `initialPageParam: null`) or `offsetNextPageParam` (`OffsetPaginationMeta` endpoints, `initialPageParam: 1`) as `getNextPageParam`; `flattenInfinitePages` inside `select` to collapse pages into one list; `infiniteQueryFetchNextPage` at the scroll trigger for the guarded `fetchNextPage`. Non-standard page params (bidirectional cursors, custom meta fields) stay inline.
- Forward `signal` from the `queryFn` context to the SDK call when cancellation matters (lists, search, paginated reads).

```tsx
// apps/<app>/src/query/query-options.ts
export function meQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.users.me(),
		queryFn: async () => {
			const response = await usersGetMe()
			return response.data
		}
	})
}

// call sites
context.queryClient.ensureQueryData(meQueryOptions())  // route loader
useSuspenseQuery(meQueryOptions())                     // component under that route
useQuery(unreadCountQueryOptions())                    // read no loader guarantees
```

## Cache

- Prefer one broad correct invalidation over wrappers or a fan-out of narrow ones.
- Special cache removals stay local to the mutation that requires them.
- Optimistic writes: cancel, snapshot, minimal write, rollback on error, on-success patch from mutation response, settled invalidation.
- Realtime reconciliation belongs at typed event boundaries with the smallest safe query updates.
- No imperative cache services unless a TanStack-native shape is impossible and documented.

## Mutations

- `mutationFn` takes a single object arg and unwraps inline where the result is consumed.
- Every callback lives at the `useMutation` level — cache updates and invalidation first, then UI follow-ups (navigation, modal closing, form reset, local selection clearing). Never per-call `mutate(..., { onSuccess })` options: they are skipped when the component unmounts mid-flight and fire only for the last of consecutive `mutate` calls.
- When the mutation lives in a custom hook, the caller passes its UI follow-ups as hook params wired into the `useMutation` callbacks — never at the call site.
- Use `mutate` for event flows that do not need sequential awaiting; reserve `mutateAsync` for real sequencing such as per-item batch work with local failure state.

## SSR Loaders

- Server-side SDK calls need no per-call plumbing: `configureServerSdk` (registered in each app's `server.ts`) points the client at `VITE_API_ENDPOINT` and forwards the incoming request's auth headers/cookies to every server-side SDK call. Factories work unchanged in SSR loaders.
- Never call `client.setConfig()` with request headers on the server; per-request forwarding lives in the `configureServerSdk` interceptor (AsyncLocalStorage-backed, concurrency-safe).
- Auth-cookie forwarding is allowlist-based in `packages/sdk/src/server-sdk.ts` (`VITE_SSR_AUTH_COOKIE_NAMES`/`VITE_SSR_AUTH_COOKIE_PREFIXES`).
- `VITE_API_ENDPOINT` is required for any server-side SDK call; the `/api` dev proxy exists only in the browser.
