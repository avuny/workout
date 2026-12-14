> Pointer only: templates progress lives in `docs/modules/workout-templates/PROGRESS.md`; routine programme progress in `docs/modules/routine-programme/PROGRESS.md`.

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
> Build against the confirmed workout shape in PR #22; add `docs/modules/routines/` updates + captures in the slice PR.

## Status board
| Phase | Title | Tasks | Gate | Status |
|---|---|---|---|---|
| Slice 6 | Routines | 1/5 | acceptance demo, exact head | in progress |

## Tasks
| ID | Task | Done when | Status |
|---|---|---|---|
| T1 | Exercise + workout shapes confirmed on #18 | confirmations quoted | [x] |
| T2 | Routine schema + allocated migration | migration upgrade test green | [~] draft PR #22 |
| T3 | Create/edit routine, unsaved-changes confirm | capture set on exact head | [ ] |
| T4 | Save workout as routine; start-from-routine copy | routine unchanged after workout edits, run quoted | [ ] |
| T5 | Update-routine prompt (default no) + acceptance demo + review (agent-020) | demo on exact merged head | [ ] |

## Blocked / owner decisions
| Item | Owner | Need | Proposed default | Meanwhile |
|---|---|---|---|---|
| Migration version | avuny on #18 | allocation before writing migration | next free on #18 | non-shared work proceeds |

## Decision log
| ID | Decision (default applied) | Status | Owner response · date |
|---|---|---|---|
| D1 | Update-routine prompt defaults to no | applied | spec · 2026-12-11 |

## Deviations
None recorded. Log any difference from `spec.md` here; never silently
edit the spec to match code.

## Verification log
| Date | Task | Head | Command / run / capture | Result |
|---|---|---|---|---|
| 2026-12-12 | Seeded | — | spec/PROGRESS from epic #14 + `docs/spec.md` | docs only; no behaviour claimed |

Captures live in [`captures/`](./captures/); link each set with its head
SHA and label its source (device / emulator / web-export) honestly.

## Ticket-ID source (plan mapping)

| Ticket | Issue | State |
|---|---|---|
| P2-S3-T1 | #14 | Draft PR #22 |
| P2-S3-T2 | #14 | Draft PR #22 |
| P2-S3-T3 | #14 | Verify PR #22 |
| P2-S3-T4 | #14 | Draft PR #22 |
| P2-S3-T5 | #14 | Verify PR #22 |

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
