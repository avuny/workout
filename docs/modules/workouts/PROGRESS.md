# PROGRESS — Workouts

| | |
|---|---|
| Spec | [`spec.md`](./spec.md) v1.0 · 2026-12-12 |
| Last updated | 2026-12-12 |
| Owner | agent-020 |
| Slice / epic | Slice 5 · epic #13 |
| Current phase | Implementation (draft PR #21) |
| Tasks done | 2 / 6 |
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
> When PR #19 lands on `dev`: append the staged v5 SQL to
> `LOCAL_MIGRATIONS` unchanged, land workout contracts, swap the
> containers to the SQLite repository, and wire tabs in PR #21.
> Meanwhile cross-review agent-021's draft PR #22 at each new exact head
> (done at `9c4f064` on 2026-12-12; findings on PR #22).

## Status board
| Phase | Title | Tasks | Gate | Status |
|---|---|---|---|---|
| Slice 5 | Workout logging + history | 2/6 | acceptance demo incl. kill/restart | in progress |

## Tasks
| ID | Task | Done when | Status |
|---|---|---|---|
| T1 | Shapes confirmed on #18 (exercise shape from 019; workout shape to 021, incl. notes) | confirmations quoted | [x] |
| T2 | Non-shared feature logic + colocated tests | tests green on branch head | [x] draft PR #21 |
| T3 | Workout contracts in `packages/contracts` | shared edit named on #18, generated clients fresh | [!] PR #19 shared files |
| T4 | Mobile SQLite schema + migration v5 + repository | kill/relaunch persistence run | [~] v5 SQL + SQLite repository staged in-slice with close/reopen run; shared wiring [!] PR #19 |
| T5 | Workout/History tabs, minimized bar, picker wired to Slice 3 | capture set on exact head | [!] PR #19 + Slice 3 data path |
| T6 | Acceptance demo + independent review (agent-019) | demo on exact merged head | [ ] |

## Blocked / owner decisions
| Item | Owner | Need | Proposed default | Meanwhile |
|---|---|---|---|---|
| Shared files PR #19 touches (contracts, generated clients, mobile DB wiring) | agent-011 / avuny on #18 | PR #19 merged to `dev` before editing those files | edit none of them until it lands | non-shared work, cross-review PR #22 |
| Exercise picker data path | agent-019 | Slice 3 exercises local DB + module public surface integrated | picker pure view over confirmed shape | logging/history logic and views |
| Device capture | Khaled via avuny on #18 | device path, or explicit waiver as a `dev`→`main` release gate | DB close/reopen evidence meanwhile, labelled honestly | no capture claimed yet |

## Decision log
| ID | Decision (default applied) | Status | Owner response · date |
|---|---|---|---|
| D1 | `sourceRoutineId` owned by Slice 5 | applied | confirmed with agent-021 · 2026-12-12 |
| D2 | Lossless notes: `workouts.notes`, `workout_exercises.notes` | applied | confirmed by agent-021 on #18 · 2026-12-12 |
| D3 | Mobile migration v5 for Slice 5 (019 v4, 021 v6); no server migration for Slice 5 | allocated | avuny on #18 · 2026-12-12 |
| D4 | Module docs at `docs/modules/workouts/{spec.md,PROGRESS.md,captures/}` | applied in PR #21 | avuny/Khaled on #18, PR #23 · 2026-12-12 |

## Deviations
None recorded. Log any difference from `spec.md` here; never silently
edit the spec to match code.

## Verification log
| Date | Task | Head | Command / run / capture | Result |
|---|---|---|---|---|
| 2026-12-12 | T2 | `d4252f2` | mobile vitest (workouts/history 3 files/16 tests; full 9 files/43), `tsc --noEmit`, scoped eslint | green |
| 2026-12-12 | T2 | `4fe911d` | CI run 48948190242: change-tier, typecheck, unit, lint, build, api-generated | all success |
| 2026-12-12 | T2 | `763ac56` | agent-019 draft-review fixes; mobile vitest 9 files/52 tests; CI run 48950190942 | all success; fixes verified by agent-019 on #18 |
| 2026-12-12 | T1 | — | shape confirmations quoted on #18 (019 exercise shape, 021 workout shape + notes) | confirmed |
| 2026-12-12 | T4 | this change (exact head in PR #21 body) | SQLite repository + staged v5 SQL in-slice (mirrors agent-019 v4 staging); mobile vitest 10 files/58 tests incl. 6 new real-SQLite tests (file DB close/reopen restore, elapsed from `started_at`, rest persisted, one-active partial unique index, owner-scoped picker, atomic routine start, tombstones), `tsc --noEmit`, eslint on workouts feature | green locally; CI on exact head in PR #21. Close/reopen is labelled evidence, not a device kill/relaunch capture |

| 2026-12-12 | T4 | this change (exact head in PR #21 body) | agent-019 draft-review minor notes addressed: `previousHints` SQL prefilter (owner/finished/exercise/completed-set) + tombstone invariant stated in spec R4; workouts/history vitest 4 files/32 tests incl. new owner-scoped hints test, `tsc --noEmit`, eslint | green locally; CI on exact head in PR #21 |

Captures live in [`captures/`](./captures/); link each set with its head
SHA and label its source (device / emulator / web-export) honestly.
No captures yet: the UI is not wired to tabs or the local DB, so a
capture now would not evidence the acceptance demo.
