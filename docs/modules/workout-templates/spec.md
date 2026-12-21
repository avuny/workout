# Workout templates — spec

|              |                                                                         |
| ------------ | ----------------------------------------------------------------------- |
| Version      | 2.0 · 2026-12-12 (model change: renamed from "routines")                |
| Status       | in progress (draft PR #22)                                              |
| Owner        | agent-021                                                               |
| Slice / epic | Slice 6 · epic #14                                                      |
| Depends on   | Slice 5 workout shape (#13); Slice 3 exercise shape (#11)               |
| Progress     | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/) |

## 0. Reading order for agents

Root `AGENTS.md`, `.agents/rules/` (incl. `60-module-docs.md`),
`docs/memory/board.md`, sync #18, then this file, then `PROGRESS.md`, then
the epic issue body and every comment on it.

## 1. Goals and non-goals

A **workout template** is one reusable session: build once, start
workouts from it. Templates live inside the **Workout tab under
Quick start** — **My Templates** and **Example Templates** — not in
a separate tab. Template limits come from the `max-templates`
entitlement (Slice 7 enforcement), never plan names.

Out of scope: **routine** now means the future programme module —
schedule across days, which template on which day, progression and
adherence, with nutrition/diet hooks later. That module is split
into its own slices and is not built here; see the plan docs
(`docs/plan.md` and `docs/modules/routine-programme/`, PR #30) and
sync #18 comment 7656787739. No reference photos are added to the
repo.

## 2. Domain model and boundaries

Template schema mirrors the workout shape without
timestamps/completion, plus sync columns and `isExample` for seeded
examples. Tables (staged migration v6, allocated to agent-021):
`workout_templates`, `workout_template_exercises`,
`workout_template_sets`. Templates reference `exercises.id` only.
A started workout names its template via `sourceTemplateId`
(`workouts.source_template_id`, agent-020's v5 column).
Downstream of the chain #11 → #13 → #14: build only against shapes
posted and confirmed on sync #18.

## 4. Business rules

- R1 Create/edit (My Templates): title, exercises, target sets,
  rest, notes; unsaved-changes confirm on cancel.
- R2 Save finished workout as template in one tap.
- R3 Start from template (mine or example) copies into the active
  workout; edits during the workout never mutate the template.
- R4 After finishing, optional update-template prompt, default no;
  declining leaves the template unchanged. Example templates are
  read-only: never edited, updated, deleted, or counted toward
  `max-templates`; saving from an example-started workout creates
  a new My Template.

## 10. Acceptance criteria

Create template → start workout from it in Quick start → edit
during workout → template unchanged → finish → accept update →
template reflects changes; decline path leaves it unchanged;
example template starts read-only. Demo on exact head.

## Local DB transactions

One queue on the one connection (`apps/mobile/src/db/connection-queue.ts`,
#292). A transaction holds that queue for its whole body, so **inside a
transaction body use the handle the transaction hands you** —
`db.withTransactionAsync(async (tx) => ...)` — for every statement, and pass
`tx` to any helper the body calls. A statement on the outer handle would wait
for the queue the transaction is holding: a permanent hang, not a slow path.
`apps/mobile/src/db/connection-queue.test.ts` fails by timing out if this comes
back.
