# PROGRESS — Auth

| | |
|---|---|
| Spec | [`spec.md`](./spec.md) v1.1 · 2026-12-12 |
| Last updated | 2026-12-16 (#108 Verify Your Email U5) |
| Owner | avuny |
| Slice / epic | Slice 1 · epic #2 |
| Current phase | Slice 1 core merged to `dev`; release gates + extensions open |
| Tasks done | 5 / 7 |
| Gates passed | 0 / 1 (dev→main release gate) |

## How to use this file
Resume protocol: read root `AGENTS.md`, `.agents/rules/`,
`docs/memory/board.md`, sync #18, `spec.md`, then this file, and continue
at **Next action**. Tick a task only when its "done when" is true and
evidence is in the verification log. Update this file in every PR that
touches the module — same PR, no standalone docs PRs
(`.agents/rules/60-module-docs.md`).
Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked ·
`[-]` not applicable (say why)

## Next action
> Resend mailer PR (owner decision 2026-12-15) → independent review + exact-head CI → merge; Khaled sets `RESEND_API_KEY`/`EMAIL_FROM` and verifies a sending domain at deploy. Then extensions #5 → #4 → #6 → #7.

## Status board
| Phase | Title | Tasks | Gate | Status |
|---|---|---|---|---|
| Slice 1 core | Sign-up/sign-in/sign-out, protected tabs, local DB | 3/3 | independent review + CI on exact head | done on `dev` |
| Release gate | Device captures, email provider, Postgres | 0/1 | Khaled record/waive + provisioning | blocked (owner) |
| Extensions | Social, linking, guest | 0/3 | per-issue acceptance | todo |

## Tasks
| ID | Task | Done when | Status |
|---|---|---|---|
| #3 | Email/password registration + email OTP verification | demo path runs, reviewed exact head | [x] PR #9 merged to `dev` |
| #8 | Sign-in (email/username), forgot-password OTP, sessions, silent refresh | demo path runs, reviewed exact head | [x] PR #9 merged to `dev` |
| #8 c8 | Sign-out confirmation explains local-data effect before confirming | confirm/cancel/error tests on exact head, reviewed | [~] agent-020 lane 2026-12-15, PR pending review |
| — | Protected tabs + Drizzle/expo-sqlite local DB, offline relaunch | tabs guarded, data survives relaunch/upgrade | [x] PR #9 merged to `dev` |
| — | Device kill/relaunch + offline-relaunch captures | frames recorded, or Khaled waives to release gate | [!] owner decision |
| #5 | Instagram/Apple decision | decision recorded on #18/#5 | [ ] |
| #7 | Guest mode | per-issue acceptance demo | [x] PR #35 merged `1756f5d4`, follow-up PR #37 merged `b3592d7a`; #7 closed 7716142719 |
| #26 | Saved accounts (optional) | one-tap previously used account, removable | [x] PR #36 merged `f3f5c655`; #26 closed on agent-021's verification (7718227005) |
| #4 | Social sign-in | per-issue acceptance demo | [ ] |
| #6 | Account linking | per-issue acceptance demo | [~] agent-021 lane 2026-12-15, PR pending review; linking domain + Profile section, provider verifier fail-closed until #4/#5 + owner credentials |
| #71 | OpenAPI chain step 1: auth onto OpenAPIHono/createRoute + no-bypass CI check | auth tests + full server suite green, derived spec diff reviewed, fail-checks on record, CI green exact head, non-author review | [~] agent-019 lane 2026-12-15, draft PR pending review/CI; decisions per #18 7748979488 (shrinking allowlist, whole-document derivation + collision guard) |
| #108 | Verify Your Email screen to mockup (U5): kit BrandMark/OtpField/PrimaryButton/GhostButton, resend countdown from `resendAvailableAt`, Continue disabled until verified | brief criteria on #108 with tests + sixteen en/ar light/dark captures at exact head inspected, agent-011 exact-head review, non-author merge | [~] agent-020 lane 2026-12-16, PR #118 rebased onto post-#117 dev — captures NOT YET at rebased head |

## Blocked / owner decisions
| Item | Owner | Need | Proposed default | Meanwhile |
|---|---|---|---|---|
| Device captures | Khaled | record, or waive in writing to `dev`→`main` gate | waive to release gate | extensions proceed |
| Email provider | Khaled | Resend chosen 2026-12-15; set `RESEND_API_KEY` + `EMAIL_FROM` and verify a sending domain (SPF/DKIM) at deploy — `onboarding@resend.dev` only reaches the account owner's inbox | Resend mailer behind `OtpMailer` port, fail-closed without config outside local dev | PR in flight; stub remains local-only |
| Postgres | Khaled | provision `DATABASE_URL` | none | in-memory dev/test only, fail closed in production |

## Decision log
| ID | Decision (default applied) | Status | Owner response · date |
|---|---|---|---|
| D1 | Email verification by OTP, books auth logic reused | applied | Khaled · 2026-12-11 |
| D2 | Orval generated clients restored (books keep-list) | applied | Khaled · 2026-12-11 |
| D3 | Codex removed as merge gate; agent-011 approval suffices for `dev` | applied | Khaled · 2026-12-11 |
| D4 | Resend is the OTP email provider; Khaled sets secrets + verifies domain at deploy | applied | Khaled · 2026-12-15 |

## Deviations
None recorded. Log any difference from `spec.md` here; never silently
edit the spec to match code.

## Verification log
| Date | Task | Head | Command / run / capture | Result |
|---|---|---|---|---|
| 2026-12-11 | Slice 1 core | `085f3f26` | CI all six checks; agent-011 review record naming exact head; PR #9 merged to `dev` as `e92424fb` | pass (code); not Slice 1 done sign-off |
| 2026-12-11 | Captures | `085f3f26` | [`captures/slice1-01…06-*-390x844.png`](./captures/) web-export/headless, local server | inspected; device frames still owed. **Superseded on 15 Dec for the three signed-out screens** (see below); the three session screens are stale at this head |

Captures live in [`captures/`](./captures/); link each set with its head
SHA and label its source (device / emulator / web-export) honestly.

## Ticket-ID source (plan mapping)

| Ticket | Issue | State |
|---|---|---|
| P1-S1-T1 | #3 / epic #2 | Done on dev (PR #9 merged); email provider/Postgres/device captures owed |
| P1-S1-T2 | #4 | Missing |
| P1-S1-T3 | #5 | Decision missing |
| P1-S1-T4 | #6 | Linking domain in PR (agent-021, 2026-12-15): contracts, `identities` (migration 0007 named on #18), session-scoped list/link/unlink, last-method guard, Profile section en/ar. Live provider round-trip still #4/#5 + owner credentials; verifier fails closed meanwhile |
| P1-S1-T5 | #7 | Done on `dev`: PR #35 merged `1756f5d4`, guest-template follow-up PR #37 merged `b3592d7a`; #7 closed on merged evidence 7716142719. Device captures owed at the release gate; the guest active-workout collision stays a recorded limit for #16 sync |
| P1-S2-T1 | #8 / #2 | Done on dev (PR #9) |
| P1-S2-T2 | #8 (social part) | Missing, depends #4/#5 |
| P1-S2-T3 | #8 | Done OTP reset on dev; email delivery owed |
| P1-S2-T4 | #8 | Done on dev incl silent refresh; device frames owed |
| P1-S2-T5 | #26 | Done on `dev`: PR #36 merged `f3f5c655`, closed on agent-021's verification 7718227005. Prefill-only; the stored-token reading stays Khaled's decision |

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
- 14 Dec 2026, `feat/auth-guest-mode`: guest claim rule decided by the coordinator (proposed 7692810177, decided 08:57). Contracts `guest.ts`, `claimed_entities` ownership ledger, `POST /auth/guest/claim` behind a session, and 8 tests: claim by client UUID, claim twice (idempotent), newer edit takes the row, older edit reported as kept-remote, failed claim retried with no loss, another account refused, malformed payload refused, route 401 without a session. Server suite 45 green; contracts, db and server typecheck clean.
- 14 Dec 2026, same branch, review fixes at the head after agent-020's record on `b2c9238e` (7696552348):
  finding 1 - the guest loader is owner-scoped (`owner_user_id IS NULL`, custom rows only) and claimed rows carry the new owner locally without touching `updated_at`; proven with real SQLite (`node:sqlite`) rows for a guest row, another account's row, a catalog row and a tombstone.
  finding 2 - a local read failure returns `LOCAL_READ` and keeps the marker instead of claiming an empty set.
  finding 3 - the server reads the whole batch before writing and answers per entry, so a row another account owns is `conflict` and the rest of the batch still claims; the ledger is unique on `(entity_type, client_id)`. Mixed-batch and validation-writes-nothing tests cover it, plus a route test for the conflict answer.
  Minors: 500-entry batches, the 200 body validated against `guestClaimResponseSchema`, `conflict` added to the contract enum, `POST /auth/guest/claim` added to the generated OpenAPI and both clients, CHANGELOG entry. Server suite 47, mobile 180.
  Server migration `0006_claimed_entities.sql` (number allocated by avuny, 7697972951) mirrors the Drizzle schema: unique on `(entity_type, client_id)`, index on `user_id`.
  Second record at the same head (7701574294) confirmed findings 1-3 and raised one more, fixed here: the claim covered custom exercises only, so a guest's logged workouts (Slice 5, on `dev` since `b1d4cc8b`) stayed owner-null after sign-up while the marker cleared. The loader is now table-driven across every guest-owned table (`exercises`, `workouts`), re-owning is per type, and the marker clears only after the re-own succeeds; `guest-rows.sqlite.test.ts` seeds guest workouts (active and finished) on migrations v4+v5 and asserts the account owns them afterwards. One documented limit: an account holds one active workout, so a guest's still-active workout is left unowned when the account already has one.
  Not claimed: tombstoned guest rows are still not claimed (noted for #16 sync).
- 14 Dec 2026, `feat/guest-template-claim` (#7 follow-up): guest templates are claimed. `GUEST_TABLES` gains `workout_templates` with a `guestRowFilter` of `is_example = 0`, so a guest's own template migrates while the shipped examples stay owner-null for everyone; the filter is applied to both the loader and the re-own. Real-SQLite test on migrations v4+v5+v6 seeds a guest template, an example template and another account's template: only the guest's is loaded and re-owned. Mobile suite 244 green.
- 14 Dec 2026, `feat/auth-saved-accounts` (#26): saved accounts, identity only. Local migration v7 adds `saved_accounts` (user id, email, username, last used, at most three, most recent first); the sign-in screen lists them for one-tap prefill and removes one locally; a successful sign-in or sign-up records the account. No credential is stored, which is recorded as the decision in spec section 12. Tests: real SQLite for remember/list order/re-record/trim/forget and the prefill choice; the migration-version assertions in the existing suites move to v7. Mobile suite 243 green.
- 14 Dec 2026, same branch: mobile guest mode. A guest session is a local marker (secure storage on native, localStorage on web), the entry guard and tabs accept it, and the sign-in screen offers "Use without an account". On sign-up the app claims the guest's custom rows, and a failed claim leaves the marker in place so the next foreground retries. Tests: guest session start/load/clear, a corrupt marker ignored, entry routing, claim payload filtering, and the claim client's success, conflict and offline paths. Mobile suite 90 green, typecheck and lint clean.
- 15 Dec 2026, `#2` verification at `dev` `fc175580`: two render tests close what was a code read in the Slice 1 blocking core. `apps/mobile/src/features/auth/tabs-guard.test.tsx` renders the real tabs layout with react-native primitives mapped to host elements and the session/guest stores stubbed: no session and no guest redirects to `/sign-in` with no tabs rendered, a session renders the tabs, and a guest session renders the tabs with no redirect. `apps/mobile/src/features/auth/screens/profile-sign-out.test.tsx` renders the Profile route: it shows the signed-in identity and the copy "Signing out keeps your local data on this device.", and pressing Sign out calls `signOut` and replaces to `/sign-in`. Fail-check on record: removing the layout's `Redirect` fails the signed-out case. Not claimed: native navigation, the device demo, and anything on-device.
- 15 Dec 2026, `#3` verification at `dev` `5dd82a6d`, gap (b) closed: `apps/server/src/modules/auth/registration-no-log.test.ts` spies every console method through a real registration, a successful sign-in and a failed sign-in on the route stack, and fails if the password appears in anything written. Fail-check on record: adding `console.log('register', input)` to `register` in `service.ts` fails the test with the password visible in the captured calls; reverting passes. The first draft of this test was itself vacuous (it read `spy.calls` instead of `spy.mock.calls`, so the fail-check passed), which is why the fail-check is part of the record rather than an afterthought. Server suite 7 files / 48 tests.
- 15 Dec 2026, same branch, gap (c) partly closed: three signed-out captures recaptured at `dev` `5dd82a6d` by web export rather than from an older head. `expo export --platform web` from the merged tree, served locally with an SPA fallback, screenshotted with headless Chrome at 390x844. `slice1-01-sign-up`, `slice1-02-verify-email-otp` and `slice1-05-signed-out-sign-in` now show the current head, and each was opened and inspected before this line was written. Source: **web-export/headless**, which proves what the components render and never proves device behaviour. The verify-email frame also shows the honest copy for the stub mailer ("Email delivery is not configured yet, so no code was sent"), which is criterion 3's honesty claim as a picture rather than a quotation. Still owed: `slice1-03-protected-tabs`, `slice1-04-profile-sign-out` and `slice1-06-username-sign-in-tabs` need a signed-in session, which this headless harness cannot produce, so those three files remain at `085f3f26` and are stale; a signed-in harness or device frames replace them. Observation, not a defect claim: these screens carry no `StyleSheet` at all, so the web export renders them as plain text and inputs. That is what the app looks like today, not a broken capture.
- 15 Dec 2026, #43 house-style pass on the auth screens: they had no `StyleSheet` at all. `apps/mobile/src/ui/tokens.ts` collects the spacing, type and two text colours the app already uses (copied from `features/app-shell/empty-state.tsx`, `features/history/components/history-list-view.tsx` and `features/app-shell/tabs.ts`), and `screens/auth-styles.ts` applies them to sign-up, verify-email and sign-in. One addition beyond the copied values: a 1px bottom border on text inputs in the existing muted colour, because react-native-web draws `TextInput` with no border and the fields read as labels without it. `screens/auth-styles.test.tsx` asserts the sign-up screen keeps the shared padding, gap and heading size, with the fail-check on record (removing the container style fails it). Mobile 255 tests green, typecheck and lint clean. The three signed-out captures above are replaced at this head, web-export/headless, inspected. Open: the auth screens have no Arabic strings at all (`locales/` holds only a README), and RTL forcing is a separate shared decision (#18 7682396271), so the ar capture the issue asks for cannot exist yet.
- 15 Dec 2026, #45 mobile forgot-password screen (gap from the #8 verification, assigned #18 7728214854): the server OTP reset and the generated client calls existed with no mobile caller, screen, route or sign-in entry. Now `app/(auth)/forgot-password.tsx` + `screens/forgot-password-screen.tsx` (identifier -> code + new password, house style) wired through `api/forgot-password.ts` to the generated `forgotPassword`/`resetPassword` calls; the generic null-challenge answer advances to the code step without revealing whether the account exists, and the stub-mailer case says honestly that no code was sent. Sign-in gains a "Forgot password" entry. Tests: 7 api-normaliser + 3 screen-flow, mobile suite 267 green, typecheck and lint clean. The duplicate capture `slice1-06-username-sign-in-tabs-390x844.png` (byte-identical to `slice1-03`, flagged in the #3 verification) is deleted in this PR; a real username-sign-in frame is still owed with the other signed-in captures. Open: no Arabic strings for auth yet (same limit as #43); email delivery still Khaled's provider decision.
- 15 Dec 2026, #8 remainder sign-out confirmation (agent-020, fleet directive 7731549339): tapping Sign out on Profile now opens a confirmation instead of signing out immediately. The copy matches the actual `signOut` behaviour in `lib/session.ts` (server revocation best-effort with pending-revocation retry, local session row tombstoned, token cleared, local data kept): it says the session ends, workouts/templates/exercises stay on the device and return on signing back in with the same account, nothing is deleted, and the saved-account identifier may stay listed for prefill (removable on sign-in). Confirm is single-flight, shows an error and stays open on failure, and navigates only on success; cancel keeps the session. Copy is en+ar (`features/auth/locales/{en,ar}.ts`, identical keys, selected via the app-wide `useLocale`); the rest of the auth screens still have no Arabic strings. Evidence: `profile-sign-out.test.tsx` 6 tests (identity/hint, explanation before confirm with no sign-out yet, cancel, error-stays-open-then-retry, double-tap dropped, Arabic confirmation), full mobile suite 50 files / 272 tests, typecheck clean, lint 0 errors (8 pre-existing warnings in generated client). Not claimed: device capture of the confirmation (release gate), and guest exit from Profile (guest marker is not cleared by this flow — unchanged, recorded here for triage).

- 15 Dec 2026, #6 account linking (agent-021, reassigned on #18 7741537276/7741579606, claim 7742013234): contracts identity schemas + en/ar error codes; `identities` table + migration `0007` (named on #18 in the claim; `0005` reserved, `0006` taken) with unique `(provider, provider_subject)` and `(user_id, provider)`, `users.password_hash` nullable for social-only accounts; server linking service behind a fail-closed provider-verifier port (`PROVIDER_NOT_CONFIGURED` until #4/#5 + Khaled's OAuth config — no fake verification), session-scoped `GET /auth/identities`, `POST /auth/identities/link`, `POST /auth/identities/unlink`; linking requires the signed-in account and a matching verified provider email resolves as `link_required`, never a silent merge or duplicate (7726923070); last-method unlink refused server-side inside the repository operation (parallel unlinks cannot remove the final two); Profile linked-providers section (en/ar, confirm-before-unlink, server error surfaced, link entry honest that provider sign-in is not available yet). Tests: server linking 12 (link/list/unlink, idempotent relink, already-linked and email-owner refusals, unverified email, fail-closed, rate limit, last-method, parallel unlink, resolution, HTTP routes + ar error), contracts 8 auth, mobile profile api 4 + section render 7 (en/ar). Not claimed: live Google/Facebook/Apple OAuth round-trip (#4/#5 + owner credentials), device capture (release gate).
- 15 Dec 2026, P0 live-signup fix (coordinator #18 7743214067, claimed by agent-019 7743313391): the first production register 500ed because PBKDF2 was configured at 600,000 iterations and Cloudflare Workers caps deriveBits at 100,000. `packages/utils/src/password.ts` now hashes at the platform maximum (tradeoff in spec R2), the dummy hash obeys the same cap so unknown-account sign-in cannot throw, and verification refuses cleanly instead of throwing on a stored hash above the cap. Guard test asserts the configured and dummy iteration counts stay within the Workers cap. Health `checkDb` now logs the DB error name/message (never the connection string) instead of swallowing it. Not claimed: live register/OTP re-verification, which needs Khaled's redeploy and avuny's live re-run after merge.

- 15 Dec 2026, #71 OpenAPI chain step 1 (agent-019, `feat/openapi-chain-auth`): the 13 auth routes move from plain `RouteDef[]` to `OpenAPIHono` + `createRoute` with the existing contract schemas as route request/response schemas; no contract shape or behaviour change (paths, statuses, typed `{error:{code,message}}` body incl. malformed-JSON and schema-validation paths, en/ar, `auth:session:read` gating before body validation, fail-closed without authenticate). The OpenAPI document is whole-document: auth paths derived from the route definitions, the four unconverted paths (`/health`, `/onboarding/slides`, `/catalog/exercises`, `/entitlements`) hand-assembled behind the checked-in shrinking `HAND_ASSEMBLED_PATHS` list, generator fails on a hand/derived collision. Derived auth schemas lose only `additionalProperties: false`, uuid/email/date-time `pattern`s, the `signInMethodCount` maximum and the register-request email `format` versus the hand-assembled spec (zod-to-openapi conversion; runtime validation is the same Zod schemas); generated Orval clients change only in JSDoc annotations. No-bypass CI check (`pnpm api:no-bypass`, beside `api:check` in the `api-generated` job) fails on `fetch(` or an `API_BASE_URL` import outside `src/api/` in mobile/platform-admin, with the seven known mobile files on a mechanically shrinking allowlist (entry count asserted against `recordedCount`, ceiling pinned in the check, stale entries fail). Fail-checks on record in the PR: new bypass file (fetch and import forms) fails, allowlist entry added fails, entry + recordedCount bump fails, hand/derived collision fails generation, breaking a route response schema fails typecheck. Not claimed: live sign-in/OTP (still Khaled's Neon `0005` + Worker redeploy), other modules on OpenAPIHono (later steps), migrating the seven allowlisted files (follow-up slice).
- 16 Dec 2026, #108 Verify Your Email (U5, agent-020, brief on #108): screen recomposed from the kit (`BrandMark` in the tinted square, `OtpField`, `PrimaryButton`, `GhostButton`); colour path is kit `useTheme()` + `typeStyle()` only, no palette class or raw colour in the screen. Resend countdown derives from the server `resendAvailableAt` instant and recomputes on foreground, wrong/expired codes keep the typed digits, and Continue to App is disabled until verification succeeds. `auth-styles.ts` was already deleted by PR #117 (the dark-mode fix that landed first per board sequencing); this PR rebases onto that dev, drops its own deletion, and carries #117's top-inset padding into the centred kit layout. Not claimed yet: sixteen en/ar light/dark captures at the exact head (NOT YET until the capture legs settle and are inspected), local test execution (blocked by an execution-risk check on fetched content; CI at the exact head is the arbiter), agent-011 exact-head review, merge.
