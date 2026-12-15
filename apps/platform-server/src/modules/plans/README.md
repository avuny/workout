# plans
Admin plans/limits API (#27, CRUD tier): `GET/POST /admin/plans`,
`PATCH/DELETE /admin/plans/:id`, all behind `plans:write` on the Slice 2
admin auth boundary; writes record themselves in the audit trail.
`service.ts` holds the rules: seeded Free/Pro editable defaults matching the
server entitlements seed, exactly one active default (promotion demotes the
previous default in the same write), the default cannot be deactivated or
un-defaulted without a replacement, delete is deactivation plus the sync
tombstone, slugs unique and immutable, every mutation bumps the config
version. Rows persist behind the shared `PlansRepository` port
(`packages/db`, migration `0005`, #15 slice 6): `src/deps.ts` binds
Postgres when `DATABASE_URL` is set, the seeded in-memory store
otherwise, and apps/server resolves `GET /entitlements` from the same
tables — an edit here reaches clients with the shared config version
bumped in the same write. User overrides live in `../overrides/` on
the same store.
