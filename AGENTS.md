# AGENTS.md — Workout

Read first: `docs/spec.md`, `docs/architecture.md`, `docs/memory/board.md`.
Then only the app/package you are touching and its README. Do not load the whole repo.

## Boundaries (ownership)
- `apps/mobile` owns local DB, sync engine, tab features. Local-first always.
- `apps/server` owns auth, public catalog/slides, sync API, entitlements API.
- `apps/platform-admin` + `apps/platform-server` own admin UI/API (slides, catalog,
  plans, overrides). Admin auth never mixes with user auth.
- `packages/contracts` is the single source of truth (schemas, enums, errors,
  permissions). Change contracts first; consumers follow.
- `packages/db` owns server schema/migrations. `packages/entitlements` owns
  feature/limit evaluation. `packages/ui` is admin-web only. `packages/utils` is tiny.

## Rules for agents
- Module tiers: CRUD thin, domain full layering. See `.agents/rules/10-module-tiers.md`.
- One composition root per server; route-builder for CRUD routes.
- Explicit imports, colocation, no barrels except package entry points.
- Generated files carry a `// GENERATED` header and are never hand-edited.
- Evidence: a run/capture/quoted response on the exact head, never a code read alone.
- Features/limits via entitlements, never plan names. Sync columns on synced tables.
