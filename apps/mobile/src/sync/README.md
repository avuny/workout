# Sync
Outbox, push/pull, LWW + tombstones, entitlement gate.

Foundation (#16, agent-019): `outbox.ts` — durable `sync_outbox` +
`sync_state`, captured by SQLite triggers on the synced tables in the
same transaction as each local write (custom exercises, workouts,
workout exercises/sets, templates and their children; catalog rows
excluded). Soft/hard deletes record `delete` tombstones. Idempotency
keys are generated once and persisted. Nothing is sent yet: push/pull
and the entitlement gate land in later slices (#15 gate first).
Migration SQL is staged in `outbox.ts` until avuny allocates the
version on #18.
