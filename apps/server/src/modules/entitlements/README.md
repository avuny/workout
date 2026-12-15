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

Persistence: `EntitlementsRepository` port with an in-memory
implementation seeded with the editable defaults (Free
`{max-templates:3, max-exercises-per-workout:10,
max-custom-exercises:5}`, features `[]`; Pro all features, limits
`null` = unlimited), bound in `src/deps.ts` like catalog/slides.
Limitation, named plainly: until the plans/overrides server
migration is allocated on #18 and the Postgres repository binds in
the composition root, plan/override data does not persist across
restarts and there are no admin writes yet (platform CRUD is the
next slice). Enforcement checks features/limits, never plan names.
