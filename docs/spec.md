# Workout App — Spec and Tickets (Draft v1)

Offline-first mobile app plus platform admin. Local DB is source of truth; every
screen reads/writes locally, sync runs in background. Configurable content lives in
platform admin (onboarding slides, exercise catalog, plans, features, limits).
Client-generated UUIDs; synced tables have `updated_at`/`deleted_at`. Per-module
specs, progress and captures live in `docs/modules/<module>/` (see
`docs/modules/README.md` and `.agents/rules/60-module-docs.md`); this file
stays the product-level spec. Features and
limits checked through entitlements, never plan names. Tabs: Profile, History,
Workout, Exercises, Measure (deferrable).

## Phase 1 — Mobile shell
- Sign-up: email/password (validated, duplicate error, verification email, unverified
  can use app locally); Google/Facebook OAuth (name/avatar import, cancel = no error);
  decision ticket: Instagram (via Facebook only) vs Sign in with Apple (required on
  iOS with social login); account linking by verified email, last method cannot unlink;
  guest mode with data migration on sign-up.
- Sign-in: email or username, generic credential error, rate limiting; social sign-in
  creates account for unknown email; forgot password (expiring link, other sessions
  signed out); secure token storage, silent refresh, offline use never blocked,
  sign-out explains local data; saved accounts optional.
- Onboarding carousel: admin slide CRUD/reorder/activate, image validation; public
  cacheable slides API (ETag/version); mobile swipe carousel, cached + bundled defaults.
- Tabs shell: five tabs, preserved state, empty states.

## Phase 2 — Database and sync
- Exercises: fields id/name/equipment/primary+secondary muscles/type/asset_url/
  is_custom/owner + sync columns; equipment and muscle enums and 8 exercise types in
  contracts. Local schema+migrations; seeded versioned catalog with deltas never
  overwriting custom; on-demand cached images (LRU cap, placeholder); offline list/
  search/filters with Recent; custom exercises sync when plan allows.
- Workouts: workout → ordered workout_exercises → sets; kg storage, kg/lb display;
  start/add/reorder/remove, set logging by type, rest timer (default 120s), previous
  hints, elapsed from started_at, minimized bar, one active workout persisted
  immediately, finish/discard, save-as-routine, history CRUD.
- Routines: reusable workout copy; create/edit, save from workout, start copies,
  optional update-from-workout (default no).
- Sync: outbox change tracking surviving restarts; batched push with idempotency keys,
  pull by cursor, backoff retries; last-write-wins by server time, tombstone deletes;
  entitlement gate (no sync feature = nothing sent, fully local); new-device restore.

## Phase 3 — Plans, features, limits
Plan/Feature/Limit model editable in admin, versioned, no app release. Entitlements
API (plan, expiry, version); client cache + 7-day offline grace, guests = Free;
limit enforcement client + server with upgrade prompts; feature gating; store billing
with server receipt verification + restore; downgrade keeps data readable/editable,
blocks new over-limit items, sync stops cleanly; admin per-user overrides with expiry.
Admin scope: slides, catalog/images, plans/features/limits, overrides.

## Open questions
Free accounts/new-phone data/export; guest-account merge conflicts; Instagram vs
Apple; limits on custom exercises/history; billing provider vs wrapper.

## Build order
1. Phase 1 slices 1, 2, 4. 2. Exercises, workouts, routines. 3. Plan model,
entitlements API, limit enforcement. 4. Sync, then billing. 5. Carousel after admin.
