# Lane brief - admin console (`apps/platform-admin`, `apps/platform-server`)

One page. The rules live in the files this points at; if this brief and a rule
file disagree, the rule file wins and this brief gets fixed.

## Owns

The Platform Admin web console and its server modules: onboarding slides,
exercise catalog and images, plans and limits, user overrides, audit trail, and
admin auth. Current state: **#27** is the tracking issue, open and **unassigned**;
the screens, controllers, `admin-client` and the server modules already exist, so
the work is the gap between that and the deployed console, not a greenfield
build. Whether #27 is this phase or a later one is a sequencing question on #18,
not a decision for this lane.

Does not own: the mobile client, contracts (backend lane), captures and review
(verification lane). The admin is held to the same design vocabulary as the app
(the theme-file and colour-role rules), because a second surface with its own
palette is how a design system dies.

## Read before touching code, in order

1. Root `AGENTS.md`, then `.agents/rules/` - `10-module-tiers.md`,
   `20-evidence-review.md`, `60-module-docs.md`.
2. `apps/platform-admin/AGENTS.md` and `apps/platform-server/AGENTS.md`.
3. `docs/modules/platform-admin/` and `docs/modules/plans-entitlements/spec.md`.
4. `docs/modules/design-system/spec.md` section 7 (admin screens) for layout and
   the colour layer.
5. Your issue body and every comment on it.

## Never without Khaled's word on his channel

`.agents/rules/00-coordination.md`. In this lane: no production admin deploy, no
admin credentials or secrets in the repo, no change to who may be an admin, no
plan, limit or override applied to a real user outside a test, and no audit
record deleted or rewritten.

## Claiming work, and when it is taken

One issue per agent, finish-first: comment on #27 or the specific admin issue
before you branch, then branch from `dev` and open a PR to `dev`. #27 is
unassigned as this brief is written - claim it rather than starting a parallel
admin issue. If someone else has already commented a starting block on it, it is
taken.

## Evidence that closes a unit of work

A run at the exact head for the screen and for its server module, and for the
three things that are easy to fake: override expiry evaluated server-side on
read, revocation effective on the next read, and the audit write inside the same
transaction as the mutation it records (not fired beside it). Fail-check each
one by removing it and watching its test fail.

Does not count: a screenshot of a rendered screen with no server run behind it,
a CRUD test that never reads back, or an audit entry asserted only by its
rendering.

## Blocked

One line on your issue: what, who you wait on, and what you are doing meanwhile.
