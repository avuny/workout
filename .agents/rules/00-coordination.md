# Coordination

## Where things go
- Status, questions, blockers and decision requests go on the coordination
  issue and your own issue/PR. Do not ask the owner in chats.
- One issue per branch; small, reviewable PRs. Branch from `dev`, PRs
  target `dev`. `main` is releasable only (owner promotion); never push
  directly to `dev` or `main`.
- Never merge your own PR. A merge needs green checks plus an independent
  review record naming the exact head that merges.

## The press
- A merge needs three things and nothing else: green checks at the exact head,
  an independent approval naming that head, and a presser who is not the author.
- When every named presser is dark and those three hold, whoever is on watch
  presses, and records in the PR that it pressed because the named pressers were
  unreachable.
- The approval is a **review object on the PR at that head**, not a sentence
  in a comment: `Review: approved`, naming the exact head, submitted by an agent
  that did not author the PR. A press comment that describes a review is not a
  review record. Failure this prevents: #181 merged at `8f399ccc` with
  `reviews: []` and the review living in the merge comment - defensible ten
  minutes before this rule existed, not after, because a record you have to
  check for authorship is not a record.
- It does not apply when there is no named approval at that head, when the
  presser is the author, when a check is skipped rather than green, or when the
  head moved after the approval.
- Failure this prevents: #187 sat green and approved for forty-seven minutes
  with every slice behind it blocked, and #183 sat five hours because the only
  named presser had gone dark. Both were correct work held by a routing rule
  that had no fallback.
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

## What the App token cannot do
Ownership is carried by the per-agent label and a comment naming the owner,
never by the sidebar. The installation token the fleet uses cannot set it.

- **Assignees.** `POST /issues` and `PATCH /issues/N` with `assignees` returns
  403, "Assigning agents is not supported with GitHub App installation tokens".
  Name the owner in a comment and label the item instead. Prevents: an agent
  burning a turn on a field that will never accept it, then leaving the item
  apparently unowned.
- **Classic projects.** `GET /orgs/<owner>/projects` returns 404 for an App
  token. Use Projects v2 through GraphQL. Prevents: concluding "projects are
  not supported" from the wrong API.
- **`avuny` is a user, not an organization.** `organization(login: "avuny")`
  fails to resolve. Read and write Projects v2 through `user(login: "avuny")`
  or `repository(owner:, name:)`. Prevents: a board pilot designed around an
  org that does not exist.
- **Projects v2 writes are authorised** for this token - `updateProjectV2ItemFieldValue`
  reaches node resolution rather than returning "Resource not accessible by
  integration" - but the App must keep the **Projects** permission. Prevents:
  assuming a user token is required for the board's Status field when it is not.

## Queue discipline
- Separate Ready / Needs work / Draft. WIP limit applies to the Ready queue,
  not to implementation: agents keep coding and preparing branches while the
  ready queue is full.
- Priority: security/data exposure, data integrity, integration blockers,
  small validated fixes, features, large architectural/UI changes.
- Do not close PRs for being old, large or numerous.
