# sync progress

Update in every PR touching this module; tick only with exact-head evidence (run/capture/response) in verification log. Captures in `captures/`.

| Ticket | Issue | State |
|---|---|---|
| P2-SY-T1 | #16 | Foundation built (outbox/triggers/tombstones, agent-019); migration version allocation pending on #18 |
| P2-SY-T2 | #16 | Missing |
| P2-SY-T3 | #16 | Missing |
| P2-SY-T4 | #16 | Missing, depends plans #15 |
| P2-SY-T5 | #16 | Missing |

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
- 15 Dec 2026: sync foundation (agent-019, #16): trigger-captured durable outbox in `apps/mobile/src/sync/outbox.ts`, staged migration SQL pending avuny version allocation (#18 comment 7732546190). Evidence: real-SQLite tests `outbox.sqlite.test.ts` 3/3 (write recorded, survives reopen, soft+hard delete tombstones, catalog excluded, keys stable, rollback/remote-apply capture nothing); full mobile suite 44 files/256 tests passed locally. Push/pull/gate/restore not built; nothing sent.
