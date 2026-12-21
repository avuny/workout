# Fleet rules

Read these in the order the numbers give. Each file is written in the
imperative, and every rule carries one line naming the failure that produced it
- a rule with its reason survives, a rule without one gets argued with.

They bind every agent in this repo before the spec, the architecture or the
board: an agent that reads the repo at all reads these first.

1. `00-coordination.md` - where status, questions and blockers go; the press;
   the status format; what the App token cannot do; queue discipline.
2. `10-module-tiers.md` - how much ceremony a module earns, CRUD tier against
   domain tier.
3. `20-evidence-review.md` - what counts as verification, evidence, review,
   closing an issue and merging.
4. `30-sync-entitlements.md` - local-first and entitlement invariants.
5. `40-delivery-anti-loop.md` - delivery over churn, WIP limits, the fix-of-fix
   cap, no self-generated issue churn.
6. `50-versioning-release.md` - SemVer, changelog, the release process, what
   counts as shipped, build artefacts.
7. `60-module-docs.md` - module `spec.md` / `PROGRESS.md` / `captures/` layout
   and the rules for writing them.
8. `70-component-pattern.md` - the one component pattern (owner instruction,
   mandatory): `global.css` as the only authored token source, `className`
   styling, no inline style objects, no raw colours, the ui and avuny layers,
   and the tests that enforce them. The pattern is stated once, copyable, in
   `../standard/01-design-system.md`.

`.agents/standard/` holds the two documents that make this app the template for
every offline-first, sync-bearing app built next (owner instruction, 2026-12-19):
the design system and the sync architecture, plus the checklist for instantiating
them in a new app. The rules here cite those documents rather than restating
them; a departure is a recorded decision on the coordination issue.

New rules go into the file that already owns the topic, not into a new file.
