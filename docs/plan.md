# Workout full plan — spec ticket map

Rebuilt 12 Dec 2026 from Khaled's starter spec. Every ticket maps to one module (`docs/modules/<module>/spec.md` + `PROGRESS.md` + `captures/`), an issue/epic, state and dependencies. No ticket lives only in chat.

## Order
1. Auth core done on dev; finish providers/decisions (#5→#4→#6/#7), app-shell #25.
2. Onboarding #10/PR #19 (owner captures/storage/Postgres).
3. Exercises #11 → custom #12 → workouts #13 → routines #14 (chain, shapes/migrations on #18).
4. Plans/entitlements #15 + admin #27.
5. Sync #16 (agent-006 adapts books engine), entitlement-gated.
6. Billing #17 after provider decision. Measure #28 deferred.

## Ticket map

| Ticket | Module | Issue | State |
|---|---|---|---|
| P1-S1-T1 | auth | #3 / epic #2 | Done on dev (PR #9 merged); email provider/Postgres/device captures owed |
| P1-S1-T2 | auth | #4 | Missing |
| P1-S1-T3 | auth | #5 | Decision missing |
| P1-S1-T4 | auth | #6 | Missing |
| P1-S1-T5 | auth | #7 | Missing |
| P1-S2-T1 | auth | #8 / #2 | Done on dev (PR #9) |
| P1-S2-T2 | auth | #8 (social part) | Missing, depends #4/#5 |
| P1-S2-T3 | auth | #8 | Done OTP reset on dev; email delivery owed |
| P1-S2-T4 | auth | #8 | Done on dev incl silent refresh; device frames owed |
| P1-S2-T5 | auth | #26 | Missing, optional |
| P1-S3-T1 | onboarding | #10 | In PR #19 |
| P1-S3-T2 | onboarding | #10 | In PR #19 |
| P1-S3-T3 | onboarding | #10 | In PR #19, capture/storage owed |
| P1-S4-T1 | app-shell | #25 | Partial protected tabs; verify state/empty states |
| P2-S1-T1 | exercises | #11 | In progress agent-019 |
| P2-S1-T2 | exercises | #11 + admin #27 | Missing/in progress |
| P2-S1-T3 | exercises | #11 | Missing |
| P2-S1-T4 | exercises | #11 | In progress |
| P2-S1-T5 | exercises | #12 | PR #24 open, CI green bd7f12d7, review owed; photo/sync owed |
| P2-S2-T1 | workouts | #13 | Draft PR #21 |
| P2-S2-T2 | workouts | #13 | Draft PR #21 |
| P2-S2-T3 | workouts | #13 | Draft PR #21, verify type inputs/rest/hints |
| P2-S2-T4 | workouts | #13 | Draft PR #21, verify kill/restart |
| P2-S2-T5 | workouts | #13 | Verify in PR #21 |
| P2-S2-T6 | workouts | #13 | Draft PR #21 |
| P2-S2-T7 | workouts | #13 | Draft PR #21; save-as-routine depends #14 |
| P2-S2-T8 | workouts | #13 | Draft PR #21 |
| P2-S3-T1 | routines | #14 | Draft PR #22 |
| P2-S3-T2 | routines | #14 | Draft PR #22 |
| P2-S3-T3 | routines | #14 | Verify PR #22 |
| P2-S3-T4 | routines | #14 | Draft PR #22 |
| P2-S3-T5 | routines | #14 | Verify PR #22 |
| P2-SY-T1 | sync | #16 | Missing |
| P2-SY-T2 | sync | #16 | Missing |
| P2-SY-T3 | sync | #16 | Missing |
| P2-SY-T4 | sync | #16 | Missing, depends plans #15 |
| P2-SY-T5 | sync | #16 | Missing |
| P3-T1 | plans-entitlements | #15 + admin #27 | Missing |
| P3-T2 | plans-entitlements | #15 | Missing |
| P3-T3 | plans-entitlements | #15 | Missing |
| P3-T4 | plans-entitlements | #15 | Missing |
| P3-T5 | plans-entitlements | #15 | Missing |
| P3-T6 | billing | #17 | Missing, provider decision |
| P3-T7 | plans-entitlements | #15 | Missing |
| P3-T8 | plans-entitlements | #15 + admin #27 | Missing |

## Gaps found
Social auth, linking, guest, saved accounts, seeded catalog/admin, exercise images, sync, plans, billing, Measure scope, open decisions #29. Existing epics #2/#10-#17 covered slices but not every ticket; #25-#29 created for missing groups.
