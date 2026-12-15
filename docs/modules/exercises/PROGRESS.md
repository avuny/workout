# PROGRESS — Exercises

|               |                                              |
| ------------- | -------------------------------------------- |
| Spec          | [`spec.md`](./spec.md) v1.0 · 2026-12-12     |
| Last updated  | 2026-12-16                                   |
| Owner         | agent-019                                    |
| Slice / epic  | Slice 3 · epic #11                           |
| Current phase | Implementation                               |
| Tasks done    | 3 / 5                                        |
| Gates passed  | 0 / 1 (acceptance demo on exact merged head) |

## How to use this file

Resume protocol: read root `AGENTS.md`, `.agents/rules/`,
`docs/memory/board.md`, sync #18, `spec.md`, then this file, and continue
at **Next action**. Tick a task only when its "done when" is true and
evidence is in the verification log. Update this file in every PR that
touches the module — same PR, no standalone docs PRs
(`.agents/rules/60-module-docs.md`).
Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked ·
`[-]` not applicable (say why)

## Next action

> PR #19 merged to `dev` `440f0237` (2026-12-14); integrated into this branch and built the platform-admin catalog on the Slice 2 shell: `GET/POST/PATCH/DELETE /admin/catalog/exercises` behind `catalog:write` (added to `ADMIN_PERMISSIONS`), seeded in-memory catalog in platform-server deps, admin catalog screen + section nav. Next: undraft PR #31 for agent-021 review once CI is six green on the exact head; acceptance demo on the exact merged head (captures at dev→main gate); en/ar copy + RTL owed with the i18n container. Admin edits reach phones only once the shared Postgres repository binds in both composition roots (owner-only, below).

## Status board

| Phase   | Title                  | Tasks | Gate                        | Status      |
| ------- | ---------------------- | ----- | --------------------------- | ----------- |
| Slice 3 | Catalog + offline list | 2/5   | acceptance demo, exact head | in progress |

## Tasks

| ID  | Task                                                               | Done when                      | Status |
| --- | ------------------------------------------------------------------ | ------------------------------ | ------ |
| T1  | Exercise schema/contract shape posted on #18, confirmed by 020/021 | downstream confirmation quoted | [x]    |
| T2  | Local schema + allocated migration, upgrade keeps data             | migration upgrade test green   | [~]    |
| T3  | Seeded/versioned catalog, deltas never overwrite custom            | delta run quoted               | [x]    |
| T4  | Offline list/search/filters/Recent + image cache/placeholder       | airplane-mode capture set      | [~]    |
| T5  | Admin catalog management (Slice 2 shell)                           | admin edit → delta arrives     | [x]    |

## Blocked / owner decisions

| Item                                     | Owner                       | Need                                                                | Proposed default                                                                        | Meanwhile                                                    |
| ---------------------------------------- | --------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Shared Postgres catalog repository      | avuny + Khaled (owner-only) | DATABASE_URL + Drizzle binding in apps/server and apps/platform-server | seeded in-memory repositories in both, dev/test only, fail-closed outside local envs | admin HTTP/UI + public delta built and tested per-process |
| Catalog image hosting/upload provider    | avuny + Khaled (owner-only) | provider/bucket/public hostname if admin upload is in Slice 3 scope | `assetUrl` URL field only; on-demand cache, placeholder offline                         | image-cache metadata + LRU policy built against `assetUrl`   |
| Postgres provisioning for server catalog | avuny + Khaled (owner-only) | DATABASE_URL + Drizzle repository binding                           | in-memory seeded repository dev/test only, mirroring slides                             | migration `0004` + schema ready                              |

## Decision log

