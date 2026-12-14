# Decisions

Newest first. Each entry: decision, date, source. A decision whose source
cannot be found does not count.

- **Admin auth is its own boundary; admins are seeded, never signed up.**
  2026-12-12, Slice 2 (#10): `apps/platform-server` carries `admin_users` /
  `admin_sessions`, its own sign-in, me and sign-out, 12-hour tokens and
  PBKDF2 passwords, and every admin route declares `slides:write` from the
  shared permission catalog. A mobile user session never reaches it. The first
  admin comes from `ADMIN_EMAIL`/`ADMIN_PASSWORD` once; a later boot leaves an
  existing account alone, there is no default for either value, and one set
  without the other refuses to start. Source: #10 scope ("admin auth
  boundary"), PR #19, `docs/modules/onboarding/spec.md` D2.
- **Admin sign-in is rate limited per calling client, not per account.**
  2026-12-12, owner direction (relayed): key it so one account cannot be
  locked out by an attacker spraying it and the limit is not bypassed by
  rotating the identifier; say in the PR what the limiter does and does not
  cover in a multi-isolate deploy. Applied as: counter keyed on
  `cf-connecting-ip` (proxy fallback `x-forwarded-for`), limit checked before
  the credential check, success clears the counter, counts live in isolate
  memory so a multi-isolate deploy enforces per isolate until a shared store
  lands. In a non-development environment a request with no client identity
  logs a warning naming the missing header and is counted under one shared
  key rather than served unthrottled; dev behaviour is unchanged. Source: owner
  directive 2026-12-12, PR #19 comment 7652128629.
- **Slides are deactivated, never hard-deleted.** 2026-12-12, Slice 2 design
  decision: `isActive` gates publication and ordering survives deactivation,
  so a mis-click never destroys authored content or the image behind it.
  Source: `docs/modules/onboarding/spec.md` D1, PR #19.
- **Migration numbers are allocated on #18, never self-picked.** 2026-12-12,
  coordinator rule: the mobile local-migration versions and the
  `packages/db` numbers are assigned on the sync issue so two slices cannot
  claim the same one. Slice 2 holds `0002_onboarding_slides` and
  `0003_admin_auth`, mobile v3 for the carousel cache. Source: #18 7648615402,
  PR #19.
- **Module docs live in `docs/modules/<module>/` with spec, PROGRESS and
  captures.** 2026-12-12, owner direction: PROGRESS.md is updated in every PR
  that touches the module, same PR, and evidence goes in its verification log
  against the exact head. Source: #18 7648486677, adopted in PR #19.
- **Mobile modules follow books web feature pattern.** 2026-12-11 12:32
  EET, owner direction: `apps/mobile/src/features/<module>/` with
  api/hooks/components/screens/lib/locales, colocated tests, index.ts
  surface, thin routes — same pattern as books `apps/web/src`. Auth
  migrated first on PR #9.
- **avuny-books mobile-app patterns audited, ranked in AGENTS.md.**
  2026-12-11 12:29 EET, owner direction: refresh-token mutator from
  `avuny/avuny-books` `feat/user` `apps/mobile-app/mutator` compared with
  workout PR #9; single-flight refresh + retry-original-once adopted into
  the fetch mutator (refresh failure never gates local access). Wider
  mobile-app audit recorded as adopt-now/adopt-later/skip in the AGENTS.md
  keep-list; no blind copy (axios, token pair, org surfaces skipped).

- **Working vertical slices, not module loops.** 2026-12-11 00:07 EET,
  owner direction: delivery restructured into slices a user can run end to
  end — Slice 1 working sign-up/sign-in/sign-out app with protected tabs
  (auth PR #9 is part of it, not done alone), Slice 2 onboarding images +
  admin app, then exercises catalog/list, custom exercises, workout
  logging/history, routines, entitlements/plans, sync, billing (epics
  #2, #10–#17). Each slice: acceptance demo + definition of done on the
  exact merged head; social/guest/linking (#4–#7) are non-blocking
  extensions after Slice 1 ships.
- **Anti-loop delivery rules adopted from the books lesson.** 2026-12-10
  23:56 EET, owner direction: freeze standalone docs/evidence PRs (docs ride
  with the feature or decision), cap fix-of-fix work (a defect in own recent
  work counts against that feature, no separate evidence PR), judge the fleet
  on a releasable `main`/user-touchable slice rather than PR count, feature
  PRs need acceptance demo/evidence, WIP limits apply, and self-generated
  follow-up issues require coordinator triage before work starts. Encoded in
  `AGENTS.md` and `.agents/rules/40-delivery-anti-loop.md`.
- **Agent files completed, not stubs.** 2026-12-10, owner direction: root and
  per-app `AGENTS.md`, `.agents/rules/*`, `.agents/workflows/new-module.md`
  and `docs/memory/*` carry full operational content from the scaffold PR.
- **Better structure, not a blind copy of books.** 2026-12-10, owner
  direction: keep contracts/services/tenant scoping; add CRUD vs domain
  module tiers, one composition root per server, route-builder helper,
  single-source error codes, catalogue-driven permissions, no barrels or
  tiny packages. No consumer web app; contracts kept.
- **Admin API is a separate app.** 2026-12-10, scaffold: platform-admin +
  platform-server own slides/catalog/plans/overrides with an auth boundary
  separate from user auth.
- **Local DB is mobile truth.** Spec principle: background sync only when
  entitled; client UUIDs; `updated_at`/`deleted_at` on synced tables;
  last-write-wins on server time; deletes as tombstones.
- **Entitlements, never plan names.** Spec principle: features/limits are
  evaluated through entitlements on client and server.
- **pnpm build scripts approved in workspace.** 2026-12-10, CI fix:
  `allowBuilds: esbuild: true, workerd: false` in `pnpm-workspace.yaml`;
  without it pnpm 11 fails install with `ERR_PNPM_IGNORED_BUILDS`.

Open, not decided (see `docs/spec.md`): Instagram vs Apple sign-in, billing
provider, guest/account merge winner, Free-tier export, custom-exercise and
history limits.

## 2026-12-11 — Orval generation restored; email verified by OTP
- Khaled: email verification is by OTP, reusing books OTP business logic
  (6-digit code, HMAC-hashed storage, 10-min TTL, 60s resend cooldown,
  5 attempts, 5 sends/hour, en/ar errors); unverified accounts still use
  the app locally. Forgot-password uses the same OTP machinery.
- Khaled: Orval was useful in books and must not be abandoned. Contracts ->
  OpenAPI JSON -> Orval clients for mobile + platform-admin, generated-code
  markers, CI freshness check (`pnpm api:check`).

- 12 Dec 2026 19:41 EET Khaled: rename routine (P2-S3/#14) to workout template inside Workout tab; routine = programme across days with progression/adherence/progress, future nutrition/diet module attached; tabs decision pending, no sixth tab now; reference photos not added to repo.
