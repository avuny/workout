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
Slice 6 on #18; its SQL (`workout_templates`,
`workout_template_exercises`, `workout_template_sets`) and the real
SQLite repository are staged in `lib/sqlite-repository.ts`
(mirroring agent-019 v4 / agent-020 v5 staging, no PR #19 file
edited) and append to `LOCAL_MIGRATIONS` unchanged once PR #19
lands. The contract is staged in
`packages/contracts/src/workout-template.ts`; its `index.ts`
export line and the Workout-tab mount are named on #18.
`lib/template.ts` holds the pure logic (draft validation,
unsaved-changes detection, reorder, entitlement limit,
template-to-workout copy with lossless notes both ways,
save-as-template, update accept/decline, and the input builder for
agent-020's atomic `startWorkout` interface), owner-scoped
throughout with tombstone-filtered copies and
child-identity-preserving saves. `components/` holds pure views,
`screens/` the Quick start container, `locales/` en/ar strings
with identical keys, and `lib/repository.ts` the owner-scoped
repository interface with an interim in-memory implementation
that is not the acceptance-demo data path. The demo runs on the
local DB once v6 and the Workout-tab mount are wired in.
