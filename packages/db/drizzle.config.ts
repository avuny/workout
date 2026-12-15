// Drizzle Kit config. DATABASE_URL comes from the owner's shell only
// (direct/unpooled Neon string for migrations — docs/deploy.md).
// NOTE: migrations/ has no meta/_journal.json yet (hand-kept SQL,
// 0005 reserved for Plans), so `drizzle-kit migrate` cannot apply
// them; apply the .sql files in order as docs/deploy.md describes.
// Do not run `drizzle-kit generate` blindly until the journal is
// reconciled with the existing files.
export default {
  schema: './src/schema',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
};
