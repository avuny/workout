# apps/mobile - agent guide

Expo / React Native. Offline-first: the local SQLite database is the source of
truth; sync runs in the background and only when entitled.

This file is the rule for the mobile app. Where the app you may be copying from
does something different from what its own guide says, the guide wins (owner
direction, 2026-12-16). Structure is judged by this file, not by the tree it
replaces.

## Read first

Root `AGENTS.md`, `docs/spec.md` (Phase 1-2), this app's `README.md`,
`.agents/rules/30-sync-entitlements.md`, and `src/features/AGENTS.md` before
touching any feature.

## Layout

- `app/` - Expo Router routes only. A route file is a guard, the params, and one
  screen import. No forms, no mutations, no `useTranslation`, no business logic.
- `src/features/<feature>/` - one folder per feature, anatomy below.
- `src/app-shell/` - tab bar, tab icons, empty states: host wiring, not a
  feature.
- `src/api/` - generated client, mutator, config. `src/db/` - local schema and
  versioned migrations. `src/sync/` - outbox, push/pull, conflicts.
  `src/entitlements/` - cached entitlements, grace period, limit checks.
  `components/ui/` - the primitive layer (see Components). `src/i18n/` - locale store
  and the strings target (see i18n).

## Feature anatomy

```
src/features/<feature>/
  index.ts            public surface: components and types only, never API hooks
  types.ts            contract types re-exported, plus UI-only types
  <feature>-api.ts    the only file in the feature that imports the generated client
  <feature>-api.test.ts
  (pure views live in components/avuny/<feature>/, typed `copy` props,
   no i18n/API/auth/navigation — #252)
  lib/                pure logic, .test.ts beside each file, never imports the API
  list/               list view, cards, filters, pagination
  forms/              copy hook, pure form, container
  details/            pure detail view, container
  screens/            the screen a route mounts
  hooks/              feature queries, mutations, orchestration
  locales/            en and ar strings for this feature (target: see i18n)
```

Skip a folder you do not need. Do not create an empty one. Every folder has an
`index.ts` barrel; the feature root exports components and types only.

Layering, lower never imports higher: `lib/` and `components/avuny/<feature>/` then
`<feature>-api.ts` then `forms/ list/ details/ screens/` then `index.ts`.

Cross-feature access goes through the other feature's `index.ts`, `src/db` or
`packages/contracts`. A deep import into another feature's internals is a
defect, not a shortcut.

## API boundary

Only `<feature>-api.ts` imports the generated client (`src/api/generated`,
`src/api/mutator`, `src/api/config`). Screens, hooks and components consume
normalized values from it. No ad hoc `fetch`, no second axios instance, no
second base URL. `pnpm api:no-bypass` and the lint boundary rule both fail on a
new direct import, so the allowlist for files that predate this rule can only
shrink.

## Pure views and containers

A pure view takes already-translated `copy` and data, and knows no i18n, API,
auth or navigation. A container builds `copy` with `t()`, calls the api layer,
holds dialog and error state, and is the only one that knows the router. Header
comments as in the books web guide: `// UI + validation only...` on pure,
`// Composition only...` on containers.

## Components

Two layers, and the rule is one naming scheme (owner default, 2026-12-16):

- `components/ui/` - primitives. No feature imports, no API imports. Styled with the
  styling target below.
- `components/avuny/<feature>/` - composed components for that feature.
  A component reused by two features moves to `components/ui/`, not to a shared folder
  inside `features/`.

Naming: kebab-case files, except a component that takes a generic type
parameter (the react-hook-form wrappers), which is PascalCase. One name per
concept.

## Component pattern: uniwind classes, one global.css — MANDATORY

**Owner instruction, 19 Dec 2026, twice: "That structure is mandatory can not be
violated in any way", then "This should be clear written in agents files, rules
...etc". This is a rule, not a target with a date on it.** The full statement and
the checks are in `.agents/rules/70-component-pattern.md`; the short form:

- `global.css` is the only place a colour or type token is authored, in a light
  block and a dark block. `metro.config.js` points `withUniwindConfig` at it.
- Components style by `className` with semantic classes (`text-foreground`,
  `text-muted-foreground`, `bg-card`), variants through `cva`, composition
  through `cn`. **No inline style objects.** No raw colours: a role, never a
  value.
