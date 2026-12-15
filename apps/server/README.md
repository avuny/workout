# apps/server

Hono user/public/sync API. Domain modules: auth, sync, entitlements. CRUD: catalog, slides.

## Commands
- `pnpm --filter . dev` (from app dir) or root `pnpm dev` — the dev script passes `--var APP_ENV:development` (dev only; a deploy without it fails closed) so the in-memory auth repository/stub mailer bind; without an explicit dev/test `APP_ENV` the server fails closed by design
- `pnpm typecheck` · `pnpm test` · `pnpm lint`

Scaffold only; features land per docs/spec.md build order.

## Email (Resend) — owner setup

OTP/auth email provider is **Resend** (owner decision 2026-12-15).
Env vars (placeholders in `.env.example`; real values never in repo):

```dotenv
RESEND_API_KEY=re_xxxxxxxxxxxx
EMAIL_FROM=Workout <no-reply@your-domain.example>
```

Behaviour: both set → real Resend sends (any environment). Neither set
+ local `APP_ENV=development` → honest stub, API reports
`verificationEmailSent: false`. Production or partial config → boot
fails naming the missing vars. `EMAIL_PROVIDER`, if set, must be
`resend`.

Khaled's steps to enable production email:

1. Create a Resend account and an API key (Resend dashboard → API Keys).
2. Verify a sending domain you own: Resend dashboard → Domains → Add
   Domain, then add the SPF/DKIM DNS records Resend shows at your DNS
   host and wait for "Verified". Until a domain is verified, Resend's
   shared `onboarding@resend.dev` sender only delivers to the Resend
   account owner's own email address — real users cannot receive OTP
   mail from it.
3. Set the secret and sender on the Worker (from `apps/server`):

   ```sh
   npx wrangler secret put RESEND_API_KEY   # paste the key when prompted
   npx wrangler secret put EMAIL_FROM       # e.g. Workout <no-reply@your-domain>
   ```

   (`EMAIL_FROM` is not sensitive; a plain var in `wrangler.jsonc`
   also works. Never commit the API key.)
4. Deploy, then register a test account and confirm the OTP email
   arrives and `verificationEmailSent` is `true`.
