# Deploy — workout backend (Cloudflare Worker + Neon)

Owner-run deploy for `apps/server` (`workout-server`). Agents prepare
the code and this checklist; **the owner sets every secret and runs
the deploy**. No secret value ever goes in the repo, an issue, or chat.

What the PR already did (no owner action): Neon HTTP driver +
Drizzle auth/claim repositories, Resend OTP mailer, named
fail-closed env validation, `/health` with DB readiness,
`wrangler.jsonc` production vars, `.env.example` files.

## Why Neon HTTP driver

Workers have no long-lived TCP pool per isolate. `postgres.js` needs
sockets (`nodejs_compat`) and prepared statements fight Neon's
PgBouncer pooler. `@neondatabase/serverless` over HTTP
(`drizzle-orm/neon-http`) is fetch-only, needs no compat flag, and
the code needs no interactive transactions: refresh compare-and-set
is one `UPDATE ... RETURNING`, OTP issue is one `db.batch`
(close-pending + insert, atomic in Neon), claim save is one upsert.

## 1. Create the Neon project (owner)

1. neon.tech → New project (any region near your users).
2. Dashboard → **Connect**: copy both strings and keep them in your
   password manager, not in chat/repo:
   - **Pooled** (host contains `-pooler`) → runtime `DATABASE_URL`.
   - **Direct** (no `-pooler`) → migrations only, step 3.

## 2. Resend (owner)

1. resend.com → API Keys → create key → this is `RESEND_API_KEY`.
2. Domains → add your sending domain → add the SPF/DKIM DNS records
   Resend shows → wait for **Verified**. `EMAIL_FROM` must use that
   domain, e.g. `Workout <no-reply@yourdomain>`.
   - Shortcut for a first smoke test only: `onboarding@resend.dev`
     as `EMAIL_FROM` delivers **only to your own Resend account
     inbox**. Real users get nothing until a domain is verified.

## 3. Apply migrations to Neon (owner, direct string)

Migrations are hand-kept SQL in `packages/db/migrations`
(`0000`–`0007`; `0005` is plans/overrides, #15 slice 6). There is
no Drizzle journal, so `drizzle-kit migrate`
cannot apply them. They are written idempotently
(`IF NOT EXISTS`), so re-running is safe. Apply in filename order
against the **direct** connection string:

```bash
cd packages/db
export DATABASE_URL='<direct/unpooled Neon string>'
for f in migrations/0000_*.sql migrations/0001_*.sql migrations/0002_*.sql \
         migrations/0003_*.sql migrations/0004_*.sql migrations/0005_*.sql \
         migrations/0006_*.sql migrations/0007_*.sql; do
  echo "== $f"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"
done
unset DATABASE_URL
```

Expected: each file prints `CREATE TABLE` / `ALTER TABLE` /
`CREATE INDEX` (or `NOTICE: ... already exists, skipping` on a
re-run) and the loop finishes with no `ERROR`. No `psql`? Paste
each file, in the same order, into the Neon console SQL Editor and
run it. Verify afterwards:

```bash
psql '<direct string>' -c '\dt'
# expect: users, sessions, otps, onboarding_slides, admin_users,
#         admin_sessions, exercises, catalog_state, claimed_entities,
#         plans, entitlement_overrides, entitlements_config, identities
```

## 4. Set Worker secrets (owner)

From `apps/server`. Each command prompts for the value; paste from
your password manager. Names must match exactly
(`apps/server/.env.example`):

```bash
cd apps/server
npx wrangler secret put DATABASE_URL    # Neon POOLED string (step 1)
npx wrangler secret put OTP_SECRET      # generate: openssl rand -hex 32
npx wrangler secret put RESEND_API_KEY  # step 2
npx wrangler secret put EMAIL_FROM      # e.g. Workout <no-reply@yourdomain>
```

`APP_ENV=production` is already a plain var in `wrangler.jsonc`.
Optional later: `CORS_ORIGINS` (comma-separated browser origins,
only needed for a deployed web admin; the mobile app does not use
CORS).

## 5. Deploy (owner)

```bash
cd apps/server
pnpm deploy        # wrangler deploy
```

Expected output ends with the Worker URL, e.g.
`https://workout-server.<your-subdomain>.workers.dev`. Keep it for
step 7. If secrets are missing the Worker still deploys but every
request returns 500 naming the missing variables — set them
(step 4) and it recovers without a redeploy.

## 6. Smoke check (owner)

```bash
curl https://workout-server.<your-subdomain>.workers.dev/health
# expect HTTP 200: {"ok":true,"db":"up"}
```

`db:"down"` (HTTP 503) means the Worker cannot reach Neon — check
the pooled `DATABASE_URL` secret first. Then sign up in the app
(step 7) and confirm the OTP email arrives; that proves Resend +
`EMAIL_FROM` + the database write path end to end.

## 7. Point the mobile app at it

Set at APK/app build time (baked into the bundle, not secret):

```bash
EXPO_PUBLIC_API_URL=https://workout-server.<your-subdomain>.workers.dev
```

No trailing slash. Unset means the deployed Worker itself
(`https://workout-server.khaledeveloper.workers.dev`), so the default is
never a developer's own machine. Set it to `http://localhost:8787` in
`apps/mobile/.env` to develop against `wrangler dev`. Rebuild the APK
after setting it; an already-built APK keeps the old URL.

## Local development (unchanged)

```bash
pnpm --filter @avuny/workout-server dev   # APP_ENV=development
```

In-memory repository + stub mailer (OTP email reports not-sent,
honestly). To test against real Neon/Resend locally, put the
production variables in `apps/server/.dev.vars` (gitignored) with
`APP_ENV=production` — never commit that file.

## Not in this deploy (known limits)

- **Slides/catalog** are seeded in-memory: catalog reads work,
  onboarding-slide writes from platform-admin do not persist
  (image-storage provider still undecided).
- **platform-server / platform-admin** are not deployed by this
  checklist; platform-server still fails closed outside dev/test
  (admin auth/slides/audit/image storage unbound). Plans/overrides
  are the exception: with `DATABASE_URL` set, a locally run
  platform-server writes the shared Postgres store (migration
  `0005`) and the deployed `GET /entitlements` resolves from it —
  apply `0005` before redeploying the Worker, or entitlements reads
  fail instead of serving seed data.
- **Sync and billing** are not bound yet.
- Sign-in rate limiting is per-isolate in-memory; acceptable for a
  first deploy, revisit before public launch.
