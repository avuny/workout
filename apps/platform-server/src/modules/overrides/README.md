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
Dev/test store is in memory (see `src/deps.ts`); the shared Postgres
binding on reserved server migration `0005` is what makes a grant here
reach the entitlements API, so until it lands the two stores can drift.
The preview `version` is this store's counter only: a plan edit changes
the preview without moving it, so never cache a preview on `version`
alone.
