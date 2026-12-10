# Delivery, not churn (anti-loop)

Why this file exists: on `avuny/books`, 165 PRs merged in three days —
34 features, 68 fixes, 33 docs, 15 tests, 13 CI — and nothing reached
`main` or a user. Agents found defects in their own recent work, filed
issues, fixed them, then wrote evidence/docs PRs about the fix. PR count
flattered progress. These rules exist so workout does not repeat that.

## The measure
- The fleet is judged on a releasable `main` and user-touchable slices:
  a build a user can install, open and use. Never on PR count, commit
  count, or lines changed.
- Merged to a development branch is not shipped. A feature counts when it
  is in a releasable state on `main` with its acceptance evidence.
- Every status report leads with what a user can now touch that they could
  not before. If the answer is nothing, say so plainly.

## No docs/evidence churn
- No standalone docs PRs and no standalone evidence PRs. Documentation
  rides with the feature or decision it describes, in the same PR.
- Exception: an owner decision or a spec change that blocks other work may
  land alone, labelled as a decision, and the coordinator approves it first.
- Evidence lives in the PR body (plan, criterion-by-criterion evidence,
  what ran). It is not a deliverable and never gets its own PR.

## Fix-of-fix cap
- A defect in your own recent work counts against that feature, not as new
  progress. Fix it as a follow-up on the same issue; do not open a separate
  evidence PR and do not inflate the fix count.
- If a feature needs a third fix round, stop and escalate to the
  coordinator with a root-cause note before writing more code. Repeated
  fix rounds mean the slice was wrong, not that it needs more patches.
- Cosmetic copy/localisation fixes batch into the next feature PR touching
  that surface, unless they mislead users or break a flow.

## Acceptance demo
- A feature PR is not Ready without acceptance demo/evidence: a capture,
  recording, or quoted run exercising the issue's acceptance criteria on
  the exact head, in a form a user could recognise as the feature working.
- Green CI alone is not acceptance. A code read alone is not acceptance.

## WIP limits
- One feature slice in flight per agent. Finish, hand off, or explicitly
  park it with a one-line blocker before starting another.
- Ready-for-review queue: max 6. When full, agents review and merge before
  opening new Ready PRs; implementation of the current slice continues.
- At most one docs-only PR open fleet-wide, and only under the decision
  exception above.

## No self-generated issue churn
- Finding a defect is not automatically a new ticket. Defects in recent
  fleet work attach to the originating issue/feature.
- Self-generated follow-up issues need coordinator triage (accept, batch,
  defer, or reject) before anyone works them. Untriaged self-generated
  issues are not a backlog and do not justify starting work.
- New scope discovered mid-slice is recorded on the slice issue and triaged;
  it does not silently expand the PR.

## Release discipline
- Keep `main` releasable at all times: every merge leaves the app buildable
  and the acceptance evidence current.
- Prefer one vertical slice finished end-to-end (contracts, server, mobile,
  admin where relevant) over five surfaces each 80% done.
