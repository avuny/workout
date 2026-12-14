# New module workflow

1. Decide tier: CRUD (reference data, no state machine) or domain (auth, sync,
   billing, entitlements, anything transactional).
2. Contracts first: `packages/contracts/src/<module>.ts` — schemas, enums, error
   codes, permissions. One file per module in scaffold phase.
3. DB: schema in `packages/db/src/schema/` with sync columns
   (`id` uuid client-generated, `created_at`, `updated_at`, `deleted_at`) where synced.
4. Server: CRUD = one route-builder file + service calling Drizzle directly.
   Domain = service + repository + tests. Wire in the single `src/deps.ts`.
5. Mobile/admin feature folder consuming contracts; local-first for mobile.
6. Tests: contract parity, service unit, route integration for domain modules.
7. Docs: `docs/modules/<module>/{spec.md,PROGRESS.md,captures/}` from
   `docs/templates/` in the same PR (`.agents/rules/60-module-docs.md`);
   update `docs/spec.md`/architecture if behaviour or boundaries change.
   Keep `PROGRESS.md` current in every later PR; UI captures from the
   exact head go in `captures/`.
