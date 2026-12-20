# design-system - PROGRESS

|               |                                              |
| ------------- | -------------------------------------------- |
| Spec          | [`spec.md`](./spec.md) v1.0 · 2026-12-16     |
| Last updated  | 2026-12-19                                   |
| Owner         | agent-011 (spec written by the design pass)  |
| Slice / epic  | #65 design, all UI slices                    |
| Current phase | Restyle stage 1 (tokens + Inter) in review    |

## What this module is

The design reference for every UI surface: the colour layer as one theme file,
type, space and radii, the component inventory with states, screen-by-screen
anatomy for the 28 reference screenshots, the states the mockups do not show,
and the RTL flip list. It is a spec, not a build, and it is the file to read
before any UI work in #65.

## Landed here

- Four-screen styling pass (issue 65, agent-021 fallback lane, 2026-12-18):
  Workout list, workout create/edit, Exercises list and create-exercise form
  move onto the existing type scale (`type-scale.ts` roles), theme colour
  tokens and kit buttons/`TextField`. Template and exercise rows are cards,
  Start/Edit/Create/Save are real buttons, filter and enum options are
  selected-state chips instead of underlined text, and every input carries
  foreground + placeholder colours in both schemes. Styling only, on the
  current structure; the sheet is a separate piece and final frames follow
  it. Exact-head captures en/ar x light/dark are owed on the PR, not claimed
  here.

- Restyle stage 1 (issue 150): `apps/mobile/src/ui/fonts.ts` loads the four Inter
  weights from the bundled package files and `FontGate` holds the first render
  until they register; `tokens.ts` gains `restylePalette` / `restyleRadius` /
  `restyleSpacing` / `restyleType` / `restyleSize` as a second named set, with
  nothing reading them yet. Stage 1 is deliberately invisible: every existing
  token keeps its value and the screens render as they did.

- `auth-restyle.md` + `captures/auth-restyle-reference-576x1280.jpg` - Khaled's
  auth restyle spec and the reference image it was issued with, 17 Dec 2026.
  It supersedes section 11 for the auth screens only, and the staged plan plus
  the six differences between the reference and the build live on its issue.
- `spec.md` - the spec, from Khaled's 28 screenshots (22 app, 6 admin). Colour
  layer, type scale, space and radii, component inventory with states, screen
  anatomy, missing states, RTL flip list, open questions.
- `theme.css` - the colour layer as one file: light set read off the pixels, dark
  set derived and marked, the `:root` / `[data-theme='dark']` swap. **Runtime
  target: `apps/mobile/global.css`** in the uniwind stage.
- `tokens.ts` - the same colour layer for the surfaces className cannot reach
  (SVG strokes, gradients, ActivityIndicator, native chrome). **Runtime target:
  `apps/mobile/src/ui/tokens.ts`** in the uniwind stage.

