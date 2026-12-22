# CI and capture tiers

The tier table for #270 (Lane A). One row per path rule: which jobs that
rule selects, and why that path is safe at that tier. The reason per row is
the content; the tier name alone is only a label.

This table cannot drift quietly from the workflows it describes:
`scripts/ci-capture-tiers.test.mjs` reads this file together with
`.github/workflows/ci.yml`, `.github/workflows/android-captures.yml` and
`.github/workflows/capture-smoke.yml`, and fails in CI when they disagree
on trigger paths, job names, draft gating, matrix dimensions or the
docs-only rule. It runs in the `change-tier` job, which runs on every PR,
so a docs-only PR cannot slip a stale table past it. If you change a rule
in a workflow, change the row here in the same PR; the test names what
disagrees.

## The tiers

- **Fast CI** — `ci.yml`: `change-tier`, `typecheck`, `unit`, `lint`,
  `build`, `api-generated`. No device, no emulator.
- **Targeted smoke** — `capture-smoke.yml`: `capture-smoke`, one stage of
  the capture harness on one emulator. A smoke verdict is never coverage:
  it does not report the matrix's verdict.
- **Full capture** — `android-captures.yml`: `apk`, `capture`
  (tall device, en/ar × light/dark), `capture-small` (small device,
  en/ar × light/dark), `gate`, plus `capture-harness` (the capture
  scripts' own tests, no device) and `supersession-note`. The full set
  stays the full set: no tier drops Arabic, dark-theme or small-device
  legs from it. The `capture-small` legs are render-only — they run
  `scripts/capture-with-retry.sh` alone and never enter the flow harness,
  so they are render coverage at small size and no tier, criterion or
  measurement may count them as flow coverage.

## Path rules

| Rule (paths / event) | Tier | Jobs that run | Jobs skipped or not triggered | Why this path is safe at this tier |
| --- | --- | --- | --- | --- |
| Every changed file matches `^(docs/\|.*\.md$)` (docs-only PR) | Fast CI, classification only | `change-tier` | `typecheck`, `unit`, `lint`, `build`, `api-generated` skipped by the docs-only gate | Prose cannot break compilation, tests or a screen, so paying for them proves nothing; the one risk a docs change carries is this table going stale, and the drift test runs inside `change-tier` precisely so this row cannot hide it. Exception, stated plainly: a `.md` file under `apps/mobile/**` still matches the captures trigger below, so a mobile-tree doc on a ready PR pays the full capture set — the path rule, not the file type, decides. |
| Any changed file outside `docs/` and `*.md` (ordinary PR) | Fast CI | `change-tier`, `typecheck`, `unit`, `lint`, `build`, `api-generated` | Capture jobs only if a captures row below also matches | Code that cannot change a screen still has to compile, pass unit tests, lint, build, and keep the generated API clients honest; none of that needs a device, so the emulator matrix would add cost without adding a verdict. |
| `apps/mobile/**` on a draft PR | Fast CI + capture harness | Fast CI as above, plus `capture-harness` and `supersession-note` | `apk`, `capture`, `capture-small`, `gate` skipped while the PR is a draft | A draft head is expected to move; running the ~31-minute matrix on it buys a verdict about a head nobody will merge, and then pays again at ready. The capture scripts' own tests are cheap and device-free, so they stay on drafts where a broken script is caught early. |
| `apps/mobile/**` on a ready PR (`opened`, `synchronize`, `reopened`, `ready_for_review`) | Full capture | `apk`, `capture` (en/ar × light/dark, tall), `capture-small` (en/ar × light/dark, small, render-only), `gate`, `capture-harness`, `supersession-note`, plus fast CI | Nothing in the full set is dropped | A mobile change can alter any screen in either locale or scheme, and the defects this repo has actually shipped were scheme- and locale-specific; only the whole matrix sees them. `ready_for_review` is named explicitly so marking a draft ready starts the full set instead of the draft gate skipping it forever. |
| `.github/workflows/android-captures.yml` on a ready PR | Full capture | Same full set as the row above | Nothing in the full set is dropped | A change to the capture workflow itself can silently drop a leg, a locale or the gate; the only proof it did not is the full set running under the changed workflow. On a draft PR this path gets the draft row above instead. |
| Paths outside `apps/mobile/**` and `.github/workflows/android-captures.yml` (server, admin, packages, scripts, docs) | Fast CI only | Fast CI as above | `android-captures.yml` is not triggered at all | A server or admin change cannot change a mobile screen, so the four-emulator cost would land on a PR that cannot break what the matrix photographs. The contract risk those paths do carry is covered by `typecheck`, `unit` and `api-generated` in fast CI. |
| PR marked ready (`ready_for_review`), any paths | Targeted smoke | `capture-smoke` (one stage, chosen by `smoke:<stage>` label, default create-workout) | The full matrix is not replaced; it runs under its own rows above | One real flow verdict in minutes, at the moment a PR claims to be ready, catches a broken harness stage without waiting behind the eight-leg matrix. It is safe as an addition, never as a substitute: its check name says "smoke, one stage" so nobody reads it as coverage. It does not run on every push, which is what keeps it cheap. |
| `workflow_dispatch` on `android-captures.yml` | Full capture | Same full set; there is no pull_request payload, so the draft gate does not apply | Nothing in the full set is dropped | A manual dispatch is a deliberate request for the whole verdict (for example after the workflow reaches `main`), so it pays for the whole set rather than a tier chosen by a path. |
| Push to `dev` | Fast CI, reduced | `change-tier`, `typecheck`, `build` | `unit`, `lint`, `api-generated` skipped on a `dev` push; captures not triggered | The PR that landed the change already ran the full fast tier at its exact head; re-running unit, lint and the API check on the merge commit repeats that verdict. Typecheck and build still run, because the merge itself is new code that no PR head contained. |
| Push to `main` | Fast CI | `change-tier`, `typecheck`, `unit`, `lint`, `build`, `api-generated` | Captures not triggered by push | `main` is releasable only, so its push gets the whole fast tier with nothing skipped; the capture verdict for a release is owed by the dev-to-main gate on the exact head, not by a push trigger after the fact. |

## Concurrency and supersession

`android-captures.yml` runs one run per PR under the concurrency group
`captures-${{ github.workflow }}-${{ github.ref }}` with
`cancel-in-progress: false`: a mid-flight matrix is never superseded. A
new push queues as the single pending run, and a further push replaces
that pending run before it starts, so supersession only ever cancels a
run that has spent no runner time. The trade-off is stated plainly: one
stale-head matrix can run to completion while the newest head waits
behind it; draft gating removed most pushes from this path.

A cancelled run cannot report on itself, so the `supersession-note` job
in the superseding run names each recent predecessor: a predecessor
cancelled while pending (0 jobs) is named as superseded by this run, at
this head; a predecessor cancelled after starting is not claimed as
superseded, because a manual cancel reads the same. That is what stops
"cancelled" covering "we stopped it", "a newer head won" and "the runner
dropped it" as if they were one thing.
