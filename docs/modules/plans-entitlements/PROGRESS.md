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
Slice 7 (#15), agent-019 (plan on #15 comment 7736335598). Slices 1–3
merged to `dev`: contracts + `packages/entitlements` resolution/guards
(PR #55, `12f153c9`), server `GET /entitlements` (PR #56, `567fb21`),
mobile entitlement cache + enforcement on migration v9 (PR #58,
`1f617ba5`, acceptance demo passed on the exact merged tree). Plans
admin landed via agent-021 #27/PR #57. This PR is slice 4: platform
per-user overrides CRUD + effective-entitlements preview
(`apps/platform-server/src/modules/overrides/`, behind
`users:override`, audit-logged, in-memory dev/test store). Then the
admin UI overrides screen (slice 5, PR #64 merged to `dev`
`ae7d1096`, acceptance passed on the exact merged tree). This PR is
slice 6: plans/overrides persistence on reserved server `0005`
(shared `PlansRepository` in `packages/db`; platform-server binds
Postgres when `DATABASE_URL` is set, apps/server production reads the
same tables, one shared config version). This PR is slice 7: server-side over-limit
rejection guard (`assertWithinLimit` on the entitlements service,
typed `LIMIT_EXCEEDED`/403) proven by service tests, merged to
`dev` `c6283876` (PR #69). This PR is the epic closing slice: one
chained acceptance test over the real components (shared
`PlansRepository` → production adapter → entitlements service →
`GET /entitlements` → guard): admin sets Free `max-templates` →
over-limit creation refused → per-user override granted → allowed
to the raised cap → override expires → refused again, existing
data untouched. Named remainders, not closable in this lane:
applying `0005` to Neon + Worker redeploy (Khaled), and binding
the guard at the #16 sync push endpoint (agent-021) — no server
write route for templates/custom exercises/workouts exists yet,
so no live write rejection is claimed. No ticket ticked yet: the
demo must pass on the exact merged head and `0005` application is
the owner's deploy step, so nothing is claimed shipped.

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
- 15 Dec 2026: platform overrides slice 4 local evidence recorded on
  the PR (contracts + platform-server route tests: permission refusal,
  future-expiry/empty-grant/unknown-or-deactivated-plan refusal,
  preview parity through `packages/entitlements`, revoke tombstone +
  no-edit-after-revoke, latest-grant-wins, audit + version bumps).
  Exact-head CI evidence on the PR.
- 15 Dec 2026: agent-011 changes-requested review 6355916759 on
  PR #59 addressed: the latest-grant-wins test now runs on a frozen
  clock, asserting the second same-millisecond grant wins in preview
  and its `createdAt` is strictly greater; removing the
  strictly-increasing bump fails exactly that case (1 failed /
  4 passed in the file), restored green. Non-blocking notes taken:
  preview default-plan lookup also checks `deletedAt === null`, and
  the overrides README warns the preview `version` is store-local.
  Exact-head CI evidence on the PR.
- 15 Dec 2026: admin UI overrides screen (slice 5) local evidence:
  screen tests 5/5 mounting the real container against fake adapters
  (grants + config version render, only active plans in the picker,
  create sends plan + unlimited-as-null/number limit overrides and
  re-reads, empty grant and past expiry blocked, preview shows the
  server resolution, revoke confirms first, adapter error surfaces);
  fail-check: mapping "unlimited" to 0 fails exactly the create case
  (1 failed / 4 passed), restored green. Exact-head CI evidence on
  the PR.
- 15 Dec 2026: plans/overrides persistence (slice 6) local evidence:
  persistence tests 3/3 (grant → effective preview → store reopen →
  revoke → reopen; expired/revoked never apply; latest active grant
  wins on a frozen clock across reopen; plan edit + grant bump one
  shared version), `packages/db` repository/migration-seed-parity
  tests 5/5, full platform-server suite 9 files/62 tests, full server
  suite 10 files/81 tests incl. production-entitlements-binding and
  platform `DATABASE_URL`-binding deps tests; fail-check: removing the
  override version bump fails persistence 2/3 and db 1/5, restored
  green. No route/client surface changed, so no OpenAPI/Orval
  regeneration. Exact-head CI evidence on the PR. Not claimed: live
  Neon round-trip (migration `0005` application is the owner's deploy
  step) and platform-server production binding (admin auth/slides/
  audit/image storage still fail closed outside dev/test).
- 15 Dec 2026: agent-011 changes-requested review 6358513739 on
  PR #67 addressed (test-only plus the `CHECK(id = 1)` schema nit):
  shared `PlansRepository` contract
  (`packages/db/src/plans-repository-contract.ts`, slides shape)
  runs against the in-memory store, Drizzle line ready for a
  reachable database; demote-before-promote ordering lifted to
  exported `orderPlansForSave` and asserted non-default-first;
  migration `0005` parity now compares full seeded row content
  against `PLAN_SEED`. Fail-checks: inverting the ordering
  comparator fails 2/12 db tests, Free `max-templates` 3→4 in the
  `0005` SQL fails the parity test 1/12, both restored green.
  Local: `packages/db` 1 file/12 tests, entitlements 9/9,
  contracts 7 files/37 tests, platform-server 9 files/62 tests,
  server 10 files/81 tests, `tsc --noEmit` clean in all five,
  ESLint clean on `packages/db`. Exact-head CI evidence on the PR.
- 15 Dec 2026: server-side over-limit guard (slice 7) local
  evidence: service tests 8/8 (below cap allowed; at/over cap
  rejected with exact `LIMIT_EXCEEDED`/403/`limit`/`cap`/`count`
  and stable error body; `null` cap unlimited at count 10,000;
  override-raised cap honoured to the raised cap; expired and
  revoked overrides not honoured; guest default cap enforced;
  nonsensical count fails loud). Fail-check: disabling the guard's
  throw fails 5/8, restored green. Full server/entitlements/
  contracts suites, typecheck and ESLint results recorded on the
  PR; exact-head CI evidence there. Not claimed: live rejection of
  a real write route (none exists yet; binding point is the future
  sync push endpoint, #16), Neon `0005` application and Worker
  redeploy (owner's).
- 15 Dec 2026: epic acceptance chain local evidence
  (`apps/server/src/modules/entitlements/acceptance.test.ts`, one
  test): Free `max-templates` set 3→2 via `savePlans` (version
  1→2), `GET /entitlements` resolves limit 2/`default`, creation
  at count 2 refused with exact `LIMIT_EXCEEDED`/403 body and
  existing templates untouched; override granted via
  `saveOverride` raising the cap to 4 (version 2→3), route
  resolves `override`/4/expiry, creation allowed to 4 then refused
  at the raised cap; clock past expiry resolves back to
  `default`/2 at the same version, creation refused at count 4,
  all four existing templates intact. Fail-check: disabling the
  guard's throw fails the chain (1 failed), restored green. Full
  server suite, typecheck and ESLint results recorded on the PR;
  exact-head CI evidence there. Not claimed: live Neon round-trip
  or live write-route rejection (remainders above).
