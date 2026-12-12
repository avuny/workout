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

The in-memory repository is an interim implementation for building
and testing against the posted shape while the mobile DB migration
version is allocated on issue #18. It is not the acceptance-demo
data path: the demo runs on the local SQLite DB, where an active
workout survives app kill and relaunch.
