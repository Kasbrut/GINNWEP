---
name: billing-module
description: "Use when working on billing: money, entitlement, checkout, subscriptions, payment methods, orders, receipts, plans, coupons. Read BEFORE editing anything under apps/client/src/modules/billing/ or apps/client/src/routes/(private)/(billing)/."
---


# Billing Threshold

## Source

- Buyer-facing billing lives in `apps/client` only, structured for a SaaS
  selling plans + one-off packages (e-commerce framing deliberately dropped).
- The reusable core is a self-contained module: `apps/client/src/modules/billing`
  (`lib/` transport + `query/query-options.ts` queryOptions factories + `hooks/`
  reusable-flow hooks + shared `components/` + `translations/`).
- ALL routes live in the pathless group `routes/(private)/(billing)/` — one
  folder to delete, while URLs stay product-realistic:
  - `/plans` — the storefront: subscription plans (interval tabs) + one-off
    packages as a second section.
  - `/checkout` — single checkout for both (`?price=<priceCode>&qty=1`).
  - `/billing` — billing settings landing: payment methods + fiscal details as
    stacked section cards (Stripe-portal style single surface).
  - `/billing/subscriptions` (+ `/$id`), `/billing/history`,
    `/billing/orders/$id`, `/billing/receipts/$id`.
  - `/billing/return`, `/billing/cancel` — PINNED paths (BE `returnBaseUrl`/
    `cancelBaseUrl` envs); never rename.
  A page's own parts live in its own `-components/`; `(billing)/-components/`
  holds only what several billing surfaces share.
- SDK calls via `@repo/sdk/gen`; zod via `@repo/sdk/zod`. Money formatter:
  `@repo/ui/money` (generic) + `modules/billing/lib/money.ts` (NET/gross).
- Authoritative FE contract: the BE module's own `frontend.md` (in the backbone
  repo: `src/modules/billing/frontend.md`; also via the genie docs under
  `backend/modules/billing`). It is the per-endpoint source of truth — read it
  before adding any surface. Provisioning runbook: `src/modules/billing/SETUP.md`.

## Invariants (never violate)

1. The client sends CHOICES, never amounts (priceCode/quantity/taxContext/couponCode).
2. Catalog prices are NET — always pair with the `catalog.vat_note` ("+ VAT")
   caption, never render as a final price. Gross lives only in preview-quote.
3. Access is read ONLY from `get-entitlement.state` via
   `entitlementQueryOptions` / `<EntitlementGate>`. Only `ACTIVE` grants. Never
   infer access from order / payment / subscription.
4. A redirect is never proof of payment. Finalization is webhook-driven; return
   pages poll (uncached) until terminal.
5. Money is integer minor units — no float math; format via `formatMinor`.
6. A saved card (`payment.saved_method`) can pay recurring baskets too: on a
   non-zero total the BE charges it on-session and establishes the MIT renewal
   mandate on that card — the subscription is active immediately, no redirect, so
   surface the saved-card picker for recurring baskets. The ONE exception is a
   free-first-period recurring cart (total due today = 0): the mandate must be
   signed on the hosted setup page and the BE rejects `saved_method` there
   (`billing_checkout_recurring_cart_unsupported`) — force the hosted flow (omit
   `data.payment`) and hide the picker.

## SDK error shape

- The SDK runs with `throwOnError: true`, so a failed call throws the parsed
  JSON error body DIRECTLY. Billing error fields (`code`, `message`,
  `requestId`, `timestamp`, and `retryAfterSeconds` on 429) are TOP-LEVEL on the
  thrown value — there is no wrapping `body`/`response`. Read them with type
  guards, never `as`: `@repo/ui/utils` `getErrorCode` for branching,
  `toast.error(formatError(error))` for mutation toasts (strings live in
  `shared:http_errors.<code>`). See `lib/backoff.ts` for the 429 shape.

## Page shape (logic in the page, reads in factories)

Each surface is ONE route file that owns its flow AND its UI — no external
page-controller, no separate screen layer. Local subcomponents live in the same
file or in the page's own `-components/` when big. Data reads are queryOptions
factories in `query/query-options.ts` (key from `makeQueryKeys.billing.*`, unwrap
in the `queryFn`, forward `signal`). Mutations are `useMutation` INLINE in the
component that fires them, invalidating the smallest `makeQueryKeys.billing.*`
prefix. A `use-*` hook exists only for genuinely reusable flow
(`use-checkout-flow`).

Two loading contracts, by surface type:

- **Storefront lists** (`/plans`): NO loader — sections own `useQuery` +
  skeletons, errors render an in-page retry state (`SectionError`), and stale
  data beats the error block (gate on `isError && data === undefined`).
  `throwOnError` is NOT passed (TanStack default is false for `useQuery`).
- **Management/detail pages** (everything under `/billing/*`, `/checkout`):
  loader warms with `context.queryClient.ensureQueryData(xxxQueryOptions(...))`,
  page reads back with `useSuspenseQuery`; reads no loader can guarantee
  (debounced previews, param-dependent follow-ups, polls) stay `useQuery`.
- Detail-by-id reads use the list endpoint with `filters.ids: [id]` (there are
  no get-one endpoints); empty result → `notFound()` in the loader.
- Presentational components take READY-TO-RENDER scalar props (the
  `PricingCard` pattern): the page owns ALL `t()`, money formatting, and
  derivations (`lowestOneTimePrice`, `pickPlanPrice` live at file bottom of
  their only consumer).

