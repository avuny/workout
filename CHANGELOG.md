# Changelog

All notable changes to avuny/workout are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Release process and bump rules: `.agents/rules/50-versioning-release.md`.

## [Unreleased]

### Changed

- Workout and Exercises, including creating a workout and creating an
  exercise, now use the app's design system: clear headings, grouped
  sections, cards for templates and exercises, proper buttons for Start,
  Edit, Create and Save, and filter chips that show what is selected.
  The same screens read correctly in light and dark mode and in Arabic.

### Fixed

- The saved-account chip on Log In now takes its accessibility labels from
  the string catalogue instead of hardcoded English, and its remove target
  is a full 44pt box. The select field's option sheet now caps its height
  and scrolls long lists, reports whether it is expanded, and its backdrop
  is a labelled button (issue 282).
- The template editor now names itself: opening Create template shows
  a "New template" heading and editing one shows "Edit template", in
  English and Arabic, instead of starting straight at the title field
  with no screen title (issue 230).
- The Exercises screen now reads in Arabic in the Arabic locale
  (issue 231): the primary button, every filter chip and the row
  subtitles use the Arabic catalogue, including all equipment,
  muscle and exercise-type labels, instead of falling back to English.
- The exercise filter chip rows now fade into the background at the edge
  they scroll under (issue 229), so a chip cut by the screen edge reads
  as "more this way" instead of a word chopped in half. The fade sits on
  the trailing edge in both directions and does not block taps or
  scrolling on the faded strip.
- The tab screens no longer print their name twice, the Workout tab no
  longer shows "Quick start" or "Start workout" headings with nothing of
  their own under them, and the exercise filter chips no longer clip
  mid-word at the screen edge (issue 65).
- The template editor now sits on the app's themed background with its
  first field clear of the status bar, in light and dark mode and in the
  loading and error states too (issue 220). The editor view was styled
  earlier; the route around it still showed the platform light sheet in
  dark mode.
- Dark-mode captures no longer carry a bright band across the auth forms
  (issue 175): the band was the emulator keyboard photographed open in the
  filled state (and on Verify Email, whose first code box auto-focuses, in
  the empty state too), not the fields, which were already dark. The capture
  harness records where the keyboard sat in each frame and the gate scans
  the app surface above it, naming the region it scanned; the gate's band
  check now covers that whole surface instead of only the header zone -
  measuring each band's bright neutral share, so a primary button that is
  the same green in both schemes is not called a light band - and the kit
  inputs ask the platform for a keyboard in the resolved scheme where the
  platform lets the app say so.
- `SegmentedTabs` no longer crashes with one option or divides by zero with
  zero options (issue 167): the sliding indicator renders only at two or
  more options, one option renders its segment without an indicator, and
  zero options renders the empty track. No current caller passes fewer than
  two options, so no screen changes.
- Switching between Log In and Sign Up swaps the segment in place instead of
  pushing a new route (issue 211): the hero band, sheet and segmented control
  stay mounted and only the form below changes, so the switch no longer feels
  like a new page and back no longer walks through every toggle. `/sign-in`
  and `/sign-up` remain entry points landing on their own state; Forgot
  Password and Verify Email stay separate routes with no segmented control.
- Arabic Workout tab: the template and exercise rows lay out inside the
  content column instead of running off the leading edge (issue 179). The
  Quick start block now carries the same 16pt inset as the rest of the
  Workout tab, the long exercise-name line is width-constrained so it
  wraps rather than overflowing, and each piece of content takes its
  writing direction from the content itself - English names lay out LTR
  inside an Arabic screen, Arabic names lay out RTL inside an English one
  (`i18n/content-direction.ts`). No copy changed, no chrome moved.

### Added

- Settings screen behind the Profile tab's gear (issue 246): Language
  (changes the app's language and persists it), Units (weight only,
  the same stored key the in-session kg/lb toggle writes), Theme
  (system/light/dark stored choice) and Getting Started (replays the
  onboarding carousel), in English and Arabic, light and dark. Only
  rows with something behind them are drawn; there is no About row
  until the app carries a real version.
- Accessibility labels resolve through the string catalogue (issue
  131): password reveal (Show/Hide), OTP digit boxes and workout/history
  set-field labels are catalogue keys passed to the kit as copy props.
  No Arabic copy has been supplied for them yet, so they fall back to
  English visibly, named in tests. Log In and its avatar chip labels
  still wait for that screen's owner.
