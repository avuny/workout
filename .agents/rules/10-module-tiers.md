# Module tiers

Uniform ceremony is the flaw this repo avoids: a trivial CRUD module must not
carry the layering of auth or sync. Pick a tier per module and justify domain
tier in the PR body.

## CRUD tier — reference data, no state machine
Examples: slides, catalog reads, plans admin, overrides admin.
Shape: one contracts file + route-builder route(s) + service calling Drizzle
directly. No repository interface, no mapper, no error-map file, no
permissions file, no per-module deps file. Target: under 10 touched files.

## Domain tier — state, money, security, transactions
Examples: auth, sync, entitlements issuance, billing (later).
Shape: contracts + service (business rules, testable without HTTP) +
repository (non-trivial/transactional queries, user scoping) + integration
tests against the real DB path. Routes may be hand-written where the
route-builder cannot express the flow.

## Shared rules both tiers
- Contracts first: schemas, enums and error codes live in
  `packages/contracts`; one definition, consumers import it. Error codes are
  defined once and mapped to HTTP once.
- One composition root per server (`src/deps.ts`). No lazy-singleton proxies,
  no per-module DI ceremony.
- Explicit imports; colocation. Server packages have no barrels except their
  package entry points; mobile features barrel per folder (`index.ts`) because
  their public surface is the only way other code may import them
  (`apps/mobile/AGENTS.md`).
- Every query scoped to the authenticated user (or admin, on platform).
- Permissions/feature keys come from contracts/entitlements, never restated
  as local string files and never derived from plan names.
- Promoting CRUD → domain is allowed when rules appear; demoting domain →
  CRUD requires the state machine/invariants to be gone, stated in the PR.
- New module workflow: `.agents/workflows/new-module.md`.
