# entitlements

Tier: domain (entitlement issuance is security/financial-adjacent).
Slice 7, #15.

`GET /entitlements` serves the caller's effective entitlements,
resolved by `packages/entitlements` from plans + per-user overrides:
no Authorization header is a guest (default/Free plan), an invalid
token is 401 (never silently guest), an active override grants its
plan with limit overrides layered on top. ETag covers the resolved
payload (config version + hash, `issuedAt` excluded); matching
If-None-Match gets 304; responses are `private, no-cache`.

Persistence (#15 slice 6): production binds the shared Postgres
`PlansRepository` (`packages/db`, migration `0005`) that
platform-server writes plans/overrides to, so an admin grant or plan
edit resolves here with the shared config version as the ETag cache
key. Local dev/test keeps the in-memory repository seeded with the
same editable defaults (Free `{max-templates:3,
max-exercises-per-workout:10, max-custom-exercises:5}`, features
`[]`; Pro all features, limits `null` = unlimited), bound in
`src/deps.ts` like catalog/slides. Applying migration `0005` to Neon
is the owner's deploy step (docs/deploy.md); until it is applied the
production read fails rather than serving seed data. Enforcement
checks features/limits, never plan names.

Server-side over-limit rejection (#15 slice 7):
`EntitlementsService.assertWithinLimit(userId, limit, currentCount)`
resolves the caller's effective entitlements through the same
`getEntitlements` path (guest = default plan, active overrides
layered on top, expired/revoked ignored, `null` cap = unlimited,
never branching on plan name) and throws the typed
`LimitExceededError` — code `LIMIT_EXCEEDED`, HTTP status 403,
`limit`/`cap`/`count`, and a stable
`{ error: { code, message, limit, cap, count } }` body via
`toErrorBody()` — when one more item would exceed the cap. There is
no server write route for templates, custom exercises or workouts
yet: the binding point is the future sync push endpoint (#16
remainder), which must call this guard before accepting a create so
a client ignoring its cached entitlements is still refused
server-side. Until that endpoint exists the guard is proven by
service tests only; no live write rejection is claimed. Owner items
unchanged: applying migration `0005` to Neon and redeploying the
Worker from `dev` are Khaled's.
