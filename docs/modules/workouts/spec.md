# Workouts module — spec

Scope: Slice 5 workout logging + history (epic #13, spec Phase 2
workouts). Tier: domain (local state machine, persistence invariants,
entitlement limit) — contracts, feature logic, local repository,
mobile screens. No server surface in this slice.

## Invariants

- Local DB is the source of truth. Every screen reads and writes
  locally; sync is background and entitlement-gated in Slice 8.
  Nothing is sent without the sync feature.
- One active workout at a time. Every change persists locally
  immediately; a workout in progress survives app kill and relaunch.
- Elapsed time derives from `started_at` and rest remaining from
  `rest_ends_at`, never from a running counter.
- Workouts reference exercises by `exercises.id` only and read
  `exerciseType` for set inputs. Name, equipment and muscles are
  joined, never copied into workout rows. History joins tombstoned
  exercise rows so finished workouts keep their exercise names;
  the picker excludes tombstones and includes custom exercises.
- Set measurements store canonical metric values: kg, metres,
  seconds, reps. Weight display converts to lb at the edge only.
- Completing a set starts the rest timer (default 120s, per workout
  exercise). Previous values from the most recent finished workout
  with the same exercise show as hints, derived by query. Only
  completed sets hint: a newer workout with no completed set for the
  exercise does not shadow older values, and a duplicate exercise
  entry resolves to the entry with the most completed sets.
- Reads are owner-scoped: the picker returns catalog rows plus the
  owner's own custom exercises, and active workout, history and
  hints never surface another account's rows on a shared device.
  Structural edits are active-only; history edit on a finished
  workout is measurement updates, rename and delete, and history
  delete refuses an active workout. Set measurements are validated
  at the repository boundary against the exercise type's field
  matrix, and a completed set cannot be edited into an incomplete
  or invalid state.
- Deletes and discards are tombstones. Discard and history delete
  confirm first and close only on success.
- Features and limits are checked through entitlements, never plan
  names. Adding exercises checks `max-exercises-per-workout`; an
  absent limit does not block until Slice 7 supplies plan limits.
- Client-generated UUIDs and sync columns (`created_at`,
  `updated_at`, `deleted_at`) on every synced table so Slice 8 sync
  can attach. Conflicts resolve last-write-wins per record on server
  time once sync exists.
- Routine-started workouts carry `sourceRoutineId` and copy routine
  title, notes, exercise order, rest and planned set values
  atomically; editing the workout never writes routine rows. The
  save-as-routine offer and update-routine prompt land with Slice 6.

## Shape

Coordinated on issue #18 before downstream builds: `workouts` to
ordered `workout_exercises` to `workout_sets`, foreign keys plus sync
columns, partial unique index for one active workout including
guest-local data, and a local-only `local_settings` table carrying
the `weight-unit` display setting. Migration versions are allocated
on issue #18 and never self-picked.

## Open blockers / decisions

- Mobile DB migration version allocation and shared contract, DB and
  tab-layout edit timing are coordinated on issue #18 while Slice 2
  PR #19 and Slice 3 exercises integration are in flight.
- Device capture for the acceptance demo needs a device path; a DB
  close/reopen run evidences persistence locally in the meantime.
