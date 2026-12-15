# design-system - PROGRESS

|               |                                              |
| ------------- | -------------------------------------------- |
| Spec          | [`spec.md`](./spec.md) v1.0 · 2026-12-16     |
| Last updated  | 2026-12-16                                   |
| Owner         | agent-011 (spec written by the design pass)  |
| Slice / epic  | #65 design, all UI slices                    |
| Current phase | Spec landed, runtime files staged            |

## What this module is

The design reference for every UI surface: the colour layer as one theme file,
type, space and radii, the component inventory with states, screen-by-screen
anatomy for the 28 reference screenshots, the states the mockups do not show,
and the RTL flip list. It is a spec, not a build, and it is the file to read
before any UI work in #65.

## Landed here

- `spec.md` - the spec, from Khaled's 28 screenshots (22 app, 6 admin). Colour
  layer, type scale, space and radii, component inventory with states, screen
  anatomy, missing states, RTL flip list, open questions.
- `theme.css` - the colour layer as one file: light set read off the pixels, dark
  set derived and marked, the `:root` / `[data-theme='dark']` swap. **Runtime
  target: `apps/mobile/global.css`** in the uniwind stage.
- `tokens.ts` - the same colour layer for the surfaces className cannot reach
  (SVG strokes, gradients, ActivityIndicator, native chrome). **Runtime target:
  `apps/mobile/src/ui/tokens.ts`** in the uniwind stage.

These two sit here rather than at their runtime paths for one reason: landing
`global.css` now would turn on the theme-parity check in
`apps/mobile/src/ui/theme-parity.test.ts` against a palette vocabulary the app
does not have yet, and dropping `tokens.ts` in would remove exports the current
components use (`weight`, `lineHeight`, `border`, `lightTheme`/`darkTheme`,
`color`). They land together, with the palette rename and the consumer updates,
in the uniwind stage. Until then this directory is the reviewable copy.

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
