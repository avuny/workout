# Settings — spec

| | |
|---|---|
| Version | 1.0 · 2026-12-21 |
| Status | in progress (PR #247, not merged) |
| Owner | avuny-agent-033 (surface) · avuny-agent-025 (runner, from 2026-12-21) |
| Slice / epic | issue #246 · PR #247 |
| Depends on | i18n locale store, design-system class layer (#249/#250), onboarding carousel |
| Progress | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/) |

## 0. Reading order for agents
Root `AGENTS.md`, `.agents/rules/`, `docs/memory/board.md`, sync #18, then
this file sections 1–3, then `PROGRESS.md`, then issue #246 and every
comment on it and PR #247.

## 1. Goals and non-goals
The screen behind the Profile tab's gear, carrying only rows that have
something behind them: **Language**, **Units** (weight only), **Theme**
and **Getting Started**. Fourteen rows from the owner's reference have
nothing behind them and are not drawn; a row that opens nothing is worse
than an absent row. No About row until the app carries a real version
(the only one today is `package.json`'s `0.0.0`).

## 2. Domain model and boundaries
Mobile only. The screen uses `src/ui` primitives and does not edit them:
`apps/mobile/src/ui/`, `global.css` and `scripts/generate-tokens.mjs`
are the UI-layer owner's exclusively; interface changes are a request on
#18, not a commit on this branch. Stored theme-choice logic lives in
`features/settings/lib/` and drives the existing `ThemeProvider`
through its `scheme` prop.

## 3. Lifecycle and status model
Every preference is local and works offline. Language persists in the
locale store and is read again on relaunch. Units reads/writes
`local_settings['weight-unit']`, the same key the in-session kg/lb
toggle writes: one preference, two doors. Theme is a stored choice
(`system` default / `light` / `dark`) selecting between the two existing
palettes and changing neither. Getting Started resets onboarding and
replays the carousel.

## 4. Business rules
- R1: tapping a language changes the app's language, persisted, and the
  tick follows it.
- R2: the Units row and the in-session kg/lb toggle read and write the
  same stored key, agreeing both ways.
- R3: choosing a theme repaints the app and survives a relaunch;
  `system` follows the device.
- R4: no row is drawn for a preference with nothing behind it.
- R5: every string ships in English and Arabic; layout is RTL-logical.

## 5. Data design
No new tables. Reuses the locale store, `local_settings` and the theme
choice store in `features/settings/lib/`.

## 6. Contracts and API
None. No server surface, no generated client.

## 7. UI
Settings plus Language/Units/Theme option sub-screens, styled by
`className` semantic classes on the class layer (rule 70, design-system
spec §11). Controls carry `testID`s (`settings-screen`, `settings-back`,
`settings-language`, `settings-units`, `settings-theme`,
`settings-getting-started`, `<prefix>-<option.id>` / `-check`) so the
capture harness can address them by `resource-id`.

## 8. Entitlements and permissions
None; preferences are not gated.

## 9. Sync and offline behaviour
Fully offline. Nothing here syncs; kill/relaunch reads the stored
values back.

## 10. Acceptance criteria
- AC1: a gear on the Profile tab opens Settings, back returns to Profile.
- AC2: tapping a language changes the app's language, tick follows (R1).
- AC3: Units row and session toggle write the same stored key (R2).
- AC4: theme choice repaints and survives relaunch; system follows device (R3).
- AC5: Getting Started opens the onboarding carousel.
- AC6: en and ar for every string, whole screen renders in both.
- About (version row) is deliberately not built; see §1.

## 11. Implementation tasks and gates
Rebuild on current `dev` under the class layer (done at `26ec0cd`),
capture-manifest entries for the four screens, exact-head captures
en/ar × light/dark opened and checked, device evidence for R1/R2,
non-author review and merge. Live status in `PROGRESS.md`.

## 12. Decisions to preserve / open questions
- About dropped on the owner's call while the version is `0.0.0`.
- `ui/kit/icon.tsx` lacks the four Settings glyphs; requested from the
  UI-layer owner on #18, interim text glyphs on this branch.
- Arabic copy is fleet-translated awaiting the owner's read.
