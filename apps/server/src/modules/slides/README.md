# slides (public API)

The public carousel route only. `GET /onboarding/slides` serves the published
slides in order with a version, an `ETag` and `Cache-Control: public, max-age=60`;
`If-None-Match` with the current version answers 304. It declares no permission,
so it stays public.

The domain, the repository port, the Drizzle implementation and the image storage
port live in `packages/slides` (`@avuny/workout-slides`), because the admin API in
`apps/platform-server` needs the same rules without importing this app. The tier
deviation from the scaffold's "crud" note is written down in that package's README.

Registration is one line in `src/index.ts` through the shared route table.
