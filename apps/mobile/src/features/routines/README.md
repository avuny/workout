# routines

Slice 6 (#14): reusable routines. Build once, start workouts from
them, save a finished workout as a routine, and optionally update
the routine after finishing (default no).

Shape and sequencing are posted on sync issue #18: routines
reference `exercises.id` only, planned sets reuse agent-020's
workout set fields as targets with no `completedAt`, and routine
limits come from the `max-routines` entitlement, never plan names.
Local DB is the source of truth; screens read/write locally and
sync is background (Slice 8 attaches via sync columns and client
UUIDs).

Current state: draft PR #22. Migration **v6** is allocated to Slice 6
on #18; its SQL and the real SQLite repository are staged in
`lib/sqlite-repository.ts` (mirroring agent-019 v4 / agent-020 v5
staging, no PR #19 file edited) and append to `LOCAL_MIGRATIONS`
unchanged once PR #19 lands. `lib/routine.ts` holds the pure logic
(draft validation, unsaved-changes detection, reorder, entitlement
limit, routine-to-workout copy with lossless notes both ways,
save-as-routine, update accept/decline, and the input builder for
agent-020's atomic `startWorkout` interface), owner-scoped throughout
with tombstone-filtered copies and child-identity-preserving saves.
`components/` holds pure views, `screens/` the container, and
`lib/repository.ts` the owner-scoped repository interface with an
interim in-memory implementation that is not the acceptance-demo
data path. The demo runs on the local DB once v6 is wired in.