- Workout, exercises, templates and history strings resolve through the
  string catalogue (issue 131): containers build their copy with `t()`
  instead of picking a contracts locale object, and the exercises
  screen's inline English is extracted. Arabic entries are the shipped
  contracts strings carried across unchanged; exercises keys with no
  shipped Arabic fall back to English visibly, named in tests. No
  visual change in English; Log In adoption still waits for its owner.
- Auth restyle stage 2 (issue 150, spec `docs/modules/design-system/auth-restyle.md`):
  the four components the restyle composes screens from, each with its states and
  a test per state - `AuthHeader` (28% hero, radial glow, brand lockup, title and
  subtitle), `SegmentedTabs` (sliding white pill on a neutral track, selection
  haptic, Reduce Motion respected), `AuthInput` (52pt field, focus ring, error
  state, password reveal) and `SocialButton` (52pt outlined, brand mark as a
  slot). No screen uses them yet, so nothing visual changes in this stage. One
  recorded departure: the segmented indicator animates with `Animated` from
  react-native rather than Reanimated, which stage 1 dropped after its Gradle
  config broke the release build.
- Auth restyle stage 1 (issue 150, spec `docs/modules/design-system/auth-restyle.md`):
  Inter 400/500/600/700 loaded through `expo-font` from the bundled
  `@expo-google-fonts/inter` files and held behind `FontGate` so no screen paints
  in the system face, plus the restyle token set (colour, radius, spacing, type
  and control sizes) as a second named set. Nothing visual changes in this stage:
  no component reads the new tokens yet, and the existing tokens are untouched.
  Dependencies added: `expo-font`, `@expo-google-fonts/inter`,
  `react-native-svg`, `expo-haptics`, `expo-linear-gradient`,
  `lucide-react-native`. (`react-native-reanimated` and `react-native-worklets`
  were added and then dropped from this stage; they are absent from
  `package.json` at this head, and stage 2 decides their shape on its own
  terms.)

