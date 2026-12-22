# Design system: one component pattern

**Mandatory.** Owner instruction, 2026-12-19, twice in one hour: the books
mobile app's structure is how every screen is built — *"That structure is
mandatory can not be violated in any way"* — and when it was not written into the
agent files, *"This should be clear written in agents files, rules ...etc"*.

Copy this file into a new app unchanged. Paths are relative to the app package.

## The rules

1. **One `global.css` per app is the only place a colour, radius or type step is
   authored**, declaring them as CSS variables in a light block and a dark block,
   with the root swapping between them. `metro.config.js` wraps the config with
   `withUniwindConfig`, pointing at `global.css` and the generated typings.

   **Author it first, and never keep a second authored palette beside it.** A new
   app starts the right way round; a repo that did not is carrying a migration
   (see "Where this repo stands" at the end).
2. **`components/ui/tokens.generated.ts` is generated from `global.css`** by
   `scripts/generate-tokens.mjs` and is never hand-edited;
   `components/ui/tokens.ts`
   is a façade re-exporting the generated values under the names screens
   already read. Surfaces that cannot take a class — navigation headers,
   `StatusBar`, icon tints — read colours through `useTheme()`, which resolves
   the CSS variables at runtime through uniwind's `useCSSVariable` (uniwind
   ≥ 1.14 exports it; it resolves for the current scheme and re-renders on a
   theme change).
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
   `components/avuny/<feature>` holds the components only that feature uses. A
   component needed by two features moves to the shared layer, never into a
   shared folder inside `features/`.
7. **The class map must contain every token.** The parity test compares
   `global.css` and the token module in both directions — every variable has a
   token, every token a variable — over **colours, radius and the type scale**.
   A parity test that compares colours alone is a check that cannot see a radius
   drifting by two pixels. A type step with no Tailwind equivalent must be
   generated into `global.css` (a 17/24 "title" and a 32/40 "display" usually
   are), or `Text` cannot become a class-layer component.
8. **A departure is a recorded decision** on the repo's coordination issue, with
   its reason, and it is listed in an allowlist that only shrinks.

## The checks — build these in the first commit

A rule with no check is a preference. Each of these fails a build rather than
waiting for a reviewer:

- **Inline-style ratchet.** A test that walks the component and screen sources
  and fails on a file that is **not on the allowlist** and carries a
  `style={{ … }}` object, with the allowlist length pinned so it can only
  shrink. Converting a file means deleting its line and lowering the count in the
  same commit; the count is never raised.
  **What it does not catch, stated so a new app does not copy a check it does not
  have:** `StyleSheet.create` (the test says so in its own comment; widening the
  scan is a separate decision) and a raw colour outside an inline object (that is
  the parity test's job). Copy the ratchet, then add the `StyleSheet.create` case
  yourself before you believe you are covered.
- **Theme parity.** No raw colour literal outside the token module and
  `global.css` (a small, dated allowlist for files that predate the rule); one
  place reads the device colour scheme; every CSS variable has a token and every
  token a variable, over colours, radius and the type scale. **A new app writes
  it that way in the first commit.** This repo's copy does so today (#249,
  merged in PR #256) — see the status section.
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

## Where this repo stands (delete this section when you copy the file)

Written 2026-12-19, and it is a status line, not a rule. It exists because a
standard that describes its destination in the present tense is the same defect
as a check that cannot fail.

- **`global.css` is the authored file** (#249, merged in PR #256): colour
  roles, `--radius-*` and the `--text-*` scale with its line heights.
  `tokens.generated.ts` is generated from it by `scripts/generate-tokens.mjs`
  (run `pnpm theme:generate` after editing the CSS) and `tokens.ts` is a
  façade re-exporting the generated values. Hand-editing the generated file,
  or the CSS without regenerating, is the mistake.
- **`theme-parity.test.ts` compares colours, radius and the type scale**, and
  fails when the generated side drifts from the CSS. The latent drift it now
  covers is closed on purpose: `--radius-sm: 10px` against the old
  `radius.sm = 8` resolved to the CSS value, so `radius.sm` is 10.
- **`inline-style-ratchet.test.ts` catches `style={{ … }}` in a non-allowlisted
  file and nothing else.** `StyleSheet.create` is out of its scan, and raw
  colours are the parity test's job.
- **The five primitives are on the class layer** (#250) and the folder move is
  #252, landed (PR #304): primitives are in `components/ui` and composed blocks
  in `components/ui/kit`.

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
