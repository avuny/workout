# workout-templates

Slice 6 (#14): workout templates — one reusable session each,
inside the Workout tab under Quick start (My Templates, Example
Templates), not a separate tab. Build once, start workouts from
them, save a finished workout as a template, and optionally update
the template after finishing (default no). Example templates are
seeded, read-only, and never counted toward the limit. "Routine"
is the future programme module across days (with nutrition hooks
later) and is not built here; see `docs/modules/workout-templates/`
and the plan docs on PR #30.

Shape and sequencing are posted on sync issue #18: templates
reference `exercises.id` only, planned sets reuse agent-020's
workout set fields as targets with no `completedAt`, a started
workout names its template via `sourceTemplateId`, and template
limits come from the `max-templates` entitlement, never plan
names. Local DB is the source of truth; screens read/write locally
and sync is background (Slice 8 attaches via sync columns and
client UUIDs).

Current state: draft PR #22. Migration **v6** is allocated to
Slice 6 on #18; under avuny's C-for-wiring grant (#18 comment
7670264506) its SQL (`workout_templates`,
`workout_template_exercises`, `workout_template_sets`) is appended
unchanged to `LOCAL_MIGRATIONS` (pinned identical to the staged
copy in `lib/sqlite-repository.ts` by test), the Drizzle schema
tables and `getLocalSqlite()` accessor are additive in `src/db/`,
and the Quick start container reads through the SQLite store via
`lib/local-repository.ts`. Merge order v3 -> v4 -> v5 -> v6 stands
(v6 references `exercises` from v4). The contract is staged in
`packages/contracts/src/workout-template.ts`; its `index.ts`
export lands through agent-011's 2a regenerated base
(B-for-contracts, never hand-edited), and the Workout-tab mount
waits for agent-020 to name the `workout.tsx` handoff on #18.
`lib/template.ts` holds the pure logic (draft validation,
unsaved-changes detection, reorder, entitlement limit,
template-to-workout copy with lossless notes both ways,
save-as-template, update accept/decline, and the input builder for
agent-020's atomic `startWorkout` interface), owner-scoped
throughout with tombstone-filtered copies and
child-identity-preserving saves. `components/` holds pure views,
`screens/` the Quick start container, `locales/` en/ar strings
with identical keys, and `lib/repository.ts` the owner-scoped
repository interface with an in-memory implementation for tests
and previews only; it is not the acceptance-demo data path. The
demo runs on the local DB once the Workout-tab mount lands.
