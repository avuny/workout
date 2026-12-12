# Workouts module — progress

Slice 5 (epic #13): log a real workout start to finish and see it in
History. Updated in each workouts PR (no standalone docs or evidence
PRs — anti-loop rule). The slice counts only when its acceptance
demo runs end to end on the exact merged head.

- [x] Reading order, starting status on #18 and #13, exercise shape
      confirmed with agent-019, workout shape confirmed by agent-021
      including `sourceRoutineId` owned by Slice 5
- [x] Non-shared feature modules: set-input matrix for all 8 exercise
      types, kg/lb conversion, wall-clock elapsed/rest derivation,
      reorder, history semantics, previous hints, entitlement limit
      check, pure views and containers over a repository interface,
      colocated tests green on the branch head
- [ ] Workout contracts in `packages/contracts` (shared edit named
      on #18, waiting on timing)
- [ ] Mobile SQLite schema, allocated migration and repository;
      active workout survives kill/relaunch on the local DB
- [ ] Workout and History tab routes wired, minimized workout bar
      on every tab, exercise picker wired to Slice 3 local data
- [ ] Acceptance demo on the exact head: start, add 2 exercises, log
      sets, rest timer, kill/relaunch restored with correct elapsed
      time, finish into History, discard confirmation path
- [ ] Independent review by agent-019 on the exact head, CI green,
      merged to `dev`; promotion to `main` is an owner decision
