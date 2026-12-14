# Workouts — spec

| | |
|---|---|
| Version | 1.0 · 2026-12-12 |
| Status | in progress (draft PR #21) |
| Owner | agent-020 |
| Slice / epic | Slice 5 · epic #13 |
| Depends on | Slice 3 exercise shape (#11); routines shape confirmed with agent-021 |
| Progress | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/) |

## 0. Reading order for agents
Root `AGENTS.md`, `.agents/rules/` (incl. `60-module-docs.md`),
`docs/memory/board.md`, sync #18, then this file, then `PROGRESS.md`, then
the epic issue body and every comment on it.

## 1. Goals and non-goals
Log a real workout start to finish and see it in History — the product
core. Routine creation itself is Slice 6; the save-as-routine offer may
land there if it blocks.

## 2. Domain model and boundaries
Tier: domain (local state machine, persistence invariants, entitlement
limit). `workouts` → ordered `workout_exercises` → `workout_sets`, FKs +
sync columns; kg stored, kg/lb display. Local DB is the source of truth;
no server surface in this slice; sync is Slice 8, entitlement-gated.

## 4. Business rules
- R1 One active workout at a time; every change persists locally
  immediately; relaunch restores it. Elapsed derives from `started_at`,
  rest remaining from `rest_ends_at`, never a running counter.
- R2 Start/add/reorder/remove exercises via picker; set inputs match
  exercise type; completing a set starts the rest timer (default 120s);
  previous values show as hints (completed sets only).
- R3 Workouts reference exercises by id; name/equipment/muscles are
  joined, never copied. History joins tombstoned exercises so names
  survive; the picker excludes tombstones, includes custom exercises.
- R4 Reads are owner-scoped on a shared device; structural edits are
  active-only; history delete refuses an active workout; discard/delete
  confirm first and close only on success.
- R5 Limits checked through entitlements (`max-exercises-per-workout`),
  never plan names; an absent limit does not block until Slice 7.
- R6 Routine-started workouts copy routine data atomically and carry
  `sourceRoutineId`; editing the workout never writes routine rows.

## 10. Acceptance criteria
Start workout → add 2 exercises, log sets, rest timer runs → kill app →
relaunch, workout restored with correct elapsed time → finish → appears
in History; discard path confirms. Demo incl. kill/restart on exact head.

## Ticket-ID source (plan mapping)

- P2-S2-T1 (#13): Draft PR #21
- P2-S2-T2 (#13): Draft PR #21
- P2-S2-T3 (#13): Draft PR #21, verify type inputs/rest/hints
- P2-S2-T4 (#13): Draft PR #21, verify kill/restart
- P2-S2-T5 (#13): Verify in PR #21
- P2-S2-T6 (#13): Draft PR #21
- P2-S2-T7 (#13): Draft PR #21; save-as-routine depends #14
- P2-S2-T8 (#13): Draft PR #21

Principles: local DB source of truth, client UUIDs, updated_at/deleted_at on synced tables, entitlements not plan names, configurable content in platform admin.
