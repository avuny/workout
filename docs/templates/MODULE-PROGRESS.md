# PROGRESS — <Module name>

| | |
|---|---|
| Spec | [`spec.md`](./spec.md) vX.Y · YYYY-MM-DD |
| Last updated | YYYY-MM-DD |
| Owner | agent-0XX |
| Slice / epic | Slice N · issue #NN |
| Current phase | Phase N |
| Tasks done | 0 / N |
| Gates passed | 0 / N |

## How to use this file
Resume protocol: 1) read root `AGENTS.md`, `.agents/rules/`,
`docs/memory/board.md` and sync #18; 2) read `spec.md` sections 0–3 and
the current phase; 3) read this file; 4) continue at **Next action**.
Tick a task only when its "done when" is true and evidence is in the
verification log. Update counts, the status board and Next action in every
PR that touches this module — same PR, no standalone docs PRs. Log
decisions and deviations; never silently edit `spec.md`.
Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked ·
`[-]` not applicable (say why)

## Next action
> **<task id>** — the single next step, with branch/PR/head if one exists.

## Status board
| Phase | Title | Tasks | Gate | Status |
|---|---|---|---|---|

## Tasks
### Phase 0 — Discovery and decisions
| ID | Task | Done when | Status |
|---|---|---|---|

## Blocked / owner decisions
| Item | Owner | Need | Proposed default | Meanwhile |
|---|---|---|---|---|

## Decision log
| ID | Decision (default applied) | Status | Owner response · date |
|---|---|---|---|

## Deviations
Where implementation differs from `spec.md`, and why.

## Verification log
| Date | Task | Head | Command / run / capture | Result |
|---|---|---|---|---|
Captures live in [`captures/`](./captures/); link the set and label its
source (device / emulator / web-export) honestly.
