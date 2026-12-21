# The Avuny app standard

Two documents, and a checklist. Together they are the reference architecture for
every offline-first, sync-bearing app we build: **this app is the template, not a
special case.** Khaled, 2026-12-19: *"I want it be clear and this workout app
will be the standard template for and new future offlice first with sync apps"*.

A new app takes this directory whole. Nothing in it is specific to workouts.

| File | What it governs |
| --- | --- |
| [`01-design-system.md`](01-design-system.md) | The one component pattern: `global.css` as the only authored token source, `tokens.ts` derived, `className` styling, the ui and block layers, and the tests that enforce them. |
| [`02-offline-first-sync.md`](02-offline-first-sync.md) | The offline-first architecture as rules: local store as source of truth, outbox in the same transaction, idempotency keys, batched push with per-key acks, pull cursor, tombstones, last-write-wins on server time, a server that refuses to claim persistence it does not have, entitlements by capability. |
| [`03-instantiate.md`](03-instantiate.md) | What to copy, what to rename, and what must be decided before the first commit. |

Both documents are mandatory. They are written in the imperative and each rule
carries the failure that produced it, because a rule with its reason survives
review and a rule without one gets argued with.

## How a repo uses this directory

- **The app's `AGENTS.md` states both patterns as mandatory** and points here, so
  an agent that reads the repo at all meets them before the spec or the board.
- **`.agents/rules/` holds the enforcement for that repo**: which test fails on
  which violation, what is allowlisted, and the staged work that gets an existing
  app onto the standard. Rules cite these documents instead of restating them, so
  there is one text to correct.
- **A decision to depart from the standard is recorded on the repo's coordination
  issue**, never in a PR description. An allowlist only shrinks.

## Why this exists as a standard rather than as house style

The workout app reached 8% adoption of a styling rule that had been written down
twice, and its sync slice shipped a server store that accepted pushes it could
not keep. Both failures had the same shape: a rule that lived in prose with
nothing behind it, and a reviewer who had to notice. The checks in these
documents exist so the next app fails a build instead of a review.
