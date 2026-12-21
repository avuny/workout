# sync

Domain tier. Server half of Slice 8 offline-first sync (#16):
`POST /sync/push` and `POST /sync/pull` against the contract in
`packages/contracts/src/sync.ts` that the mobile engine (PR #68)
already speaks.

- Auth required; the `sync` entitlement feature is enforced
  server-side (403 `FEATURE_NOT_ENABLED`, nothing stored) — never
  a plan name.
- Push is batched, idempotent (persisted keys dedupe retries),
  last-write-wins per record on server time, deletes as
  tombstones. Partial acceptance: over-limit creates and
  unpersistable payloads reject per change with a typed reason in
  the 200 response; rejected keys are not recorded, so a retry
  after an upgrade is judged afresh.
- Over-limit creates call `EntitlementsService.assertWithinLimit`
  charged to the limit they name (`max-templates`,
  `max-custom-exercises`, `max-exercises-per-workout`), with count
  and insert inside one repository transaction.
- Pull is cursor-based (monotonic per-user sequence), tombstones
  included.

Persistence is in-memory-first (`InMemorySyncRepository`) per the
confirmed scope (#18 7747999264), **and that store refuses push and
pull with 503 `SYNC_NOT_PERSISTED` until a durable one is bound.** The
refusal is deliberate: a store that accepted a batch and forgot it on
restart would leave the device having acked rows the server no longer
has, and a device never re-sends an acked row. The message names
migration `0008` and the binding the next person has to make. The Drizzle schema
(`packages/db/src/schema/sync.ts`) and migration `0008` are named
in this slice; applying `0008` to Neon, binding the Drizzle
repository, and the Worker redeploy are the production step
(owner items), so no durable/live sync is claimed yet. Production
transport wiring on mobile and the new-device restore UI follow
as the next slices; #16 does not close on this slice.
