# apps/server — agent guide

Hono API for users: auth, public catalog/slides, sync push/pull, entitlements.
Runs on Cloudflare Workers via wrangler (:8787 in dev).

## Read first
Root `AGENTS.md`, `docs/spec.md`, this app's `README.md`,
`.agents/rules/10-module-tiers.md`, `.agents/rules/30-sync-entitlements.md`.

## Layout and tiers
- `src/deps.ts` — the single composition root. Wire dependencies here only;
  no per-module deps files, no lazy-singleton proxies.
- `src/route-builder.ts` — CRUD route helper (method/path/schema/permission/
  service function). CRUD modules use it; domain modules may hand-write routes.
  Auth converted to `OpenAPIHono`/`createRoute` in #71 step 1 (contract
  schemas as route schemas, spec derived); other modules convert one per
  step, and `scripts/generate-openapi.ts` hand-assembles only the
  unconverted remainder behind its shrinking `HAND_ASSEMBLED_PATHS` list.
- `src/modules/auth|sync|entitlements` — domain tier: service + repository +
  integration tests. Auth, sync conflict handling and entitlement issuance
  are security/financial-adjacent; treat them that way.
- `src/modules/catalog|slides` — CRUD tier: contracts + route-builder +
  service calling Drizzle directly. No repository interface, mapper,
  error-map or permissions file.

## Rules
- Contracts first: request/response schemas and error codes come from
  `packages/contracts`; validate at the route boundary, return typed errors.
- Every query is scoped to the authenticated user. Sync push is idempotent
  (idempotency keys), batched, and safe to retry; pull is cursor-based.
  Deletes arrive and leave as tombstones; last write wins on server time.
- Server re-checks limits on writes (routines, exercises per workout, custom
  exercises) — client enforcement is UX, server enforcement is truth.
- Public slides/catalog APIs are cacheable (ETag/version) and return only
  active, ordered content.
- Auth: generic credential errors, rate-limited failures, verification and
  reset emails, provider linking with last-method protection. Never log
  tokens or passwords.
- Commands: `pnpm --filter @avuny/workout-server dev|typecheck|test|lint`.
- Integration tests run against the real DB path for domain modules; a code
  read is not evidence.
