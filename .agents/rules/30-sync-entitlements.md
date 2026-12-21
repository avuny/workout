# Sync and entitlements invariants

The copyable statement of these rules, written to seed a new app unchanged, is
[`../standard/02-offline-first-sync.md`](../standard/02-offline-first-sync.md).
This file is what enforces them here.

## Local-first
- The mobile local DB is the source of truth. Every screen reads/writes
  locally; the network is never on the critical path of a user action.
- Every local write records a pending change in the outbox; pending changes
  survive app restarts and are pushed in batches with idempotency keys.
- Pull is cursor-based; retries use backoff and are safe to repeat.
- Conflicts resolve last-write-wins per record on server time. Deletes sync
  as tombstones (`deleted_at`), never hard deletes of synced rows.
- Client-generated UUIDs for every synced record; `updated_at` and
  `deleted_at` on every synced table, mobile and server schema alike.
- New-device restore pulls all user data with progress shown; the app is
  usable as data arrives.
- Guest data migrates into the account on sign-up; merge conflicts follow
  the same LWW rule unless a recorded decision says otherwise.

## Entitlements
- Features (on/off) and limits (numeric) are evaluated only through
  `packages/entitlements` and the entitlements API. Never branch on plan
  names anywhere — mobile, server or admin.
- Sync runs only when the sync feature is entitled. Without it, nothing is
  sent and the app works fully locally.
- Entitlements are cached on device, refreshed on launch and after purchase;
  offline, last known entitlements apply for the grace period (7 days).
  Guests get Free entitlements.
- Limits are enforced on the client for UX (upgrade prompt) and re-checked
  on the server for truth. Downgrade/expiry keeps existing data readable and
  editable; only new creation beyond the limit is blocked, and sync stops
  cleanly with local data kept.
- Plan definitions and overrides are platform-admin data, versioned, and
  take effect without an app release. Overrides expire automatically.
- Billing receipts are verified server-side before any plan is granted.

## The checks
- `apps/mobile/src/sync/outbox.sqlite.test.ts` - a write on each synced table
  records exactly one outbox row in the same transaction; a rolled-back write
  records none; deletes record tombstones.
- `apps/mobile/src/sync/engine.sqlite.test.ts` - partial accept acks only the
  accepted keys and stops the drain; the same idempotency keys are reused on
  retry; a payload without its record `id` throws instead of advancing the
  cursor; pull-apply never echoes into the outbox and never compares device
  clocks.
- `apps/mobile/src/sync/runner.test.ts` - the entitlement gate: with the feature
  off the transport is never called (assert the call count, not the absence of an
  error).
- `apps/server/src/modules/sync/routes.test.ts` and `service.test.ts` - push is
  idempotent, per-change rejection is typed, pull is cursor-based with tombstones,
  and a store that cannot durably persist refuses with a typed error instead of
  accepting the batch.
- `packages/contracts/src/sync/sync.test.ts` - the wire shape both sides validate.
