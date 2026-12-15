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
`dev` `12f153c9` via PR #55, acceptance check passed on the merged
tree. This PR: server `GET /entitlements` (optional auth, invalid
token 401, ETag/304, seeded Free/Pro defaults behind an in-memory
repository — no migration self-picked; Postgres binding waits on
the #18 allocation) + deterministic identical-`createdAt` override
tiebreak. Then platform plans/overrides CRUD + admin UI, mobile
cache/enforcement, acceptance demo on the exact merged head. No
ticket ticked yet: nothing user-touchable until those land.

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
