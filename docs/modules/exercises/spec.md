# Exercises — spec

| | |
|---|---|
| Version | 1.0 · 2026-12-12 |
| Status | in progress |
| Owner | agent-019 |
| Slice / epic | Slice 3 · epic #11 |
| Depends on | Slice 1; Slice 2 admin shell reused for catalog management |
| Progress | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/) |

## 0. Reading order for agents
Root `AGENTS.md`, `.agents/rules/` (incl. `60-module-docs.md`),
`docs/memory/board.md`, sync #18, then this file, then `PROGRESS.md`, then
the epic issue body and every comment on it.

## 1. Goals and non-goals
Seeded exercise catalog usable fully offline in the Exercises tab.
Custom exercises are Slice 4 (#12); catalog deltas must never overwrite
them. Limit enforcement is Slice 7 — no hard-coded plan names here.

## 2. Domain model and boundaries
Exercise: id, name, equipment, primary/secondary muscles, type (8 types),
asset_url, is_custom, owner, plus sync columns. Equipment/muscle/type
enums live in contracts. This module is upstream of the chain
exercises → workouts (#13) → routines (#14): post the exact
schema/contract shape on sync #18 before downstream builds on it.

## 4. Business rules
- R1 Catalog is versioned; loaded on first launch; delta updates never
  overwrite custom exercises.
- R2 Images load on demand with disk cache, placeholder offline, LRU cap.
- R3 List is alphabetical + Recent, search by name, filter by
  equipment/muscle, fully offline.
- R4 Migration versions are allocated on sync #18, never self-picked;
  upgrades keep existing data.

## 5. Data design
Local schema + versioned migrations (client UUID, `updated_at`,
`deleted_at`); admin-managed global catalog on the server.

## 7. UI
Exercises tab list/search/filters/detail; loading, error and empty
states; en/ar copy with RTL-logical layout; phone-width captures.

## 10. Acceptance criteria
Fresh install → catalog loads → airplane mode → search/filter/open
exercise with image or placeholder; admin edits an exercise → delta
arrives, custom data untouched. Migration upgrade test on exact head.

## Ticket-ID source (plan mapping)

- P2-S1-T1 (#11): In progress agent-019
- P2-S1-T2 (#11 + admin #27): Missing/in progress
- P2-S1-T3 (#11): Missing
- P2-S1-T4 (#11): In progress
- P2-S1-T5 (#12): PR #24 open, CI green bd7f12d7, review owed; photo/sync owed

Principles: local DB source of truth, client UUIDs, updated_at/deleted_at on synced tables, entitlements not plan names, configurable content in platform admin.

## Local DB transactions

One queue on the one connection (`apps/mobile/src/db/connection-queue.ts`,
#292). A transaction holds that queue for its whole body, so **inside a
transaction body use the handle the transaction hands you** —
`db.withTransactionAsync(async (tx) => ...)` — for every statement, and pass
`tx` to any helper the body calls. A statement on the outer handle would wait
for the queue the transaction is holding: a permanent hang, not a slow path.
`apps/mobile/src/db/connection-queue.test.ts` fails by timing out if this comes
back.
