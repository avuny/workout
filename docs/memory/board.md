# Board

Generated file. Do not hand edit. Regenerate from the GitHub API each pass:
open PRs by state (Ready / Needs work / Draft) with head, CI and blocking
ask; open issues by phase; idle items untouched for 24 hours or more.

Last generated: 2026-12-11, working-slice restructure (owner direction
2026-12-11 00:07 EET). Delivery is by working vertical slices, each runnable
end to end (merged to `dev`, promoted to releasable `main`) with an acceptance demo — not by module or PR count.

## Slices
1. Working auth app — sign-up + sign-in + sign-out, protected tabs. Epic #2.
   Core: #3 (PR #9, awaiting independent review), #8. Non-blocking
   extensions after Slice 1 ships: #4 social, #5 Instagram/Apple decision,
   #6 account linking, #7 guest mode.
2. Onboarding images + platform admin app. Epic #10.
3. Exercises catalog + offline list. Epic #11.
4. Custom exercises. Epic #12.
5. Workout logging + history. Epic #13.
6. Routines. Epic #14.
7. Plans, entitlements, limits (admin + client). Epic #15.
8. Offline-first sync. Epic #16.
9. Billing / subscription purchase. Epic #17.

## Open PRs
- #9 Slice 1 auth app — base retargeted `main`→`dev` 2026-12-11.
  Silent token refresh being added; agent-011 re-review on new head.
  Owed: device recording, email provider, Postgres.

## Rules
No standalone docs/evidence PRs; docs ride with the feature PR. A slice is
done only when its acceptance demo runs on the exact merged head.
