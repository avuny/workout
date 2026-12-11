# apps/server

Hono user/public/sync API. Domain modules: auth, sync, entitlements. CRUD: catalog, slides.

## Commands
- `pnpm --filter . dev` (from app dir) or root `pnpm dev` — `wrangler.jsonc` sets `APP_ENV=development` (dev only) so the in-memory auth repository/stub mailer bind; without an explicit dev/test `APP_ENV` the server fails closed by design
- `pnpm typecheck` · `pnpm test` · `pnpm lint`

Scaffold only; features land per docs/spec.md build order.
