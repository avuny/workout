# Component pattern — owner instruction, mandatory

**Status: mandatory.** Khaled, 2026-12-19, twice in one hour: the books mobile
app's structure is how every screen here is built, *"That structure is mandatory
can not be violated in any way"*, and when it was not written into the agent
files, *"This should be clear written in agents files, rules ...etc"*. He then
widened it: this app is the standard template for every offline-first, sync-bearing
app built next.

**The pattern itself is stated once, in
[`../standard/01-design-system.md`](../standard/01-design-system.md)**, which is
written to be copied into a new app unchanged. This file is what enforces it here.

## Why this file exists, because the reason is what makes it stick

The styling rule already existed — in `apps/mobile/AGENTS.md` and in the auth
restyle spec — and the app still reached **8% adoption**: of 85 component and
screen files, **7 used `className`** (five of them the primitives themselves, two
real screens), while **47 carried inline style objects** (242 occurrences), 8 used
`StyleSheet.create` and 38 read the theme module directly. Measured on `dev` at
`11bb2c4`.

The raw-colour rule has held for months because `theme-parity.test.ts` has an
allowlist that only shrinks. The styling rule had no check and was ignored. Same
repo, same authors, same review process; the only difference is which rule had a
check. So this rule ships with checks, and the next agent should expect to fail
one rather than to argue with it.

## The checks — you will fail, not be negotiated with

- **`apps/mobile/components/ui/inline-style-ratchet.test.ts`** (#251, live on
  `dev`): a
  file carrying an inline style object that is not on the allowlist fails the
  build by name. Converting a file means deleting its line and lowering the pinned
  count in the same commit; the count is never raised.
- **`apps/mobile/components/ui/theme-parity.test.ts`**: no raw colour literal outside
  `components/ui/tokens.ts` (two files predate the rule and are allowlisted), one place
  reads the device scheme, and every CSS variable has a token behind it and
  every token a variable — colours, **radius and the type scale** (#249,
  merged).
- **The capture set**: a UI change is photographed in both schemes and both
  directions, from the exact head (#74). A conversion PR whose evidence is a
  sentence rather than a compared capture set does not pass.

## Where this is going, and what to do until it arrives

- **#249** — landed (PR #256): `global.css` authored,
  `components/ui/tokens.generated.ts` generated from it, `components/ui/tokens.ts`
  a façade,
  `useTheme()` reading the variables through `useCSSVariable`, parity test
  widened to radius and the type scale.
- **#250** — the five primitives (`text`, `button`, `card`, `input`, `badge`)
  converted to the class layer, with **frame-for-frame identity** on the existing
  capture set as the acceptance test. If a pixel moves, the conversion is wrong.
- **#252** — landed (PR #304): the folder move to `components/ui` and
  `components/avuny`, one mechanical pass with every existing test passing
  untouched.
- **#247** — the settings screen rebuilt on the converted primitives. It does not
  merge in the old idiom.

Since #252 landed (PR #304): primitives are in `components/ui` (with
`components/ui/kit` holding the composed blocks) and feature-composed components
are in `components/avuny/<feature>`. #249 has landed: `global.css` is the
authored palette and `theme-parity` is the guard; a colour change is one edit
there plus `pnpm theme:generate`.

## Known defects the checks are meant to catch

- The drift this section used to list is closed: `--radius-sm: 10px` against
  the old `radius.sm = 8` resolved to the CSS value in #249 (`radius.sm` is
  10), and the parity test now compares radius and the type scale as well as
  colours, so the next drift of that shape fails the build.
- Two of the five type steps (`title` 17/24, `display` 32/40) have no Tailwind
  equivalent; they are declared in `global.css` (`--text-title`,
  `--text-display`, with line heights), so `Text` can become a class-layer
  component in #250.

## Exceptions

An exception needs a **recorded decision on the coordination issue (#18)**, not a
judgement call in a PR. The two allowlists (raw colours, inline styles) only
shrink.
