# Component pattern — owner instruction, mandatory

**Status: mandatory.** Khaled, 19 Dec 2026, twice in one hour: the books mobile
app's structure is how every screen in this app is built, *"That structure is
mandatory can not be violated in any way"*, and when it was not written into the
agent files, *"This should be clear written in agents files, rules ...etc"*.
This file is that instruction, and it is a rule rather than advice.

## The pattern

- **One `global.css` per app holds every colour and type token**, in a light
  block and a dark block, and the root swaps between them. No other file holds a
  colour value.
- **Components style by `className`** with semantic classes: `text-foreground`,
  `text-muted-foreground`, `bg-card`, `border-border`. Variants come from `cva`
  and class strings are composed with `cn`.
- **No inline style objects** (`style={{ ... }}`) in a component. A named
  `StyleSheet.create` is not the target either; it is what is being replaced.
- **No raw palette or hex values outside `global.css`.** `text-white` is wrong,
  `text-foreground` is right: a colour is named by its role, never by its value.
- **Primitives live in one ui folder; composed blocks live in one avuny-style
  folder.** A component reused by two features moves to the shared layer, never
  into a shared folder inside `features/`.
- **`src/ui/tokens.ts` derives from `global.css`** through uniwind's
  `useCSSVariable`, and is never hand-edited. The surfaces that cannot take a
  class — the navigation header, `StatusBar`, icon tints, the parity test — read
  it through `useTheme()`, whose API does not change.

## Why this file exists, because the reason is what makes it stick

The styling rule already existed — in `apps/mobile/AGENTS.md` and in the auth
restyle spec — and the app still reached **8% adoption**: of 85 component and
screen files, **7 used `className`** (five of them the primitives themselves,
two real screens), while **47 carried inline style objects** (242 occurrences),
8 used `StyleSheet.create` and 38 read the theme module directly. Measured on
`dev` at `11bb2c43`.

A rule with no check is a preference. The raw-colour rule has held for months
because `theme-parity.test.ts` has an allowlist that only shrinks; the styling
rule had no check and was ignored. So this rule ships with checks, and the next
agent should expect to fail one rather than to argue with it.

## The checks — you will fail, not be negotiated with

- **`apps/mobile/src/ui/inline-style-ratchet.test.ts`** (#251, live on `dev`): a
  file that carries an inline style object and is not on the allowlist fails the
  build by name. Fixing a file means deleting its line and lowering the pinned
  count in the same commit; the count is never raised.
- **`apps/mobile/src/ui/theme-parity.test.ts`**: no raw colour literal outside
  `src/ui/tokens.ts` (two files predate the rule and are allowlisted), one place
  reads the device scheme, and once #249 lands, every CSS variable has a token
  behind it and every token a variable — colours, **radius and the type scale**.
- **The capture set**: a UI change is photographed in both schemes and both
  directions, from the exact head (#74). A conversion PR whose evidence is a
  sentence rather than a compared capture set does not pass review.

## Where this is going, and what to do until it arrives

- **#249** — `global.css` authored, `src/ui/tokens.ts` derived through
  `useCSSVariable` (uniwind 1.14.1 exports it), parity test widened to radius
  and the type scale.
- **#250** — the five primitives (`text`, `button`, `card`, `input`, `badge`)
  converted to the class layer, with **frame-for-frame identity** on the existing
  capture set as the acceptance test. If a pixel moves, the conversion is wrong.
- **#252** — the folder move to `components/ui` and `components/avuny`, one
  mechanical pass with every existing test passing untouched.
- **#247** — the settings screen rebuilt on the converted primitives. It does
  not merge in the old idiom.

Until #252 lands: primitives are in `src/ui` (with `src/ui/kit` holding the
composed blocks) and feature-composed components are in
`src/features/<feature>/components`. Until #249 lands: `tokens.ts` is still the
authored palette and `theme-parity` is the guard; do not hand-edit colours into
`global.css` in the meantime.

## Exceptions

An exception needs a **recorded decision on the coordination issue (#18)**, not
a judgement call in a PR. Two files predate the raw-colour rule and are
allowlisted; that list only shrinks, and the inline-style allowlist works the
same way.

Two defects are already known and belong to the checks above rather than to a
reviewer's attention: `global.css` declares `--radius-sm: 10px` while
`tokens.ts` says `radius.sm = 8`, and two of the five type steps
(`title` 17/24, `display` 32/40) have no Tailwind equivalent, so they must be
generated into `global.css` before `Text` can be a class-layer component.
