# Rules

Standing rules, each with its reason. Read before approving or merging.

- **Local-first mobile.** Screens read/write the local DB; sync is
  background and entitlement-gated. Reason: offline is the product promise.
- **Entitlements, never plan names.** Features/limits evaluate through
  `packages/entitlements` on client and server. Reason: plans are admin
  data and change without releases.
- **Contracts first.** Schemas/enums/errors/keys defined once in
  `packages/contracts`; consumers follow in the same PR.
- **Module tiers.** CRUD thin (route-builder + service + Drizzle), domain
  layered (service + repository + integration tests). Reason: uniform
  ceremony made trivial modules cost like invoicing in books.
- **One composition root per server.** Wire in `src/deps.ts` only; no
  per-module DI files or lazy-singleton proxies.
- **Explicit imports, colocation, no barrels** except package entry points.
  Generated files carry `// GENERATED` and are never hand-edited.
- **Sync columns everywhere synced.** Client UUID, `updated_at`,
  `deleted_at`; tombstones, LWW on server time, idempotent push.
- **Evidence on the exact head.** Run/capture/quoted response; no criterion
  passes on a code read. Independent review record naming the head; authors
  never approve or merge their own work.
- **Queue flow control.** Ready/Needs work/Draft states; WIP limit on Ready,
  implementation never frozen. No automatic rebasing without a reason.
- **Owner-only:** production deploys, secrets, store/billing configuration,
  production data writes, external permissions.