## Reference blocks (Figma)

UI comes from the "Backbone template | Library" Pro Blocks (fileKey
`hINtWqCrwYPgCT5g1657MH`), read via the Figma MCP and adapted to our data:
pricing = "Pricing Section / 1", checkout = "Checkout / 1", settings =
"Settings / 1". Slots the BE cannot feed (plan feature bullets, "Most popular"
flag, article images, compare-at prices) exist as optional props but stay
unfed — never fake data to fill a design slot; report the gap to the BE
instead.

## Operating model — how a fork adapts

Complete (batteries-included) module; a fork adapts with TWO levers:

1. **Inherit-and-restyle.** Keep `lib/` + the factories + `use-checkout-flow`
   VERBATIM (idempotency, race-safety, fail-closed entitlement, webhook-driven
   finalization). Rewrite page components for branding/layout.
2. **Removal.** Delete a surface's route file + now-unused components, or the
   whole feature via the manifest below. Deletion IS the config mechanism.

Invariant spine (reuse, never reinvent): transport `lib/*`
(`money` / `idempotency-key` / `backoff` / `hosted-redirect` /
`config`); access `entitlementQueryOptions` + `components/entitlement-gate`;
checkout orchestration `hooks/use-checkout-flow` + the poll-while-pending
`orderQueryOptions` factory. `BillingCatalogArticle.code` IS the entitlement
`featureKey`. Generic helper: `@repo/ui/hooks/use-debounced-value`.

Status unions map to Badge variants via the exhaustive
`as const satisfies Record<Status, …>` records in `lib/status-variant` (a BE
status added → the SDK bump fails compile until handled).

## UI notes

- `/plans` interval tabs are data-driven: month/year only, each shown only if
  some plan prices that cadence; state in the URL (`?interval=month|year`); a
  plan without the selected cadence falls back to its cheapest recurring price
  with an honest label.
- `/billing` merges "How do I pay?" and "Who is billed?" (payment methods +
  fiscal) as section cards on one page — famous-SaaS single billing surface.
  When a broader settings area exists, this page remounts under it.
- `/billing/history` is ONE chronological list keyed on the order (the payment
  event), the way famous-SaaS portals ship it — NOT two parallel orders/receipts
  tables (that leaked the BE's order-vs-receipt data split into the UI). Each row
  is an order (frozen line label as the description, order status badge); its
  receipts hang off it as per-row "Receipt"/"Credit note" links (a refund adds a
  `refund` receipt on top of the `payment` one, so an order can carry several).
  A receipt with no `orderId` gets its own row. Document labels live in the
  shared `billing:documents.*` keys; details stay at `/billing/orders/$id`
  (which lists its documents) and `/billing/receipts/$id`.
- Sidebar: billing is a collapsible group (Plans · Subscriptions · History ·
  Settings) in `routes/(private)/-components/app-sidebar/nav-groups.tsx`.
- Known deliberate gaps until the BE exposes data: no per-plan feature bullets,
  no popularity flag, no cancellation-reason on cancel.
- Receipt detail is header-only today; order lines come from chaining
  `list-receipts.filters.ids` → `list-orders.filters.ids[receipt.orderId]`
  (lines are a frozen snapshot). Order `couponCode` (top-level, BE PR #461)
  needs an SDK bump before the "Coupon {code}: −{discount}" row can render.

## How to configure

- `modules/billing/lib/config.ts` holds the one live knob: `supportedCountries`
  (the tax-context country select). No dormant flags — per-project adaptation is
  restyle + delete, not configuration.

## Removal manifest (delete the whole feature — agent-driven)

1. Delete folders: `apps/client/src/modules/billing/`,
   `apps/client/src/routes/(private)/(billing)/`.
2. `apps/client/src/query/query-keys.ts` — remove the `billing` block.
3. `apps/client/src/lib/i18n.tsx` — remove the `billingTranslations` import and
   the two `billing:` resource lines (en + it).
4. `apps/client/src/routes/(private)/-components/app-sidebar/nav-groups.tsx` — remove the
   billing nav group (link + sublinks) and the `CreditCard` icon import.
5. `packages/i18n/src/translations/{en,it}.json` — remove the `billing_*` keys
   from `http_errors`.
6. Delete `.claude/rules/billing.md` and `.claude/skills/billing-module/`.
- **Keep** (generic, not billing): `@repo/ui/money` (`./money` export),
  `@repo/ui/hooks/use-debounced-value`, and the installed `radio-group`/`alert`
  primitives (shared shadcn).
- To remove a single surface instead, delete its route file + now-unused
  components.

## BE coordination

- The BE owns the hosted-checkout return URL (env `returnBaseUrl`/`cancelBaseUrl`).
  It must point at `/billing/return`. Checkout returns carry
  `?order=<orderRef>&order_id=<ulid>` (`order` is the display ref, `order_id`
  the ULID the return page polls via `list-orders.filters.ids`); setup returns
  carry `?setup=<sessionRef>`. The return is fully URL-driven — no client-side
  stash. A return URL without `order_id` shows the "missing" state.
- Known BE bugs reported upstream: hosted checkout never attaches the Stripe
  customer (saved cards can't show on the hosted page); a new Stripe customer
  is minted per save-card checkout.
