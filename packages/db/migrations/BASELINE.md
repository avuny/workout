# Baselining the journal (one-time, owner-run)

Nine of the migrations in this directory — `0000` to `0008` — were written by
hand before the journal existed, and they are already applied to the databases
that use them. The journal (`meta/_journal.json`) was **written to describe
those nine as applied**, not produced by re-running them: each entry's `when`
is the commit time of the file it names, in file order.

Migrations from `0009` onward are **not** part of the baseline. They are never
seeded into the ledger: `drizzle-kit migrate` must apply them itself, starting
with `0009_admin_audit_entries` as the first migration it actually runs.

`meta/_journal.json` is what lets `drizzle-kit migrate` decide what has run.
Creating it does not change any schema. What still has to happen, once, is the
database side.

## What is still needed, and why it is not in the repo

`drizzle-kit migrate` keeps its own ledger in the `drizzle.__drizzle_migrations`
table. A database that already has the nine baseline migrations' tables but an
empty ledger would be told to apply those nine again. So the ledger has to be
seeded to match, once, per database, by whoever holds the connection string.
The seed covers the nine baseline migrations (`0000`–`0008`) only and
deliberately excludes everything after them.

That is an owner step: it writes to a database, not to a file, and it cannot be
edited back if it is wrong.

## The step, once per database

1. Confirm the schema is already there, before touching the ledger:

   ```sql
   select count(*) from information_schema.tables
   where table_schema = 'public';
   ```

   Record the number. It must be identical after step 3.

2. Insert one ledger row per **baseline** migration (`0000`–`0008` only, never
   `0009` onward), in order, with the same hash drizzle computes for the file
   (sha256 of the file's SQL text):

   ```sql
   create schema if not exists drizzle;
   create table if not exists drizzle.__drizzle_migrations (
     id serial primary key,
     hash text not null,
     created_at bigint
   );
   -- one row per baseline file (0000-0008), hash = sha256 of the .sql
   -- contents, created_at = the journal's `when` for that tag
   ```

   The hashes can be generated with
   `shasum -a 256 packages/db/migrations/000[0-8]_*.sql` — scoped to the nine
   baseline files, not `*.sql`, which would also hash `0009` onward and mark
   them applied without their tables existing.

3. Re-run the count from step 1 and confirm it is unchanged. That is the
   evidence that the baseline was a no-op.

4. Only then is `drizzle-kit migrate` safe: it should have nothing from the
   baseline left to apply, and it applies `0009` onward itself.

## What this does not do

It does not create `meta/0000_snapshot.json`, which `drizzle-kit generate` needs
to diff against. That snapshot comes from the first `generate` run after the
baseline, against a database that is already at the nine-baseline-file
(`0000`–`0008`) state.
