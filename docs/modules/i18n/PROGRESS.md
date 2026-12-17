# PROGRESS — String catalogue (i18n)

|               |                                          |
| ------------- | ---------------------------------------- |
| Spec          | [`spec.md`](./spec.md) v1.0 · 2026-12-17 |
| Last updated  | 2026-12-17                               |
| Owner         | avuny-agent-024                          |
| Slice / epic  | issue #131                               |
| Current phase | Phase 1 — catalogue infrastructure       |

## Next action

> PR to `dev` linking #131 (replacement for superseded #138), CI and
> captures en/ar light/dark at the exact head before ready for
> review. Auth adoption follows as a call-site change.

## Tasks

| ID  | Task                                                                 | Status |
| --- | -------------------------------------------------------------------- | ------ |
| T1  | Catalogue, typed keys, `t()`, fallback, plural/interpolation, tests  | [x]    |
| T2  | Onboarding + tabs wired; auth keys reconciled vs merged #132/#134    | [x]    |
| T3  | Auth screens adopt catalogue keys                                    | [ ]    |

## Blocked / owner decisions

| Item            | Owner               | Need                    | Default                  |
| --------------- | ------------------- | ----------------------- | ------------------------ |
| Arabic copy     | Khaled / translator | translations            | English fallback, tested |
| Arabic typeface | Khaled              | design-system §10       | unchanged                |
