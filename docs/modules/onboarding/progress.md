# Onboarding slides — progress

Slice 2 (epic #10). Updated in each onboarding PR; no standalone docs/evidence PRs.

## Done on this branch (not merged)

- `packages/contracts/src/onboarding.ts` — slide shapes, image limits, create/update/
  reorder/activate payloads, public response with a cache version, en/ar error codes.
- `apps/server/src/modules/slides/` — repository port plus in-memory implementation,
  `SlideImageStorage` port with an in-memory fake, service holding the ordering, cap
  and activation rules, and the public `GET /onboarding/slides` route with ETag/304.
- `apps/platform-admin/src/features/slides/` — `SlideAdminApi` port, fake adapter that
  applies the same contracts and rules, `useSlides` controller, and the slides screen
  with create, edit, reorder and activate/deactivate.

## Not started

- Admin API in `apps/platform-server` (needs the admin auth boundary).
- HTTP adapter in the admin app once that API exists.
- Mobile carousel, local cache and bundled defaults.
- Postgres implementation of `SlideRepository`.
- Image storage provider: owner decision pending (Cloudflare R2 proposed on #18).
  Until it is named, nothing binds a provider and no credentials exist.

## Deliberately not done here

- `apps/server/src/index.ts` does not register the slides route yet: the route table
  belongs to the Slice 1 work until it merges. Registration is one line.
- `apps/platform-admin/src/main.tsx` is untouched, so the screen is not mounted in a
  shell yet; it renders against the fake adapter when mounted.
