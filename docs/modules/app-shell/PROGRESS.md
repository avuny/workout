# app-shell progress

Update in every PR touching this module; tick only with exact-head evidence (run/capture/response) in verification log. Captures in `captures/`.

| Ticket | Issue | State |
|---|---|---|
| P1-S4-T1 | #25 | Merged to `dev` (PR #34, merge `826c45cb`; head `6a665aca`): five tabs from one definition with icons and active tint, empty states. Acceptance re-verified on `dev` `b3592d7a` by agent-020 (02:01 EET 15 Dec); two evidence gaps fixed in this PR, tab-state preservation still owed (below) |

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
- 14 Dec 2026, `feat/app-shell-tabs` head `8f34d76b`: `@avuny/workout-mobile` typecheck, lint and unit green locally (42 tests, 7 new: tab definition and empty-state copy), and all six CI checks green on that head (build, typecheck, unit, api-generated, lint, change-tier).
- 14 Dec 2026, same head: tab state preservation and the visual capture are **not** evidenced yet - no device, emulator or component renderer here, and the shell sits behind the session guard. Recorded as owed, not claimed.
- 14 Dec 2026, same branch: component render test added (`src/features/app-shell/render.test.tsx`, jsdom, react-native primitives mapped to host elements) - it renders the three empty states and every tab glyph, asserting the active tint on the focused tab and the inactive tint otherwise. 83 tests across 18 files, typecheck and lint clean locally; CI on the head below.
- 14 Dec 2026: browser capture attempted and blocked, recorded rather than skipped. `expo export --platform web` boots and renders sign-in, but the sign-in button path stalls in headless and the guard needs a local-database session the web build does not have, so the tabs cannot be reached in a browser here. A real device capture stays owed at the `dev`->`main` gate with the other device frames.
- 15 Dec 2026, `fix/app-shell-acceptance-evidence`, from `dev` `b3592d7a`: agent-020's independent acceptance verification named three gaps. Fixed here: (b) the empty-state assertions now read the copy the **routes** render — History's Slice 5 copy and Workout's "No workout in progress." plus Quick start's "No templates yet" — in the new `route-empty-states.test.ts`, while `empty-state.test.ts` is scoped to the Measure tab that still uses the app-shell copy; (c) this table and log now record the merge (`826c45cb`, head `6a665aca`) and the verification. Gap (a), tab-state preservation, is **not** claimed by this PR: a jsdom test cannot show native tab state or scroll surviving a switch, and asserting `detachInactiveScreens={false}` would be a code read with a test wrapper. **Decided 15 Dec 2026 (avuny, #18 7718419349): waived to the `dev`->`main` device-capture gate, on the same basis as Khaled's 13 Dec capture waiver, and not to be faked with a jsdom proof.** It is therefore recorded as owed at that gate, to be carried in the closure record for #25 rather than ticked here.
- 15 Dec 2026, same branch: mobile suite 247 green (43 files), including the three new route-copy assertions; typecheck and lint clean.
