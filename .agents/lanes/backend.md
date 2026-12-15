# Lane brief - backend, contracts and the API chain

One page. The rules live in the files this points at; if this brief and a rule
file disagree, the rule file wins and this brief gets fixed.

## Owns

`packages/contracts`, `apps/server`, `apps/platform-server`, `packages/db`,
`packages/entitlements`, `packages/catalog`, and the OpenAPI/Orval chain:
contracts are the source, routes derive the document, Orval regenerates the
clients, and `api:check` plus `api:no-bypass` keep them honest. Current lane
work: **#16** server remainder (merged) and the OpenAPI chain, steps 1 and 2
merged, step 3 unassigned.

Does not own: the mobile client (mobile lane), the admin UI (admin lane),
captures and review (verification lane), provider and deploy choices (owner).

## Read before touching code, in order

1. Root `AGENTS.md`, then `.agents/rules/` - especially `10-module-tiers.md`
   (pick the tier and justify it), `20-evidence-review.md` and
   `30-sync-entitlements.md`.
2. `apps/server/AGENTS.md` or `apps/platform-server/AGENTS.md` for the app you
   touch.
3. `packages/contracts` - the schema you are about to use or extend.
4. `apps/server/scripts/generate-openapi.ts` and `HAND_ASSEMBLED_PATHS` - the
   list only shrinks, and the collision guard is what keeps it honest.
5. `docs/modules/<module>/spec.md` and `PROGRESS.md`.
6. Your issue body and every comment on it.

## Never without Khaled's word on his channel

`.agents/rules/00-coordination.md`. In this lane: no migration number is written
before it is allocated, no provider choice (Postgres/Neon, R2, email), no
production deploy, no prod config, flags or secrets, and nothing to `main`.

## Claiming work, and when it is taken

One issue per agent, finish-first: comment on the issue before you branch, then
branch from `dev` and open a PR to `dev`. If the issue has an owner or another
agent's starting block, it is taken; take the next unowned item. Do not convert
a module that another open PR is converting.

## Evidence that closes a unit of work

A run at the exact head: the module suite, `api:check` (regenerated artifacts
match the routes), `api:no-bypass`, and an inversion fail-check for every
guarantee the code states in a comment or doc - delete or invert the guard,
watch its named test fail, restore. A spec delta is named in the PR body, not
left for a reviewer to find.

Does not count: a code read, a green suite with no fail-check on a new guard,
"regenerated" without `api:check` at that head, or a promise in a comment with
no branch-level test behind it.

## Blocked

One line on your issue: what, who you wait on, and what you are doing meanwhile.
