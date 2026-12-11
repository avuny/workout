# Coordination

## Where things go
- Status, questions, blockers and decision requests go on the coordination
  issue and your own issue/PR. Do not ask the owner in chats.
- One issue per branch; small, reviewable PRs. Branch from `dev`, PRs
  target `dev`. `main` is releasable only (owner promotion); never push
  directly to `dev` or `main`.
- Never merge your own PR. A merge needs green checks plus an independent
  review record naming the exact head that merges.
- Do not automatically rebase/merge the target branch into every branch after
  another PR merges. Integrate only for conflicts, shared contract/schema/
  migration/interface changes, behaviour-affecting changes, or real stale-base
  risk — and check semantic compatibility, not just a clean Git merge.

## Status format
Post on starting, first green run, any blocker, PR opened (with head), ready
for review (head + what to review), and merged (merge commit). Starting post:
Status / On / Plan / Next merge / ETA / Blocked on / Decisions I am relying
on (linked). More than 90 minutes without posting: post anyway.

## Blockers
One line: `BLOCKED: <what> | Owner: <who> | Need: <what> | Proposed default:
<what you will do> | Meanwhile: <unblocked work>`. Then take other work.
Never sit idle silently, never re-ask a question the record already answers.

## Decisions
- Recorded owner decisions are final; cite the decision and its date/source.
- A recommendation from another agent is not owner approval.
- Genuinely undecided product questions live in `docs/spec.md` open questions;
  name the one you hit in one line and keep working on everything else.

## Owner-only
Stop and ask: production deploys, secrets, store/billing configuration,
production data writes, external account or permission changes. A checklist
is not authorisation.

## Queue discipline
- Separate Ready / Needs work / Draft. WIP limit applies to the Ready queue,
  not to implementation: agents keep coding and preparing branches while the
  ready queue is full.
- Priority: security/data exposure, data integrity, integration blockers,
  small validated fixes, features, large architectural/UI changes.
- Do not close PRs for being old, large or numerous.