- `global.css` is the authored file (colour roles, `--radius-*`, the
  `--text-*` scale); `components/ui/tokens.generated.ts` is generated from it by
  `scripts/generate-tokens.mjs` and never hand-edited, and `components/ui/tokens.ts`
  is a façade re-exporting the generated values (#249, merged in PR #256).
  Edit the CSS, then run `pnpm theme:generate`. `useTheme()` reads the CSS
  variables at runtime through uniwind's `useCSSVariable`, for the surfaces
  that cannot take a class.
- Primitives in the ui layer, composed blocks in the avuny-style layer, feature
  components in `components/avuny/<feature>`. A component reused by two
  features moves to the shared layer.

**These are enforced, not advised, within what each test actually checks:**
`components/ui/inline-style-ratchet.test.ts` fails on a non-allowlisted file carrying a
`style={{ … }}` object (not on `StyleSheet.create` — the test says so itself),
`components/ui/theme-parity.test.ts` fails on a raw colour and on drift between the CSS
and the generated token module **over colours, radius and the type scale**,
and a UI change is captured in both schemes and both
directions from the exact head.
The styling rule sat in this file and in the restyle spec with no check and the
app reached 8% adoption — 7 of 85 component and screen files on `className`, 47
carrying inline style objects. A rule with no check is a preference.

The pattern and its checks are stated once, copyable into a new app, in
`.agents/standard/01-design-system.md`; this app is the template the next apps
are built from, so nothing here is house style for workouts alone.

Where the remaining work is: #250 (the five primitives onto the class layer,
frame-for-frame identical), #252 (the folder move), #247 (settings rebuilt on
the converted primitives). #249 has landed: `global.css` is authored and
`theme-parity` is the guard; a colour change is one edit there plus
`pnpm theme:generate`.

## i18n target: i18next, one resources file, RTL from the platform (rule now)

The target is i18next with ICU, not a hand-rolled copy map:

- Strings live in one `src/i18n/resources.ts`, namespaced per feature, with
  `defaultNS` and an explicit `ns` list. `en` and `ar` carry identical keys; a
  test asserts the key sets match.
- Components never hard-code user-facing text. Pure views take `copy`;
  containers call `useTranslation('<namespace>')`.
- Direction comes from the platform: `I18nManager.isRTL`, read through one
  provider, never per component. Layout uses logical properties
  (`marginStart`, `borderTopStartRadius`, `textAlign: 'center'`), and a guard
  test fails on any physical `Left`/`Right` style key in the UI layer.

Until that stage lands, the existing locale store and per-feature `locales/`
files are the working system; new strings follow the shape above so the
migration is mechanical.

## Theme and colour (rule now, mechanically checked)

Owner direction 2026-12-16: **one theme file holds every colour as a variable,
with a light set and a dark set, and the root swaps the set.** No raw colour
appears anywhere outside that file. That applies to the admin console too: a
second surface drifting into its own palette is how a design system dies.

Naming rule, owner's words 2026-12-16: **never add a hardcoded colour in a
component.** `text-white` is wrong, `text-foreground` is right. Colours are
referenced by semantic role only, the theme file is the only place a literal
value appears, and the label on a primary surface is `primary-foreground`
rather than white, because it changes in dark. The same rule holds in the
StyleSheet layer that exists today: `theme.color.primaryForeground`, never a
hex.

`global.css` is that file for the app: every colour a CSS variable under a
light block and a dark block, the root swapping between them, and components
referencing variables only. `components/ui/tokens.generated.ts` is generated from it
and `components/ui/tokens.ts` is a façade over the generated values; `useTheme()`
reads the variables at runtime through `useCSSVariable` (#249, merged), and
`theme-parity.test.ts` fails when the generated side drifts.

Light and dark are one theme with two palettes, not a light app with a dark
mode added later.

- A colour exists in both palettes or neither. `components/ui/tokens.ts` holds
  `lightPalette` and `darkPalette`; adding a name to one fails the build until
  the other has it.
- `global.css` is the only place a colour literal may be authored (the
  generated token file carries the same values and is never hand-edited). A hex or
  `rgb(` value anywhere else fails `components/ui/theme-parity.test.ts`. Two files
  predate the rule and are allowlisted there; that list only shrinks.
- The device scheme is read in exactly one place, `components/ui/theme.tsx`. Screens
  read colours through `useTheme()`, and a second `useColorScheme` fails the
  build.
- `global.css` declares the same colour names as the generated token module
  in both themes, and the same test fails when either layer gains a name the
  other lacks.
- A UI change is captured in both themes and both directions, en and ar, from
  the exact head.

## App rules (unchanged)

- Every screen reads and writes the local DB. No screen awaits the network.
- Guest mode works fully locally; guest data migrates into the account on
  sign-up. An expired session never blocks offline use.
- Tokens live in secure storage, refreshed silently. Sign-out explains
  local-data consequences before confirming.
- Exercise images are fetched on demand and cached on disk with an LRU cap;
  never bundle catalog images.
- Set inputs match exercise type (weight/reps, bodyweight, assisted, duration,
  distance) from contracts enums.
- Rest timer starts when a set is marked complete; previous values from the last
  workout of that exercise show as hints.
- The minimized workout bar stays visible on every tab and reopens the workout
  where it was left. Relaunch restores the active workout.
- Limit and feature gates read the entitlement cache, never plan names. Guests
  get Free entitlements.
- Commands: `pnpm --filter @avuny/workout-mobile dev|typecheck|test|lint`.
- Evidence for UI changes: captures from the exact commit, light and dark where
  the change is visual. A green capture job with captures skipped is not
  evidence.

## Definition of done for a mobile PR

Typecheck, lint and the full suite at the exact head; a test for every guarantee
stated in a comment; the feature's `index.ts` is the only surface other code
uses; `docs/modules/<module>/PROGRESS.md` updated in the same PR; captures named
or owed, never claimed.
