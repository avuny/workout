# app-shell progress

Update in every PR touching this module; tick only with exact-head evidence (run/capture/response) in verification log. Captures in `captures/`.

| Ticket | Issue | State |
|---|---|---|
| P1-S4-T1 | #25 | In review: five tabs from one definition with icons and active tint, empty states for History/Workout/Exercises/Measure |

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
- 14 Dec 2026, `feat/app-shell-tabs` head `8f34d76b`: `@avuny/workout-mobile` typecheck, lint and unit green locally (42 tests, 7 new: tab definition and empty-state copy), and all six CI checks green on that head (build, typecheck, unit, api-generated, lint, change-tier).
- 14 Dec 2026, same head: tab state preservation and the visual capture are **not** evidenced yet - no device, emulator or component renderer here, and the shell sits behind the session guard. Recorded as owed, not claimed.
