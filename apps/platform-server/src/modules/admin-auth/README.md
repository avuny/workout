# admin-auth

The platform admin's own auth boundary (Slice 2, #10). Separate identity store
from the mobile `users`/`sessions` tables: `admin_users` and `admin_sessions` in
`packages/db`. The admin API never accepts a mobile user session
(`docs/architecture.md`).

- `POST /admin/auth/sign-in` - public; email and password in, admin session token out.
- `GET /admin/auth/me` - permissioned; returns the admin and its permissions.
- `POST /admin/auth/sign-out` - permissioned; revokes the presented token.
- Every other admin route resolves its principal through `authenticate`, which
  reads the bearer token, hashes it, and checks the stored session. No route
  reads a token itself.

Passwords are PBKDF2 hashes (`@avuny/workout-utils`), tokens are stored only as
SHA-256 hashes, a failed sign-in always runs a password verification so timing
does not reveal whether the account exists, and sessions last 12 hours.

## Seeding the first admin (who does it, and how)

There is no admin sign-up on purpose. The first admin is created once, from two
bindings read in the composition root (`src/deps.ts`) at boot: `ADMIN_EMAIL` and
`ADMIN_PASSWORD`.

**One-time seed, not a managed account.** If the account does not exist it is
created. If it does exist, boot does nothing to it: changing `ADMIN_EMAIL` or
`ADMIN_PASSWORD` afterwards does **not** change that account's password, and the
boot log says so. There is no default value for either binding, and setting one
without the other fails the boot instead of half-seeding.

- Local dev: the in-memory store starts empty, so each process start seeds it.
  Restarting with a different `ADMIN_PASSWORD` is the dev way to change it.

  ```
  cd apps/platform-server
  ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-password' pnpm dev
  ```

  With `wrangler dev` pass them through: `--var ADMIN_EMAIL:you@example.com
  --var ADMIN_PASSWORD:'a-long-password'`, or put both in `.dev.vars` in this app
  (gitignored).

- With a database: whoever runs the deploy seeds the first account the same way.
  Changing the password then needs a deliberate reset step, and **that step does
  not exist yet**. Until it does, do not treat a changed `ADMIN_PASSWORD` as a
  password change; it is ignored. Building that reset is an open item, not an
  assumption.

`ADMIN_PASSWORD` is never logged, never returned by an API, and never stored in
plain text.
