# Traps

Known pitfalls. Add one whenever a defect teaches something reusable.

- **pnpm ignored builds fail install.** pnpm 11 exits with
  `ERR_PNPM_IGNORED_BUILDS` unless `allowBuilds` in `pnpm-workspace.yaml`
  approves esbuild (true) and workerd (false). It also auto-writes placeholder
  `allowBuilds` entries on failure — replace them, never duplicate the key.
- **Do not gate on plan names.** Free/Pro checks rot when admin edits plans;
  evaluate features/limits through entitlements, client and server.
- **Catalog deltas must never overwrite custom exercises.** Seeded catalog
  and user-owned rows are different ownership; sync/catalog code that treats
  them alike destroys user data.
- **Elapsed workout time derives from `started_at`.** A running counter
  breaks on backgrounding, kill and restart; timestamps do not.
- **Green capture job with captures skipped is not evidence.** Check the
  artifact actually contains the screens, from the approved commit.
- **Expired session must not block offline use.** Auth state gates sync and
  account features, never local data access.
- **Last sign-in method cannot be unlinked.** Provider linking that removes
  the final credential locks the user out of their own data.
- **Downgrade keeps data.** Expiry blocks new creation beyond limits and
  stops sync; it never deletes or locks existing workouts/routines.
- **Admin and user auth never mix.** Separate tokens, checks and audit;
  admin endpoints must not accept user sessions or vice versa.
- **Inside a transaction body, use the handle the transaction hands you.** The
  connection is one queue (`apps/mobile/src/db/connection-queue.ts`), and a
  transaction holds that queue for its whole body. A statement issued on the
  outer handle from inside the body waits for the queue the transaction is
  holding: not slow, not racy, a permanent hang. `withTransactionAsync(async
  (tx) => ...)` passes the direct handle; use `tx` for every statement and pass
  it to any helper the body calls.

