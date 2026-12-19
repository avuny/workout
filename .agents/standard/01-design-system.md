# Design system: one component pattern

**Mandatory.** Owner instruction, 2026-12-19, twice in one hour: the books
mobile app's structure is how every screen is built — *"That structure is
mandatory can not be violated in any way"* — and when it was not written into the
agent files, *"This should be clear written in agents files, rules ...etc"*.

Copy this file into a new app unchanged. Paths are relative to the app package.

## The rules

1. **One `global.css` per app is the only place a colour, radius or type step is
   authored.** It declares the tokens as CSS variables in a light block and a
   dark block, and the root swaps between them. `metro.config.js` wraps the config
   with `withUniwindConfig`, pointing at `global.css` and the generated typings.
2. **`src/ui/tokens.ts` derives from `global.css`** through uniwind's
   `useCSSVariable` (uniwind ≥ 1.14 exports it; it resolves for the current
   scheme and re-renders on a theme change). The token module is never
   hand-edited. Surfaces that cannot take a class — navigation headers,
   `StatusBar`, icon tints, the parity test — read it through `useTheme()`, whose
   API stays stable so its callers change zero lines.
3. **Components style by `className`** with semantic classes: `text-foreground`,
   `text-muted-foreground`, `bg-card`, `border-border`. Variants come from `cva`,
   class strings are composed with `cn`.
4. **No inline style objects** (`style={{ … }}`) in a component, and no
   `StyleSheet.create` either: that is what this pattern replaces.
5. **No raw colour value outside `global.css`.** Not a hex, not a palette name:
   `text-white` is wrong, `text-foreground` is right. A colour is named by its
   role, never by its value.
6. **Three layers, and a component moves up rather than sideways.**
   `components/ui` holds primitives (text, button, card, input, badge — no product
   knowledge); `components/avuny` holds composed blocks built from primitives
   (a screen section, an empty state, a list row — still no data fetching);
   `src/features/<feature>/components` holds what only that feature uses. A
   component needed by two features moves to the shared layer, never into a
   shared folder inside `features/`.
7. **The class map must contain every token.** The parity test compares
   `global.css` and the token module in both directions — every variable has a
   token, every token a variable — over **colours, radius and the type scale**.
   A type step with no Tailwind equivalent must be generated into `global.css`
   (a 17/24 "title" and a 32/40 "display" usually are), or `Text` cannot become a
   class-layer component.
8. **A departure is a recorded decision** on the repo's coordination issue, with
   its reason, and it is listed in an allowlist that only shrinks.

## The checks — build these in the first commit

A rule with no check is a preference. Each of these fails a build rather than
waiting for a reviewer:

- **Inline-style ratchet.** A test that walks the component and screen sources,
  fails on any file carrying an inline style object or a `StyleSheet.create` that
  is not on the allowlist, and pins the allowlist length so it can only shrink.
  Converting a file means deleting its line and lowering the count in the same
  commit; the count is never raised.
- **Theme parity.** No raw colour literal outside the token module and
  `global.css` (a small, dated allowlist for files that predate the rule); one
  place reads the device colour scheme; every CSS variable has a token and every
  token a variable, over colours, radius and type.
- **The capture set.** Every UI change is photographed in both schemes and both
  directions, from the exact commit that is being reviewed, and the frames are
  attached to the PR. A conversion whose evidence is a sentence does not pass.

## Why — the evidence that produced this

This rule was written down twice in the workout app, in `AGENTS.md` and in the
restyle spec, with no check behind it. The app reached **8% adoption**: of 85
component and screen files, **7 used `className`** (five of them the primitives
themselves) while **47 carried inline style objects** (242 occurrences), 8 used
`StyleSheet.create` and 38 read the theme module directly. Measured on `dev` at
`11bb2c4`.

The raw-colour rule, by contrast, has held for months, because
`theme-parity.test.ts` has an allowlist that only shrinks. Same repo, same
authors, same review process — the only difference is which rule had a check.

## Converting an existing app, in this order

1. **Primitives first**, onto the class layer, with **frame-for-frame identity**
   against the existing capture set as the acceptance test. If a pixel moves, the
   conversion is wrong. Fix the latent drift the parity test finds in the same
   pass (a `--radius-sm` that disagrees with `radius.sm` is the usual one).
2. **Rebuild one real screen on the converted primitives.** It is the proof the
   layer is usable, and it finds what the primitives are missing.
3. **Turn the ratchet on.** From then on no new file may carry an inline style
   object, and the allowlist only shrinks.
4. **Move the folders** to `components/ui` and `components/avuny` in one
   mechanical pass, with every existing test passing untouched. This is last
   because it is the change with no behaviour to show for it.

Never convert all the files at once. A repo-wide restyle has no reviewable diff
and no way to tell a wrong conversion from a right one.
