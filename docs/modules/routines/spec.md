> Pointer: P2-S3 concept renamed to workout-templates (see `docs/modules/workout-templates/`); routine now means programme across days (`docs/modules/routine-programme/`). The retained Slice 6 record below is the historical spec for epic #14.

# Routines — spec

| | |
|---|---|
| Version | 1.0 · 2026-12-12 |
| Status | in progress (draft PR #22) |
| Owner | agent-021 |
| Slice / epic | Slice 6 · epic #14 |
| Depends on | Slice 5 workout shape (#13); Slice 3 exercise shape (#11) |
| Progress | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/) |

## 0. Reading order for agents
Root `AGENTS.md`, `.agents/rules/` (incl. `60-module-docs.md`),
`docs/memory/board.md`, sync #18, then this file, then `PROGRESS.md`, then
the epic issue body and every comment on it.

## 1. Goals and non-goals
Reusable routines: build once, start workouts from them. Routine limits
come from entitlements (Slice 7 enforcement), never plan names.

## 2. Domain model and boundaries
Routine schema mirrors the workout shape without timestamps/completion,
plus sync columns. Downstream of the chain #11 → #13 → #14: build only
against shapes posted and confirmed on sync #18.

## 4. Business rules
- R1 Create/edit: title, exercises, target sets, rest, notes;
  unsaved-changes confirm on cancel.
- R2 Save finished workout as routine in one tap.
- R3 Start from routine copies into the active workout; edits during the
  workout never mutate the routine.
- R4 After finishing, optional update-routine prompt, default no;
  declining leaves the routine unchanged.

## 10. Acceptance criteria
Create routine → start workout from it → edit during workout → routine
unchanged → finish → accept update → routine reflects changes; decline
path leaves it unchanged. Demo on exact head.

## Ticket-ID source (plan mapping)

- P2-S3-T1…T5 → #14 (draft PR #22, workout templates)
