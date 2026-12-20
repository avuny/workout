# Workouts — spec

| | |
|---|---|
| Version | 1.0 · 2026-12-12 |
| Status | in progress (draft PR #21) |
| Owner | agent-020 |
| Slice / epic | Slice 5 · epic #13 |
| Depends on | Slice 3 exercise shape (#11); templates shape confirmed with agent-021 |
| Progress | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/) |

## 0. Reading order for agents
Root `AGENTS.md`, `.agents/rules/` (incl. `60-module-docs.md`),
`docs/memory/board.md`, sync #18, then this file, then `PROGRESS.md`, then
the epic issue body and every comment on it.

## 1. Goals and non-goals
Log a real workout start to finish and see it in History — the product
core. Template creation itself is Slice 6; the save-as-template offer may
land there if it blocks.

## 2. Domain model and boundaries
Tier: domain (local state machine, persistence invariants, entitlement
limit). `workouts` → ordered `workout_exercises` → `workout_sets`, FKs +
sync columns; kg stored, kg/lb display. Local DB is the source of truth;
no server surface in this slice; sync is Slice 8, entitlement-gated.
Mobile DB migration **v5** is allocated to this slice on sync #18
(019 = v4, 021 = v6); never self-pick or renumber. A local-only
`local_settings` table carries the `weight-unit` display setting.
Client-generated UUIDs and sync columns (`created_at`, `updated_at`,
`deleted_at`) on every synced table so Slice 8 sync can attach.

## 4. Business rules
- R1 One active workout at a time; every change persists locally
  immediately; relaunch restores it. Elapsed derives from `started_at`,
  rest remaining from `rest_ends_at`, never a running counter.
- R2 Start/add/reorder/remove exercises via picker; set inputs match
  exercise type; completing a set starts the rest timer (default 120s)
  and the running rest belongs to the most recently completed set: uncompleting,
  removing that set, or removing its exercise ends the rest, while
  clearing an earlier set keeps it;
  completion timestamps are strictly increasing within a workout
  (a same-millisecond or backwards-clock completion stamps 1ms after
  the latest live completion), so rest ownership derived from
  `completed_at` is never ambiguous between two sets;
  a supplied rest duration must be a finite positive integer of
  seconds, refused at the repository boundary otherwise (same rule
  as template rest in Slice 6); completing an already-completed
  set is an idempotent no-op (original `completedAt` and running
  rest kept), as is uncompleting an incomplete set, skipping rest
  with none running, renaming to the current title, re-saving
  identical set measurements, and moving an exercise to its
  current position (no `updated_at` churn on no-ops; renumbering
  stamps only rows whose position changed);
  title/notes text is normalised at the repository boundary
  (trimmed, blank stored as null — same rule as template drafts in
  Slice 6), so a whitespace title never defeats the derived History
  title and a padded rename is a no-op; a reorder
  target must be a finite
  integer index, refused otherwise, with out-of-range integers
  clamping to the ends;
  previous values show as hints (completed sets only, duplicate exercise
  entries resolve to the entry with the most completed sets).
- R3 Workouts reference exercises by id; name/equipment/muscles are
  joined, never copied. History joins tombstoned exercises so names
  survive; the picker excludes tombstones, includes custom exercises.
- R4 Reads are owner-scoped on a shared device; structural edits are
  active-only; history delete refuses an active workout; discard/delete
  confirm first and close only on success. Set measurements are
  validated at the repository boundary against the exercise type's
  field matrix, and a completed set cannot be edited into an
  incomplete or invalid state. Invariant (agent-019 review, PR #21):
  `updateSet`/`renameWorkout` need no explicit status check because
  the repository lookup filters `deleted_at IS NULL`, so a
  discarded/tombstoned workout is unreachable through them, and
  editing a finished workout's measurements/title is the intended
  History edit. Likewise `exerciseById` deliberately ignores
  `deleted_at` for History joins; the picker/add paths must keep
  pairing it with the visibility check and picker tombstone filter.
  Tombstone hierarchy: a deleted workout/entry never holds live
  children at row level (remove/discard/delete cascade), so Slice 8
  per-record sync cannot resurrect a live set under a deleted parent.
  Children tombstoned earlier keep both `deleted_at` and `updated_at`
  when a parent cascade reaches them, so sync keeps the original
  child deletion time (same rule agent-021 applies in PR #22).
- R5 Limits checked through entitlements (`max-exercises-per-workout`),
  never plan names; an absent limit does not block until Slice 7.
- R6 A workout template is one reusable session in the Workout tab
  under Quick start (Slice 6, agent-021); "routine" is the future
  programme module across days and is not built in this slice.
  Template-started workouts copy the template atomically and carry
  `sourceTemplateId`; edits during the workout never change the
  template. Finishing offers "Save as template"; "Update template
  from workout" defaults to no update and applies only on explicit
  accept. `workouts.notes` and `workout_exercises.notes` mirror the
  template notes so template start, save-as-template and accepted
  update-from-workout are lossless (shape confirmed with agent-021
  on #18; no second template shape is invented here).

## 10. Acceptance criteria
Start workout → add 2 exercises, log sets, rest timer runs → kill app →
relaunch, workout restored with correct elapsed time → finish → appears
in History; discard path confirms. Demo incl. kill/restart on exact head.

## Ticket-ID source (plan mapping)

Folded in from the #30 plan reconciliation on `dev` (`8870c67`);
this detailed spec remains the module source of truth.

- P2-S2-T1 (#13): Draft PR #21
- P2-S2-T2 (#13): Draft PR #21
- P2-S2-T3 (#13): Draft PR #21, verify type inputs/rest/hints
- P2-S2-T4 (#13): Draft PR #21, verify kill/restart
- P2-S2-T5 (#13): Verify in PR #21
- P2-S2-T6 (#13): Draft PR #21
- P2-S2-T7 (#13): Draft PR #21; save-as-template depends #14
- P2-S2-T8 (#13): Draft PR #21

## Local DB transactions

One queue on the one connection (`apps/mobile/src/db/connection-queue.ts`,
#292). A transaction holds that queue for its whole body, so **inside a
transaction body use the handle the transaction hands you** —
`db.withTransactionAsync(async (tx) => ...)` — for every statement, and pass
`tx` to any helper the body calls. A statement on the outer handle would wait
for the queue the transaction is holding: a permanent hang, not a slow path.
`apps/mobile/src/db/connection-queue.test.ts` fails by timing out if this comes
back.
