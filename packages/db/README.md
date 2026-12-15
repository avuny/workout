# packages/db

Drizzle server schema + migrations; sync columns helper.

Runtime driver is Neon over HTTP (`@neondatabase/serverless` +
`drizzle-orm/neon-http`, `src/client.ts`) so the Worker needs no
sockets or `nodejs_compat`. Migrations are hand-kept SQL in
`migrations/` (no Drizzle journal yet; `0005` reserved for Plans) —
apply them in filename order against Neon's direct connection
string, as `docs/deploy.md` describes. Runtime uses the pooled
string.

Commands: `pnpm typecheck` · `pnpm test`
