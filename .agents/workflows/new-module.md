# New module workflow

Target: a CRUD module in under 10 touched files; a domain module with its
invariants tested. Contracts first, always.

1. **Tier decision.** CRUD or domain (`.agents/rules/10-module-tiers.md`)?
   State the tier and, for domain, the justification in the issue/PR.
2. **Contracts.** One file `packages/contracts/src/<module>.ts`: Zod schemas,
   enums, error codes, feature/permission keys. Export from the package entry
   point. Add contract tests for rules that live in schemas.
3. **Data.** Server schema in `packages/db` (sync columns if synced:
   client UUID, `updated_at`, `deleted_at`) plus migration. Mobile local
   schema + versioned migration if the module exists on device; upgrades
   must keep existing data.
4. **Server.** CRUD: route-builder route + service calling Drizzle directly.
   Domain: service + repository + integration tests. Wire dependencies only
   in `src/deps.ts`. Scope every query to the authenticated user/admin.
5. **Entitlements.** If the module is gated or limited, add the feature/limit
   keys to contracts and evaluate through `packages/entitlements`; enforce on
   client (prompt) and server (reject). Never check plan names.
6. **Client.** Mobile feature module under
   `apps/mobile/src/features/<module>/` in the books web pattern:
   `api/` (generated-client calls), `hooks/`, `components/`, `screens/`,
   `lib/`, `locales/`, colocated tests, `index.ts` public surface; routes
   in `app/` stay thin re-exports. Admin feature likewise under
   `apps/platform-admin/src/features/`. Local-first reads/writes on mobile;
   sync via the outbox, never direct network writes from screens.
7. **Tests.** Contract tests, service/integration tests for domain rules,
   limit/entitlement tests where gated, offline behaviour tests on mobile.
8. **Docs.** Create/update `docs/modules/<module>/spec.md` +
   `PROGRESS.md` + `captures/` from `docs/templates/` in the same PR
   (`.agents/rules/60-module-docs.md`), plus a row in
   `docs/modules/README.md`. Update `docs/spec.md` if behaviour or
   tickets change; `docs/memory/decisions.md` for decisions, `traps.md`
   for pitfalls found.
9. **Evidence.** PR body: plan, criterion-by-criterion evidence, what ran —
   on the exact head. UI captures go in the module's `captures/` from the
   exact head, linked from `PROGRESS.md`; tick tasks there only with
   evidence in its verification log.