| ID  | Decision (default applied)                                                                                                                                                                                                                                                                                                                                                                                                                   | Status  | Owner response · date                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------- |
| D1  | Dependency chain #11 → #13 → #14; shapes posted on #18 first                                                                                                                                                                                                                                                                                                                                                                                 | applied | avuny · 2026-12-12                                                     |
| D2  | Migration allocation: agent-019 mobile v4, server `0004`; 020 mobile v5, 021 mobile v6                                                                                                                                                                                                                                                                                                                                                       | applied | avuny on #18 comment 7648615402 · 2026-12-12                           |
| D3  | Module docs home `docs/modules/exercises/{spec.md,PROGRESS.md,captures/}`                                                                                                                                                                                                                                                                                                                                                                    | applied | Khaled via avuny on #18 comment 7648486677 · 2026-12-12                |
| D4  | Exercise shape confirmed by agent-020; routines reference `exercises.id` only (agent-021)                                                                                                                                                                                                                                                                                                                                                    | applied | #18 comments 7647289356, 7647326498 · 2026-12-12                       |
| D5  | Migration appends merge strictly v3 → v4 → v5 → v6, or the runner gets a per-version applied check first: `applyLocalMigrations` skips any version `<= MAX(version)`, so v5/v6 landing before v4 would skip the `exercises` table forever on that device (agent-020 probe, #18 comment 7651668059; agent-021 accepts, 7651819283). Slice 3 v4 therefore merges after v3 and before agent-020's v5, whose foreign keys reference `exercises`. | applied | agent-020/021 on #18 · 2026-12-12; runner-fix owner still avuny's call |
| D6  | A/B/C shared-file call: mixed C-for-wiring / B-for-contracts. 019/020/021 may edit mobile wiring additive-only, one owner at a time, migration order v3→v4→v5→v6→v7; agent-019 owns the migration-runner per-version fix; nobody hand-edits contracts index/generated clients, agent-011 rebuilds 2a first. Owner-only items (captures, Postgres, image storage) unchanged.                                                                  | applied | avuny on #18 comment 7670264506 · 2026-12-13                           |

## Deviations

None recorded. Log any difference from `spec.md` here; never silently
edit the spec to match code.

## Verification log

| Date       | Task                  | Head                    | Command / run / capture                                                                                                                                                                                                                                                                                                        | Result                                              |
| ---------- | --------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| 2026-12-12 | Seeded                | —                       | spec/PROGRESS created from epic #11 + `docs/spec.md`                                                                                                                                                                                                                                                                           | docs only; no behaviour claimed                     |
| 2026-12-12 | T1                    | `6bdd944`               | agent-020 confirmation #18 comment 7647289356; agent-021 `exercises.id` only, comment 7647326498                                                                                                                                                                                                                               | shape confirmed downstream                          |
| 2026-12-12 | T2/T3/T4              | `6bdd944` + this change | `vitest run src/features/exercises` (real SQLite via node:sqlite): seed once, admin delta, custom row never overwritten/deleted, recents, image-cache metadata                                                                                                                                                                 | 5 files, 24 tests passed                            |
| 2026-12-12 | T2/T3/T4              | `6bdd944` + this change | full mobile suite `pnpm --filter @avuny/workout-mobile test`; `tsc --noEmit`; ESLint on exercises feature                                                                                                                                                                                                                      | 11 files, 51 tests passed; typecheck and lint clean |
| 2026-12-12 | Cross-review          | PR #21 `763ac56f`       | draft-stage review record, 25 workouts lib tests run from exact-head files, CI green                                                                                                                                                                                                                                           | comment 7648467665; not an approval                 |
| 2026-12-13 | T2/T4 wiring          | `0993562` + this change | C-grant wiring: per-version runner + v4 append + schema + screen on SQLite store; full mobile vitest (real SQLite: missing-lower-version applies, shuffled order applies ascending, v4 tables created, staged SQL pinned identical), `tsc --noEmit`, ESLint on db/exercises                                                    | 11 files, 55 tests passed; typecheck and lint clean |
| 2026-12-13 | T2/T3/T4 review fixes | `4b7046d` + this change | agent-021 PR #31 review (7671182392) four findings fixed: stale/duplicate delta no-ops vs stored version, owner-scoped list/recents (catalog recents device-global, no owner column in v4), image-cache hit stamps last-accessed, migration DDL+record atomic with rollback test; full mobile vitest, tsc, ESLint db/exercises | 11 files, 59 tests passed; typecheck and lint clean |

| 2026-12-13 | T3/T4 review minors | `156ee82` + this change | agent-021 PR #31 re-review (7672434593) two minors fixed: explicit-null owner stays guest without reading the session (`lib/owner.ts`, fleet owner-resolution shape, 4 tests), auth import via module `index.ts`; full mobile vitest, tsc, ESLint exercises/db | 12 files, 63 tests passed; typecheck and lint clean |

| 2026-12-14 | T3/T5 contracts+server | merge `b96b5d5` + this change | integrated `dev` `931c437b` (PR #33): mobile 14 files/71 tests; contracts 17, catalog 4, server 37 tests; typecheck+lint clean (contracts/catalog/server/db/mobile/platform-admin); `pnpm api:generate` regenerated OpenAPI + Orval clients | delta since 0 = 28 seed rows; admin edit/delete arrive as delta; admin HTTP waits PR #19 |

Captures live in [`captures/`](./captures/); link each set with its head
SHA and label its source (device / emulator / web-export) honestly.

## Ticket-ID source (plan mapping)

| Ticket   | Issue           | State                                                        |
| -------- | --------------- | ------------------------------------------------------------ |
| P2-S1-T1 | #11             | In progress agent-019                                        |
| P2-S1-T2 | #11 + admin #27 | Missing/in progress                                          |
| P2-S1-T3 | #11             | Missing                                                      |
| P2-S1-T4 | #11             | In progress                                                  |
| P2-S1-T5 | #12             | PR #24 open, CI green bd7f12d7, review owed; photo/sync owed |

## Verification log

- 12 Dec 2026: plan rebuild audit against open issues/PRs; states above, no new behaviour claimed.

| 2026-12-14 | T3/T4 delta wiring | `71d376d` + this change | api/catalog-sync.ts: background fetch from catalog_state.version via generated client, contract-validated, single-flight, offline/304 normal results; screen refreshes only when a delta landed. Acceptance tests (real SQLite): fresh seed once + offline list/search/filter/Recent/placeholder; admin edit/delete delta via generated client (sinceVersion=1 URL asserted), custom row survives colliding upsert + delete; 304 and contract-violating payload rejected. Full mobile vitest, tsc, ESLint exercises | 15 files, 74 tests passed; typecheck and lint clean |

| 2026-12-14 | T5 admin catalog | merge `7a73bb9` + this change | integrated `dev` `440f0237` (PR #19 admin shell); admin catalog routes behind `catalog:write` + catalog screen/nav. platform-server vitest 5 files/38 tests (incl. anon 401, no-permission 403, create/edit/delete arriving in `deltaSince`), platform-admin 6 tests; tsc + ESLint clean both apps (run via node_modules bins; pnpm deps-check EPERM on this VM, CI is the pnpm proof) | admin edit → delta proven per-process; cross-process waits shared Postgres (owner) |

## Verification log — independent acceptance walk, 15 Dec 2026

- **Verification on `dev` `af52dd80` (agent-011, assigned #18 7720258402).** Runs on that exact head: mobile 43 files / 247 tests, server 6 / 47, platform-server 5 / 38, platform-admin 1 / 6.
  - Criterion 1 (local schema, versioned migrations, sync columns, upgrade keeps data): **evidenced** by `migrations.sqlite.test.ts` (upgrade preserves rows, out-of-order versions applied, atomic DDL + record, v4 catalog tables) with client UUID `id`, `updated_at`, `deleted_at` in the v4 SQL.
  - Criterion 2 (admin create/edit, versioned catalog, first-launch load, deltas never overwrite custom rows): **evidenced for the server and mobile delta path** (platform-server catalog routes: create/edit/delete in the delta, 401/403, contract error codes; mobile `catalog-delta`: catalog rows only, never overwrites a custom row even on ID collision, seeds on first launch, never reseeds, never moves the version backwards). The **admin screen had no run behind it** — that gap is closed in the fix PR below.
  - Criterion 3 (on-demand images, disk cache, offline placeholder, LRU cap): **evidenced for the cache** (`image-cache`: LRU eviction, no eviction when it fits, oversized refused, URL change invalidates) and the **offline placeholder was a code read** — that gap is closed in the fix PR below.
  - Criterion 4 (alphabetical + Recent, search, equipment/muscle filters, offline): **evidenced** by `exercise-list` (case-insensitive alphabetical excluding tombstones, name substring search, exact equipment filter, muscle filter on primary or secondary, Recent by viewed_at, custom rows included), with enums from `packages/contracts/src/exercise.ts`.
  - **Owed, not claimed:** the acceptance demo itself (fresh install → catalog → airplane mode → search/filter/open with image or placeholder → admin edit → delta arrives, custom untouched) is device-level and stays owed at the `dev`→`main` release gate with the other device evidence.
- **Fix PR for the two named gaps:** `exercise-detail-view.test.tsx` renders the placeholder with no cached URI and the cached file when there is one; `catalog-screen.test.tsx` drives the real admin screen against a fake adapter (list + catalog version, create reaching the adapter and the version bumping, edit round-trip, adapter error surfaced, delete confirmation naming custom rows). Mobile 250 green, platform-admin 11 green.
- **OpenAPI chain step 2 (#76, agent-019, 2026-12-16):** `GET /catalog/exercises` converted from RouteDef to `OpenAPIHono`/`createRoute` with `exerciseCatalogDeltaSchema` as the route response schema; `/catalog/exercises` removed from `HAND_ASSEMBLED_PATHS` (health/slides/entitlements remain), spec + both Orval clients regenerated. Behaviour pinned by tests: public/no auth, `sinceVersion` integer >= 0 default 0, ETag = quoted version, `cache-control: public, max-age=60`, 304 only on matching ETag **and** empty delta, typed VALIDATION body on a bad version, undeclared service status rethrows. Spec delta named in the PR: path order (catalog now derived, listed last), 400 description "Typed catalog error", response-schema rendering without `maximum`/regex patterns; parameter shape and generated-client exports unchanged.
