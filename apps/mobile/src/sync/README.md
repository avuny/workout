# Sync
Outbox, push/pull, LWW + tombstones, entitlement gate.

Foundation (#16, agent-019): `outbox.ts` — durable `sync_outbox` +
`sync_state`, captured by SQLite triggers on the synced tables in the
same transaction as each local write (custom exercises, workouts,
workout exercises/sets, templates and their children; catalog rows
and shipped example templates excluded). Soft/hard deletes record
`delete` tombstones. Idempotency keys are generated once and
persisted. Migration v8 (allocated on #18, comment 7733336048)
appends the `outbox.ts` SQL unchanged to `LOCAL_MIGRATIONS`.

Push/pull engine (#16, agent-021): `engine.ts` — `createSyncEngine`
drains the outbox in batches (only server-accepted keys acked — a
partial accept records an attempt on the rest and stops the drain
for that run; exponential backoff, same persisted idempotency keys
on retry; unknown `entity_type` rows are never pushed and do not
block the drain), pulls since the persisted `sync_state` cursor,
and applies changes last-write-wins on server time with
tombstones, without echoing into the outbox. Pull-apply never
compares device clocks: a row with a pending outbox entry is kept
(its push will win on the server by server time), otherwise the
server change wins even if the local clock stamped the row ahead.
Pulled columns are whitelisted from `SYNCED_ENTITIES`, never taken
from payload keys, and a payload without its record `id` throws
instead of advancing the cursor past an unapplied change.
Entitlement gate: without the `sync` feature it is a no-op and the
transport is never called. Wire shape is `packages/contracts/src/sync.ts`,
confirmed on #18 (comment 7745894637). Transport is injected: the
production adapter is the Orval generated client (one mutator, one
base URL, no hand-rolled fetch) once the server slice lands its
sync routes — until then the engine is exercised against an
in-test fake implementing the contract, and no live sync is claimed.
Server persistence and new-device restore are sequenced after.
