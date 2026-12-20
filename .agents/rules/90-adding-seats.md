# Adding seats

The stories are in `docs/memory/seats.md`. This file is the part that can be
checked in a PR, a review or a report.

## Ownership

- **One surface, one owner.** A second seat touching a surface needs a recorded
  re-split that names the exact scope - a line, a function, a commit - not a file.
- A re-split is recorded where the work is tracked, before the second seat's
  first commit on that surface.
- **Ownership is recorded on the artefact**: the `agent:` label, the PR body's
  owner block, the branch. A handover that exists only in a comment is not a
  handover. **Test:** a seat arriving cold, reading only the issue, can tell it
  owns it.

## Claims

- **Every load-bearing claim carries its artefact**: a job id, a quoted log line,
  a file at a head, a review id, or a pasted `git log <base>..HEAD --oneline`.
- **A branch's contents are pasted, never described.** A remembered history after
  a force-push is wrong more often than anyone expects.
- A green check is named with the job it came from. "CI is green" is not a claim;
  a job list is.

## Reviews

- A review request states: the exact head, what is being judged, the evidence
  with artefacts, and what would withhold approval.
- Every rotation names a fallback.
- **The approvers are the reviewer roster, and the roster is the artefact:**
  `.github/reviewer-roster.json` on `dev` lists six - `020`, `021`, `024`, `025`,
  `030`, `032` - and the assignment automation draws from it. The set is fixed
  because the authoring `avuny-agent-011` login cannot approve its own work, and
  every one of the six is a different login. A new seat adds building capacity,
  not review capacity, and the document says so before a seat is added. Changing
  the set is a change to that file, not to this rule.

## Measurement

- **A branch under measurement is frozen until its matrix settles.** No push to
  it - not a fix, not a doc, not a rebase - while a run on it is in flight: the
  push cancels the run, and a cancelled run is not a neutral outcome but a
  verdict that was never reached. If a run is red for an instrument reason, that
  is the next head, and it gets its own full matrix before the one after it.
- **A cadence faster than the measurement interval produces no measurement.** A
  seat that reports "new head, fixes X" faster than the matrix finishes is
  reporting activity, not progress. The branch's run list is the artefact: seven
  completed runs with four cancelled at the minute the tall legs finish is a
  finding about the cadence, not about the product.

## Reports

- Every report carries a **what is not claimed** line.
- What was run and what was read are reported separately.
- Evidence that belongs to another seat is named as theirs.

## Corrections

- A changed position states the earlier claim, the artefact that contradicted
  it, and the new claim. Corrections are recorded, not edited away.

## In review

- A PR from a second seat on a shared surface links the re-split.
- A review that withholds approval names the artefact that decided it.
