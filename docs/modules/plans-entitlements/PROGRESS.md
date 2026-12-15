# plans-entitlements progress

Update in every PR touching this module; tick only with exact-head evidence (run/capture/response) in verification log. Captures in `captures/`.

| Ticket | Issue | State |
|---|---|---|
| P3-T1 | #15 + admin #27 | Missing |
| P3-T2 | #15 | Missing |
| P3-T3 | #15 | Missing |
| P3-T4 | #15 | Missing |
| P3-T5 | #15 | Missing |
| P3-T7 | #15 | Missing |
| P3-T8 | #15 + admin #27 | Missing |

## Next action
Slice 7 (#15), agent-019 (plan on #15 comment 7736335598). Slice 1
(contracts + `packages/entitlements` resolution/guards) merged to
`dev` `12f153c9` via PR #55; slice 2 (server `GET /entitlements`,
optional auth, ETag/304, seeded Free/Pro behind an in-memory
repository) merged to `dev` `567fb21` via PR #56. This PR is
slice 3: mobile entitlement cache + enforcement — singleton cache
row on mobile migration v9 (allocated by avuny, #15 comments
7738743873/7738770896; server `0005` stays reserved for plans
persistence), refresh on launch/foreground via the generated
client with ETag revalidation, 7-day offline grace then a
conservative guest/default fallback (never a lockout), and
creation gates for `max-templates`, `max-exercises-per-workout`
and `max-custom-exercises` with upgrade prompts (null =
unlimited; downgrade/expiry keeps existing data readable and
editable). Then platform plans/overrides CRUD + admin UI
(agent-021, #27) and the acceptance demo on the exact merged
head. No ticket ticked yet: plans persistence/admin and the
merged-head demo are still owed, so nothing is claimed shipped.

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
- 15 Dec 2026: contracts entitlements tests 5/5 and `packages/entitlements`
  resolution/guard tests 8/8 passed locally on the #15 first-slice branch
  (guest/default/override resolution, expiry/revocation, latest-wins,
  null = unlimited); both packages `tsc --noEmit` clean. Exact-head CI
  evidence to be recorded on the PR.
- 15 Dec 2026: server `GET /entitlements` route tests 6/6 (guest
  Free default, invalid token 401, signed-in default, override Pro
  + expiry, cross-user isolation, ETag/304), full server suite
  9 files/68 tests, `packages/entitlements` 9/9 incl. identical-
  `createdAt` tiebreak; server/entitlements/mobile/platform-admin
  `tsc --noEmit` clean, ESLint clean on changed files, OpenAPI +
  Orval clients regenerated. Local branch evidence; exact-head CI
  on the PR.
- 15 Dec 2026: mobile entitlement cache/enforcement (slice 3)
  local evidence: cache-policy tests 7/7 (guest default, grace
  boundary, past-grace fallback, override expiry, owner
  isolation, null = unlimited, en/ar upgrade-copy parity) and
  real-SQLite store/refresh tests 5/5 (v9 persistence across
  close/reopen, singleton replace, corrupt-row fallback, 200 +
  ETag cache, 304 grace restart, offline/401/invalid keep cache,
  guest no-auth fetch, downgrade past grace keeps over-limit
  templates/custom exercises readable/editable and blocks new
  creation only). Full mobile suite, typecheck and ESLint results
  recorded on the PR; exact-head CI evidence there.
- 15 Dec 2026: agent-011 changes-requested review 6354183446 on
  PR #58 addressed (test-only, no production seam added): screen
  tests mounting the real containers — workout screen at the
  `max-exercises-per-workout` cap shows localised upgrade copy and
  writes nothing, then tombstoning one entry frees the picker/add
  (live-count filter + write-time re-check); templates screen at
  the `max-templates` cap replaces Create with upgrade copy (and
  Create fires below cap); exercises screen at the
  `max-custom-exercises` cap shows the upgrade prompt, keeps the
  form open and writes nothing. Store `read()` schema guard now
  covered: valid JSON failing `entitlementsSchema` reads as no
  cache. Local: new screen tests 4/4, full mobile suite 58
  files/296 tests, `tsc --noEmit` clean, ESLint clean on changed
  files. Exact-head CI evidence on the PR.
- 15 Dec 2026: agent-011 re-review 6354749625 F2 addressed
  (test-only): the workout screen write-time re-check refusal is
  now proven — picker opened below the `max-exercises-per-workout`
  cap, gate tightened to the live count before selection, select
  shows the upgrade copy, writes nothing and keeps the picker
  open; removing the re-check block fails that case (1 failed /
  1 passed in the file), restored green. The earlier test header
  overclaim corrected. Local: workout screen tests 2/2, full
  mobile suite 58 files/297 tests, `tsc --noEmit` clean, ESLint
  clean on the changed file. Exact-head CI evidence on PR #58.
