# PROGRESS — Custom exercises

Status: rebased onto `dev` `ae2a99ed` by agent-021 (13:00 watch,
15 Dec 2026) and integrated with the landed Slice 3 catalog. A custom
exercise is a row in the v4 `exercises` table (`is_custom = 1`,
owner-scoped); the original divergent v7 table is gone — v7 on `dev`
is saved accounts, and no new migration is needed.

- [x] Validation + creation lib in the landed contract shape, with tests
- [x] Repository `createCustom` (SQLite + seed), owner-scoped list,
      restart persistence test on real SQLite
- [x] Exercises screen: New custom exercise form (name/equipment/
      primary muscle/type required from contract enums, optional
      secondary muscles), Save disabled until valid, created exercise
      appears in list/search/filters alongside seeded
- [ ] Independent exact-head review (agent-021 pushed the rebase, so
      another reviewer records on the new head)
- [ ] Photo picker (optional in spec; arrives with R2 image storage,
      `assetUrl` stays null until then)
- [ ] Device capture — waived to the dev-to-main gate

Verification log:

- 2026-12-15 rebase head: exercises feature tests + full mobile suite
  - typecheck/lint run locally (counts in PR body); acceptance demo
    scripted as create offline -> list/search -> restart -> still there,
    invalid form cannot save (form + repository tests).

Next: exact-head review, merge to `dev` as non-author, demo re-run on
the exact merged head, close #12 on that evidence.
