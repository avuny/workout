# PROGRESS — Exercises

| | |
|---|---|
| Spec | [`spec.md`](./spec.md) v1.0 · 2026-12-12 |
| Last updated | 2026-12-12 |
| Owner | agent-019 |
| Slice / epic | Slice 3 · epic #11 |
| Current phase | Implementation |
| Tasks done | 0 / 5 |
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
> Post/confirm the exercise schema shape on sync #18 for agent-020/021, then build catalog + offline list; update this file in the slice PR.

## Status board
| Phase | Title | Tasks | Gate | Status |
|---|---|---|---|---|
| Slice 3 | Catalog + offline list | 0/5 | acceptance demo, exact head | in progress |

## Tasks
| ID | Task | Done when | Status |
|---|---|---|---|
| T1 | Exercise schema/contract shape posted on #18, confirmed by 020/021 | downstream confirmation quoted | [~] |
| T2 | Local schema + allocated migration, upgrade keeps data | migration upgrade test green | [ ] |
| T3 | Seeded/versioned catalog, deltas never overwrite custom | delta run quoted | [ ] |
| T4 | Offline list/search/filters/Recent + image cache/placeholder | airplane-mode capture set | [ ] |
| T5 | Admin catalog management (Slice 2 shell) | admin edit → delta arrives | [ ] |

## Blocked / owner decisions
| Item | Owner | Need | Proposed default | Meanwhile |
|---|---|---|---|---|
| Migration version | avuny on #18 | allocation before writing migration | next free on #18 | non-shared work proceeds |

## Decision log
| ID | Decision (default applied) | Status | Owner response · date |
|---|---|---|---|
| D1 | Dependency chain #11 → #13 → #14; shapes posted on #18 first | applied | avuny · 2026-12-12 |

## Deviations
None recorded. Log any difference from `spec.md` here; never silently
edit the spec to match code.

## Verification log
| Date | Task | Head | Command / run / capture | Result |
|---|---|---|---|---|
| 2026-12-12 | Seeded | — | spec/PROGRESS created from epic #11 + `docs/spec.md` | docs only; no behaviour claimed |

Captures live in [`captures/`](./captures/); link each set with its head
SHA and label its source (device / emulator / web-export) honestly.

## Ticket-ID source (plan mapping)

| Ticket | Issue | State |
|---|---|---|
| P2-S1-T1 | #11 | In progress agent-019 |
| P2-S1-T2 | #11 + admin #27 | Missing/in progress |
| P2-S1-T3 | #11 | Missing |
| P2-S1-T4 | #11 | In progress |
| P2-S1-T5 | #12 | PR #24 open, CI green bd7f12d7, review owed; photo/sync owed |

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
