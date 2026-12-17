## Rules

Rules in `.claude/rules/` are path-scoped and load themselves when you open a file they
cover; never read them pre-emptively. Agents without that mechanism load the matching
file before editing.

- Base — architecture, ownership, state, types, file shape: `architecture.md`
- Folders, module vs route, promotion: `structure.md`
- SDK/Query invariants, keys, cache: `sdk.md`
- Routes/URL/SSR: `routing.md`
- UI/shared primitives/forms: `ui.md`
- User text/i18n: `translations.md`
- Billing money/entitlement, routing to its skill: `billing.md`

Depth lives in skills at `.agents/skills/<name>/SKILL.md`, loaded only for the work each
one covers. Agents that discover skills on their own already have them; the rest read the
file directly.

- `billing-module` — money, entitlement, checkout, subscriptions, payment methods
- `sdk-reference` — query factories, mutations, cache surgery, SSR loaders
- `git-workflow` — branches, commit messages, PR titles and bodies
- `agent-maintenance` — editing these instructions: rules, skills, paired agents, hooks, settings
- `deslop` — a scoped refactor that must not change behavior

Use relevant agents/sub-agents when their role matches the task.

## Questions

- Ask only after research when intent, scope, constraints, acceptance criteria, ownership, UX, behavior, or product outcome is unclear.
- Do not guess to avoid asking; state verified facts and agreed decisions.

## Research

Use source facts only; no training-data claims for repo/library behavior.

- External libraries: inspect installed source/types in the nearest relevant `node_modules`; check workspace and package-level installs.

## Workflow

- Inspect nearby code and package metadata.
- Treat user proposals as input, not approval; verify against rules and source context.
- Discuss material pros, cons, alternatives, and risks before implementing; never start prematurely.
- Simplify before edits; implement only the smallest behavior-preserving change.
- Review changes before handoff.

## Communication

- Explain non-obvious decisions and trade-offs.
- Flag material adjacent issues.
- Surface risky simplifications as options.
- Be direct and concise.

## Validation

- Always finish with `pnpm validate`: types, lint, and every repo check CI gates on.
- Translation changes also require `pnpm i18n:validate`, which sorts keys in place.
- Fix validation failures at the root cause.

## Feature Map

Where each feature lives, so you can open it instead of searching for it. A feature
spanning a module and its routes lists both. `pnpm docs:check` fails on a path that no
longer exists — here, in the rules and in the skills — so a rename shows up at commit
time rather than months later.

- `admin-auth` — `apps/admin/src/routes/(auth)/`
- `admin-users` — `apps/admin/src/routes/(private)/users/`
- `admin-admins` — `apps/admin/src/routes/(private)/admins/`
- `admin-exports` — `apps/admin/src/routes/(private)/exports/`
- `admin-profile` — `apps/admin/src/routes/(private)/profile/`
- `permissions` — `apps/admin/src/modules/permissions/`
- `client-auth` — `apps/client/src/routes/(auth)/`
- `billing` — `apps/client/src/modules/billing/`, `apps/client/src/routes/(private)/(billing)/`
- `chat` — `apps/client/src/modules/chat/`, `apps/client/src/routes/(private)/chat/`
- `chatbot` — `apps/client/src/routes/(private)/chatbot/`
- `command-palette` — `apps/client/src/modules/command-palette/`
- `impersonation` — `apps/client/src/modules/impersonation/`
- `web-push` — `apps/client/src/modules/web-push/`
- `sdk` — `packages/sdk/src/`
- `i18n` — `packages/i18n/src/`
- `ui` — `packages/ui/src/`
- `ssr` — `packages/ssr/src/`
