# Migrations

Drizzle Kit migrations, applied in filename order. `meta/_journal.json` is the
ledger `drizzle-kit migrate` reads, and `src/migrations-journal.test.ts` fails
the build when a `.sql` file and the journal disagree.

The nine files up to `0008_sync_records.sql` were written by hand before the
journal existed and are already applied. Their journal entries were written to
describe them as applied, not produced by re-running them; the one-time
database-side step is in `BASELINE.md` and is an owner step.

Never hand-edit a journal timestamp, and never renumber an applied migration.
