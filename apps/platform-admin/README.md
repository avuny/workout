# apps/platform-admin

Vite React admin shell for `apps/platform-server`. Onboarding slides and the
exercise catalog are implemented; plans and overrides are still stubs, and
each of those folders says so in its own README.

## What is implemented
- `src/features/auth/sign-in-screen.tsx` - admin sign-in. The admin API has its
  own auth boundary, separate from the mobile API: an admin account signs in at
  `/admin/auth/*` and the token lives in `sessionStorage`, so closing the tab
  ends the session. There is no admin sign-up; the first account comes from the
  one-time seed on the platform server (see below).
- `src/api/admin-client.ts` - the HTTP adapter for that boundary. It sends the
  admin bearer token and clears it on a 401.
- `src/features/slides/` - the onboarding slides screen: list, edit title and
  subtitle, activate/deactivate, reorder, create with an image upload. That
  folder's README describes the port/adapter split and the controller.
- `src/features/catalog/` - the exercise catalog screen: list, create, edit
  and delete catalog rows; saves bump the catalog version for mobile deltas.
- `src/main.tsx` - the shell: a signed-out browser gets the sign-in screen,
  a signed-in one gets the slides/catalog section nav.

## Running it
- `pnpm --filter @avuny/workout-platform-admin dev` starts Vite on `:5174`.
  The platform server allows `http://localhost:5174` and
  `http://127.0.0.1:5174` through CORS; run on another port and you must add it
  to the allowlist in `apps/platform-server/src/index.ts`.
- The API base URL comes from `VITE_ADMIN_API_URL` and defaults to
  `http://127.0.0.1:8788`, the platform server's dev port.
- The admin account is seeded once from `ADMIN_EMAIL` and `ADMIN_PASSWORD` on
  first boot. A boot that finds one set and the other missing refuses to start
  rather than half-seeding. Details in
  `docs/modules/onboarding/provisioning.md`.
- `pnpm typecheck` - `pnpm test` - `pnpm lint`

## The generated client
`src/api/generated.ts` and `src/api/mutator.ts` are the Orval client for the
mobile API contract in `apps/server/openapi`; `pnpm api:check` keeps them
fresh. No screen here calls it yet. One trap for whoever wires catalog, plans
or overrides to it: `mutator.ts` reads its base URL from `process.env`, which a
Vite browser bundle never sets, so it always falls back to its
`http://localhost:8787` default, the mobile server's port rather than this
app's. Switch that to `import.meta.env` before relying on it.
