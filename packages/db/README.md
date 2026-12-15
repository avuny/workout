# packages/db

Drizzle server schema + migrations; sync columns helper.

Runtime driver is Neon over HTTP (`@neondatabase/serverless` +
`drizzle-orm/neon-http`, `src/client.ts`) so the Worker needs no
sockets or `nodejs_compat`. Migrations are hand-kept SQL in
`migrations/` (no Drizzle journal yet) — apply them in filename
order against Neon's direct connection string, as `docs/deploy.md`
describes. Runtime uses the pooled string.

`src/plans-repository.ts` is the shared plans/overrides store
(#15 slice 6, migration `0005`): both composition roots depend on
this package, and `packages/entitlements` stays pure evaluation, so
the port plus its in-memory and Drizzle implementations live beside
the schema. `src/plans-repository-contract.ts` is the shared
behaviour suite for that port (slides-contract shape): it runs
against the in-memory implementation today, and the Drizzle
implementation joins it once a database is reachable.

Commands: `pnpm typecheck` · `pnpm test`
