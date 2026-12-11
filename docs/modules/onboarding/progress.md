# Onboarding slides — progress

Slice 2 (epic #10). Updated in each onboarding PR; no standalone docs/evidence PRs.

## Done on this branch (not merged)

- `packages/contracts/src/onboarding.ts` — slide shapes, image limits, create/update/
  reorder/activate payloads, public response with a cache version, en/ar error codes.
- `packages/contracts/src/admin-auth.ts` — admin sign-in/session shapes and the shared
  permission enum.
- `packages/slides` (`@avuny/workout-slides`) — the slide domain both servers use:
  service with the ordering, cap and activation rules, repository port with in-memory
  and Drizzle implementations, the shared repository contract suite, and the image
  storage port with type, size and signature validation.
- `apps/server/src/modules/slides/` — the public `GET /onboarding/slides` route with
  ETag/304, registered in the shared route table.
- `apps/platform-server` — the admin slide API (list, create, edit, activate/deactivate,
  reorder, image upload) behind `slides:write`, plus the admin auth boundary: its own
  `admin_users`/`admin_sessions`, sign-in, `/me`, sign-out, and a one-time seed path.
- `apps/platform-admin` — the slides screen mounted in the shell, a sign-in screen, and
  an HTTP adapter that sends the admin bearer token.

## Not started

- Mobile carousel, local cache and bundled defaults.
- Postgres wiring: the Drizzle repositories exist and are covered by the contract
  suite, but no database is provisioned, so both composition roots bind in-memory
  implementations. Consequence: a slide created through the admin API is not visible
  from the mobile API's public route, and both lose data on restart. Persistence needs
  a provisioned Postgres (`DATABASE_URL`), which is an owner decision.
- Image storage provider: owner decision pending (Cloudflare R2 proposed on #18).
  Until it is named the local adapter stands in and its URLs are `memory://`, which the
  mobile app cannot fetch.
- Admin sign-in rate limiting / lockout.
- Bilingual slide title and subtitle: owner decision pending.

## Deliberately not done here

- No admin sign-up: admin accounts are seeded once from `ADMIN_EMAIL`/`ADMIN_PASSWORD`
  and a later boot leaves an existing account alone. Changing the password needs a
  deliberate reset step that does not exist yet.
- Uploads are validated for type, size and file signature, but stored by the local
  adapter only; no bindings, credentials or provider config are committed.
