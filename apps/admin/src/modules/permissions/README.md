# Permissions module

Admin-only frontend permission checks based on the admin auth session. The client app is separate and has no RBAC — its routes only check whether a client is authenticated.

The source of truth is the flat `AdminAbility` enum from `@repo/sdk/backoffice-abilities`:

- Abilities: `AdminAbility.UsersManage`, `AdminAbility.UsersImpersonate`, `AdminAbility.AdminsManage`
- Each gated admin route maps to exactly one ability; an admin carries a subset of abilities, returned with the session.
- There is no frontend role→permission matrix: abilities are the whole vocabulary, shared with backend gating.

## Architecture

```
@repo/sdk/backoffice-abilities (AdminAbility)
    ▲
    ├── modules/permissions/lib/has-admin-ability.ts ← pure ability check helper (fail-closed)
    ├── modules/permissions/lib/permission-error.ts        ← PermissionError class
    ├── modules/permissions/lib/require-admin-permission.ts ← requireAdminPermission route guard
    ├── modules/permissions/hooks/use-can.ts               ← useCan (session via adminSessionQueryOptions)
    └── modules/permissions/components/can.tsx             ← <Can> / <Cannot> UI gating
```

Session state is the `adminSessionQueryOptions()` query (`@/lib/query-options`), a discriminated union on `sessionType`; abilities live on the `authenticated` variant. Components read it with `useSuspenseQuery`, guards through the query client. The session-only auth gate is written inline in the `(private)/route.tsx` `beforeLoad` (auth, not RBAC — not part of this module).

## Public API

All ability checks accept an optional `{ mode: 'all' | 'any' }`. Default is `'all'` (every listed ability must be granted); `'any'` allows when at least one matches.

| Symbol | Source | What it does |
|---|---|---|
| `useCan(abilities, options?)` | `@/modules/permissions/hooks/use-can` | Returns `boolean` — `mode: 'all'` (default) requires every ability, `mode: 'any'` requires at least one. |
| `useCan()` | `@/modules/permissions/hooks/use-can` | Returns a `(abilities: AdminAbility[], options?: PermissionCheckOptions) => boolean` checker. |
| `<Can permissions={...} mode? fallback={...}>` | `@/modules/permissions/components/can` | Renders children if allowed, fallback otherwise. |
| `<Cannot permissions={...} mode? fallback={...}>` | `@/modules/permissions/components/can` | Inverse of `<Can>`. |
| `hasAdminAbility(granted, required, options?)` | `@/modules/permissions/lib/has-admin-ability` | Pure ability check (granted vs required, mode all/any). Fail-closed: empty granted or empty required → `false`. |
| `requireAdminPermission(abilities, options?)` | `@/modules/permissions/lib/require-admin-permission` | `beforeLoad` guard for routes under `(private)`: reads the cached session and throws `PermissionError` when the required abilities are missing. |
| `PermissionError` | `@/modules/permissions/lib/permission-error` | Error (`code: 'permission_denied'`) thrown when an authenticated admin lacks a required ability. |

### Usage

```tsx
import { AdminAbility } from '@repo/sdk/backoffice-abilities'

// hook
const canManageUsers = useCan([AdminAbility.UsersManage])
const canTouchUsers = useCan(
  [AdminAbility.UsersManage, AdminAbility.UsersImpersonate],
  { mode: 'any' }
)

// component
<Can permissions={[AdminAbility.AdminsManage]}>
  <InviteAdminButton />
</Can>

// route guard
export const Route = createFileRoute('/(private)/users')({
  beforeLoad: requireAdminPermission([AdminAbility.UsersManage])
})
```

## Invariants

- **Admin auth only.** RBAC checks (`useCan`, `<Can>`, `<Cannot>`, `requireAdminPermission`) drive off the `adminSessionQueryOptions()` session query. The client app is separate and has no RBAC.
- **Flat abilities, no roles.** `AdminAbility` is the whole vocabulary; there is no frontend role map. Do not invent one.
- **Ability inputs are arrays.** Even single-ability checks use `[AdminAbility.X]`. Default `mode: 'all'` requires every listed ability; `mode: 'any'` requires at least one.
- **Fail closed.** `hasAdminAbility` denies when no abilities are granted or none are required.
- **SDK is the source of truth.** Do not hardcode ability strings. If the backend adds abilities, regenerate the SDK and use the new `AdminAbility` members from `@repo/sdk/backoffice-abilities`.
- **Route guards run outside React.** Guards read the session through `queryClient.fetchQuery`/`ensureQueryData`, not hooks. Components should use `<Can>` / `<Cannot>` / `useCan()`.

## Route structure

```
src/routes/
├── (auth)/                  → /login, /forgot-password, /reset-password, /otp, /otp-verify, /accept-invite (redirect-if-authenticated in route beforeLoad)
├── (private)/               → protected admin shell (inline session guard in beforeLoad)
│   ├── index.tsx            → /  dashboard
│   ├── admins.tsx           → /admins  (requireAdminPermission([AdminAbility.AdminsManage]))
│   ├── users/               → /users   (requireAdminPermission([AdminAbility.UsersManage]))
│   ├── exports/             → /exports
│   └── profile/             → /profile
```
