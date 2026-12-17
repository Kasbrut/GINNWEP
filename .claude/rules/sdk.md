---
description: "Use when editing/reviewing SDK calls, TanStack Query, query keys/options, cache, or mutations."
paths:
  - "apps/**/*.ts"
  - "apps/**/*.tsx"
  - "packages/sdk/**/*.ts"
---

# SDK And Query Threshold

Invariants that hold anywhere data is read or written. Depth — factory internals,
cache surgery, mutations, SSR loaders — lives in the `sdk-reference` skill; load it
when writing query options, mutations, or server-side loaders.

## SDK Contract

- App imports use `@repo/sdk/*`; never import vendored internals.
- HTTP only through SDK functions: no guessed signatures, no SDK-generated React Query helpers, no custom HTTP/fetch wrappers.
- Generated types and JSDoc are truth; no duplicate validation, compat guards, or nullish-widening guards.
- SDK functions take one options object (`path`, `query`, `body`, `headers`, `signal`, plus whatever that function's type shows).
- `responseStyle: 'data'`: success resolves to the parsed backend body directly (`{ data, meta? }` envelope or flat body); no transport wrapper, no `status`/`headers`.
- `throwOnError: true` is the default; never pass it explicitly. The thrown value is the parsed backend error body. `throwOnError: false` only for inline error handling; on error the call resolves to `undefined`.
- Use SDK `*Data`/`*Response` exports via indexed access inline at the use site; never extracted aliases, never `Parameters<typeof fn>`/`ReturnType<typeof fn>`.
- Derive limits/constants from SDK zod schemas, never literals.
- UI/UX follows SDK shape; report SDK/backend gaps instead of client-side capability patches. Never exhaust/drain pagination or fake missing capabilities client-side.

## Query Options

- Every query is a `queryOptions` factory (`infiniteQueryOptions` for infinite), colocating `queryKey` + `queryFn` + options, reused by every consumer.
- Factory placement follows the key's scope: feature key → the module's `query/query-options.ts`; single-route key → that route's `-query/query-options.ts`; app-global key (`users.me`, `auth.session`) → `apps/<app>/src/query/query-options.ts`. One factory file per scope, never a per-app god file.
- A `use-*` hook is not the default: write one only for real React logic beyond the query (realtime subscription, `enabled` on external state, mutation coordination). Trivial derivations are called inline or pushed into the `queryFn`.

## Server State

- TanStack Query is global server state; local state holds drafts/ephemeral UI only.
- `useSuspenseQuery` only for data an ancestor already guaranteed: the route `loader` warms the same factory with `ensureQueryData`, so the cache holds it before render. Without that upstream warm it is fetch-on-render and builds a request waterfall.
- Everything else reads with `useQuery` and owns its states inline — `isLoading` skeleton, `isError`, empty, then content. Suspense hooks accept neither `enabled` nor `placeholderData`, so conditional, searched, and paginated reads are `useQuery` by construction, not by preference.
- A disabled query stays `isPending` forever: gate skeletons on `isLoading`, never on `isPending`.
- Owners call query/mutation hooks at the leaf/workflow that uses them; repeated reads of the same key rely on cache deduplication.
- SDK-bound mappers stay thin and coupled; do not generalize them.
- Never pass `UseQueryResult`, data only to reach a leaf, mutation objects, `mutate`, SDK callbacks, query client, cache callbacks, or invalidators through product components.
- Query-aware shared primitives may consume query results only when they own generic loading/error/paging and do not pass the query onward.

## Cache Keys

- Every query key comes from the central `makeQueryKeys` map (`apps/<app>/src/query/query-keys.ts`, per-app); no literal or locally-composed keys anywhere.
- Keys are hierarchical: child extends parent prefix, parent invalidation reaches children.
- Invalidate the smallest `makeQueryKeys` prefix that covers changed data; broad invalidation uses parent keys only.
- Never invalidate both a parent and one of its children in the same path; fix the key hierarchy instead.
