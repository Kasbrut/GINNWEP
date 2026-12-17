---
description: "Use when editing/reviewing the billing module: money, entitlement, checkout, subscriptions, payment methods."
paths:
  - "apps/client/src/modules/billing/**"
  - "apps/client/src/routes/(private)/(billing)/**"
---

# Billing

Billing has invariants that are expensive to get wrong (money, entitlement, idempotency)
and a removal manifest for forks. All of it lives in the `billing-module` skill.

- Load the `billing-module` skill before editing or reviewing billing code.
