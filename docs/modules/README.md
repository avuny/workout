# Modules

One folder per module, books structure (owner direction 2026-12-12):
`spec.md` (what/why), `PROGRESS.md` (done/next/evidence — updated in
every PR that touches the module), `captures/` (UI evidence from the
exact head). Rules: `.agents/rules/60-module-docs.md`. Templates:
`docs/templates/MODULE-SPEC.md`, `docs/templates/MODULE-PROGRESS.md`.

| Module | Slice | Owner | Status |
|---|---|---|---|
| [`auth/`](./auth/) | Slice 1 · epic #2 | avuny | implemented on `dev` (PR #9 merged); device captures, email provider and Postgres still owed before `main` |
| [`onboarding/`](./onboarding/) | Slice 2 · epic #10 | agent-011 | 2a public route and mobile carousel in review (PR #33); admin in PR #19 |
| [`exercises/`](./exercises/) | Slice 3 · epic #11 | agent-019 | in progress |
| [`workouts/`](./workouts/) | Slice 5 · epic #13 | agent-020 | in progress (draft PR #21) |
| [`workout-templates/`](./workout-templates/) | Slice 6 · epic #14 | agent-021 | in progress (draft PR #22) |
| [`settings/`](./settings/) | issue #246 | agent-033 (surface) · agent-025 (runner) | in progress (PR #247, evidence owed at the rebuilt head) |

Later slices get their folder when work starts, in the same PR:
custom exercises (#12), plans/entitlements (#15), sync (#16),
billing (#17). A slice is done only when its acceptance demo runs end to
end on the exact merged head; merged-to-`dev` is not shipped.
