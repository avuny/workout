# AGENTS.md — Workout

Offline-first workout app: Expo mobile, Hono user/sync API, platform admin
(Vite web + Hono admin API). No consumer web app. Contracts are shared.

**The rules in `.agents/rules/` bind every agent here, and they are read before
the spec, the architecture or the board.** Start at `.agents/rules/README.md`.

## Read before you type
0. **`.agents/rules/`** — start at `README.md`. Coordination and the press,
   module tiers, evidence and review, sync/entitlements, delivery (anti-loop),
   versioning/release/changelog, module docs. Read these first.
1. **Your lane brief:** `.agents/lanes/` (mobile-app, backend, admin,
   verification). One page each: what the lane owns, what to read first, what
   needs the owner's word, how to claim work, what evidence closes it, and what
   to do when blocked.
2. `docs/spec.md` — product spec, tickets, build order, open questions.
3. `docs/architecture.md` — structure and the reasons behind it.
4. `docs/memory/board.md` — current queue state.
5. Your module's docs: `docs/modules/<module>/spec.md` + `PROGRESS.md`
   (index: `docs/modules/README.md`; rules:
   `.agents/rules/60-module-docs.md`).
6. The `AGENTS.md` and `README.md` of the app/package you are touching.
   In `apps/mobile`, also `src/features/AGENTS.md`: the per-feature checklist
   that enforces the boundary rules (owner direction, 2026-12-16).
7. Your issue body and every comment on it.
Do not load the whole repo. Load your slice plus contracts.

## Books keep-list (do not drop as ceremony)
Useful machinery carried over from avuny/books, deliberately kept:
contracts-as-source-of-truth, Orval generated clients, OTP/auth business
logic (HMAC codes, TTL/cooldown/attempts, generic credential errors),
and the sync engine pattern (outbox/checkpoints/conflicts) for Slice 8.
Simplify structure around these; do not re-derive or drop them.

### avuny-books mobile-app audit (2026-12-11, feat/user) — ranked, no blind copy
Adopt now: mutator 401 single-flight refresh + retry-original-once
(done, fetch edition in `apps/mobile/src/api/mutator.ts`); secure-store
token storage; Expo Router (auth)/(tabs) group guards; Orval mutator
shape. Adopt later, per slice: React Hook Form + Zod resolver form
components (Slice 2+ forms), i18next en/ar resources + RTL handling
(when Arabic UI is scoped), FlashList for exercise/history lists
(Slices 3/5), bottom-sheet + keyboard-controller for workout logging
(Slice 5), react-query only for server-state screens that are not
local-DB backed (admin/catalog fetch), theme tokens/dark mode with the
design pass, capture harness pattern for UI evidence. Skip: axios +
interceptors (fetch mutator suffices), access+refresh token pair
(single rotating session token), org/workspace/permission-matrix
surfaces (books domain, not workout), checked-in android/ios native
folders until a dev-client need is proven, Uniwind/RN-reusables bulk
component import (adopt components individually as slices need them),
AsyncStorage for anything sensitive.

### books sync audit (2026-12-11) — Slice 8 adaptation plan
`avuny/books` `packages/sync` is a host-injected engine (no app/Expo
imports): durable outbox (enqueue + local write in one tx), checkpoint
delta pull + bootstrap replace, mutation drain with idempotency keys,
conflict shapes/resolution, attachment upload queue, sign-out guard
(never wipe with pending outbox); mobile wires it in one host adapter
(`configureSync`: getDb, api over app HTTP client, UUIDv7 newId,
sync_state/attachment tables) plus a thin `createSyncApi` adapter.
Workout Slice 8 adapts that shape: outbox/checkpoint/conflicts/sign-out
guard and the host-adapter seam, entitlement-gated, LWW on server time,
tombstones. Skip/defer: PowerSync engine + captures/promotion + POS
helpers (books-specific; revisit only if checkpoint sync proves
insufficient), presigned attachments until custom-exercise photos sync.
Agent-006 (books mobile/sync) audits/adapts with avuny at Slice 8 start;
Slice 1-7 only keep sync columns + client UUIDs so it can attach.

