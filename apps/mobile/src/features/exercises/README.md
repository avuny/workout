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

- The SQLite repository, mobile schema and migration wait for the
  migration version allocation on #18 and for Slice 2 PR #19 to land
  (it touches the same db files). Until then the screen reads through
  `ExerciseRepository` with an interim seed-backed implementation.
  The acceptance demo runs on the local DB, not on the interim path.
- Server public catalog, platform admin catalog and the catalog delta
  contract are named shared edits on #18, one owner at a time.
- Admin image upload waits for the image hosting provider decision;
  admin edits `assetUrl` as a URL field in the proposed default.
