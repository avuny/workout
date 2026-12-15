# overrides

Admin per-user entitlement overrides API (#15 slice 4, CRUD tier):
`GET/POST /admin/overrides`, `PATCH/DELETE /admin/overrides/:id` and
`GET /admin/overrides/preview/:userId`, all behind `users:override` on the
Slice 2 admin auth boundary; writes record themselves in the audit trail.
`service.ts` holds the rules: a grant always expires (future expiry only),
a granted plan must exist and be active, revoke is `revokedAt` plus the
sync tombstone and cannot be edited back, expired/revoked grants never
apply and the latest active grant wins. The preview resolves through
`packages/entitlements`, the same resolution `GET /entitlements` serves.
Rows persist behind the shared `PlansRepository` port
(`packages/db`, migration `0005`, #15 slice 6): `src/deps.ts` binds
Postgres when `DATABASE_URL` is set, the seeded in-memory store
otherwise, and apps/server resolves `GET /entitlements` from the same
tables — a grant here reaches clients with the shared config version
bumped in the same write. The preview `version` is that shared
counter: a plan edit moves it too.
