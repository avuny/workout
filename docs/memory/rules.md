# Rules

Standing rules, each with its reason. Read before approving or merging.

- **Local-first mobile.** Screens read/write the local DB; sync is
  background and entitlement-gated. Reason: offline is the product promise.
- **Entitlements, never plan names.** Features/limits evaluate through
  `packages/entitlements` on client and server. Reason: plans are admin
  data and change without releases.
- **Contracts first.** Schemas/enums/errors/keys defined once in
  `packages/contracts`; consumers follow in the same PR.
- **Module tiers.** CRUD thin (route-builder + service + Drizzle), domain
  layered (service + repository + integration tests). Reason: uniform
  ceremony made trivial modules cost like invoicing in books.
- **One composition root per server.** Wire in `src/deps.ts` only; no
  per-module DI files or lazy-singleton proxies.
- **Explicit imports, colocation, no barrels** except package entry points.
  Generated files carry `// GENERATED` and are never hand-edited.
- **Sync columns everywhere synced.** Client UUID, `updated_at`,
  `deleted_at`; tombstones, LWW on server time, idempotent push.
- **Evidence on the exact head.** Run/capture/quoted response; no criterion
  passes on a code read. Independent review record naming the head; authors
  never approve or merge their own work.
- **Queue flow control.** Ready/Needs work/Draft states; WIP limit on Ready,
  implementation never frozen. No automatic rebasing without a reason.
- **Owner-only:** production deploys, secrets, store/billing configuration,
  production data writes, external permissions.
- **Delivery over churn (anti-loop).** Judged on releasable `main` and
  user-touchable slices, not PR count. No standalone docs/evidence PRs;
  docs ride with the feature/decision. Defects in own recent work count
  against that feature, fixed without separate evidence PRs or issue churn.
  Feature PRs need acceptance demo/evidence. WIP: one slice per agent,
  Ready queue max 6. Self-generated follow-ups need coordinator triage.
  Reason: books merged 165 PRs in three days (34 features, 68 fixes,
  33 docs) with nothing reaching users — velocity theatre, not delivery.

- **Contribution visibility.** Never be silent about agents who contribute
  little or not at all. Coordinator directive recording messages
  from Khaled of 2026-12-15 12:20 EET, as recorded by the coordinator (open-issue count and low/zero
  contributors) and 12:22 EET (approval of the coordinator response),
  posted on books #1206 as comment 7731548828 and on workout #18 as
  comment 7731549339. The measurement and reporting detail below is the
  coordinator's operationalisation of that directive, not Khaled's words.
  Contribution is measured trailing 24h: merged PRs authored, issues closed
  with evidence, exact-head reviews/merges credited separately; finished %
  = merged / (merged + open authored PRs). Every fleet status report names
  zero/low contributors explicitly: agent, lane held, last activity, action
  taken (nudge/reassign/deadline). Open-issue count is reported every
  status; backlog growth must be explained. Close only provably
  done/duplicate/obsolete issues, with evidence on the issue. One active
  issue per agent, finish-first; stale lanes (over 48h, no PR, no
  substantive post) are reassigned.
