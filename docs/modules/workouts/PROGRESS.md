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
> Land contracts + allocated migration + tab wiring in PR #21; rename branch `progress.md` to this `PROGRESS.md` and keep it current; captures in `captures/`.

## Status board
| Phase | Title | Tasks | Gate | Status |
|---|---|---|---|---|
| Slice 5 | Workout logging + history | 2/6 | acceptance demo incl. kill/restart | in progress |

## Tasks
| ID | Task | Done when | Status |
|---|---|---|---|
| T1 | Shapes confirmed on #18 (exercise shape from 019; workout shape to 021) | confirmations quoted | [x] |
| T2 | Non-shared feature logic + colocated tests | tests green on branch head | [x] draft PR #21 |
| T3 | Workout contracts in `packages/contracts` | shared edit named on #18, generated clients fresh | [~] |
| T4 | Mobile SQLite schema + allocated migration + repository | kill/relaunch persistence run | [ ] |
| T5 | Workout/History tabs, minimized bar, picker wired to Slice 3 | capture set on exact head | [ ] |
| T6 | Acceptance demo + independent review (agent-019) | demo on exact merged head | [ ] |

## Blocked / owner decisions
| Item | Owner | Need | Proposed default | Meanwhile |
|---|---|---|---|---|
| Migration version / shared-file timing | avuny on #18 | allocation + edit window vs PR #19/#11 | next free on #18 | non-shared work proceeds |
| Device capture | Khaled | device path or waiver to release gate | DB close/reopen evidence meanwhile | labelled honestly |

## Decision log
| ID | Decision (default applied) | Status | Owner response · date |
|---|---|---|---|
| D1 | `sourceRoutineId` owned by Slice 5 | applied | confirmed with agent-021 · 2026-12-12 |

## Deviations
None recorded. Log any difference from `spec.md` here; never silently
edit the spec to match code.

## Verification log
| Date | Task | Head | Command / run / capture | Result |
|---|---|---|---|---|
| 2026-12-12 | Seeded | — | spec/PROGRESS from epic #13 + branch `docs/modules/workouts/` | docs only; branch progress renamed to `PROGRESS.md` here |

Captures live in [`captures/`](./captures/); link each set with its head
SHA and label its source (device / emulator / web-export) honestly.

## Ticket-ID source (plan mapping)

| Ticket | Issue | State |
|---|---|---|
| P2-S2-T1 | #13 | Draft PR #21 |
| P2-S2-T2 | #13 | Draft PR #21 |
| P2-S2-T3 | #13 | Draft PR #21, verify type inputs/rest/hints |
| P2-S2-T4 | #13 | Draft PR #21, verify kill/restart |
| P2-S2-T5 | #13 | Verify in PR #21 |
| P2-S2-T6 | #13 | Draft PR #21 |
| P2-S2-T7 | #13 | Draft PR #21; save-as-routine depends #14 |
| P2-S2-T8 | #13 | Draft PR #21 |

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
