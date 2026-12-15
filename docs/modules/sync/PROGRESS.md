# sync progress

Update in every PR touching this module; tick only with exact-head evidence (run/capture/response) in verification log. Captures in `captures/`.

| Ticket | Issue | State |
|---|---|---|
| P2-SY-T1 | #16 | Foundation built (outbox/triggers/tombstones, agent-019); v8 allocated on #18 (7733336048) and wired into LOCAL_MIGRATIONS; PR #52, merge after PR #24 |
| P2-SY-T2 | #16 | Mobile push/pull engine built (agent-021): batched push with persisted idempotency keys, backoff, pull since persisted cursor; contract in `packages/contracts/src/sync.ts` (confirmed #18 7745894637). Server endpoint/persistence sequenced after; exercised vs in-test contract fake, live sync not claimed |
| P2-SY-T3 | #16 | Engine half built: LWW apply + tombstones on pull; server-time resolution lands with the server slice |
| P2-SY-T4 | #16 | Engine gate built: no `sync` feature = transport never called, proven by test; server enforcement with the server slice |
| P2-SY-T5 | #16 | Missing |

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
- 15 Dec 2026: sync foundation (agent-019, #16): trigger-captured durable outbox in `apps/mobile/src/sync/outbox.ts`, staged migration SQL pending avuny version allocation (#18 comment 7732546190). Evidence: real-SQLite tests `outbox.sqlite.test.ts` 3/3 (write recorded, survives reopen, soft+hard delete tombstones, catalog excluded, keys stable, rollback/remote-apply capture nothing); full mobile suite 44 files/256 tests passed locally. Push/pull/gate/restore not built; nothing sent.
- 15 Dec 2026: v8 wired (migrations/schema/test expectations) + shipped example templates and their children excluded from capture, same as catalog rows. Evidence: `outbox.sqlite.test.ts` 4/4 on real SQLite (new example-exclusion test fails against the pre-fix guards); migration + affected acceptance suites re-run locally (see PR #52). Merge order per #18 7733336048: PR #24 first, then #52.
- 15 Dec 2026: mobile push/pull engine + sync contract (agent-021, #16; contract confirmed #18 7745894637, scope #16 7745541062). Evidence on the branch head: contracts suite 8 files/42 tests (sync contract 5, incl. outbox-minted idempotency keys accepted as opaque tokens); mobile suite 61 files/313 tests (engine real-SQLite 5: offline create on A -> push -> pull on B appears, delete on B -> tombstone on A, no-`sync`-feature sends nothing with zero transport calls, lost-response retry reuses keys with no duplicates, push failure records attempts, cursor survives restart); typecheck contracts+mobile and ESLint on changed files clean. Transport is injected; production adapter is the generated client once the server slice lands sync routes. Server persistence/restore not built; live sync not claimed.
