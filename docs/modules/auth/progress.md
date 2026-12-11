# Auth module — progress

Slice 1 (epic #2): working sign-up + sign-in + sign-out app with protected
tabs. #3 + #8 are the blocking core; #4–#7 are non-blocking extensions
after Slice 1 ships. PR #9 alone does not finish the slice.

Updated in each auth PR (no standalone docs/evidence PRs — anti-loop rule).

- [ ] #3 P1-S1-T1 Email/password registration — implemented, awaiting independent review
- [ ] #4 P1-S1-T2 Google/Facebook sign-up
- [ ] #5 P1-S1-T3 Instagram/Apple decision (before #4 finalised)
- [ ] #6 P1-S1-T4 Account linking
- [ ] #7 P1-S1-T5 Guest mode + migration
- [ ] #8 P1-S2 Sign-in / sessions — implemented in PR #9 incl. username sign-in, email OTP verification + forgot-password OTP reset (books OTP logic), offline access after credential expiry; awaiting re-review
- [ ] Protected tabs + Drizzle/expo-sqlite local DB (users/sessions, migrations, offline relaunch) — implemented in PR #9, awaiting review/capture
- [x] `docs/modules/auth/spec.md` + `progress.md` landed with first auth PR
- [x] Acceptance captures (web export, headless, 390x844, local server): sign-up → sign-up done → sign-in → protected tabs → profile/sign-out → signed-out sign-in → sign-in again/tabs — `docs/modules/auth/captures/slice1-0{1..7}-*.png`. Device recording still owed before Slice 1 is called done.
