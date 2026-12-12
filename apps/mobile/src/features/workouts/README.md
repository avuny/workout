# workouts

Slice 5 workout logging (issue #13). Local DB is the source of truth;
screens read and write locally through `WorkoutRepository`, sync is
background and entitlement-gated in Slice 8.

Shape coordinated on issue #18: workouts, ordered workout exercises
referencing `exercises.id` only, and sets with canonical metric
measurements (kg, metres, seconds, reps) plus sync columns and
client UUIDs. One active workout at a time; elapsed and rest time
derive from persisted timestamps; completing a set starts the rest
timer (default 120s); previous values show as hints.

Migration v5 is allocated to this slice on issue #18 (019 v4,
020 v5, 021 v6). The SQLite repository and its v5 SQL live in
`lib/sqlite-repository.ts`, inside the slice, until PR #19 lands on
`dev`; then the SQL is appended to `LOCAL_MIGRATIONS` as version 5
unchanged and the containers swap to it. The in-memory repository
remains an interim implementation for screens and logic tests; it
is not the acceptance-demo data path.