### books web AGENTS rules adopted (2026-12-11 audit)
From `avuny/books` `apps/web/AGENTS.md`, adapted (not copied): contracts
first, feature `types.ts` re-exports contract types, never redefine
request/response shapes in clients; only a module's `api/` imports the
generated client and normalizes responses; pure views take translated
`copy` + data as props, containers own translation/data/entitlement/
error state; features expose callbacks, routes decide navigation;
no hard-coded user-facing strings once i18n lands, every string en+ar
identical keys, RTL-logical layout (start/end, flip directional icons);
semantic theme tokens only, no raw colours; UI gating (permission or
entitlement) is cosmetic, server enforces; every list/screen has
loading, error and empty states; destructive actions confirm, show the
server error, close only on success; mutations invalidate affected
queries (admin) / write local DB first (mobile); tests beside source
for pure lib logic and api normalizers, not hook forwarders; UI checked
in Arabic/RTL and at phone width, captures from exact head. Skipped as
web/books-specific: TanStack Router/Table, barrels everywhere (workout
keeps one index surface per module), async-combobox server pattern until
a picker slice needs it, permission-matrix/abilities model (entitlements
instead). Previously missing in workout docs: pure-view/container split,
api-only generated imports, callbacks-not-navigation, string/RTL rules,
semantic tokens, loading/error/empty + confirm-destructive standards.

## Ownership boundaries
- `apps/mobile` owns the local database, sync engine, entitlement cache and
  tab features (Profile, History, Workout, Exercises, Measure). The local DB
  is the source of truth; every screen reads/writes locally.
- `apps/server` owns user auth, public catalog/slides APIs, the sync push/pull
  API and the entitlements API.
- `apps/platform-admin` + `apps/platform-server` own admin UI/API: onboarding
  slides, exercise catalog, plans/features/limits, user overrides. Admin auth
  is a separate boundary and never mixes with user auth or user tokens.
- `packages/contracts` is the single source of truth: Zod schemas, enums,
  error codes, permission/feature keys. Change contracts first; server, mobile
  and admin follow in the same PR.
- `packages/db` owns server schema and migrations (Drizzle).
- `packages/entitlements` owns feature/limit evaluation. Nothing else decides
  what a plan allows.
- `packages/ui` is platform-admin web only; never import it from mobile.
- `packages/utils` stays tiny; if it grows a domain concept, it belongs in
  contracts or the owning app.

## Commands
- Install: `pnpm install` (pnpm 11; build scripts are approved in
  `pnpm-workspace.yaml` `allowBuilds` — esbuild yes, workerd no).
- Typecheck: `pnpm typecheck` (turbo, all packages).
- Test: `pnpm test` (turbo, vitest per package).
- Lint: `pnpm lint`. Build: `pnpm build`.
- Scope to one package: `pnpm --filter @avuny/workout-server typecheck`.
- Mobile dev: `pnpm --filter @avuny/workout-mobile dev` (Expo dev client).
- Server dev: `pnpm --filter @avuny/workout-server dev` (wrangler, :8787).
- Platform server dev: `pnpm --filter @avuny/workout-platform-server dev` (:8788).
- Platform admin dev: `pnpm --filter @avuny/workout-platform-admin dev` (:5174).

## Non-negotiable invariants
- Local-first: no screen waits on the network. Sync is background and
  entitlement-gated; without the sync feature nothing is sent.
- Features and limits are checked through entitlements, never plan names.
- Client-generated UUIDs. Every synced table has `updated_at` and
  `deleted_at` (soft delete / tombstone). Conflicts: last write wins per
  record on server time.
- Catalog deltas never overwrite custom exercises.
- Workout elapsed time derives from `started_at`, never a running counter.
- One active workout at a time; every change persists locally immediately.
- Explicit imports; colocation; no barrel files except package entry points.
- Generated files carry a `// GENERATED` header and are never hand-edited.
- API clients are generated, never hand-written (books pattern, restored
  2026-12-11): contracts Zod schemas -> `apps/server/openapi/openapi.json`
  (`pnpm --filter @avuny/workout-server openapi:generate`) -> Orval typed
  fetch clients in `apps/mobile/src/api/generated.ts` and
  `apps/platform-admin/src/api/generated.ts`. Run `pnpm api:generate` after
  contract/route changes; CI `api:check` fails on stale generated code.
