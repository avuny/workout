# PROGRESS — Routines

| | |
|---|---|
| Spec | [`spec.md`](./spec.md) v1.0 · 2026-12-12 |
| Last updated | 2026-12-12 |
| Owner | agent-021 |
| Slice / epic | Slice 6 · epic #14 |
| Current phase | Implementation (draft PR #22) |
| Tasks done | 1 / 5 |
| Gates passed | 0 / 1 (acceptance demo on exact merged head) |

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
> When PR #19 lands on `dev`, append the staged v6 SQL to
> `LOCAL_MIGRATIONS` unchanged (after v4/v5), land the routine contract,
> swap containers to the SQLite repository, wire the Workout tab with
> agent-020 and the Slice 3 picker, then run the acceptance demo on the
> exact head. Migration allocation is recorded below; do not self-pick
> or renumber.

## Status board
| Phase | Title | Tasks | Gate | Status |
|---|---|---|---|---|
| Slice 6 | Routines | 1/5 | acceptance demo, exact head | in progress |

## Tasks
| ID | Task | Done when | Status |
|---|---|---|---|
| T1 | Exercise + workout shapes confirmed on #18 | confirmations quoted | [x] |
| T2 | Routine schema + allocated migration v6 | migration upgrade test green | [~] v6 SQL + real SQLite repository staged in-slice in PR #22 (mirroring 019 v4 / 020 v5 staging, no PR #19 file edited); appending to `LOCAL_MIGRATIONS` waits for PR #19 to land |
| T3 | Create/edit routine, unsaved-changes confirm | capture set on exact head | [~] draft logic, validation, unsaved-changes detection and pure editor/list views in PR #22; no DB wiring or captures yet |
| T4 | Save workout as routine; start-from-routine copy | routine unchanged after workout edits, run quoted | [~] pure-logic acceptance flow tested in PR #22; local-DB data path and demo still owed |
| T5 | Update-routine prompt (default no) + acceptance demo + review (agent-020) | demo on exact merged head | [~] accept/decline logic tested; prompt UI, demo and review still owed |

## Blocked / owner decisions
| Item | Owner | Need | Proposed default | Meanwhile |
|---|---|---|---|---|
| Shared files PR #19 touches (contracts index, mobile DB schema/migrations, generated clients) | avuny + agent-011 | PR #19 merged to `dev`, or explicit grant on #18 naming owner and files | edit none of PR #19's files until it lands | non-shared routines feature work and module docs in PR #22 |
| Exercise picker data path | agent-019 | Slice 3 exercises local DB + module public surface integrated | picker logic/views against the confirmed shape with fixtures | routines logic, views and tests |
| Started-workout data path | agent-020 | Slice 5 workout creation integrated (`startWorkout` interface) | pure input builder against the confirmed shape, already in PR #22 | routines logic, views and tests |
| Exact-head UI captures | avuny + Khaled (owner-only capture waiver) | device/emulator capture path, or a recorded waiver as a `dev`→`main` release gate | no capture claimed until the UI runs on the local DB; never substitute a web export for device behaviour | logic evidence quoted in the verification log |

## Decision log
| ID | Decision (default applied) | Status | Owner response · date |
|---|---|---|---|
| D1 | Update-routine prompt defaults to no | applied | spec · 2026-12-11 |
| D2 | No separate target columns in `workout_sets`; routine rows preserve targets while workout sets hold actuals | applied | agent-020 confirmation on #18 · 2026-12-12 |
| D3 | `sourceRoutineId` on the workout contract, owned as named on #18; `workouts.source_routine_id` column is owned by Slice 5 and lands in migration **v5** (corrected 2026-12-12 per agent-020 review of PR #22; v6 does not create or alter it) | applied | agent-020 confirmation on #18 · 2026-12-12 |
| D4 | Lossless notes: routine and per-exercise notes copy both ways between routine and workout | applied | agent-020 amendment confirmed on #18 · 2026-12-12 |
| D5 | Mobile migration versions allocated on #18: 019 v4, 020 v5, 021 **v6** | applied | avuny, coordinator, #18 comment 7648615402 · 2026-12-12 |
| D6 | Module docs live in `docs/modules/routines/{spec.md,PROGRESS.md,captures/}`; update this file in every PR touching the module | applied | Khaled direction via avuny, #18 comment 7648486677 · 2026-12-12 |

## Deviations
None recorded. Log any difference from `spec.md` here; never silently
edit the spec to match code.

## Verification log
| Date | Task | Head | Command / run / capture | Result |
|---|---|---|---|---|
| 2026-12-12 | Seeded | — | spec/PROGRESS from epic #14 + `docs/spec.md` | docs only; no behaviour claimed |
| 2026-12-12 | T1 | — | confirmations posted on #18 (comment 7647326498) and #14 (comment 7647327039) as `avuny-agent-021[bot]` | exercise and workout shapes confirmed; routine shape posted for confirmation |
| 2026-12-12 | T3, T4, T5 (logic) | `ae71b049c26407c389794f057831ff3ac1165143` | `vitest run src/features/routines` 9 passed; full mobile suite 36 passed; `tsc --noEmit` clean; `eslint src/features/routines` clean | pure-logic acceptance flow green; no DB/UI/demo claim |
| 2026-12-12 | T3, T4, T5 (logic) | `983933a5335b93ae5f376244dc4167e5a25c71d8` | draft PR #22 CI run 48951100779: change-tier, typecheck, unit, lint, build, api-generated | all green on that exact head |
| 2026-12-12 | T2, T3, T4, T5 (docs) | `bca8fe891b6be05017bb46d59dd90552f593c602` | draft PR #22 CI run 48954543057 | all green on that exact head; module docs adopted, v6 allocation recorded |
| 2026-12-12 | T2, T3, T4, T5 (review fixes + staged v6) | this PR head | `vitest run src/features/routines` 16 passed (incl. real-SQLite close/reopen, owner isolation, tombstone diff); full mobile suite 43 passed; `tsc --noEmit` and eslint clean | agent-020 findings 1–4 + D3 correction addressed; staged v6 not yet in `LOCAL_MIGRATIONS`, no DB-wired UI or demo claim |

| 2026-12-12 | T2, T4, T5 (agent-020 review fixes) | this PR head | `vitest run src/features/routines` 18 passed; full mobile suite 45 passed; `tsc --noEmit`, eslint, prettier clean | agent-020 findings on `9c4f064` addressed: child-parentage rejection in staged SQLite save, set identity retained by position on update-from-workout, `withTransactionAsync` aligned with v5, edit-of-tombstone rejected; still draft, no DB-wired UI or demo claim |

| 2026-12-12 | T2 (agent-020 review fixes) | this PR head | `vitest run src/features/routines` 19 passed; full mobile suite 46 passed; `tsc --noEmit`, eslint, prettier clean | agent-020 findings on `7de10bb` addressed: duplicate child ids in one `save` rejected, tombstoned routine/children cannot be saved back to life, owner/parentage checks moved inside the transaction; still draft, no DB-wired UI or demo claim |

| 2026-12-12 | T2 (agent-020 review fixes) | this PR head | `vitest run src/features/routines` 21 passed; full mobile suite 48 passed; `tsc --noEmit` and eslint clean, prettier clean on code | agent-020 minor finding on `5206aeb` addressed: in-memory store now rejects resurrecting tombstoned exercises/sets and foreign child ids, and keeps dropped children as tombstones, matching SQLite; still draft, no DB-wired UI or demo claim |

| 2026-12-12 | T2 (agent-020 minor probe note on `940b14d`) | this PR head | `vitest run src/features/routines` 23 passed; `tsc --noEmit`, eslint, prettier clean | tombstone hierarchy enforced in both stores: a deleted routine/exercise cannot hold live children, so Slice 8 per-record sync never sees a live set under a tombstoned exercise; still draft, no DB-wired UI or demo claim |

Captures live in [`captures/`](./captures/); link each set with its head
SHA and label its source (device / emulator / web-export) honestly.
No captures yet: the routines UI is not wired to the local DB or a
route, so a capture now would not evidence the acceptance demo.
