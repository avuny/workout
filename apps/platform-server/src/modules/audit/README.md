# audit

Admin audit trail (#27). `log.ts` is the bounded in-memory store, `routes.ts`
the read-only endpoint (`GET /admin/audit`, permission `audit:read`).

Writing happens in `src/route-builder.ts`: after any permissioned
`POST`/`PATCH`/`DELETE` returns a non-error status, the builder hands the
principal, method and route pattern to `onMutation`, and `src/index.ts` points
that at this log. A new admin write route therefore records itself; no route
opts in and none can forget.

Recorded: acting admin id, action (`create`/`update`/`delete`), method, route
pattern, the first segment under `/admin` as `resource`, the record actually
touched as `resourceId` (the `:id` path param for an update or a delete, the
created row's id for a create, null where the route carries neither, such as
reorder or an image upload), and the time. Without `resourceId` a delete entry
says only that some catalog row was deleted, which is not an audit trail.

Failure mode: if the trail cannot be written, the mutation still stands and the
error is logged with a fixed message. Failing the response instead would tell
the client a committed change failed, and the client would retry and duplicate
it. That choice matters most when the trail moves to Postgres.
Not recorded: request bodies (they can carry slide copy or exercise text, and
an audit trail is not a data copy), refused requests (nothing changed; the
401/403 is in the request log), and reads.

Bounds: the newest `limit` entries (default 200) are kept and `total` keeps
counting, because the admin store has no database yet. When Postgres is bound
for the admin server, this moves with it and the cap becomes a query window
rather than a memory guard.
