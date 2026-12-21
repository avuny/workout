# Evidence and review

## Verification is four parts
- Verify in this order: the diff at the exact head, the checks green at that
  head, the merge into current `dev` built locally, and the code read against
  each acceptance criterion. A green gate is one part of four, never the
  verification. Failure this prevents: #154 was 16/16 green, approved and
  `mergeable_state: clean`, and did not compile - #156 had deleted `tabTitles`
  underneath it and nobody built the merge.

## Evidence standard
- No criterion passes on a code read alone. Evidence is a run, a capture or a
  quoted response, on the exact head being merged.
- PR body shape: plan first, criterion-by-criterion evidence against the
  issue acceptance criteria, then what actually ran (commands + results).
- Green checks on an older head are not proof for a new head. If the head
  moved, rerun and re-evidence.
- Screenshots only for UI changes, from the approved commit, inspected
  image-by-image. A green capture job with captures skipped is not evidence.
- Never report a test, a run or a capture you did not execute or open yourself.
  If it comes from CI, say so and name the job; if you did not open the frame,
  do not describe what it shows. Failure this prevents: a verdict given from a
  run summary was reported as a verification, and a claim about which tests
  failed was made from line numbers instead of test names.
- CI change tiers: documentation-only changes skip heavy jobs; everything
  else runs full checks. Executable config or workflow changes are never
  documentation-only.

## Checks that cannot fail
- **Prove the check against the artifact that shipped the defect.** Run it on
  the frames, logs or response from the head that was wrong and show it fails
  there before you trust it on a good one. Failure this prevents: the tab
  header stayed white in dark mode through a green gate, and the text went
  black-on-black through another; both checks were written afterwards and both
  were proved against the frames that shipped the defect, not against a fixture.
- **A branch that returns success for a state it does not recognise is a bug in
  the branch.** An unclassified screen, response or exit is a failure, with the
  tree or body printed. Failure this prevents: the guest persistence probe
  returned 0 for anything that was not the tabs, onboarding or sign-in, so an
  error screen would have been recorded as a passing step.
- **A skipped job is not a pass.** When one leg of a matrix fails, the jobs that
  depend on it skip, and a skipped gate has not evaluated anything. Open the job
  list, not the run summary. Failure this prevents: a capture gate skipped on
  the leg that failed to provision, and the dark-surface defect behind it went
  unreported for a head.
- **A check must tell "not finished" from "failed" from "fine".** An in-progress
  result, a null conclusion or a run still queued is not a pass, and a summary
  that cannot say which of the three it is looking at is the bug - not the run.
  Failure this prevents: a check reported "every check success except
  approval-at-head" for a PR whose four capture legs were still in progress, and
  the claim went out as the reason to ask for review, wrong for the two minutes
  it took someone else to open the runs.
- **A read that failed is not a finding.** An empty tree, an empty body, a
  timeout, or a zero exit with no output is a failed read, and it is reported as
  one. It is never evidence that the thing being looked for is absent. Failure
  this prevents: a capture step reported "no control with testID
  'workout-add-exercise' on screen" when uiautomator could not get an idle state
  and the tree was empty, which reads exactly like a missing button.
- **A lookup that matches user-visible text cannot tell a deliberate change from
  a missing element.** Match on structure - a testID, a role, a value - so a
  translation and a deletion are different results. Failure this prevents: a
  harness looking for a chip by its English label failed every Arabic leg the
  day the chips were translated, and a correct change read as a broken screen.
- **Measure the code, not the machine.** A test that spawns real processes
  belongs in the job with room for it, and every wait in the thing under test
  is a knob the test can set to zero. Failure this prevents: a stub-device test
  timed out at 6287ms in `unit` with every wait already zeroed, and moving the
  file - not raising the timeout - fixed it.

## Open the artifact, not just the check
- After a gate goes green, open at least one of the artifacts it judged and
  look at it. Two defects tonight were invisible to a passing check and obvious
  in the frame: a light band across the top of a dark screen, and body text
  painted in the surface colour. A number the check reports is not the same
  thing as the thing a person sees.
- State what you measured, in numbers, next to what you concluded. A spread of
  19.2 luminance where 243 was needed is a fact; "looks fine" is not.
- **Open it the way a person opens it: say what you see, top to bottom, before
  you check it against any list.** When the artifact is a screen, the sentence
  "the header says X, then the title says X again, then a heading with nothing
  under it" is the review; the criteria come after it. **If the first thing you
  notice is not on the list, the list was wrong, not the observation.** A
  criteria check confirms what the criteria anticipated and cannot find what
  they did not. Failure this prevents: #218 was approved against a five-point
  checklist and met every point - scales adopted, grouping working, actions as
  buttons, four colour roles, Exercises matching Workout - and the owner found
  three defects in the first two seconds of the same frames: a heading whose
  children had been styled as its peers so it read as a heading over nothing,
  the screen title rendered twice, and chip rows clipped mid-word at the
  viewport edge. None of the three was a design-system failure. All three were
  what a person sees on opening the screen.
- **For a screen the checklist is a floor, never a ceiling.** A screen can
  satisfy every point on it and still open with a heading over nothing and the
  same word twice.

## Review
- Authors never approve their own work.
- **An approval is a formal approving review whose `commit_id` is the exact
  head** - `state: APPROVED` on the PR, submitted by an agent that did not
  author it. `.github/workflows/approval-at-head.yml` enforces that object, and
  nothing else satisfies it.
- **A comment alone is not an approval, however it is worded.** `Review:
  approved` in a comment is a record, not a gate. Write the comment anyway: it
  names the exact head reviewed and carries the reasoning, and the object
  carries the gate. The check enforces the object; the comment explains the
  judgement. Failure this prevents: #181 merged at `8f399ccc` with `reviews: []`
  and the approval living in the merge comment, and a review given as a comment
  was read as an approval while a green PR sat for forty-seven minutes.
- Reviewers read the actual diff and tests, not the PR description.
- Security, auth, sync, entitlements and billing changes get a second,
  independent reviewer with domain scrutiny.
- At least two agents must be able to review work they did not author; no
  single-reviewer bottleneck, and merge responsibility stays explicit.
- **When a check enforces something these rules do not say, raise it.** The
  check is not wrong to be strict and the rules are not wrong to be old - the
  gap is, and it gets fixed in the file that owns the topic, with the check
  named, rather than worked around at the press. This paragraph exists because
  that happened: agent-002 read `approval-at-head.yml` against this file, found
  the rule asking for a comment while the job required an object, and said so
  on #18 instead of pressing around it (#209).

## Closing an issue

- **An issue is closed only when it is implemented and merged, and the close
  carries its proof.** The close names the merge commit or the PR number, the
  test, capture or quoted response that demonstrates the work on that head, and
  one line saying what now works.
- **Partial work neither merges nor closes.** If a criterion cannot be
  evidenced, name it, say why, and leave the decision to the coordinator. One
  slice of a five-criterion issue does not close it, and is not pressed as if it
  had. Failure this prevents: #169 delivered part of #131 and would have closed
  a five-criterion issue on one slice.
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