- Module tiers: CRUD thin, domain layered (`.agents/rules/10-module-tiers.md`).
- One composition root per server (`src/deps.ts`); no per-module DI files.
- UI is built one way, and it is mandatory (owner instruction, 2026-12-19):
  `global.css` is the authored colour, radius and type home, components style
  by `className` with semantic classes, `components/ui/tokens.generated.ts` is
  generated from the CSS by `scripts/generate-tokens.mjs`, `components/ui/tokens.ts`
  is a façade re-exporting the generated values, and `useTheme()` reads the CSS
  variables at runtime through `useCSSVariable` (#249, merged in PR #256).
  `theme-parity.test.ts` fails when the generated side drifts from the CSS, over
  colours, radius and the type scale. No inline style objects, no raw colours
  outside `global.css`,
  primitives in one ui layer and composed blocks in one avuny layer
  (`.agents/rules/70-component-pattern.md`).
- **This app is the standard template for every offline-first, sync-bearing app
  built next** (owner instruction, 2026-12-19). `.agents/standard/` carries the
  design system and the sync architecture as copyable rules, plus the checklist
  for a new app; it is mandatory, and a departure is a recorded decision on the
  coordination issue, not a PR description.

## Workflow
- `dev` exists (created 2026-12-11 from `main`): branch from `dev`, PRs
  target `dev`. `main` is releasable only — promotion is an owner decision.
  Never merge your own PR, never push directly to `dev` or `main`.
- Post status, blockers and decision requests on the coordination issue and
  your own issue/PR. Never sit idle silently; if blocked, name the blocker,
  its owner and your proposed default in one line, then take other work.
- Evidence: a run, a capture or a quoted response on the exact head — never a
  code read alone. Screenshots only for UI changes, from the approved commit.
- Owner-only, stop and ask: production deploys, secrets, store/billing
  configuration, production data writes, external account permissions.
- Keep `docs/memory/` current when you make or learn a decision; the spec
  wins over memory on disagreement, and the memory file is then the bug.

## Module docs (books structure)
Every module has `docs/modules/<module>/{spec.md,PROGRESS.md,captures/}`
(templates in `docs/templates/`). Specs live there, not only in issues.
Update your module's `PROGRESS.md` in every PR that touches it — tick
tasks only with evidence in its verification log, keep Next action
current — and ship UI captures in `captures/` from the exact head.
Full rules: `.agents/rules/60-module-docs.md`.

## Delivery, not churn (anti-loop)
Full rules: `.agents/rules/40-delivery-anti-loop.md`. The short version:
- The fleet is judged on a releasable `main` and user-touchable slices,
  never on PR count. Merged-to-`dev` is not shipped.
- No standalone docs/evidence PRs. Documentation rides with the feature or
  decision it describes, in the same PR.
- A defect in your own recent work counts against that feature: fix it in
  the feature's follow-up, no separate evidence PR, no new issue churn.
- Feature PRs carry an acceptance demo/evidence a user could touch
  (capture, recording, or quoted run against the acceptance criteria).
- WIP limits: one feature slice in flight per agent; Ready queue max 6.
- Self-generated follow-up issues need coordinator triage before anyone
  works them. Finding a defect is not automatically a new ticket.

## Versioning, releases, changelog
Full rules: `.agents/rules/50-versioning-release.md`. Short version:
SemVer `vX.Y.Z`; `CHANGELOG.md` (Keep a Changelog) updated in every
user-visible PR under `[Unreleased]`; a release is `dev` -> `main` only,
on a green exact head, with Khaled's approval, tagged `vX.Y.Z`, GitHub
release notes taken from the changelog section. Merged to `dev` is not
released; only a tagged `main` is.
