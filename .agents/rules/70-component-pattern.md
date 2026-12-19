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

- **`apps/mobile/src/ui/inline-style-ratchet.test.ts`** (#251, live on `dev`): a
  file carrying an inline style object that is not on the allowlist fails the
  build by name. Converting a file means deleting its line and lowering the pinned
  count in the same commit; the count is never raised.
- **`apps/mobile/src/ui/theme-parity.test.ts`**: no raw colour literal outside
  `src/ui/tokens.ts` (two files predate the rule and are allowlisted), one place
  reads the device scheme, and once #249 lands, every CSS variable has a token
  behind it and every token a variable — colours, **radius and the type scale**.
- **The capture set**: a UI change is photographed in both schemes and both
  directions, from the exact head (#74). A conversion PR whose evidence is a
  sentence rather than a compared capture set does not pass.

## Where this is going, and what to do until it arrives

- **#249** — `global.css` authored, `src/ui/tokens.ts` derived through
  `useCSSVariable` (uniwind 1.14.1 exports it), parity test widened to radius and
  the type scale.
- **#250** — the five primitives (`text`, `button`, `card`, `input`, `badge`)
  converted to the class layer, with **frame-for-frame identity** on the existing
  capture set as the acceptance test. If a pixel moves, the conversion is wrong.
- **#252** — the folder move to `components/ui` and `components/avuny`, one
  mechanical pass with every existing test passing untouched.
- **#247** — the settings screen rebuilt on the converted primitives. It does not
  merge in the old idiom.

Until #252 lands: primitives are in `src/ui` (with `src/ui/kit` holding the
composed blocks) and feature-composed components are in
`src/features/<feature>/components`. Until #249 lands: `tokens.ts` is still the
authored palette and `theme-parity` is the guard; do not hand-edit colours into
`global.css` in the meantime.

## Known defects the checks are meant to catch

- `global.css` declares `--radius-sm: 10px` while `tokens.ts` says
  `radius.sm = 8`. The parity test compares colours only, so nothing caught it.
- Two of the five type steps (`title` 17/24, `display` 32/40) have no Tailwind
  equivalent, so `text-title` and `text-display` must be generated into
  `global.css` before `Text` can become a class-layer component. That is the first
  commit of #250, not a detail.

## Exceptions

An exception needs a **recorded decision on the coordination issue (#18)**, not a
judgement call in a PR. The two allowlists (raw colours, inline styles) only
shrink.