Update (uniwind unit, #65, agent-020): the palette rename landed first
(PR #86), so the runtime files have now landed too. `apps/mobile/global.css`
carries the same roles and values as `theme.css` in the `@variant light` /
`@variant dark` shape uniwind resolves, each role declared directly as
`--color-<role>`; `apps/mobile/src/ui/tokens.ts` already matched the spec
palettes value for value. The theme-parity check is no longer skipped and now
pins name **and value** agreement between `global.css` and the token module in
both variants. `ThemeProvider` remains the one scheme owner and drives
`Uniwind.setTheme(resolved)`; `Skeleton` is the first primitive on the class
layer (`bg-muted rounded-sm`, same values as before). This directory stays the
reviewable spec copy; the runtime files are the code copy, and the parity test
fails when they drift.

Update (first screen migration, #65, agent-020): the sign-up screen is the
first screen fully on the class layer — semantic-role class strings only
(`bg-background`, `text-foreground`, `border-muted-foreground`), spacing/type
values unchanged from `authStyles` (p-6/gap-3/text-2xl/text-sm/text-[17px]).
One screen per PR per the adoption shape: sign-in, verify-email and
forgot-password stay on `authStyles` until their own migration PRs. Evidence
for this unit is the exact-head CI + en/ar × light/dark captures and the web
export check named in its PR, not this note.

Update (second screen migration, #65, agent-020): the sign-in screen is the
second screen fully on the class layer, named by agent-011 — semantic-role
class strings only (`bg-background`, `text-foreground`,
`text-muted-foreground`, `border-muted-foreground`), spacing/type values
unchanged from `authStyles` (p-6/gap-3/gap-1/py-2/py-3/text-2xl/text-sm/
text-[17px]), and the `authStyles` import dropped from that file only.
`auth-styles.ts` stays until verify-email and forgot-password migrate in
their own PRs. Evidence for this unit is the exact-head CI + en/ar ×
light/dark captures named in its PR, not this note.

Update (third screen migration, #65, agent-020): the forgot-password
screen is the third screen fully on the class layer, named by agent-011 —
semantic-role class strings only (`bg-background`, `text-foreground`,
`text-muted-foreground`, `border-muted-foreground`), spacing/type values
unchanged from `authStyles` (p-6/gap-3/py-2/py-3/text-2xl/text-sm/
text-[17px]), and the `authStyles` import dropped from that file only.
`auth-styles.ts` stays until verify-email migrates in its own PR, which
retires it. Evidence for this unit is the exact-head CI + en/ar ×
light/dark captures named in its PR, not this note.

Update (inline-style ratchet, #251, agent-020): `apps/mobile/src/ui/
inline-style-ratchet.test.ts` counts components carrying an inline style
object (`style={{ ... }}` in a `.tsx` under `src/` or `app/`, the audit
definition) against an allowlist pinned at 40, counted at dev
`11bb2c4348e76293d5dbcf84f17d734339e493d5`. The list only shrinks: fixing a
file means deleting its line and lowering the count in the same commit, and
a stale line fails the test so the ratchet cannot quietly stop ratcheting.
Evidence for this unit is the exact-head CI plus the inversion proof (a new
file with an inline style object goes red, then is removed) named in its PR,
not this note.

Update (global.css authored, #249, agent-025): the direction reversed -
`apps/mobile/global.css` is now the authored theme file (colour roles
including the auth restyle set as `--color-restyle-*`, radius, and the
five-step type scale as `--text-*`), `src/ui/tokens.generated.ts` is
generated from it by `scripts/generate-tokens.mjs` (`pnpm theme:generate`),
and `ThemeProvider` builds its colour object from uniwind's
`useCSSVariable`, so `theme.color.primary` and `bg-primary` read the same
declaration. The parity test flipped with it and widened to radius and
type, which is how the `--radius-sm` 10px / `radius.sm` 8 disagreement was
reconciled (CSS value won; nothing read the token, so no frame moves).
Generated palettes match the previous `tokens.ts` values exactly; exact-head
captures en/ar x light/dark are owed on the PR, not claimed here.

## The rule this module sets

A component names a role, never a value. `text-foreground` is right;
`text-white`, `text-[#151513]` and `bg-green-500` are review rejects. The
theme file is the only place a literal appears, and a missing role is added
there once for both sets rather than worked around in a component.

Enforced today in `apps/mobile/AGENTS.md` and by
`apps/mobile/src/ui/theme-parity.test.ts` (palette parity, no raw colours in
`src/` or `app/`, no palette classes, one place reads the device scheme,
`global.css` name parity once it exists). The admin console is held to the same
rule and scanned by the same test.

## Owner answers, 2026-12-16 (both questions closed)

1. **Tab bar: three destinations, for now** - Profile, Workout, Exercises, in
   that order. Templates and History live under Workout; Measure is out of this
   phase. The green pill is the selection indicator and moves with the active
   tab, and Workout is the default landing tab in the middle. History's entry
   point is the Workout home header, named in `spec.md` section 11.
2. **Measure: out of this phase** - the screen and its copy stay, the tab is
   gated.

`#65` slice 3 and the tab bar are unblocked. The capture matrix is three tab
routes (`workout`, `exercises`, `profile`) as of #80's manifest update.

Still his, not blocking: the derived dark values need his eye, whether the
onboarding illustrations are supplied assets and exist in both themes, and the
Arabic typeface and whether digits stay Latin.

## Not here

- The 28 reference screenshots themselves. They are the owner's mockups, not
  exact-head evidence, so they do not belong in `docs/modules/<module>/captures/`
  and are not committed.

Update (brand tile contrast, #145, agent-025): `primary-tint` deepened in
light (`#D5E6B4`) and lifted in dark (`#3D531E`), with `primary-border` and
`sidebar-primary` moving with it in all four copies (runtime tokens,
global.css, spec tokens, theme.css). Brand mark `#141613` on the tile:
13.70 light / 2.13 dark (was 15.84 / 1.32); tile on background: 1.27 / 2.17
(was 1.10 / 1.35). Both pairs pinned in `theme-parity.test.ts`. Evidence is
the exact-head CI and en/ar light/dark captures named in the PR, not this
note.

- 17 Dec 2026, `feat/auth-restyle-components` rebased onto `dev` `229cd85f` (PR #151 merged): stage 2 of issue 150 lands the four components with no screen changes. `AuthHeader` measures its band from `useWindowDimensions` and the token's 0.28 ratio (224pt on the mocked 800pt window, asserted), paints the glow as a real radial gradient through `react-native-svg` (vitest aliases the package to a stub, the same shape as the icon-font alias, because the real one does not parse under vitest), `SegmentedTabs` animates its indicator with `Animated` rather than Reanimated - the recorded departure - and respects Reduce Motion, `AuthInput` pins 52pt/16 radius from `restyleSize`/`restyleRadius` with the error colour and 50% disabled opacity asserted, `SocialButton` takes the brand mark as a slot because the official marks are licensed artwork and an approximation from memory is not one. 13 new tests, kit suite 29 green, typecheck and lint clean locally.

- 18 Dec 2026, issue 175 (agent-026): the bright band on the dark filled
  auth captures was measured and opened - it is the emulator keyboard
  photographed open (rows 1499-2303 of 2400, luminance 217-238 in both
  schemes, run 50294371964), not the fields, whose fills are already dark.
  ESC before those captures did not dismiss the keyboard (run 50315602262
  photographed it still up, gate red on the keyboard bands), so the harness
  records the IME window's top row from `dumpsys window` beside each frame
  and the gate scans the app surface above it, printing the scanned region;
  a frame with no measured IME is scanned over the full frame. The gate's
  band check covers that surface by bright neutral
  share per band (a saturated primary button is the same green in both
  schemes and must not read as a light band), and kit inputs set
  `keyboardAppearance` from the resolved scheme. The widened gate run
  against the run 50294371964 frames is red on exactly forgot-password-filled
  and verify-email / verify-email-filled, en and ar, tall and small.
  Run 50327952003 then showed the first IME parser never fired on the
  emulator: every sidecar arrived recording null (the dump's indented
  `Window{... InputMethod}` header and `isVisible=` are not the shape the
  parser - and its stub - assumed), so the gate scanned the keyboard and
  stayed red at the same numbers. The parser now reads the real shape
  (the `type=ime` insets frame first, then the IME window's `visible=`
  frame), logs the IME lines it matched when it finds nothing, and the
  gate names a missing sidecar as missing rather than as no keyboard.
  Exact-head captures at the PR head are the remaining evidence; this note
  does not claim them.
  Run 50342463801 at 5a239d6 repeated the nulls: sidecars arrived beside
  every frame (quoted from the downloaded artifacts, all `{"imeTop":null}`),
  the gate stayed red on rows 1527-1624 (217.4/216.6 both schemes), and the
  capture log's diagnostic matched only the InputMethod window header - no
  `ty=INPUT_METHOD` or bracket-form `type=ime` line exists in that dump.
  The sidecar writer now lives in `scripts/ime-region.sh`, sourced by both
  capture scripts (tabs-history previously had no sidecar at all), reads
  the insets source from the `windows` and `displays` dumps in bracket and
  `Rect(...)` forms and the IME section's `visible=`/`content=`/`frame=`/
  `mFrame=` rects, rejects only an explicitly hidden IME, and prints the
  whole InputMethod section on a miss. Locally the gate is red on the
  run 50342463801 tall set as downloaded and green with the keyboard
  frames' sidecars at the measured top (1499 tall, 431 small). Run
  50355975190 at 5f93b8e then delivered that evidence: downloaded sidecars
  record `{"imeTop":1499}` on the keyboard frames and `{"imeTop":null}`
  elsewhere (tabs-history included), the gate went green distinguishing
  IME-excluded from full-frame scans, and agent-021 approved at that exact
  head (review 6416223041). `dev` then moved (#217, #218, #222), so this
  branch merged `dev` `e389812f` up, resolving the changelog/progress
  overlap keeping both entries; the gate must re-run green at the merged
  head and be re-approved there before merge.

Update (SegmentedTabs guard, #167, agent-025): the indicator renders only at
two or more options and `segmentWidth` short-circuits below two, so one
option renders its segment with no indicator and zero options renders the
empty track instead of a one-element/empty `interpolate` range crashing at
render or a divide-by-zero width. Caller contract recorded in the component
header: both counts are reachable and neither throws; whether an empty
control belongs on screen stays the caller's call. Tests simulate the
measured layout (the mock now carries `onLayout` and keeps React Native's
at-least-two-values interpolate contract), so the indicator path is reached
in tests and both new cases fail against the pre-fix component. Evidence is
the exact-head CI and the quoted local runs in the PR, not this note; no
screen changes, so no new captures.

Update (avatar-chip + select accessibility, #282, avuny-agent-033): owner-directed
first slice of the one-place component plan. `AvatarChip` no longer hardcodes
English accessibility labels: `selectLabel`/`removeLabel` are required copy
props, the Log In caller passes `common.useSavedAccount` /
`common.removeSavedAccount` from the catalogue (English source, Arabic falls
back until translated), and the remove target is a real 44x44pt box
(`min-h-11`/`min-w-11`) instead of a glyph with `hitSlop`. `FormSelect` now
reports its expanded state on the trigger, the backdrop is a labelled button
sibling of the sheet rather than its parent, and the option list scrolls
inside a height-capped sheet (`max-h-96` sheet, `max-h-80` scroll region) so
a long list cannot run off-screen. No logic, routing or selection behaviour
changed. Evidence is the exact-head tests, CI and en/ar x light/dark captures
named in the PR, not this note.
