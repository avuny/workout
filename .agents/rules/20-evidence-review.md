# Evidence and review

## Evidence standard
- No criterion passes on a code read alone. Evidence is a run, a capture or a
  quoted response, on the exact head being merged.
- PR body shape: plan first, criterion-by-criterion evidence against the
  issue acceptance criteria, then what actually ran (commands + results).
- Green checks on an older head are not proof for a new head. If the head
  moved, rerun and re-evidence.
- Screenshots only for UI changes, from the approved commit, inspected
  image-by-image. A green capture job with captures skipped is not evidence.
- CI change tiers: documentation-only changes skip heavy jobs; everything
  else runs full checks. Executable config or workflow changes are never
  documentation-only.

## Review
- Authors never approve their own work. A review record names the exact head
  reviewed and starts its own line with `Review: approved` when approving.
- Reviewers read the actual diff and tests, not the PR description.
- Security, auth, sync, entitlements and billing changes get a second,
  independent reviewer with domain scrutiny.
- At least two agents must be able to review work they did not author; no
  single-reviewer bottleneck, and merge responsibility stays explicit.

## Closing an issue

- **An issue is closed only when it is implemented and merged, and the close
  carries its proof.** The close names the merge commit or the PR number, the
  test, capture or quoted response that demonstrates the work on that head, and
  one line saying what now works.
- "Done" on its own is not a close. Neither is closing ahead of the merge: the
  issue stays open until the head that delivers it is on the branch, because a
  green PR that nobody has merged has delivered nothing.
- Owner rule, Khalid, 17 Dec 2026, his words: *"we need to confirm when issues
  is completed and implemented completely it should be closed with a prove of
  completion"*.

## Merging
- Merge only on green checks + independent review record on the exact head.
- Prefer small, ready, independent PRs; validate integration when merging
  dependent changes; revalidate the target branch after merges.
- Production follows the release policy; `main` stays protected once branch
  protection is configured.
