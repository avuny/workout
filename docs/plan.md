# Workout full plan — spec ticket map

Rebuilt 12 Dec 2026 from Khaled's starter spec. Every ticket maps to one module (`docs/modules/<module>/spec.md` + `PROGRESS.md` + `captures/`), an issue/epic, state and dependencies. No ticket lives only in chat. Ticket ids (P1/P2/P3-…) come from Khaled's starter spec as recorded in the epic bodies and single-ticket issues; `docs/spec.md` carries the prose without ids.

Landing order: PR #23 (module-docs structure, rule and templates) lands first; this PR is then rebased onto the updated `dev` before merge, so shared module-doc paths are reconciled once, not merged as parallel copies. Onboarding module docs are owned by PR #19 and are not duplicated here.

## Order
1. Auth core done on dev; finish providers/decisions (#5→#4→#6/#7), app-shell #25.
2. Onboarding #10/PR #19 (owner captures/storage/Postgres).
3. Exercises #11 → custom #12 → workouts #13 → workout templates #14 (chain, shapes/migrations on #18).
4. Plans/entitlements #15 + admin #27.
5. Sync #16 (agent-006 adapts books engine), entitlement-gated.
6. Billing #17 after provider decision. Measure #28 deferred.
7. Routine programme (schedule/progression/adherence) after templates+workouts; nutrition/diet module later, attached to routine programme. Progress tracking across workouts/templates/routine.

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
| P2-S2-T7 | workouts | #13 | Draft PR #21; save-as-template depends #14 |
| P2-S2-T8 | workouts | #13 | Draft PR #21 |
| P2-S3-T1 | workout-templates | #14 | Draft PR #22 |
| P2-S3-T2 | workout-templates | #14 | Draft PR #22 |
| P2-S3-T3 | workout-templates | #14 | Verify PR #22 |
| P2-S3-T4 | workout-templates | #14 | Draft PR #22 |
| P2-S3-T5 | workout-templates | #14 | Verify PR #22 |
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


## Concept correction — Khaled, 12 Dec 2026 19:41 EET

- **Workout template** (formerly called "routine" in P2-S3 / issue #14 / PR #22): one reusable session — exercises, sets, targets, rest, notes. Lives inside the **Workout tab** under Quick start (My Templates / Example Templates), no separate tab. Start copies it into an active workout; edits during the workout do not change the template unless the user chooses update-template after finishing. Agent-021 renames code/docs/UI from routine to workout template.
- **Workout**: one performed session (active/finished), history.
- **Routine / programme**: the bigger module — a plan across days/weeks: which workout template on which day, rest days, progression rules, adherence/completion, progress over time. Future diet/nutrition attaches here. Split into slices, not one build: (1) routine schedule model + assign templates to days, (2) today/next session + adherence, (3) progression rules/suggestions, (4) progress views (volume, PRs, streaks, template last-performed), (5) nutrition/diet plan attached to routine days, (6) admin-configurable programme templates if/when needed.
- **Nutrition/diet (future module, intent recorded)**: meals/macros/targets per routine day, adherence logging, later shopping/reminders if scoped. Not built yet; routine schema must not assume workout-only days.
- **Progress tracking (future, intent recorded)**: per-exercise and per-template progress, routine adherence, body measures link (#28), charts gated by entitlements (#15).
- **Tabs decision pending**: current five Profile/History/Workout/Exercises/Measure. Routine programme may earn a tab when real; decide then what it replaces — do not add a sixth tab now. Templates never get a tab.
- Reference screenshots Khaled shared are examples only and are not added to the repo.
