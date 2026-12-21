# Offline-first sync: the architecture as rules

**Mandatory.** These are the rules every sync-bearing app follows. They are not a
description of what one slice happens to do; a slice that breaks one is wrong
even if its tests pass. Copy this file into a new app unchanged.

## The rules

1. **The local database is the source of truth.** Every screen reads and writes
   the local store. The UI never reads from the network, and no user action waits
   on one. Sync is background and entitlement-gated.
2. **A local write and its outbox row land in the same transaction.** Capture is
   done by triggers on the synced tables, not by discipline at each call site, so
   a write path added later cannot forget to record itself. Rows that are
   reference data (catalogue, shipped content) are excluded from the outbox by
   name.
3. **Every change carries an idempotency key, generated once and persisted.** A
   retry reuses the same key. The server has a unique index on
   (user, idempotency key), so a duplicated push dedupes instead of writing twice.
4. **Push is batched, and the client acks only what the server accepted.** The
   response names accepted keys and rejected keys with a typed reason. A partial
   accept records an attempt on the rest and stops that drain; it does not ack
   them, and it does not spin. Backoff is exponential and safe to repeat.
5. **Pull is cursor-based** on a monotonic per-user sequence, and the cursor is
   persisted. A change that cannot be applied must throw rather than let the
   cursor advance past it: a skipped change is silent data loss. Pulled columns
   are whitelisted per entity, never taken from the payload's own keys.
6. **Deletes are tombstones** (`deleted_at`), never hard deletes of synced rows,
   so a delete reaches every device and a restore is possible.
7. **Conflicts resolve last-write-wins per record on server time.** Never compare
   device clocks: a row with a pending outbox entry is kept (its push will win on
   the server by server time), otherwise the server's copy wins. A pull-apply
   never echoes back into the outbox.
8. **The server never claims persistence it does not have.** A store that cannot
   durably persist a batch must refuse the request with a typed error and a
   message naming what to bind — never accept and forget. An accepted-and-lost
   row is the worst failure in the system, because the device acked it and a
   device never re-sends an acked row. Until a durable store is bound, refusal is
   the correct behaviour, and no "sync works" claim is made.
9. **Entitlements are checked by capability, never by plan name** — mobile,
   server and admin alike. Without the sync feature, sync is a no-op and the
   transport is never called. Limits are enforced on the client for the upgrade
   prompt and re-checked on the server for truth, with the count and the insert in
   one transaction. Downgrade keeps existing data readable and editable and stops
   sync cleanly.
10. **Every synced table, on both sides, has a client-generated UUID, `updated_at`
    and `deleted_at`.** The mobile and server schemas are kept equal by a test,
    not by memory.
11. **A new device pulls everything, with progress shown, and the app is usable as
    the data arrives.** Guest data migrates into the account on sign-up under the
    same conflict rule.
12. **A 401 during sync goes through the session refresh once and retries the
    original request with the same idempotency keys**, then fails into the engine's
    backoff. Responses are validated against the contract before the engine sees
    them; a malformed 200 is a failure, not an empty batch.

## The checks — build these in the first commit

- **Outbox capture**: a write on each synced table produces exactly one outbox row
  in the same transaction; a rolled-back write produces none.
- **Idempotency**: the same batch pushed twice writes once, and the second response
  still acks the keys.
- **Partial accept**: rejected keys are not acked, the rest of the drain stops, the
  attempt is recorded, and a retry judges the rejected keys afresh.
- **Cursor safety**: a payload missing its record `id`, or failing to apply, throws
  and leaves the cursor where it was.
- **Tombstones**: a delete round-trips and does not resurrect on the other device.
- **Clock independence**: a row whose local clock is ahead of the server still
  converges; no assertion anywhere depends on the device clock.
- **Durability refusal**: with a non-durable store bound, push and pull fail with
  the typed refusal and store nothing.
- **Schema parity**: local and server tables carry the same synced columns.
- **Entitlement gate**: with the feature off, the transport is never called (assert
  the call count, not the absence of an error).

## Why — the failures that produced these rules

- **The acked-and-forgotten row.** A sync slice shipped with an in-memory server
  store that accepted a push, acked the keys, and lost the data on restart. The
  device had acked rows the server no longer had, and a device never re-sends an
  acked row: the data was gone with no error anywhere. Rule 8 exists because a
  server that says yes and means no is worse than one that says no.
- **The cursor that moved past an unapplied change.** A payload without its record
  `id` used to apply as a no-op and advance the cursor, silently dropping one
  change forever. Rule 5 exists because the cursor is a promise that everything
  before it landed.
- **The device clock.** Comparing device clocks across two phones produces
  conflicts that flip back and forth and never converge. Rule 7 exists because the
  only clock both sides agree on is the server's.
- **The write path that forgot to record itself.** An outbox filled by hand at each
  call site loses rows the day a new path is added. Rule 2 exists because a trigger
  cannot be forgotten.

## Wiring order for a new app

Local schema with `updated_at` / `deleted_at` and the outbox triggers → the
engine (drain, ack, pull, apply) against an injected transport → the contract in
one shared package, with the client and server both validating it → the generated
API client as the only transport → the entitlement gate → the runner that starts
sync on launch and after a write → restore and progress UI last.

Every step is testable before the next exists, and none of them requires the
network to be up.
