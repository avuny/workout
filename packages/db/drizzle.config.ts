// Drizzle Kit config. DATABASE_URL comes from the owner's shell only
// (direct/unpooled Neon string for migrations — docs/deploy.md).
// migrations/meta/_journal.json describes the nine hand-written files as
// already applied (see migrations/BASELINE.md). `drizzle-kit migrate` is safe
// once the database-side ledger is seeded; until then apply the .sql files in
// order as docs/deploy.md describes. `drizzle-kit generate` still needs a
// snapshot, which the first generate after the baseline produces.
export default {
  schema: './src/schema',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
};
