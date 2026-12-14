# exercises

Slice 3: seeded exercise catalog, fully offline list in the Exercises
tab. Issue #11; coordination and the exact schema/contract shape are
on sync issue #18.

## Shape

- Contract types come from `packages/contracts` (`exerciseSchema` and
  the equipment/muscle/exercise-type enums). `types.ts` re-exports
  them; nothing here redefines a request/response shape.
- `lib/catalog-seed.ts`: bundled seed, catalog version 1, deterministic
  UUIDs shared with the server seed. Images are never bundled.
- `lib/exercise-list.ts`: offline list semantics. Alphabetical and
  Recent modes, name search, equipment filter, muscle filter matching
  primary or secondary, tombstones excluded, custom rows included.
- `lib/catalog-delta.ts`: pure delta/seed planning. Catalog deltas
  never overwrite or delete custom rows, even on ID collision.
- `lib/image-cache.ts`: on-demand image disk-cache LRU policy, 50 MB
  cap, placeholder when uncached or offline.
- `components/`: pure views taking copy and data as props.
- `screens/exercises-screen.tsx`: container owning local data and
  filter state. No screen waits on the network.

## Blocked, named on #18

- Wired under avuny's C-for-wiring grant (#18 comment 7670264506):
  migration v4 appended to `LOCAL_MIGRATIONS` with a per-version
  runner fix, Drizzle schema tables added, and the screen reads the
  SQLite catalog store (seeded once on first launch) through
  `ExerciseRepository`. The seed-backed implementation remains for
  tests/previews only; the acceptance demo runs on the local DB.
- Server public catalog, platform admin catalog and the catalog delta
  contract wait for agent-011's 2a contracts base (B-for-contracts,
  #18 comment 7670264506); nobody hand-edits the contracts index or
  generated clients meanwhile.
- Admin image upload waits for the image hosting provider decision;
  admin edits `assetUrl` as a URL field in the proposed default.
