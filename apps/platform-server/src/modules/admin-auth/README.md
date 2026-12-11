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

There is no admin sign-up on purpose. The first admin is created from two
bindings, `ADMIN_EMAIL` and `ADMIN_PASSWORD`, read in the composition root
(`src/deps.ts`) at boot; if the account already exists nothing happens, so
restarting is safe.

- Local dev, the in-memory store starts empty, so seeding happens on every boot
  and lasts as long as the process:

  ```
  cd apps/platform-server
  ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-password' pnpm dev
  ```

  With `wrangler dev` the bindings must be passed through: `--var
  ADMIN_EMAIL:you@example.com --var ADMIN_PASSWORD:'a-long-password'`, or put
  both in `.dev.vars` in this app (gitignored).

- With a database, the same boot creates the row once and creates nothing after
  that. The person who seeds it is whoever runs the deploy, and the password
  must be rotated from the environment once a change-password route exists.

`ADMIN_PASSWORD` is never logged, never returned by an API, and never stored in
plain text.
