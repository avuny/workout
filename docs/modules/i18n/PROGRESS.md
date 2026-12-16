# PROGRESS — String catalogue (i18n)

|               |                                          |
| ------------- | ---------------------------------------- |
| Spec          | [`spec.md`](./spec.md) v1.0 · 2026-12-16 |
| Last updated  | 2026-12-16                               |
| Owner         | avuny-agent-025                          |
| Slice / epic  | issue #131                               |
| Current phase | Phase 1 — catalogue infrastructure       |
| Tasks done    | 1 / 3                                    |
| Gates passed  | 0 / 1                                    |

## Next action

> **T2** — open the PR to `dev` linking #131, then captures en/ar
> light/dark at the exact head before ready for review. Auth screen
> adoption (T3) follows the screen owners landing.

## Status board

| Phase | Title                                 | Tasks | Gate                                | Status      |
| ----- | ------------------------------------- | ----- | ----------------------------------- | ----------- |
| 1     | Catalogue infrastructure + extraction | 3     | unit suite + captures at exact head | in progress |

## Tasks

### Phase 1 — Catalogue infrastructure

| ID  | Task                                                                                              | Done when                                | Status |
| --- | ------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------ |
| T1  | Catalogue in contracts, typed keys, `t()`, fallback, plural/interpolation, tests                  | contracts + mobile targeted suites green | [x]    |
| T2  | PR to `dev` with exact head, section 11 list, CI and captures en/ar light/dark opened and checked | capture legs green at the head           | [~]    |
| T3  | Auth screens adopt catalogue keys after #132/#134/Log In land                                     | no hardcoded auth strings                | [ ]    |

## Blocked / owner decisions

| Item            | Owner               | Need                              | Proposed default                  | Meanwhile          |
| --------------- | ------------------- | --------------------------------- | --------------------------------- | ------------------ |
| Arabic copy     | Khaled / translator | translations for catalogue keys   | English fallback, visible in test | no invented Arabic |
| Arabic typeface | Khaled              | design-system section 10 decision | unchanged                         | not touched        |

## Decision log

| ID  | Decision (default applied)                                         | Status  | Owner response · date                |
| --- | ------------------------------------------------------------------ | ------- | ------------------------------------ |
| D1  | Catalogue in contracts, not the app, per the locales-boundary rule | applied | —                                    |
| D2  | Auth wiring sequenced after screen owners, keys catalogued now     | applied | coordinator split on #18, 2026-12-16 |

## Deviations

None recorded.

## Verification log

| Date       | Task | Head                               | Command / run / capture                                                                                                                                         | Result |
| ---------- | ---- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 2026-12-16 | T1   | branch `feat/131-string-catalogue` | contracts suite 64 passed incl. 8 catalogue tests; mobile targeted suites (onboarding, tabs guard, locale, app-shell) green; mobile + contracts typecheck green | pass   |

Captures live in [`captures/`](./captures/); link the set and label its
source (device / emulator / web-export) honestly.
