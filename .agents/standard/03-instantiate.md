# Instantiating the standard in a new app

Take `.agents/standard/` whole. This page is the order of work and the list of
things that are expensive to change after the first commit.

## Copy

- `.agents/standard/` (these three documents), then the app's `AGENTS.md` states
  both patterns as mandatory and points here.
- `.agents/rules/` skeleton: `00-coordination.md`, `20-evidence-review.md`,
  `40-delivery-anti-loop.md`, `50-versioning-release.md`, `60-module-docs.md`, and
  the two enforcement rules (`70-component-pattern.md`, plus the sync rule that
  cites `02-offline-first-sync.md`). Keep the numbering: it is the reading order.
- The design-system mechanics: `global.css` authored (colour roles,
  `--radius-*`, the `--text-*` scale), `components/ui/tokens.generated.ts`
  generated from it by `scripts/generate-tokens.mjs`, `components/ui/tokens.ts` as a
  façade
  re-exporting the generated values, the theme hook reading the CSS variables
  at runtime through `useCSSVariable`, `metro.config.js` with
  `withUniwindConfig`, and the two tests (`theme-parity`,
  `inline-style-ratchet`) with **empty allowlists**.
  - The ratchet as copied catches `style={{ … }}` in a non-allowlisted file and
    **not** `StyleSheet.create`; add that case before you claim coverage.
  - The parity test as copied compares colours, radius and the type scale;
    keep it that way from the first commit, so a radius drifting by two
    pixels fails the build instead of surviving.
- The sync mechanics: local schema with `updated_at` / `deleted_at`, the outbox
  triggers, the engine with an injected transport, the shared contract package,
  the generated API client, the entitlement gate, the runner.
- The capture harness: a script that drives the app in both schemes and both
  directions and names the frames by commit, so a PR can attach them.

## Rename

- App name, package name, bundle identifier, and the display name in the store
  metadata — one pass, before the first commit, because they leak into build
  config, deep links and the generated client's base URL.
- `components/avuny` → your own product's block layer name. Keep the two-layer
  split; only the word changes.
- The entitlement feature and limit names (`sync`, `max-templates`, …). They are
  data, versioned on the admin side, so choose them once and never branch on a
  plan name anywhere in code.
- The coordination issue and the rules that name it: every rule that says "record
  the decision on the coordination issue" needs that issue to exist first.

## Decide before the first commit

Each of these is a recorded decision, because each one is cheap now and a
migration later:

1. **The token names.** Colour roles, the radius scale, the type scale. Freeze
   them before the first component, and generate the CSS variables for the type
   steps Tailwind does not have.
2. **What is a primitive.** The five or six components that carry no product
   knowledge. Everything else is a block, and a block never fetches data.
3. **Which tables sync.** The whitelist is a decision, not an accident of which
   table got a trigger. Reference and shipped content stay out.
4. **Which durable store, and when it is bound.** Until it is bound the server
   refuses push and pull, and the app ships local-only. Say that out loud in the
   release notes rather than implying sync works.
5. **The conflict rule.** Last-write-wins per record on server time unless a
   recorded decision says otherwise. Do not invent a merge per feature.
6. **The capture matrix.** Schemes × directions × at least one narrow width. A
   field one character wide passes every test and fails every user.
7. **The auth model for sync.** Session token read fresh per call, single-flight
   refresh on 401, retry once with the same idempotency keys.

## Then build in this order

Design system primitives (frame-for-frame identical to the reference app) → one
real screen on them → the ratchet turned on with an empty allowlist → local schema
and outbox → engine → contract and generated client → entitlement gate → runner →
restore UI.

Nothing in that order needs the network to be up, and each step is testable
before the next one exists. That is the point: an offline-first app is built
offline first, and the sync layer is the last thing that learns to talk.
