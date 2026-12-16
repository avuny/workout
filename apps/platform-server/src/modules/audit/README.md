# audit

Admin audit trail (#27). `log.ts` shapes entries over the shared
`AuditRepository` port (`packages/db`, migration `0009`), `routes.ts` is the
read-only endpoint (`GET /admin/audit`, permission `audit:read`).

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
it. The write lands beside the mutation, not inside its transaction — that
half of gap 7 needs each mutating store to carry the audit insert in its own
batch and stays open.
Not recorded: request bodies (they can carry slide copy or exercise text, and
an audit trail is not a data copy), refused requests (nothing changed; the
401/403 is in the request log), and reads.

Persistence (#27 gap 7): the composition root binds Postgres when
`DATABASE_URL` is set, so the trail survives restarts and spans instances;
without it the in-memory store serves dev/test and loses entries on restart.
The port is append-only — no update or delete path exists. `limit` (default
200) is the read window, newest first by insertion order; `total` counts
everything recorded, so the panel names the older history beyond the window
instead of implying it was dropped.
