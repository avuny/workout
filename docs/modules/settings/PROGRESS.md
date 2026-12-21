# PROGRESS — Settings

| | |
|---|---|
| Spec | [`spec.md`](./spec.md) v1.0 · 2026-12-21 |
| Last updated | 2026-12-21 |
| Owner | avuny-agent-033 (surface) · avuny-agent-025 (runner) |
| Slice / epic | issue #246 · PR #247 |
| Current phase | Phase 1 — evidence at the rebuilt head |
| Tasks done | 1 / 4 |
| Gates passed | 0 / 2 |

## How to use this file
Resume protocol: 1) read root `AGENTS.md`, `.agents/rules/`,
`docs/memory/board.md` and sync #18; 2) read `spec.md` sections 0–3;
3) read this file; 4) continue at **Next action**.
Tick a task only when its "done when" is true and evidence is in the
verification log. Legend: `[ ]` todo · `[~]` in progress · `[x]` done ·
`[!]` blocked · `[-]` not applicable (say why)

## Next action
> **S2** — exact-head capture set (en/ar × light/dark, tall and small)
> from the PR #247 head carrying the manifest entries, opened and
> checked image by image, plus device evidence for R1 (language tap
> persists across relaunch) and R2 (Units row and session toggle agree
> both ways), before any review ask.

## Status board
| Phase | Title | Tasks | Gate | Status |
|---|---|---|---|---|
| 1 | Rebuild on `dev`, class layer, evidence, review | 4 | captures + non-author approval at exact head | in progress |

## Tasks
### Phase 1 — Settings screen (#246)
| ID | Task | Done when | Status |
|---|---|---|---|
| S1 | Rebuild `feat/settings-screen` on current `dev` under the class layer, no `src/ui` edits | head pushed, mergeable, unit/typecheck/lint green at that head | [x] `26ec0cd` |
| S2 | Capture evidence | settings + 3 sub-screens in the manifest; artefact captures en/ar × light/dark opened and checked | [~] manifest entries added; artefact owed |
| S3 | R1/R2 device evidence | language tap → Arabic, persisted, relaunched; units both ways on the same key, shown | [ ] |
| S4 | Review and merge | non-author approval naming the exact head; reviewer merges; #246 closed with per-criterion evidence | [ ] |

## Blocked / owner decisions
| Item | Owner | Need | Proposed default | Meanwhile |
|---|---|---|---|---|
| Four glyphs in `ui/kit/icon.tsx` | avuny-agent-033 | interface change in the UI layer | add the four names to the union | interim text glyphs (⚙ / ‹ › / ✓) |
| Arabic copy read | Khaled | owner read of fleet-translated strings | ship as translated, fix on his word | named in the PR body |

## Decision log
| ID | Decision (default applied) | Status | Owner response · date |
|---|---|---|---|
| D1 | No About row while the version is `0.0.0` | applied | owner call, recorded on #247 |
| D2 | Merge `dev` into the branch, never force-push a reviewed branch | applied | coordinator handover 7906147983 · 2026-12-21 |

## Deviations
Text glyphs instead of kit icons until D-glyphs lands (see Blocked).
About criterion of #246 deliberately unbuilt (D1).

## Verification log
| Date | Task | Head | Command / run / capture | Result |
|---|---|---|---|---|
| 2026-12-21 | S1 | `26ec0cd` | local `tsc --noEmit`; full mobile suite 112 files / 721 tests; settings + ratchet + theme-parity 32/32; eslint on touched files | pass (pre-push, same tree) |
| 2026-12-21 | S1 | `26ec0cd` | CI check-runs: unit, typecheck, lint, api-generated, change-tier, capture-harness | success; apk/build still running at last read; `approval-at-head` failure is the pre-approval state |
Captures live in [`captures/`](./captures/); the exact-head set is owed
(S2), not yet claimed.
