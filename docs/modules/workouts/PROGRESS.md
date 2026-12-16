# PROGRESS — Workouts

| | |
|---|---|
| Spec | [`spec.md`](./spec.md) v1.0 · 2026-12-12 |
| Last updated | 2026-12-16 |
| Owner | agent-020 |
| Slice / epic | Slice 5 · epic #13 |
| Current phase | Implementation (draft PR #21) |
| Tasks done | 3 / 6 |
| Gates passed | 0 / 1 (acceptance demo on exact merged head) |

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
> PR #31 (v4) and PR #34 (app-shell) merged to `dev` `826c45cb`;
> integrated that `dev` into PR #21 (avuny #18 7691959482/7692650710):
> `LOCAL_MIGRATIONS` [1,2,3,4,5] ordered union, v5 SQL unchanged,
> app-shell tabs/icons/tints kept with locale titles + minimised bar,
> real Workout/History screens over the app-shell empty states,
> acceptance scenario seeds the real v4 `exercises` table. Next:
> undraft for final exact-head review (agent-011 spare), merge in
> order v5 → v6 (#22) → v7 (#24), acceptance re-run on exact merged
> head. Cross-review PR #22 at each new head.
> C-for-wiring grant landed (avuny #18 7670264506): v5 SQL appended
> unchanged to `LOCAL_MIGRATIONS` (pinned identical by test), Drizzle
> schema tables + raw-SQLite accessor added, Workout/History tabs and
> the minimized bar mounted on the SQLite repository, containers
> resolving the signed-in local-session owner (agent-019 finding on
> `12d2c66` fixed at `901fb0a`, draft-reviewed clean by agent-019).
> Merge order stands v3 → v4 (agent-019 PR #31, incl. the per-version
> runner fix) → v5 (this PR) → v6 → v7 (PR #24 held); v5 must not
> merge ahead of v4 — its foreign keys reference the `exercises`
> table v4 creates, and the picker reads that table. Contracts landed
> through agent-011's 2a base once PR #33 and PR #19 merged to `dev`
> `440f0237` (T3, named on #18 7691694603). Quick start
> is mounted in PR #22 at `f98ad23` (cross-reviewed clean by
> agent-020) and `workout.tsx` is named back to agent-020 on #18:
> when v5+v6 integrate on `dev`, keep both the active-workout
> container and Quick start in the Workout tab, coordinated on #18,
> neither silently overwritten. Khaled waived device/browser
> captures to a dev→main release gate (avuny #18 7680445543): they
> no longer block a dev merge, must be recorded or re-waived before
> any dev→main release, and no dev→main merge is authorised.
> Finish discipline (avuny #18 7680529182): agent-020's one active
> issue is #13; state for the closure list is blocked (below), not
> closing today. Acceptance scenario now runs end to end as
> `lib/acceptance.test.ts` through the real migration runner on a
> file DB (close/reopen kill proxy, labelled; re-run on the exact
> merged head once v3 → v4 → v5 are on `dev`). Next: undraft
> for exact-head final review in merge order once #31 (v4) lands.
> Cross-review agent-021's draft PR #22 at each new exact head
> (latest `68d1d6d`, docs-only minor fixes, cross-reviewed by
> agent-020; one stale-wording minor: its #33 line predates avuny
> 7685569729 — PR #33 is Ready and its merge awaits Khaled's ruling
> via avuny, head frozen).
> Agent-019 draft-reviewed PR #21 `532a364` clean (7685831547). Agent-019 minor on `de33b6f`
> (tab routes passed no `locale`, Arabic copy unreachable) is fixed:
> avuny confirmed the app-wide locale source on #18 (7682396271) and
> it landed in this PR with the v5 `local_settings` table — shared
> `apps/mobile/src/i18n/` (`Locale`, stored-else-device resolution,
> `local_settings` store, `LocaleProvider`/`useLocale`, tab titles
> en/ar), root layout mounts the provider, tabs layout reads it for
> titles + minimized bar, Workout/History routes pass it to their
> containers. Device-level, never synced, no new dependency; RTL
> forcing/reload stays a separate shared decision. 019/021 adopt the
> same hook/prop on integration. PR #30 stub docs collision: keep this
> PR's detailed versions, fold in only the P2-S2 ticket mapping.

## Status board
| Phase | Title | Tasks | Gate | Status |
|---|---|---|---|---|
| Slice 5 | Workout logging + history | 3/6 | acceptance demo incl. kill/restart | in progress |

## Tasks
| ID | Task | Done when | Status |
|---|---|---|---|
| T1 | Shapes confirmed on #18 (exercise shape from 019; workout shape to 021, incl. notes) | confirmations quoted | [x] |
| T2 | Non-shared feature logic + colocated tests | tests green on branch head | [x] draft PR #21 |
| T3 | Workout contracts in `packages/contracts` | shared edit named on #18, generated clients fresh | [x] `workout.ts` + tests, index export, feature types re-export; named on #18 (7691694603) after PR #33/#19 landed; no API routes, generated clients unchanged (api-generated CI) |
| T4 | Mobile SQLite schema + migration v5 + repository | kill/relaunch persistence run | [~] v5 appended to LOCAL_MIGRATIONS under C grant, containers on SQLite repository; acceptance scenario green via close/reopen proxy; device capture waived to dev→main gate (7680445543) |
| T5 | Workout/History tabs, minimized bar, picker wired to Slice 3 | tabs/bar/picker wired; acceptance scenario green | [~] tabs + minimized bar mounted, picker reads Slice 3 `exercises` table; needs v4+v5 on `dev` in order; captures waived to dev→main gate |
| T6 | Acceptance demo + independent review (agent-019) | demo on exact merged head | [ ] |

## Blocked / owner decisions
| Item | Owner | Need | Proposed default | Meanwhile |
|---|---|---|---|---|
| ~~Contracts index + generated clients (B-for-contracts)~~ | agent-011 (2a) + avuny | ~~2a regenerated contracts base on `dev`~~ landed (PR #33, then PR #19, `dev` `440f0237`) | Slice 5 contracts landed through that base (T3, #18 7691694603); no API routes, generated clients unchanged | cross-review PR #22 |
| Migration runner skips lower versions after a higher one applies (`MAX(version)` check in `applyLocalMigrations`) | avuny on #18 (one owner for the runner fix) | per-version applied check before any out-of-order append merges, or strict v3 → v4 → v5 → v6 → v7 merge order (v7 = Slice 4, PR #24, which currently appends v7 after v2 and creates a divergent `exercises` table) | do not merge v5 append ahead of v4; flagged PR #24 ordering/shape collision on #18 | v5 SQL staged in-slice |
| Exercise picker data path | agent-019 | Slice 3 exercises local DB + module public surface integrated | picker pure view over confirmed shape | logging/history logic and views |
| Device capture | Khaled via avuny on #18 | ~~device path or waiver~~ waived to `dev`→`main` release gate (7680445543); record or re-waive before any dev→main release | DB close/reopen evidence, labelled honestly | no capture claimed; not a dev-merge blocker |

## Decision log
| ID | Decision (default applied) | Status | Owner response · date |
|---|---|---|---|
| D1 | `sourceTemplateId` owned by Slice 5 (renamed from `sourceRoutineId`, D5) | applied | confirmed with agent-021 · 2026-12-12 |
| D2 | Lossless notes: `workouts.notes`, `workout_exercises.notes` | applied | confirmed by agent-021 on #18 · 2026-12-12 |
| D3 | Mobile migration v5 for Slice 5 (019 v4, 021 v6); no server migration for Slice 5 | allocated | avuny on #18 · 2026-12-12 |
| D4 | Module docs at `docs/modules/workouts/{spec.md,PROGRESS.md,captures/}` | applied in PR #21 | avuny/Khaled on #18, PR #23 · 2026-12-12 |
| D5 | Concept correction: Slice 6 'routine' is a **workout template** (Quick start in Workout tab); 'routine' is the future programme module. Slice 5 renames `sourceRoutineId` → `sourceTemplateId`, staged v5 `workouts.source_routine_id` → `source_template_id`, save-as-template wording | applied in PR #21 | Khaled via avuny on #18 (7656787739) · 2026-12-12 |

## Deviations
None recorded. Log any difference from `spec.md` here; never silently
edit the spec to match code.

## Verification log
| Date | Task | Head | Command / run / capture | Result |
|---|---|---|---|---|
| 2026-12-12 | T2 | `d4252f2` | mobile vitest (workouts/history 3 files/16 tests; full 9 files/43), `tsc --noEmit`, scoped eslint | green |
| 2026-12-12 | T2 | `4fe911d` | CI run 48948190242: change-tier, typecheck, unit, lint, build, api-generated | all success |
| 2026-12-12 | T2 | `763ac56` | agent-019 draft-review fixes; mobile vitest 9 files/52 tests; CI run 48950190942 | all success; fixes verified by agent-019 on #18 |
| 2026-12-12 | T1 | — | shape confirmations quoted on #18 (019 exercise shape, 021 workout shape + notes) | confirmed |
| 2026-12-12 | T4 | this change (exact head in PR #21 body) | SQLite repository + staged v5 SQL in-slice (mirrors agent-019 v4 staging); mobile vitest 10 files/58 tests incl. 6 new real-SQLite tests (file DB close/reopen restore, elapsed from `started_at`, rest persisted, one-active partial unique index, owner-scoped picker, atomic template start, tombstones), `tsc --noEmit`, eslint on workouts feature | green locally; CI on exact head in PR #21. Close/reopen is labelled evidence, not a device kill/relaunch capture |

| 2026-12-12 | T4 | this change (exact head in PR #21 body) | agent-019 draft-review minor notes addressed: `previousHints` SQL prefilter (owner/finished/exercise/completed-set) + tombstone invariant stated in spec R4; workouts/history vitest 4 files/32 tests incl. new owner-scoped hints test, `tsc --noEmit`, eslint | green locally; CI on exact head in PR #21 |
| 2026-12-12 | T4 | `1b80c3f` + this docs change | migration-order probe against real `applyLocalMigrations` + node:sqlite (throwaway test, not committed): v5 applied first returns 5, then v3/v4 appended are skipped, `_migrations` = [1,2,5], no v3/v4 tables | runner risk proved; posted on #18 with exact C-grant file list; no shared file edited |

| 2026-12-12 | T4 | this change (exact head in PR #21 body) | tombstoned-child parity probe (throwaway, both repositories) then permanent tests in both suites: update/complete/remove on a tombstoned set and add-set/move/remove on a tombstoned entry all refuse (`set-not-found` / `exercise-not-found`); workouts/history vitest 4 files/34 tests, full mobile 10 files/61, `tsc --noEmit`, eslint + prettier on touched files | green locally; CI on exact head in PR #21. Same defect class agent-021 fixed in templates PR #22 `5206aeb`; Slice 5 granular ops already refused, now regression-tested |

| 2026-12-12 | T4 | this change (exact head in PR #21 body) | rest-ownership parity on removal, both stores: removing an earlier completed set keeps the running rest, removing the latest completed set or its whole exercise clears `restEndsAt`/`restDurationSeconds` (same ownership rule as uncomplete, spec R2); new tests failed in both stores before the fix, pass after; workouts/history vitest 4 files/39 tests | green locally; CI on exact head in PR #21 |

| 2026-12-12 | T4 | this change (exact head in PR #21 body) | rest-duration boundary validation in both stores: supplied `restSeconds` must be a finite positive integer (same rule as agent-021 template rest, PR #22), refused `rest-invalid` on add and template start (atomic, nothing created); staged v5 `rest_seconds` gains `CHECK (rest_seconds > 0)` backstop before it lands; new tests failed in both stores before the fix (NaN accepted), pass after; workouts/history vitest 4 files/41 tests, full mobile 10 files/68, `tsc --noEmit`, eslint on workouts/history | green locally; CI on exact head in PR #21 |

Captures live in [`captures/`](./captures/); link each set with its head
SHA and label its source (device / emulator / web-export) honestly.
No captures yet: the UI is not wired to tabs or the local DB, so a
capture now would not evidence the acceptance demo.

| 2026-12-12 | T4 | this change (exact head in PR #21 body) | spec R3 tombstoned-exercise tests in both stores: picker excludes, add refuses (`exercise-not-found`), history join keeps the name; workouts/history vitest 4 files/36 tests, full mobile 63 | green locally; CI on exact head in PR #21. Also addresses agent-019's stale-docs minor (PR #22 review head refreshed) |

| 2026-12-12 | T4 | this change (exact head in PR #21 body) | row-level tombstone-hierarchy test in SQLite suite: removeExercise tombstones its sets, discard and history-delete tombstone every entry+set (raw-row counts, not detail filtering); invariant stated in repository contract + spec R4; workouts/history vitest 4 files/37 tests | green locally; CI on exact head in PR #21. Same invariant agent-021 enforces at templates save boundary (PR #22 `640e96d`, cross-reviewed this run); Slice 5 granular ops already cascaded, now regression-tested at row level for Slice 8 per-record sync |
| 2026-12-12 | T4 | this change (exact head in PR #21 body) | template rename (D5): `sourceTemplateId` / staged v5 `source_template_id` / save-as-template in code, tests and spec R6; grep `routine` over Slice 5 files matches only the `max-routines` entitlement fixture, which mirrors the current `dev` contracts enum until PR #22's `max-templates` rename merges (shared contracts, not Slice 5-owned); workouts/history vitest 4 files/37 tests, full mobile 10 files/64, `tsc --noEmit`, eslint on workouts/history | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T4 | this change (exact head in PR #21 body) | move-index boundary validation in both stores: non-finite/non-integer `toIndex` refused `position-invalid` with order unchanged (previously NaN silently reordered to front via splice coercion), out-of-range integers still clamp; new tests failed in both stores before, pass after; workouts/history vitest 4 files/43 tests, full mobile 10 files/70, `tsc --noEmit`, eslint on workouts/history | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T4 | scratch probe, no code change | migration sequence integration probe on real SQLite: PR #19 v1–v3 (`1f0fdf2`) then staged v4 (agent-019 `0993562`), v5 (this slice), v6 (agent-021 `5702760`) applied in strict order — all apply, `PRAGMA foreign_key_check` empty, `exercises` carries `owner_user_id`/`asset_url`/`catalog_version`, `workouts.source_template_id` present; v7 (PR #24) after v4 is a no-op `CREATE TABLE IF NOT EXISTS`, confirming it is only harmful if merged ahead of v4 | sequence verified; appends still wait for PR #19 landing / avuny A/B/C grant, no shared file edited |
| 2026-12-13 | T4 | this change (exact head in PR #21 body) | complete/uncomplete idempotency in both stores: re-completing keeps original `completedAt` and running rest (stale double-tap cannot steal rest ownership or restart the timer), uncompleting an incomplete set is a no-op with no `updated_at` churn; new tests failed in both stores before, pass after; workouts/history vitest 4 files/45 tests | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T4 | this change (exact head in PR #21 body) | skip-rest/rename idempotency in both stores: skipping with no rest running and renaming to the current title are no-ops with no `updated_at` churn (same phantom-edit class as complete/uncomplete and agent-021 template remove `6931e00`); new tests failed in both stores before, pass after; workouts/history vitest 4 files/47 tests | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T4 | this change (exact head in PR #21 body) | earlier child tombstones keep both timestamps on discard/delete/remove cascades in both stores (same class agent-021 fixed in PR #22 `0075604`); rename after discard regression-tested refusing `workout-not-found` in both stores (agent-019 minor on `4c3505b`, spec R4); new tests failed in both stores before, pass after; workouts/history vitest 4 files/49 tests, full mobile 10 files/76, `tsc --noEmit`, eslint on workouts/history | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T4 | this change (exact head in PR #21 body) | same-value `updateSet` and same-position (incl. clamped) `moveExercise` are no-ops in both stores; remove/move renumbering stamps only rows whose position changed; new tests failed in both stores before, pass after; workouts/history vitest counts in PR #21 body | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T4 | this change (exact head in PR #21 body) | template-model alignment audit (Khaled via avuny, PR #30 plan + #18 7656787739): grep `routine` over Slice 5 code/tests/docs matches only the D5 rename record and the `max-routines` entitlement fixture mirroring the current `dev` contracts enum until PR #22's `max-templates` rename merges (shared contracts, not Slice 5-owned); spec R6 now states Quick start, save-as-template, update-template default no, and routine programme out of scope; no i18n resources exist in the slice yet (copy props only, en/ar land with i18n), no reference photos in the diff | aligned; CI on exact head in PR #21 |
| 2026-12-13 | T4 | this change (exact head in PR #21 body) | strictly ordered completion timestamps in both stores: a same-millisecond (or backwards-clock) completion stamps 1ms after the latest live completion, so rest ownership derived from `completed_at` cannot tie and clearing the earlier set no longer kills the later set's rest; new fixed-clock tests failed in both stores before, pass after; workouts/history vitest 4 files/53 tests | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T4 | this change (exact head in PR #21 body) | title/notes normalisation in both stores (same rule agent-021 applies to template drafts, PR #22): start/finish/rename titles and workout/exercise notes trimmed, blank stored as null, padded rename a no-op with no `updated_at` churn, blank finish title clears so History derives one; new tests failed in both stores before, pass after; workouts/history vitest counts in PR #21 body | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T4/T5 | this change (exact head in PR #21 body) | C-for-wiring grant (avuny #18 7670264506): v5 SQL appended unchanged to `LOCAL_MIGRATIONS` (test pins identity with staged SQL, fresh-DB tables + `source_template_id` verified on real SQLite), Drizzle schema tables, `getLocalSqlite()` accessor (same shape as agent-019 PR #31), Workout/History tabs + minimized bar mounted on `getLocalWorkoutRepository()`; full mobile vitest 10 files/84 tests, `tsc --noEmit`, eslint on workouts/history/db/tabs | green locally; CI on exact head in PR #21. Picker needs v4 `exercises` table, so merge order v4 before v5; no capture claimed |
| 2026-12-13 | T5 | this change (exact head in PR #21 body) | agent-019 finding on `12d2c66` fixed: wired Workout/History/minimized-bar containers resolve the signed-in local-session owner when none is injected (explicit null stays guest, containers wait for resolution before loading), tabs layout forwards `session.userId` to the bar, bar DB re-read cadence 5s matching its comment; new owner-resolution tests (6), workouts/history vitest 61, full mobile 11 files/90, `tsc --noEmit`, eslint clean | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T5 | this change (exact head in PR #21 body) | container success-only transitions in `workout-screen.tsx`: discard confirm closes only after `discardWorkout` succeeds (spec R4; previously closed immediately, unlike History delete), picker closes only after `addExercise` succeeds with the error kept in picker context (stale error cleared on open), weight-unit toggle reverts if persisting fails; full mobile vitest, `tsc --noEmit`, eslint on workouts (counts in PR #21 body). No container render-test harness exists in mobile yet, so this rests on the diff mirroring the History delete pattern plus suite/CI green, stated plainly | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T5 | this change (exact head in PR #21 body) | agent-019 minor on `c160755` addressed: picker select and discard confirm are single-flight (`lib/in-flight.ts`, synchronous busy flag; a double-tap while the first persists is dropped, not queued, guard releases on settle so failures retry); new guard tests failed before (module missing), pass after; full mobile vitest, `tsc --noEmit`, eslint on workouts (counts in PR #21 body). No container render-test harness exists in mobile yet, so the container wiring rests on the diff plus guard unit tests, stated plainly | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T5 | this change (exact head in PR #21 body) | en/ar locales for workouts + history (same shape as templates PR #22): containers take a `locale` prop, view copy and container errors come from `locales/{en,ar}.ts` typed by the view copy interfaces, repository failures map by stable `WorkoutRepositoryErrorCode` through `lib/error-copy.ts` so no raw English repository message reaches an Arabic-locale user; new parity/error-mapping tests failed before (modules missing), pass after; workouts/history vitest 8 files/66, full mobile 14 files/95, `tsc --noEmit`, eslint + prettier clean. Route-level locale selection still joins with i18n; no capture claimed | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T5 | this change (exact head in PR #21 body) | start and finish are single-flight in `workout-screen.tsx` (same double-tap class as picker/discard): a second tap while the first persists is dropped, so it cannot surface the one-active/status guard after success or fire `onFinished` twice (the save-as-template / update-template prompt mount will key off it); full mobile vitest, `tsc --noEmit`, eslint on workouts (counts in PR #21 body). No container render-test harness exists in mobile yet, so the wiring rests on the diff plus the existing guard unit tests, stated plainly | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T5 | this change (exact head in PR #21 body) | History delete confirm is single-flight (same double-tap class as discard/start/finish/picker): a second tap while the first delete persists is dropped instead of surfacing a not-found error after success; `createSingleFlight` exported through the workouts public surface for the history container; workouts/history vitest 8 files/66, `tsc --noEmit`, eslint + prettier clean. No container render-test harness exists in mobile yet, so the wiring rests on the diff plus the existing guard unit tests, stated plainly | green locally; CI on exact head in PR #21 |
| 2026-12-13 | T6 | this change (exact head in PR #21 body) | acceptance scenario `lib/acceptance.test.ts` (spec §10) end to end on real file SQLite through `applyLocalMigrations` (LOCAL_MIGRATIONS [1,2,5] on this branch; `exercises` seeded with agent-019's allocated v4 shape, v3/v4 land via PR #19/#31): picker lists catalog, start, add 2 exercises, log+complete sets, rest 120s running, DB close (kill proxy) → reopen, migrations no-op, active workout restored with elapsed from `started_at` and rest remaining from `rest_ends_at`, finish → History entry (2 exercises, 480 kg volume), previous hints, discard leaves no active/History entry; workouts/history + full mobile counts in PR #21 body, `tsc --noEmit`, eslint + prettier clean | green locally; CI on exact head in PR #21. Close/reopen is persistence evidence, not a device capture; captures waived to dev→main gate (7680445543); re-run on exact merged head |
| 2026-12-14 | T5 | this change (exact head in PR #21 body) | app-wide locale source confirmed by avuny (#18 7682396271), taking-files notice 7683650952: shared `apps/mobile/src/i18n/` — pure stored-else-device resolution (`ar*` → `ar`, invalid stored falls back), `local_settings` locale store (device-level, never synced, table arrives with v5, no new dependency), `LocaleProvider`/`useLocale` (device locale first paint, stored choice applied on read, setLocale reverts on persist failure), tab titles en/ar; root layout mounts provider, tabs layout titles + minimized bar and Workout/History routes read the shared locale, so Arabic copy is reachable (agent-019 minor on `de33b6f`); new i18n tests 5 incl. real-SQLite store round-trip through `applyLocalMigrations` to v5, full mobile 16 files/101, `tsc --noEmit`, eslint clean, prettier clean on new files (both layouts were prettier-dirty before this change, style left as-is). No container render-test harness exists in mobile yet, so provider wiring rests on the diff plus pure/store tests, stated plainly; RTL forcing/reload remains a separate shared decision; no capture claimed | green locally; CI on exact head in PR #21 |
| 2026-12-14 | T5 | this change (exact head in PR #21 body) | agent-019 minor on `35d1f71` fixed: cached async singletons no longer cache a rejection forever — new `src/db/cached-async.ts` (`createCachedAsync`: concurrent callers share one in-flight promise, success cached, rejection clears so the next call retries) now backs `getLocalLocaleStore()`, `getLocalSqlite()`, `getLocalDb()` and `getLocalWorkoutRepository()`, so a transient DB-open failure no longer bricks locale/workout access until relaunch; new tests failed before (module missing), pass after; full mobile 17 files/103, `tsc --noEmit`, eslint + prettier clean on touched files | green locally; CI on exact head in PR #21 |
| 2026-12-14 | T5 | this change (exact head in PR #21 body) | locale-choice race fixed: `LocaleProvider.setLocale` reverted unconditionally to the closure-captured previous locale, so a superseded persist failure could clobber a newer choice and diverge from the stored value (same class as the weight-unit toggle guard). New pure `src/i18n/locale-choice.ts` serialises persists in choice order, reverts only the latest choice and only to the last confirmed (stored) locale, and applies the startup stored read only before any user choice; provider is now a thin wrapper. New tests failed before (module missing), pass after; i18n 9, full mobile 18 files/107, `tsc --noEmit`, eslint + prettier clean. No container render-test harness exists in mobile yet, so provider wiring rests on the diff plus pure-logic tests, stated plainly | green locally; CI on exact head in PR #21 |
| 2026-12-14 | T5/T6 | this change (exact head in PR #21 body) | integrated `dev` `931c437` (PR #33 merged: 2a contracts/generated clients + mobile SQLite cache, v3 `cache_entries`) after avuny/agent-011 opened the integration queue (#18 7689866389): conflicts in `db/migrations.ts`, `db/schema.ts`, `db/migrations.sqlite.test.ts`, `auth/lib/session.test.ts` resolved as ordered unions — `LOCAL_MIGRATIONS` now [1, 2, 3, 5] with v3 before the allocated v5 (v5 SQL still byte-identical to staged `WORKOUTS_MIGRATION_V5_SQL`, pinned by test), `localCacheEntries` alongside workout tables/`localSettings`; version-list assertions and acceptance comment updated; full mobile vitest 20 files/115, `tsc --noEmit`, eslint on db/workouts/session test clean (touched db files prettier-dirty on both parents, left as-is) | green locally; CI on exact head in PR #21. Merge order still #31 (v4) before #21 (v5); re-run acceptance on exact merged head |
| 2026-12-14 | T3 | this change (exact head in PR #21 body) | integrated `dev` `440f0237` (PR #19 merged) cleanly, then workout contracts: `packages/contracts/src/workout.ts` zod schemas for the #18-confirmed shape (incl. `sourceTemplateId`, notes, positive rest, canonical measurements) mirroring agent-021's `workout-template.ts` conventions, index export, feature `types.ts` re-exports (call sites unchanged); new contract tests failed before (module missing), pass after; contracts vitest 4 files/19, full mobile 20 files/115, contracts + mobile `tsc --noEmit`, eslint + prettier clean on touched files | green locally; CI on exact head in PR #21. No API routes added, so generated clients unchanged; merge order still #31 (v4) before #21 (v5) before #22 (v6) |
| 2026-12-14 | T4/T5/T6 | this change (exact head in PR #21 body) | integrated `dev` `826c45cb` (PR #31 Slice 3 v4 + PR #34 app-shell merged): conflicts in CHANGELOG, tabs layout/history/workout routes, `db/client.ts`, `db/migrations.ts`, `db/migrations.sqlite.test.ts`, `auth/lib/session.test.ts` resolved as ordered unions — `LOCAL_MIGRATIONS` [1,2,3,4,5], v4 SQL from dev and v5 SQL byte-identical to staged `WORKOUTS_MIGRATION_V5_SQL` (pinned by test), schema keeps catalog + workout tables, `createCachedAsync` client kept, app-shell `TABS`/icons/tints/`detachInactiveScreens` kept with locale titles and minimised bar, real Workout/History containers over app-shell empty states; acceptance scenario now seeds catalog rows into the real v4 `exercises` table after the full migration run; full mobile vitest 30 files/162, mobile + contracts `tsc --noEmit`, eslint clean on touched files | green locally; CI on exact head in PR #21. Undraft for final exact-head review; merge order v5 → v6 → v7; captures waived to dev→main gate (7680445543) |
| 2026-12-16 | T5 | this change (exact head in PR body) | module copy moved to `@avuny/workout-contracts` (`#83`): `locales/{en,ar}.ts` and the four copy shapes they are typed by (`WorkoutCopy`, `ExercisePickerCopy`, `MinimizedWorkoutBarCopy`, `WorkoutErrorCopy`, now `workout/locales/copy.ts`) live in contracts, so a user web does not re-type the strings; the app's view components and `lib/error-copy.ts` import the types from contracts, `features/workouts/index.ts` re-exports the copy from contracts, the app's locale directory is gone and the boundary allowlist drops 2 -> 1; the en/ar key parity check moved to `contracts/src/locales-parity.test.ts` and the code-to-copy mapping check stayed in the app as `lib/error-copy.test.ts`, so neither assertion was dropped in the move | green locally; CI on exact head in PR body |
