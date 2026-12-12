# PROGRESS — Custom exercises

- [x] Validation + creation lib with tests
- [x] Local table migration v7 (allocated sync #18)
- [x] Exercises screen: list/search/create, Save disabled until valid
- [ ] Independent review agent-021 exact head
- [ ] Device capture (capture in captures/ is a rendered mock, not device evidence)

Next: review, then merge to dev. Merge order: migration v7 must not reach users ahead of v3–v6 (PRs #19/#21/#22 and Slice 3) — the migration runner skips versions at or below the recorded maximum, so landing v7 first would skip v3–v6 on upgrade.
