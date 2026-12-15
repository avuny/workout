# apps/server

Hono user/public/sync API. Domain modules: auth, sync, entitlements. CRUD: catalog, slides.

## Commands
- `pnpm --filter . dev` (from app dir) or root `pnpm dev` — the dev script passes `--var APP_ENV:development` so the in-memory auth repository/stub mailer bind locally
- `pnpm deploy` — owner-run `wrangler deploy` (see docs/deploy.md; agents do not deploy)
- `pnpm typecheck` · `pnpm test` · `pnpm lint`

## Production
`wrangler.jsonc` sets `APP_ENV=production`; the composition root then
binds the Drizzle auth/claim repositories on Neon (HTTP driver) and
the Resend OTP mailer, and refuses to start naming any missing
variable (`DATABASE_URL`, `OTP_SECRET`, `RESEND_API_KEY`,
`EMAIL_FROM` — see `.env.example`). Full owner checklist:
`docs/deploy.md`.
