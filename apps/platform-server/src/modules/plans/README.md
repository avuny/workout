# plans
Admin plans/limits API (#27, CRUD tier): `GET/POST /admin/plans`,
`PATCH/DELETE /admin/plans/:id`, all behind `plans:write` on the Slice 2
admin auth boundary; writes record themselves in the audit trail.
`service.ts` holds the rules: seeded Free/Pro editable defaults matching the
server entitlements seed, exactly one active default (promotion demotes the
previous default in the same write), the default cannot be deactivated or
un-defaulted without a replacement, delete is deactivation plus the sync
tombstone, slugs unique and immutable, every mutation bumps the config
version. Dev/test store is in memory (see `src/deps.ts`); the shared
Postgres binding (owner decision, no migration self-picked) is what makes
an edit here reach the entitlements API, so until it lands the two seeds
match but can drift. User overrides are a separate stub (#15).
