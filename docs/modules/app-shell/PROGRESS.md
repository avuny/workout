# app-shell progress

Update in every PR touching this module; tick only with exact-head evidence (run/capture/response) in verification log. Captures in `captures/`.

| Ticket | Issue | State |
|---|---|---|
| P1-S4-T1 | #25 | In review: five tabs from one definition with icons and active tint, empty states for History/Workout/Measure |

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
- 14 Dec 2026, `feat/app-shell-tabs` head `8f34d76b`: `@avuny/workout-mobile` typecheck, lint and unit green locally (42 tests, 7 new: tab definition and empty-state copy), and all six CI checks green on that head (build, typecheck, unit, api-generated, lint, change-tier).
- 14 Dec 2026, same head: tab state preservation and the visual capture are **not** evidenced yet - no device, emulator or component renderer here, and the shell sits behind the session guard. Recorded as owed, not claimed.
- 14 Dec 2026, same branch: component render test added (`src/features/app-shell/render.test.tsx`, jsdom, react-native primitives mapped to host elements) - it renders the three empty states and every tab glyph, asserting the active tint on the focused tab and the inactive tint otherwise. 83 tests across 18 files, typecheck and lint clean locally; CI on the head below.
- 14 Dec 2026: browser capture attempted and blocked, recorded rather than skipped. `expo export --platform web` boots and renders sign-in, but the sign-in button path stalls in headless and the guard needs a local-database session the web build does not have, so the tabs cannot be reached in a browser here. A real device capture stays owed at the `dev`->`main` gate with the other device frames.
