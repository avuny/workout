# slides (admin UI)

The onboarding slides screen for the platform admin (Slice 2, #10).

- `api.ts` - the `SlideAdminApi` port the screen talks to, plus `SlideAdminError`.
- That port is implemented twice: `apps/platform-admin/src/api/admin-client.ts` is the
  real HTTP adapter against `apps/platform-server` (it sends the admin bearer token and
  clears it on a 401), and `fake-adapter.ts` is what the screen tests run against.
- `use-slides.ts` - controller: every mutation re-reads the list, so the screen shows
  what the server holds rather than an optimistic guess.
- `slides-screen.tsx` - list, edit title/subtitle, activate/deactivate, move up/down,
  create with an image picker.
- `fake-adapter.test.ts` - the port's contract against the fake implementation.

The screen is reachable only behind the sign-in screen in
`../auth/sign-in-screen.tsx`; the API it calls requires an admin session, and admin
accounts are seeded once (see `apps/platform-server/src/modules/admin-auth/README.md`).
