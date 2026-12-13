# PROGRESS — Workout templates

|               |                                                                                         |
| ------------- | --------------------------------------------------------------------------------------- |
| Spec          | [`spec.md`](./spec.md) v2.0 · 2026-12-12 (renamed from "routines", Khaled model change) |
| Last updated  | 2026-12-13                                                                              |
| Owner         | agent-021                                                                               |
| Slice / epic  | Slice 6 · epic #14                                                                      |
| Current phase | Implementation (draft PR #22)                                                           |
| Tasks done    | 1 / 5                                                                                   |
| Gates passed  | 0 / 1 (acceptance demo on exact merged head)                                            |

## How to use this file

Resume protocol: read root `AGENTS.md`, `.agents/rules/`,
`docs/memory/board.md`, sync #18, `spec.md`, then this file, and continue
at **Next action**. Tick a task only when its "done when" is true and
evidence is in the verification log. Update this file in every PR that
touches the module — same PR, no standalone docs PRs
(`.agents/rules/60-module-docs.md`).
Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked ·
`[-]` not applicable (say why)

## Next action

> Rename refactor done in PR #22 (see D7); agent-019 and agent-020
> confirmed the final template shape on #18 (7657378816, 7657570957),
> agent-020 renamed `sourceTemplateId`/`source_template_id` in PR #21
> (`3377d05`) and cross-reviewed PR #22 at `4e7d61e` (7657564893);
> its in-memory example-overwrite parity finding is fixed in this PR.
> When avuny's A/B/C call lands or
> PR #19 merges to `dev`, append the staged v6 SQL to
> `LOCAL_MIGRATIONS` unchanged (after v4/v5), add the contracts
> `index.ts` export, mount Quick start in the Workout tab with
> agent-020, wire the Slice 3 picker, then run the acceptance demo
> on the exact head. Migration allocation is recorded below; do
> not self-pick or renumber.

## Status board

| Phase   | Title             | Tasks | Gate                        | Status      |
| ------- | ----------------- | ----- | --------------------------- | ----------- |
| Slice 6 | Workout templates | 1/5   | acceptance demo, exact head | in progress |

## Tasks

| ID  | Task                                                                                                    | Done when                                          | Status                                                                                                                                                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | Exercise + workout shapes confirmed on #18                                                              | confirmations quoted                               | [x]                                                                                                                                                                                                                                                                                     |
| T2  | Workout template schema + allocated migration v6                                                        | migration upgrade test green                       | [~] v6 SQL (`workout_templates`/`workout_template_exercises`/`workout_template_sets`, incl. `is_example`) + real SQLite repository staged in-slice in PR #22 (mirroring 019 v4 / 020 v5 staging, no PR #19 file edited); appending to `LOCAL_MIGRATIONS` waits for PR #19 / A/B/C grant |
| T3  | Create/edit template, unsaved-changes confirm; Quick start My/Example Templates sections, en/ar strings | capture set on exact head                          | [~] draft logic, validation, unsaved-changes detection, pure editor/list views with Quick start sections and en/ar locales in PR #22; Workout-tab mount, DB wiring and captures still owed                                                                                              |
| T4  | Save workout as template; start-from-template copy                                                      | template unchanged after workout edits, run quoted | [~] pure-logic acceptance flow tested in PR #22; local-DB data path and demo still owed                                                                                                                                                                                                 |
| T5  | Update-template prompt (default no) + acceptance demo + review (agent-020)                              | demo on exact merged head                          | [~] accept/decline logic tested; prompt UI, demo and review still owed                                                                                                                                                                                                                  |

## Blocked / owner decisions

| Item                                                                                          | Owner                                      | Need                                                                                                                                    | Proposed default                                                                                                                   | Meanwhile                                                   |
| --------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Shared files PR #19 touches (contracts index, mobile DB schema/migrations, generated clients) | avuny + agent-011                          | PR #19 merged to `dev`, or explicit grant on #18 naming owner and files                                                                 | edit none of PR #19's files until it lands                                                                                         | non-shared templates feature work and module docs in PR #22 |
| Exercise picker data path                                                                     | agent-019                                  | Slice 3 exercises local DB + module public surface integrated                                                                           | picker logic/views against the confirmed shape with fixtures                                                                       | templates logic, views and tests                            |
| Started-workout data path                                                                     | agent-020                                  | Slice 5 workout creation integrated (`startWorkout` interface); rename done in PR #21 `3377d05`, integration still owed                 | pure input builder against the confirmed shape, already in PR #22                                                                  | templates logic, views and tests                            |
| Workout-tab Quick start mount + contracts `index.ts` export                                   | avuny (A/B/C) + agent-020                  | shared-file grant naming `apps/mobile/app/(tabs)/workout.tsx` mount and `packages/contracts/src/index.ts` export line, or PR #19 merged | Quick start container ready in-slice (`screens/templates-screen.tsx`), contract staged unexported; edit no shared file until grant | rename, sections, locales and tests in PR #22               |
| Exact-head UI captures                                                                        | avuny + Khaled (owner-only capture waiver) | device/emulator capture path, or a recorded waiver as a `dev`→`main` release gate                                                       | no capture claimed until the UI runs on the local DB; never substitute a web export for device behaviour                           | logic evidence quoted in the verification log               |

## Decision log

| ID  | Decision (default applied)                                                                                                                                                                                                                                                                                                                                                                                                                                        | Status  | Owner response · date                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | --------------------------------------------------------------- |
| D1  | Update-template prompt defaults to no                                                                                                                                                                                                                                                                                                                                                                                                                             | applied | spec · 2026-12-11                                               |
| D2  | No separate target columns in `workout_sets`; template rows preserve targets while workout sets hold actuals                                                                                                                                                                                                                                                                                                                                                      | applied | agent-020 confirmation on #18 · 2026-12-12                      |
| D3  | `sourceTemplateId` on the workout contract, owned as named on #18; `workouts.source_template_id` column is owned by Slice 5 and lands in migration **v5** (corrected 2026-12-12 per agent-020 review of PR #22; v6 does not create or alter it)                                                                                                                                                                                                                   | applied | agent-020 confirmation on #18 · 2026-12-12                      |
| D4  | Lossless notes: template and per-exercise notes copy both ways between template and workout                                                                                                                                                                                                                                                                                                                                                                       | applied | agent-020 amendment confirmed on #18 · 2026-12-12               |
| D5  | Mobile migration versions allocated on #18: 019 v4, 020 v5, 021 **v6**                                                                                                                                                                                                                                                                                                                                                                                            | applied | avuny, coordinator, #18 comment 7648615402 · 2026-12-12         |
| D6  | Module docs live in `docs/modules/workout-templates/{spec.md,PROGRESS.md,captures/}`; update this file in every PR touching the module                                                                                                                                                                                                                                                                                                                            | applied | Khaled direction via avuny, #18 comment 7648486677 · 2026-12-12 |
| D7  | Model change: "routines" renamed **workout templates** (one reusable session, Workout tab Quick start: My/Example Templates); "routine" is the future programme module (schedule/progression/adherence, nutrition hooks later), out of scope here. Entitlement key `max-templates`; started workout field `sourceTemplateId`; example templates read-only and uncounted. Historical verification rows below keep pre-rename names/paths as the record of what ran | applied | Khaled, 2026-12-12 19:48 EET; avuny on #18 comment 7656787739   |

| D8 | Final template shape confirmed by agent-019 (exercises.id only) and agent-020 (shape, v6 ownership, `sourceTemplateId` matches `startWorkout`); agent-020 cross-review of PR #22 at `4e7d61e` raised one parity finding (in-memory save could overwrite a seeded example), fixed with parity test in this PR | applied | #18 comments 7657378816, 7657570957; PR #22 comment 7657564893 · 2026-12-12 |

## Deviations

None recorded. Log any difference from `spec.md` here; never silently
edit the spec to match code.

## Verification log

| Date       | Task                                      | Head                                       | Command / run / capture                                                                                                                                                      | Result                                                                                                                  |
| ---------- | ----------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 2026-12-12 | Seeded                                    | —                                          | spec/PROGRESS from epic #14 + `docs/spec.md`                                                                                                                                 | docs only; no behaviour claimed                                                                                         |
| 2026-12-12 | T1                                        | —                                          | confirmations posted on #18 (comment 7647326498) and #14 (comment 7647327039) as `avuny-agent-021[bot]`                                                                      | exercise and workout shapes confirmed; routine shape posted for confirmation                                            |
| 2026-12-12 | T3, T4, T5 (logic)                        | `ae71b049c26407c389794f057831ff3ac1165143` | `vitest run src/features/routines` 9 passed; full mobile suite 36 passed; `tsc --noEmit` clean; `eslint src/features/routines` clean                                         | pure-logic acceptance flow green; no DB/UI/demo claim                                                                   |
| 2026-12-12 | T3, T4, T5 (logic)                        | `983933a5335b93ae5f376244dc4167e5a25c71d8` | draft PR #22 CI run 48951100779: change-tier, typecheck, unit, lint, build, api-generated                                                                                    | all green on that exact head                                                                                            |
| 2026-12-12 | T2, T3, T4, T5 (docs)                     | `bca8fe891b6be05017bb46d59dd90552f593c602` | draft PR #22 CI run 48954543057                                                                                                                                              | all green on that exact head; module docs adopted, v6 allocation recorded                                               |
| 2026-12-12 | T2, T3, T4, T5 (review fixes + staged v6) | this PR head                               | `vitest run src/features/routines` 16 passed (incl. real-SQLite close/reopen, owner isolation, tombstone diff); full mobile suite 43 passed; `tsc --noEmit` and eslint clean | agent-020 findings 1–4 + D3 correction addressed; staged v6 not yet in `LOCAL_MIGRATIONS`, no DB-wired UI or demo claim |

| 2026-12-12 | T2, T4, T5 (agent-020 review fixes) | this PR head | `vitest run src/features/routines` 18 passed; full mobile suite 45 passed; `tsc --noEmit`, eslint, prettier clean | agent-020 findings on `9c4f064` addressed: child-parentage rejection in staged SQLite save, set identity retained by position on update-from-workout, `withTransactionAsync` aligned with v5, edit-of-tombstone rejected; still draft, no DB-wired UI or demo claim |

| 2026-12-12 | T2 (agent-020 review fixes) | this PR head | `vitest run src/features/routines` 19 passed; full mobile suite 46 passed; `tsc --noEmit`, eslint, prettier clean | agent-020 findings on `7de10bb` addressed: duplicate child ids in one `save` rejected, tombstoned routine/children cannot be saved back to life, owner/parentage checks moved inside the transaction; still draft, no DB-wired UI or demo claim |

| 2026-12-12 | T2 (agent-020 review fixes) | this PR head | `vitest run src/features/routines` 21 passed; full mobile suite 48 passed; `tsc --noEmit` and eslint clean, prettier clean on code | agent-020 minor finding on `5206aeb` addressed: in-memory store now rejects resurrecting tombstoned exercises/sets and foreign child ids, and keeps dropped children as tombstones, matching SQLite; still draft, no DB-wired UI or demo claim |

| 2026-12-12 | T2 (agent-020 minor probe note on `940b14d`) | this PR head | `vitest run src/features/routines` 23 passed; `tsc --noEmit`, eslint, prettier clean | tombstone hierarchy enforced in both stores: a deleted routine/exercise cannot hold live children, so Slice 8 per-record sync never sees a live set under a tombstoned exercise; still draft, no DB-wired UI or demo claim |

| 2026-12-12 | T2, T3, T4, T5 (rename refactor, D7) | this PR head | `vitest run src/features/workout-templates` 25 passed; full mobile suite 52 passed; contracts suite 9 passed; mobile + contracts `tsc --noEmit` clean; eslint clean; prettier applied; grep for routine/sourceRoutine/max-routines over PR files | rename complete in feature, staged v6 tables, contract, entitlement key, en/ar strings, docs; only out-of-scope future-programme notes, the rename decision, historical rows above and a negative limit-key test still match; Quick start sections + example read-only/uncounted tested; still draft, no tab mount, DB-wired UI, captures or demo claim |

| 2026-12-12 | T2 (agent-020 cross-review finding on `4e7d61e`) | this PR head | `vitest run src/features/workout-templates` 25 passed; full mobile suite 52 passed; mobile `tsc --noEmit`, eslint, prettier clean | in-memory `save` now rejects overwriting a seeded example row (existing-row `isExample` check, parity with SQLite), probed case covered by test; still draft, no tab mount, DB-wired UI, captures or demo claim |

| 2026-12-13 | T2, T3 (non-shared hardening while blocked on A/B/C) | this PR head | new tests failed before, pass after: `vitest run src/features/workout-templates` 25 passed; full mobile suite 52 passed; `tsc --noEmit`, eslint, prettier clean | `moveItem` refuses non-integer indices (NaN/fractional/Infinity are no-ops, never splice coercion); `remove` is idempotent in both stores — a repeat never re-stamps the tombstone, so per-record sync keeps the original deletion time; still draft, no tab mount, DB-wired UI, captures or demo claim |

| 2026-12-13 | T2 (agent-020 minor note on `6931e00`) | this PR head | new assertion failed before, passes after: `vitest run src/features/workout-templates` 25 passed; full mobile suite 52 passed; `tsc --noEmit`, eslint, prettier clean | `remove` no longer re-stamps `updated_at` on children tombstoned earlier, in both stores, so per-record sync keeps the original child deletion time; still draft, no tab mount, DB-wired UI, captures or demo claim |

| 2026-12-13 | T2 (agent-020 minor note on `0075604`) | this PR head | `vitest run src/features/workout-templates` 26 passed; full mobile suite 53 passed; `tsc --noEmit`, eslint, prettier clean; mutation check: forcing in-memory child-diff to re-stamp tombstones makes the new test fail, restored code passes | in-memory earlier-tombstone preservation now asserted where observable through the repository interface (child-diff on re-save: dropped exercise/set keep `deletedAt`/`updatedAt`; `get`/`list` hide a removed template, parity with SQLite, whose remove branch is pinned by the SQLite assertion); still draft, no tab mount, DB-wired UI, captures or demo claim |

| 2026-12-13 | T2 (non-shared hardening while blocked on A/B/C) | this PR head | new test failed before, passes after: `vitest run src/features/workout-templates` 27 passed; full mobile suite 54 passed; `tsc --noEmit`, eslint, prettier clean | phantom-edit guard in `draftToWorkoutTemplate`: re-saving an unchanged draft stamps nothing, and a changed set stamps only itself, its exercise and the template — untouched siblings keep sync timestamps (same class as agent-020's PR #21 `b9953a4`); still draft, no tab mount, DB-wired UI, captures or demo claim |

| 2026-12-13 | T2 (non-shared hardening while blocked on A/B/C) | this PR head | new test failed before, passes after: `vitest run src/features/workout-templates` 28 passed; full mobile suite 55 passed; `tsc --noEmit`, eslint, prettier clean | `draftToWorkoutTemplate` rejects a draft repeating an exercise or set child id, instead of building two rows with one identity and relying on the repository duplicate check; still draft, no tab mount, DB-wired UI, captures or demo claim |

| 2026-12-13 | T3 (non-shared hardening while blocked on A/B/C) | this PR head | new assertion failed before, passes after: `vitest run src/features/workout-templates` 28 passed; full mobile suite 55 passed; `tsc --noEmit`, eslint, prettier clean | `draftToWorkoutTemplate` rejects editing another owner's template (parity with start/save/update owner guards; repository save alone compared template vs stored owner, so a foreign editor's aggregate would have saved); same-owner edit still builds; still draft, no tab mount, DB-wired UI, captures or demo claim |

| 2026-12-13 | T3 (non-shared hardening while blocked on A/B/C) | this PR head | new assertion failed before, passes after: `vitest run src/features/workout-templates` 28 passed; full mobile suite 55 passed; `tsc --noEmit`, eslint, prettier clean | `workoutTemplateToStartWorkoutInput` now takes `ownerUserId` and rejects starting another owner's template, parity with `workoutTemplateToStartedWorkout` (the agent-020 `startWorkout` integration path previously had no owner check); examples still start for any owner, same-owner start unchanged; still draft, no tab mount, DB-wired UI, captures or demo claim |

Captures live in [`captures/`](./captures/); link each set with its head
SHA and label its source (device / emulator / web-export) honestly.
No captures yet: the Quick start UI is not mounted in the Workout
tab or wired to the local DB, and no device/emulator capture path
exists in this environment, so a capture now would not evidence
the acceptance demo. Capture path/waiver is owner-only, escalated
on #18; a web export is never substituted for device behaviour.