### Changed
- OTP arrival focus is box one in Arabic too (#168): the first box
  auto-focuses, so RTL no longer lands the first keystroke in box six.

- Verify Email fits a small phone (#142): while the keyboard is open on a
  short device the header compacts (brand tile drops, gaps tighten, column
  top-aligns) so the code boxes and the primary sit in one frame above the
  keyboard, and the full composition returns when it closes. The OTP row
  also shrinks its boxes to a narrow container instead of clipping the
  first box off a 320pt screen; tall devices keep 48pt boxes.
- Onboarding screens held to the design standard: title, body and Skip
  now read their type roles, Skip keeps a 44pt touch target while staying
  a demoted text link clear of the navigation bar, and the actions
  anchor to the bottom of the screen instead of trailing the copy.
- OTP code boxes no longer paint a grey first box on arrival (#140):
  the boxes have no pressable ancestor for the platform highlight to
  draw on, and the plain wrapper clips to the box radius.
- Tab bar cut from five tabs to three (issue 153): Profile, Exercises, Workout.
  History moved inside the Workout tab as the second segment of a segmented
  control, and Measure came out of the bar. Both routes stay in the tree, so a
  deep link to either still resolves; nothing in the app navigates to them any
  more. The segment uses the existing kit control until the restyled
  `SegmentedTabs` lands with auth restyle stage 2.
- Brand tile contrast fixed (#145): the tint behind the brand mark
  deepened in light and lifted in dark, so the mark clears its tile
  in dark (2.13:1, was 1.32:1) and the tile keeps a quiet edge in
  light (1.27:1 against the page, was 1.10:1). Both pairs are pinned
  by a contrast test beside the token values.
- Sign Up screen rebuilt to the mockup from the design kit: hero band
  with "Create Your Account", Log In / Sign Up segments, labelled
  fields with icons, placeholders and a password reveal, a live
  "Minimum 8 characters" rule, one filled Create Account action, and
  Google/Apple with their brand marks. Duplicate email or username
  errors now land on the field that owns them.
- Verify Your Email screen rebuilt to the mockup from the design kit:
  brand mark in the tinted square, six-box code field, filled Verify
  and ghost Continue to App (disabled until verification succeeds),
  and a resend countdown derived from the server's availability
  instant so backgrounding cannot stretch it.
- The admin audit trail now persists in the database when one is
  configured, so it survives restarts instead of resetting; the panel
  shows the newest entries and names how much older history exists
  beyond that window.
- Catalog API route (`GET /catalog/exercises`) now runs on Hono OpenAPI
  (`OpenAPIHono`/`createRoute`) with the shared contract schema as the
  route schema, so its OpenAPI path is derived from the route instead
  of hand-assembled beside it (OpenAPI chain step 2). No API behaviour
  change: ETag/304, cache headers and the typed error body are pinned
  by tests.
- Auth API routes now run on Hono OpenAPI (`OpenAPIHono`/`createRoute`)
  with the shared contract schemas as the route schemas, so the OpenAPI
  document's auth paths are derived from the routes instead of
  hand-assembled beside them; a CI check now fails on hand-rolled
  `fetch(`/base-URL use outside the generated-client folder in the
  client apps (seven known files allowlisted, shrinking only). No API
  behaviour change.

### Fixed

- A merge can no longer land unreviewed in silence (issue 198): the new
  `approval-at-head` check fails unless a non-author `APPROVED` review's
  `commit_id` equals the PR's current head, re-running on review
  submitted/dismissed/edited as well as on push; draft PRs are exempt
  and say so. Without branch protection it makes a bad merge visible
  and attributable rather than impossible.
- CI capture legs no longer queue for hours or hang for six (issue 195):
  both capture matrices cap at `max-parallel: 2` (at most four emulator
  jobs per run, inside the account-wide concurrency plateau shared with
  avuny/books) and each capture job times out at 20 minutes instead of
  GitHub's 360-minute default, so a hung leg frees its runner slot.
- CI capture gate no longer skips silently (issue 182): emulator packages
  are provisioned with a bounded retry before the emulator action runs, and
  the `gate` job runs on `!cancelled()` and fails naming the leg when a
  capture leg did not provision, instead of being skipped with no verdict.
- A returning guest is no longer sent back to onboarding on every cold start
  (issue 171): the entry guard gave onboarding priority even when a session or a
  guest already existed, so a guest who entered from the sign-in screen - and so
  never completed onboarding - met it again on every relaunch. Onboarding now
  only wins for a genuinely first run, and the flag still gates that case.
- "Continue Without an Account" works on a release build (issue 165): the guest
  action called `crypto.randomUUID()` bare, which Hermes does not always provide,
  so the handler threw before it could navigate and the button did nothing at all
  on a device while every test passed. It now uses the same guarded id helper the
  rest of the auth code already had.
- Live signup no longer 500s on the deployed backend: password hashing
  used 600,000 PBKDF2 iterations, above Cloudflare Workers' 100,000 cap,
  so the first production registration failed. Hashing now uses the
  platform maximum, and the health check logs why the database is
  unreachable instead of only reporting it down.

### Added

- Mobile sync transport (#16 transport swap): the app now runs one
  background sync pass on launch/foreground through the generated
  API client — push of the durable outbox, pull since the stored
  cursor — gated on the `sync` entitlement feature (guests and
  unentitled accounts send nothing, local data stays the source of
  truth, UI never waits on it). Server persistence is still
  in-memory-first pending the Neon/Worker owner steps, so live
  sync is not claimed yet.
- Server sync push/pull endpoint (#16 server slice): authenticated
  `POST /sync/push` and `POST /sync/pull` gated server-side on the
  `sync` entitlement feature, with idempotency-key dedupe,
  server-time last-write-wins, tombstones, cursor pull, per-change
  typed rejections, and the over-limit guard bound inside the push
  transaction. Persistence is in-memory-first with the Drizzle
  schema and migration `0008` named; applying it to Neon and
  redeploying the Worker remain owner steps, so live sync is not
  claimed yet.
- Server-side over-limit guard (#15 slice 7): the entitlements
  service now refuses a write that would exceed the caller's
  effective limit with a typed `LIMIT_EXCEEDED` (403) error,
  honouring overrides and treating a null cap as unlimited. No
  server write route exists yet, so nothing user-visible changes
  until the sync push endpoint calls the guard.
- Admin user-overrides screen (#15 slice 5): the platform admin now has
  a User overrides section to grant one user a plan and/or custom
  limits with a mandatory expiry, edit or revoke the grant, and
  preview the effective entitlements that user resolves to before
  saving. Grants still live in the in-memory store until the shared
  database binding lands, so they do not yet reach phones.
- Admin per-user entitlement overrides (#15 slice 4): platform admin API
  can now grant one user a plan and/or custom limits with a mandatory
  expiry, edit or revoke the grant, and preview the effective
  entitlements that user resolves to, behind the `users:override`
  permission with every change audit-logged and versioned. The store is
  in memory until the shared database binding lands, so grants do not
  yet reach phones.
- Account linking (#6): Profile now lists your sign-in methods
  (password plus linked Google/Facebook/Apple identities) and can
  unlink a provider after confirmation, in English and Arabic. The
  server refuses to unlink your last remaining sign-in method.
  Provider sign-in itself is not available yet, so linking a new
  provider cannot start from the app today and the app says so.
- Admin plans and limits (#27): platform admin now has a Plans and limits
  section — create and edit plan definitions (features on/off, numeric
  limits, blank = unlimited), choose the default plan guests get, and
  deactivate/reactivate plans, behind the `plans:write` permission with
  every change audit-logged and versioned. Seeded Free/Pro defaults match
  the entitlements seed; the store is in memory until the shared database
  binding lands, so edits do not yet reach phones.
- Mobile entitlement cache + limit enforcement (#15 slice 3):
  entitlements refresh on launch into a local cache (migration
  v9), keep applying offline for a 7-day grace period, then fall
  back to guest/Free limits without locking existing data;
  creating templates, workout exercises or custom exercises past
  the plan limit shows an upgrade prompt instead of saving.
- Sign-out now asks first: the confirmation explains that your workouts,
  templates and exercises stay on this device and come back when you sign
  in again with the same account, in English and Arabic.
- Admin audit trail (#27): every successful platform-admin mutation is
  recorded with the acting admin, the action, the route and the time, and
  readable at `GET /admin/audit` behind the new `audit:read` permission.
  Bounded in memory until the admin server has a database; request bodies
  and refused writes are deliberately not recorded.
- Backend deploy readiness (Cloudflare Worker + Neon): Drizzle
  auth/guest-claim repositories on the Neon HTTP driver, Resend OTP
  mailer, named fail-closed production env validation, `/health`
  database readiness, `.env.example` files, and the owner deploy
  checklist in `docs/deploy.md`. The owner sets secrets and deploys.
- Mobile forgot-password screen (#45): "Forgot password" on sign-in opens a
  reset flow (email/username, then the 6-digit code and a new password)
  wired to the existing server OTP reset, which signs out other sessions.
  The response stays generic for unknown accounts, and the screen says
  honestly when email delivery is not configured and no code was sent.
- Slice 1 saved accounts (#26, PR pending): the sign-in screen offers up to
  three previously used accounts as one tap, and each can be removed. Only
  the identity is stored locally (email, username, last used); no token or
  password is kept for a signed-out account, so switching accounts still
  means signing in.
- Slice 1 guest mode (PR #35, #7): use the app with no account, then sign
  up and keep your custom exercises, logged workouts and templates. The guest session is a local marker;
  on sign-up the app claims the guest's own rows, exercises and workouts, by
  their client UUIDs (`POST /auth/guest/claim`, per-entry results) and
  re-owns them locally, and a failed claim keeps the marker so the next foreground
  retries. A row another account already owns comes back as a conflict and
  never blocks the rest of the batch. Device captures for the guest path
  are owed at the `dev` -> `main` release gate.
- Slice 5 workout logging + history (PR #21, #13): local-first
  workout/history modules on the exercises catalog, SQLite migration
  v5, en/ar copy with a shared app-wide locale source.
- Workout templates in the Workout tab Quick start: save a reusable
  session, start a workout from it, and choose after finishing whether
  the template follows your performed values. Example templates are
  read-only.
- Versioning, release and changelog convention adopted (SemVer, tagged
  `dev` -> `main` releases, GitHub release notes from this file).
- Slice 1 working auth app on `dev`: email/password sign-up and sign-in,
  email OTP verification, forgot-password reset, silent token refresh,
  protected tabs, offline-first local database (Drizzle + expo-sqlite).
  Not yet released: device captures, a real email provider and Postgres
  are still owed before the first `main` release.
- Slice 3 exercises catalog (in progress, PR #31 draft): seeded offline
  catalog + list/search/filters/Recent on local SQLite (migration v4),
  catalog contracts, public delta route `GET /catalog/exercises` with
  ETag/304, background mobile delta sync that never overwrites custom
  exercises. Admin catalog UI waits on the Slice 2 shell (PR #19).
- Slice 2a onboarding public half: `GET /onboarding/slides` with ETag/304,
  regenerated OpenAPI and both clients, mobile carousel backed by a SQLite
  cache (migration 0002), shared slide contracts and domain. Admin
  authoring remains in PR #19.

## [0.0.0] - 2026-12-11

### Added

- Initial scaffold on `main`: Expo mobile shell, Hono user/sync API,
  platform admin (Vite + Hono admin API), shared contracts package,
  agent rules and seeded project memory. No user-facing features.
