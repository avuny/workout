# platform-admin progress

Update in every PR touching this module; tick only with exact-head evidence (run/capture/response) in verification log. Captures in `captures/`.

| Ticket | Issue | State |
|---|---|---|
| Admin scope | #27 | Slides admin merged (#10); exercise catalog admin merged (#11); **audit trail merged with this PR**; plans/limits and user overrides still missing (they need #15, a different lane); images wait on the storage decision |

## Verification log
- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.
- 15 Dec 2026: the line above was stale in one direction - it said "catalog missing" while the exercise catalog admin (list/create/edit/delete on `/admin/catalog/exercises`, Slice 3 / #11) had already merged and #11 was closed on merged evidence. Corrected here rather than left to mislead the next reader.
- 15 Dec 2026, `feat/admin-audit` (#27): admin audit trail. `apps/platform-server/src/modules/audit/` holds a bounded in-memory log and `GET /admin/audit` (`audit:read`, added to `permissionCatalog` and `ADMIN_PERMISSIONS`). The write side is in `route-builder.ts`: after any permissioned POST/PATCH/DELETE returns a non-error status the builder calls `onMutation`, and `index.ts` points that at the log, so a new admin write route records itself and no route can forget. Recorded: acting admin id, action, method, route pattern, resource, time. Not recorded: request bodies, refused requests, reads. Tests at the exact head: 6 files / 45 tests, including a create that records one entry with the acting admin, a 403 that records nothing, a 400 payload refusal that records nothing (fail-check on record: dropping the `response.status < 400` guard fails that test), newest-first ordering with the cap dropping the oldest while `total` keeps counting, `audit:read` required to read, and a slide mutation landing under its own resource.
