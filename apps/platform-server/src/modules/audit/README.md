# audit

Admin audit trail (#27). `log.ts` is the bounded in-memory store, `routes.ts`
the read-only endpoint (`GET /admin/audit`, permission `audit:read`).

Writing happens in `src/route-builder.ts`: after any permissioned
`POST`/`PATCH`/`DELETE` returns a non-error status, the builder hands the
principal, method and route pattern to `onMutation`, and `src/index.ts` points
that at this log. A new admin write route therefore records itself; no route
opts in and none can forget.

Recorded: acting admin id, action (`create`/`update`/`delete`), method, route
pattern, the first segment under `/admin` as `resource`, and the time.
Not recorded: request bodies (they can carry slide copy or exercise text, and
an audit trail is not a data copy), refused requests (nothing changed; the
401/403 is in the request log), and reads.

Bounds: the newest `limit` entries (default 200) are kept and `total` keeps
counting, because the admin store has no database yet. When Postgres is bound
for the admin server, this moves with it and the cap becomes a query window
rather than a memory guard.
