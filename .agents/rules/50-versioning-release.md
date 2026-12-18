# Versioning, releases and changelog

Why this file exists: on `avuny/books` the fleet merged hundreds of PRs
to `dev` with no versions, no changelog and no release to `main`, so
nothing was ever shipped or traceable to a user-touchable state. Workout
adopts the convention from the start (Khaled, 2026-12-12).

## Semantic Versioning
- Versions are SemVer `vX.Y.Z` (git tag and GitHub release name).
- Pre-1.0 (`0.Y.Z`): a completed working slice that a user can touch
  bumps MINOR (`0.1.0`, `0.2.0`, ...); fixes and internal changes that
  ship in a release bump PATCH (`0.1.1`). Breaking contract, sync or
  local-DB migration changes before 1.0 also bump MINOR and must be
  called out under `Changed`/`Removed` in the changelog.
- `1.0.0` is the first store-ready release. After 1.0: MAJOR for
  breaking changes, MINOR for backward-compatible features, PATCH for
  backward-compatible fixes.
- The root `package.json` `version` is the release version. It is
  bumped only in the release PR, never in feature PRs, so `dev` never
  claims a version that has not shipped.

## Changelog (Keep a Changelog)
- `CHANGELOG.md` at the repo root, Keep a Changelog format:
  `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`.
- Every PR with a user-visible change adds one line under
  `## [Unreleased]` in the correct section, in the same PR as the
  change. No standalone changelog PRs (anti-loop rule 40).
- Entries are written for a user, not a developer: what they can now do,
  what changed, what was fixed. No PR numbers, SHAs or internal module
  names in entries.
- Purely internal changes (refactors, tests, CI, docs) need no entry.
- At release time `[Unreleased]` becomes `## [X.Y.Z] - YYYY-MM-DD` and a
  fresh empty `[Unreleased]` section is added above it.

## Release process (dev -> main only)
1. A release is cut from `dev` only. Nothing releases from a feature
   branch, and `main` never receives direct pushes.
2. Release PR `dev` -> `main` titled `release: vX.Y.Z`, containing only:
   the changelog section dated, the root `package.json` version bump,
   and any release-gate evidence. No feature code rides a release PR.
3. The exact release head must be green: full CI, typecheck, lint,
   build, tests, `api:check`, and migrations applied cleanly from
   scratch. Evidence names the exact head SHA.
4. Release gates owed by the slices in the release (device captures,
   providers, provisioning) are either evidenced or explicitly waived
   by Khaled in writing as carried debt, recorded in the release PR.
5. `dev` -> `main` is an owner decision: Khaled approves every release.
   Independent review naming the exact head is still required; the
   author never merges their own release PR.
6. On merge, tag the `main` merge commit `vX.Y.Z` and publish a GitHub
   release with that tag; release notes are the changelog section for
   `X.Y.Z`, copied verbatim, plus the carried-debt list if any.
7. After release, `dev` continues from the released `main` state;
   `[Unreleased]` starts collecting the next version.

## Bump rules per slice
- One completed working slice = at most one MINOR bump, however many
  PRs it took. Partial slices do not bump.
- A release may contain several slices; the bump is the highest
  applicable level, once.
- Fixes to already-released behaviour bump PATCH. Fixes to unreleased
  `dev` work bump nothing; they edit the `[Unreleased]` entry.
- Contract/sync/local-DB breaking changes are flagged in the PR body
  with the proposed bump; the coordinator confirms it on sync #18
  before merge.

## What counts as shipped
Only a tagged release on `main`. Merged to `dev`, green CI, or a demo
capture is progress, not a release, and status reports must say so.

## Build artefacts
- APKs, screenshots and other build output go to the run's artifacts or the PR,
  never to a public file host. A link anyone can open and that may not be
  deletable is the owner's decision, not an agent's. Failure this prevents: an
  agent offering a transfer link for the owner's own build, which he had not
  asked for and could not have withdrawn.
