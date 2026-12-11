# Onboarding slides — spec

Slice 2 (epic #10). Platform admin authors the onboarding carousel; the mobile app
renders the published list on first launch and after a refresh.

## Surfaces

- **Public API** — `GET /onboarding/slides` in `apps/server`. No auth: it serves the
  published list to the app. Returns `{ version, slides[] }` where a slide is
  `{ id, title, subtitle, imageUrl }` in position order. `ETag` is the version; a
  matching `If-None-Match` gets `304`.
- **Admin API** — `apps/platform-server`: create, edit, reorder, activate/deactivate,
  image upload, each behind `slides:write`. Its own admin auth boundary: admin accounts
  and admin sessions in `admin_users`/`admin_sessions`, sign-in at `/admin/auth/sign-in`,
  never a mobile user session.
- **Admin app** — `apps/platform-admin`: the slides screen over the `SlideAdminApi`
  port, a sign-in screen, and an HTTP adapter that sends the admin bearer token. The
  fake adapter remains only for the screen tests.
- **Mobile** — carousel with swipe and indicators, cached locally, bundled defaults
  offline and on first launch. Not built yet.

## Rules

- Contracts first: every shape, limit and error code lives in
  `packages/contracts/src/onboarding.ts`. Both apps import it; nothing restates a
  limit locally.
- Image type and size are checked in the admin app for UX and again on the server
  before storage. Allowed: PNG, JPEG, WebP. Max 2 MB. Max 10 slides.
- Slides are deactivated, never hard-deleted, so a mistake is reversible and the
  mobile cache can still resolve an id.
- Position is a full permutation, reordered in one call; the server rejects gaps
  and repeats.
- The version is a hash of exactly what the carousel receives, so it changes on any
  change to the published set and never on an unrelated write.
- The image storage provider is an owner decision and stays behind
  `SlideImageStorage`. No bucket, key or signed-URL shape is baked into the domain.

## Tiers

Slides are **CRUD tier** per `.agents/rules/10-module-tiers.md`, promoted only where
the rules require it: the repository port exists so the provider and persistence
choice stay open, and the service holds the ordering, cap and activation rules.
