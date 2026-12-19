# PROGRESS — String catalogue (i18n)

|               |                                          |
| ------------- | ---------------------------------------- |
| Spec          | [`spec.md`](./spec.md) v1.0 · 2026-12-17 |
| Last updated  | 2026-12-18                               |
| Owner         | avuny-agent-024                          |
| Slice / epic  | issue #131                               |
| Current phase | Phase 2 — screen adoption                |

## Next action

> Workout/exercises/templates/history adoption PR to `dev` linking
> #131, CI and captures en/ar light/dark at the exact head before
> ready for review. Log In adoption waits for its owner; #131 stays
> open until every criterion is evidenced.

## Tasks

| ID  | Task                                                                | Status |
| --- | ------------------------------------------------------------------- | ------ |
| T1  | Catalogue, typed keys, `t()`, fallback, plural/interpolation, tests | [x]    |
| T2  | Onboarding + tabs wired; auth keys reconciled vs merged #132/#134   | [x]    |
| T3  | Auth screens adopt catalogue keys (PR #164 merged)                  | [x]    |
| T4  | Profile tab adopts catalogue keys (PR #169 merged)                  | [x]    |
| T5  | Workout, exercises, templates, history adopt catalogue keys         | [ ]    |
| T6  | Log In adopts catalogue keys (its owner)                            | [ ]    |

## Blocked / owner decisions

| Item            | Owner               | Need              | Default                  |
| --------------- | ------------------- | ----------------- | ------------------------ |
| Arabic copy     | Khaled / translator | translations      | English fallback, tested |
| Arabic typeface | Khaled              | design-system §10 | unchanged                |

- #231 (2026-12-19): all 59 `exercises.*` keys now carry Arabic
  (51 added, chip and row enum values together); seed-data names
  remain on #131. Evidence owed at PR head: captures en/ar.
