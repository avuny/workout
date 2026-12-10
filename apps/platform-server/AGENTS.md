# apps/platform-server — agent guide

Hono admin API (:8788 in dev). Separate auth boundary from the user API:
admin credentials, admin sessions, admin audit. Nothing here serves mobile.

## Read first
Root `AGENTS.md`, `docs/spec.md` (Phase 3 + platform admin scope), this app's
`README.md`, `.agents/rules/10-module-tiers.md`.

## Layout and tiers
- `src/deps.ts` — single composition root; wire here only.
- `src/route-builder.ts` — CRUD route helper, same contract as apps/server.
- `src/modules/slides|catalog|plans|overrides` — CRUD tier by default
  (contracts + route-builder + service calling Drizzle directly). Promote a
  module to domain tier only with a written justification in the PR body
  (state machine, transactional invariants, security sensitivity).

## Rules
- Admin auth never mixes with user auth: separate tokens, separate checks,
  every mutation audit-logged with admin identity.
- Plan/feature/limit changes are versioned; entitlements issued by
  `apps/server` must reflect the new version without an app release.
- Catalog writes bump the catalog version and produce deltas; custom
  exercises are never touched by catalog operations.
- Overrides carry an expiry; expired overrides stop applying automatically.
- Validate uploads (slide/catalog images) by type and size server-side too.
- Commands: `pnpm --filter @avuny/workout-platform-server dev|typecheck|test|lint`.
- Evidence on the exact head; authors never approve their own work.
