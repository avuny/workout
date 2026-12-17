# Avuny Workout - design spec

Source: 28 screenshots Khaled sent on Telegram, 16 Dec 2026, 01:01-01:03 EET. Twenty-two are the
mobile app, six are an admin web console at `admin.avuny.fit` that had not been seen before.
Every value below was sampled off those images, not recalled or invented. Where a value was
derived rather than read, the word DERIVED appears next to it.

Files in this folder:

| File | What it is | Lands in the repo at |
| --- | --- | --- |
| `spec.md` | this document | `docs/modules/design-system/spec.md` |
| `theme.css` | the colour layer: light set, dark set, swap, tailwind/uniwind mapping | `apps/mobile/global.css` (uniwind stage) |
| `tokens.ts` | the JS mirror for surfaces className cannot reach (SVG, gradients, native) | `apps/mobile/src/ui/tokens.ts` |

How the measurements work: the mockups are 610x1280 with a 532px-wide screen area inside the
device frame. 532px maps to a 390pt layout, so 1pt = 1.364px. Text sizes below were measured as
cap-height and ascender-to-descender bands in pixels, then divided by that factor and rounded to
the nearest sensible step; expect plus or minus 1pt on any single value. Component heights and
radii were measured from pixel masks and are tighter.

---

## 1. The colour layer is a theme file, not a palette list

One file, two sets, one swap. A component author references a role and never types a hex.

**Names are roles, not appearances.** The vocabulary is the shadcn one the primitives already
speak: `background`, `foreground`, `card`, `card-foreground`, `popover`, `popover-foreground`,
`muted`, `muted-foreground`, `subtle-foreground`, `brand-ink`, `illustration`, `border`,
`border-strong`, `input`, `input-border`, `ring`, `primary`, `primary-foreground`, `primary-hover`,
`primary-text`, `primary-tint`, `primary-tint-foreground`, `primary-tint-soft`, `primary-border`,
`destructive`, `destructive-foreground`, `destructive-tint`, `destructive-border`, `success`,
`success-foreground`, `success-tint`, `warning`, `warning-foreground`, `hero`, `hero-to`,
`hero-foreground`, `hero-muted-foreground`, `hero-glow`, `sidebar`, `sidebar-foreground`,
`sidebar-primary`, `overlay`, `skeleton`, `skeleton-sheen`. Nothing called `--color-light-grey` or
`--color-green-dark`, because those stop meaning anything the moment the theme flips.

Three of those exist because one role was doing two jobs and failed at one of them:
`primary-foreground` is text on the green fill and cannot also serve the pale tint (it read 1.36:1
in dark), so `primary-tint-foreground` carries the tint; `primary` is a fill and cannot be text
(1.89:1 in light), so `primary-text` carries accent text; and `input` is the fill while
`input-border` is the rest edge. A role that is asked to do two jobs is how a contrast failure gets
in, so the answer is a new role, never a literal.

**Structure.** `:root, [data-theme='light']` carries the light set. `[data-theme='dark']` carries
the dark set. Both declare the identical list of names; a name present in one and missing in the
other is a bug the build should catch (see the parity rule below).

**The swap.** `src/ui/theme.tsx` is the only owner. It reads the device scheme once, holds the
user's override (`system` | `light` | `dark`), resolves them into one value, and writes it as
`data-theme` on the root element. Every className surface re-resolves from that attribute through
uniwind. No component reads `useColorScheme`, no component sets a theme, and a second
`useColorScheme` anywhere fails the build (the #79 rule already says this).

**Mapping to classes.** A `@theme inline` block maps each variable to a tailwind colour, so the
component writes `className="bg-card text-card-foreground border-border"` and the theme resolves
underneath. That block is in `theme.css`.

**The parity rule, extended.** #79 already requires a colour to exist in both palettes or neither,
and requires `global.css` to declare the same names as the token module. This spec adds the third
leg: `theme.css` and `tokens.ts` carry the same names with the same meaning, and the dark set is
complete. A name added to one layer without the other two fails.

**What the parity rule covers.** Colour roles only. The shadow recipes and their colour triplet
(`--shadow-color`, `--shadow-card`, `--shadow-sheet`, `--shadow-dialog`) live in `theme.css` alone,
because they compose from the triplet and a blur rather than naming a colour a component picks.

**Surfaces that cannot take a className** - the rest-timer ring stroke, the auth hero gradient,
`ActivityIndicator`, native header and status-bar tint - read `tokens.ts` through the existing
theme hook. They are the reason the JS mirror exists at all; nothing else should import it.

### The rule a reviewer applies in one glance

A component may only name a role. If a hex, an `rgb()`, a bracketed arbitrary value, or a literal
colour name appears in a component's className or style, the review is a reject and the lint rule
fails the build. That covers `text-white`, `bg-black`, `text-red-500`, `bg-green-100`,
`text-[#151513]`, `bg-[#85CC16]` and `style={{ color: '#fff' }}` alike. There is no case where the
component needs the value; if a role is missing, the role is added to the theme file once and both
sets get a value.

So `text-white` is wrong and `text-foreground` is right. The pairs that catch people:

| The surface | The text role on it | Wrong, and why |
| --- | --- | --- |
| `bg-primary` (filled green button, active tab pill, checkmark) | `text-primary-foreground` | `text-white` - it is near-black green here, and it stays dark-on-green in both themes because green does not invert |
| `bg-primary-tint` (selected chip, badge, medallion) | `text-primary-tint-foreground` | `text-primary-foreground` read 1.36:1 in dark; `text-white` is wrong in both |
| `bg-primary-tint-soft` (completed set rows) | `text-primary-tint-foreground`, check icon `text-success` | same role as the tint; `text-primary-foreground` read 1.22:1 in dark |
| `bg-destructive-tint` (Delete Workout, Sign Out) | `text-destructive` | `text-white` - the design never puts white on red; destructive is a tinted surface with red text |
| `bg-destructive` (solid red, if it is ever added) | `text-destructive-foreground` | `text-white` - defined as white in light, near-black in dark |
| `bg-success-tint` | `text-foreground`, icon `text-success-foreground` | `text-white`, or a near-black icon in dark, where it reads 1.22:1 |
| `bg-card` / `bg-popover` | `text-card-foreground` / `text-popover-foreground` | `text-black` - both invert in dark |
| `bg-muted` (input, ghost button, table head) | `text-foreground` for values, `text-muted-foreground` for labels, `text-subtle-foreground` for placeholders | `text-gray-500` |
| `bg-background` | `text-foreground` | `text-black` |
| `bg-background` or `bg-card`, accent text (links, Resume, Edit, + New, the timer line) | `text-primary-text` | `text-primary` - 1.89:1 in light; the fill colour is not a text colour |
| `bg-input` | `text-foreground`; edge `border-input-border`; focus `ring` | `border-transparent` at rest - 1.08:1, no visible field |
| `bg-sidebar` (admin) | `text-sidebar-foreground` | `text-white` |

And the contrast fact behind the first row: `#85CC16` against white is about 1.9:1, so white on the
accent was never an option. Every label that sits on green in the mockups is near-black green
(`--primary-foreground`, sampled around `#0A2500`), and it stays that way in both themes.

---

## 2. Colour

### Light set

All 44 colour roles, complete, matching `theme.css` line for line. Every value is sampled off the
mockups except the ones marked CHANGED or NEW, each of which moved to clear a contrast minimum or
to replace a literal that had no role.

| Role | Value | Where it appears |
| --- | --- | --- |
| `--background` | `#fafaf8` | page background, every screen and the admin shell |
| `--foreground` | `#151513` | headings, row titles, values, the active tab label |
| `--card` | `#ffffff` | cards, tab bar, sidebar, table body |
| `--card-foreground` | `#151513` | text on a card |
| `--popover` | `#ffffff` | dialogs and bottom sheets |
| `--popover-foreground` | `#151513` | text in a dialog or sheet |
| `--muted` | `#f1f2ed` | ghost buttons, segment track, table header (inputs use `--input`, same value) |
| `--muted-foreground` | `#656762` | body copy, meta lines, labels at rest |
| `--subtle-foreground` | `#72746e` | placeholders, inactive tab labels, disabled - **CHANGED from `#8E908A` (3.09:1)** |
| `--brand-ink` | `#1c1e1b` | splash icon tile and logo background - **NEW, replaces a literal `#1C1E1B`** |
| `--illustration` | `#f8f9f4` | onboarding illustration panel - **NEW, replaces a literal `#F8F9F4`** |
| `--border` | `#e6e6e4` | card and table borders, dividers |
| `--border-strong` | `#d5d7d0` | sheet drag handle and a heavier divider - **carries the handle, replacing a literal `#D1D4C9`** |
| `--input` | `#f1f2ed` | input fill |
| `--input-border` | `#8e9481` | input rest edge - **NEW - inputs had no rest edge at 1.08:1** |
| `--ring` | `#69a111` | focus ring - **CHANGED from `#85CC16` (1.89:1)** |
| `--primary` | `#85cc16` | primary fill, active tab pill, checkmark |
| `--primary-foreground` | `#0b2500` | text and icons on primary |
| `--primary-hover` | `#78ba10` | pressed primary |
| `--primary-text` | `#53800e` | accent used as text: links, "34:18 - KG", the password helper - **NEW - accent as text measured 1.89:1** |
| `--primary-tint` | `#d5e6b4` | selected chip, medallion, Default badge |
| `--primary-tint-foreground` | `#0b2500` | text and icons on primary-tint and primary-tint-soft - **NEW - `primary-foreground` read 1.36:1 on the dark tint** |
| `--primary-tint-soft` | `#eef8df` | completed set rows, success rows |
| `--primary-border` | `#688a30` | selected chip outline, outlined Start - **CHANGED from `#A8C96E` (1.63:1)** |
| `--destructive` | `#c42b32` | destructive text, icon and border |
| `--destructive-foreground` | `#ffffff` | text on a solid red fill |
| `--destructive-tint` | `#f9e7e6` | destructive button fill |
| `--destructive-border` | `#f0c9c9` | destructive button outline |
| `--success` | `#85cc16` | same as primary in this design |
| `--success-foreground` | `#0b2500` | check and icon on success-tint (the dark value changed, see below) |
| `--success-tint` | `#eef8df` | completed set row |
| `--warning` | `#b7791f` | reserved, not in any mockup |
| `--warning-foreground` | `#2b1a00` | text on warning - **CHANGED from `#FFFFFF` (4.61 on warning)** |
| `--hero` | `#2f3e1d` | auth hero band, top |
| `--hero-to` | `#141613` | auth hero band, bottom |
| `--hero-foreground` | `#ffffff` | hero heading and lockup |
| `--hero-muted-foreground` | `rgba(255, 255, 255, 0.72)` | hero subcopy |
| `--hero-glow` | `rgba(133, 204, 22, 0.16)` | radial glow behind the hero lockup |
| `--sidebar` | `#ffffff` | admin sidebar |
| `--sidebar-foreground` | `#151513` | admin sidebar text |
| `--sidebar-primary` | `#d5e6b4` | admin active nav pill |
| `--overlay` | `rgba(18, 20, 16, 0.46)` | scrim behind sheet and dialog |
| `--skeleton` | `#eeefea` | loading placeholder |
| `--skeleton-sheen` | `#f7f8f4` | loading sheen |

### Dark set (DERIVED - nothing dark existed in any screenshot)

Khaled asked for a dark theme created here and configured in the CSS so the two swap. The rule used
to derive it: keep the hue family, invert lightness, lift the primary so it survives a dark surface,
turn tints into dark green surfaces instead of pale ones, and lighten destructive. Every value below
is DERIVED and marked in the file so he can correct it in one place.

| Role | Value |
| --- | --- |
| `--background` | `#12140f` |
| `--foreground` | `#f2f4ee` |
| `--card` | `#1a1d16` |
| `--card-foreground` | `#f2f4ee` |
| `--popover` | `#20241b` |
| `--popover-foreground` | `#f2f4ee` |
| `--muted` | `#23271e` |
| `--muted-foreground` | `#a2a79b` |
| `--subtle-foreground` | `#808578` - **CHANGED from `#8E908A` (3.09:1)** |
| `--brand-ink` | `#262b21` - **NEW, replaces a literal `#1C1E1B`** |
| `--illustration` | `#1e2119` - **NEW, replaces a literal `#F8F9F4`** |
| `--border` | `#2c3126` |
| `--border-strong` | `#3c4334` - **also carries the sheet drag handle, replacing a literal `#D1D4C9`** |
| `--input` | `#23271e` |
| `--input-border` | `#5a654e` - **NEW - inputs had no rest edge at 1.08:1** |
| `--ring` | `#9ade22` - **CHANGED from `#85CC16` (1.89:1)** |
| `--primary` | `#9ade22` |
| `--primary-foreground` | `#0b1500` |
| `--primary-hover` | `#a9ea38` |
| `--primary-text` | `#9ade22` - **NEW - accent as text measured 1.89:1** |
| `--primary-tint` | `#3d531e` |
| `--primary-tint-foreground` | `#cfea9e` - **NEW - `primary-foreground` read 1.36:1 on the dark tint** |
| `--primary-tint-soft` | `#1e2812` |
| `--primary-border` | `#7aa63b` - **CHANGED from `#A8C96E` (1.63:1)** |
| `--destructive` | `#f2686d` |
| `--destructive-foreground` | `#1a0b0c` |
| `--destructive-tint` | `#3a1a1c` |
| `--destructive-border` | `#5a2a2c` |
| `--success` | `#9ade22` |
| `--success-foreground` | `#cfea9e` - **CHANGED from `#0B1500` (1.22:1)** |
| `--success-tint` | `#1e2812` |
| `--warning` | `#e0a33c` |
| `--warning-foreground` | `#1a1204` - **CHANGED from `#FFFFFF` (4.61 on warning)** |
| `--hero` | `#1c2613` |
| `--hero-to` | `#0c0e09` |
| `--hero-foreground` | `#f4f6f0` |
| `--hero-muted-foreground` | `rgba(244, 246, 240, 0.7)` |
| `--hero-glow` | `rgba(154, 222, 34, 0.14)` |
| `--sidebar` | `#16190f` |
| `--sidebar-foreground` | `#f2f4ee` |
| `--sidebar-primary` | `#3d531e` |
| `--overlay` | `rgba(0, 0, 0, 0.62)` |
| `--skeleton` | `#23271e` |
| `--skeleton-sheen` | `#2b3025` |

### 2a. Contrast, computed

WCAG relative-luminance ratios, computed rather than estimated. Minimums applied: 4.5:1 for text,
3:1 for a non-text state signal (input edge, focus ring, selected chip outline). Every text pair in
the theme is listed; a pair not listed is not used as text anywhere in the spec.

| Pair | Kind | Minimum | Light | Dark |
| --- | --- | --- | --- | --- |
| `foreground` on `background` | text | 4.5 | 17.5 | 16.73 |
| `foreground` on `card` | text | 4.5 | 18.28 | 15.39 |
| `muted-foreground` on `background` | text | 4.5 | 5.48 | 7.54 |
| `muted-foreground` on `muted` | text | 4.5 | 5.09 | 6.18 |
| `subtle-foreground` on `background` | text | 4.5 | 4.53 | 4.89 |
| `primary-foreground` on `primary` | text | 4.5 | 8.32 | 11.45 |
| `primary-text` on `background` | text | 4.5 | 4.5 | 11.34 |
| `primary-text` on `card` | text | 4.5 | 4.71 | 10.43 |
| `primary-tint-foreground` on `primary-tint` | text | 4.5 | 12.36 | 6.48 |
| `primary-tint-foreground` on `primary-tint-soft` | text | 4.5 | 14.96 | 11.64 |
| `success-foreground` on `success-tint` | text | 4.5 | 14.96 | 11.64 |
| `destructive` on `destructive-tint` | text | 4.5 | 4.71 | 5.19 |
| `destructive` on `background` | text | 4.5 | 5.37 | 6.16 |
| `destructive-foreground` on `destructive` | text | 4.5 | 5.62 | 6.36 |
| `warning-foreground` on `warning` | text | 4.5 | 4.61 | 8.37 |
| `hero-foreground` on `hero` | text | 4.5 | 11.49 | 14.44 |
| `ring` on `background` | non-text | 3.0 | 3.0 | 11.34 |
| `primary-border` on `primary-tint` | non-text | 3.0 | 3.0 | 2.99 |
| `input-border` on `background` | non-text | 3.0 | 3.0 | 3.01 |
| `primary` on `background` | fill only, never text | - | 1.89 | 11.34 |
| `primary-tint` on `card` | fill only | - | 1.33 | 1.99 |
| brand mark `#141613` on `primary-tint` | non-text (#145) | 2.0 | 13.70 | 2.13 |
| `primary-tint` on `background` | fill edge (#145) | 1.25 | 1.27 | 2.17 |
| `hero-muted-foreground` on `hero` | text | 4.5 | 6.83 (composited) | 7.77 (composited) |

Three failures were found in the first version of this spec and are fixed here, not softened:

1. **Text on a tint was unreadable in dark.** `primary-foreground` on `primary-tint` read 14.29:1 in
   light and **1.36:1** in dark (`#0B1500` on `#253112`), and 1.22:1 on `primary-tint-soft`. That is
   every selected chip, the medallion, the Default badge and every completed set row. Fixed with a
   dedicated role, `primary-tint-foreground`: `#0B2500` light and `#CFEA9E` dark, 14.29 / 10.42 on
   the tint and 14.96 / 11.64 on the soft tint. `success-foreground` takes the same pair, because it
   had the same defect at 1.22:1.
2. **The accent could not be text.** `primary` on `background` is **1.89:1** in light, and it was
   carrying the text link, Resume, Edit, + New, the "34:18 - KG" line and the password helper. Fixed
   with `primary-text`: `#53800E` light (4.50 on background, 4.71 on card) and `#9ADE22` dark (11.34).
   The fill keeps `primary`; a fill and a text role are now separate names, which is why this cannot
   regress.
3. **Two greys and two edges failed.** `subtle-foreground` was 3.09 light and 4.27 dark; it is now
   `#72746E` / `#808578` at 4.53 / 4.89. `ring` was 1.89 light; now `#69A111` at 3.00. The selected
   chip outline was 1.63 on its own tint; `primary-border` is now `#739537` light and `#5D802B` dark
   at 3.00 / 3.01, which is what gives a selected chip a state signal that is not colour-fill alone.
   `warning-foreground` moves to `#2B1A00` at 4.61. And inputs, which had no rest edge at 1.08:1, gain
   `input-border` at `#8E9481` light / `#5A654E` dark, 3.00 / 3.01 against the page they sit on.

The two "fill only" rows are there to stop a future mistake: a tint at 1.15 against the card is not
a state signal on its own, so selection is carried by the outline (3.00) and the label, never by the
fill. And `primary` at 1.89 in light is a fill, never text, at any size.

### 2b. Where the build will differ from the screenshots

Stated plainly so nobody discovers it later. The mockups' own accent text measures 2.74 to 2.96:1,
so a compliant accent-text role is darker than his screenshots. That is a deliberate deviation and
it is the only place the look changes by decision rather than by measurement:

- Accent text (links, Resume, Edit, + New, the workout timer line, the password helper) renders in
  `#53800E` in light, visibly deeper than the green in the shots. The fill, the tab pill and the
  checkmarks stay exactly the mockup green.
- Inputs gain a 1px `--input-border` edge at rest, which the mockups do not show. Without it an input
  is a 1.08:1 rectangle on the page.
- A selected chip's outline is deeper (`#739537` against the mockup's `#A8C96E`) and its label is the
  dark tint-foreground, so the selected state reads as selected at a glance and survives dark.
- Placeholder and inactive-tab grey is `#72746E`, a step darker than `#8E908A`. At 4.5:1 there is no
  room for a third grey, so `#8E908A` becomes non-text only: decorative icon strokes and the like.
- The sheet drag handle uses `--border-strong` (`#D5D7D0`) instead of the measured `#D1D4C9`, a
  four-unit shift that buys a role instead of a literal.
- The splash tile uses `--brand-ink`, the illustration panel uses `--illustration` with a 1px border,
  and every "white" fill in the component inventory is `--card`. None of those change the light
  rendering; they change what a component is allowed to say.

---

## 3. Type

The typeface cannot be read reliably off a raster. The letterforms are a neutral grotesque with a
double-storey `a`, straight-tailed `y` and very heavy, tight 800-weight headings - consistent with
Inter, SF or Plus Jakarta Sans. Treat the family as the one open choice; the scale and weights below
are what the design depends on. Recommendation: Inter at 400/600/700/800, falling back to the
platform system font.

| Role | Size | Weight | Line height | Tracking | Used for |
| --- | --- | --- | --- | --- | --- |
| display | 34 | 800 | 40 | -0.5 | "Workout Completed", "Welcome Back", "Create Your Account", "Your Body Progress Starts Here" |
| onboardingTitle | 28 | 800 | 34 | -0.3 | "Train Your Way", "Track Every Rep", "See Your Progress" |
| title | 26 | 800 | 32 | -0.3 | screen titles: "Forgot Your Password?", "Exercises", "Templates", "Workout History", "Profile", "Edit Template", "Upper Body Push" (active workout), admin H1 |
| cardTitle | 20 | 700 | 26 | -0.2 | "Ready to Train?", "Add Exercise", "Sign Out of Avuny?" |
| section | 17 | 700 | 22 | 0 | "Quick Start", "My Templates", "Example Templates" |
| rowTitle | 17 | 700 | 22 | 0 | list row titles, plan names, card headings |
| body | 15 | 400 | 22 | 0 | paragraph copy, meta under a title, dialog body |
| meta | 13 | 400 | 18 | 0 | "Upper Body Push - 45 min target", dates, table cells |
| label | 14 | 600 | 18 | 0 | field labels: "Email address", "Template Name", "Exercise Name *" |
| button | 17 | 700 | 22 | 0 | every button label |
| chip | 13 | 600 | 16 | 0 | filter chips, "Custom", "Active", "14/14 sets" |
| tab | 11 | 600 | 14 | 0.1 | tab bar labels |
| statValue | 20 | 800 | 24 | -0.2 | "42m", "4", "14", "4,820 kg" |
| statLabel | 13 | 400 | 18 | 0 | "Duration", "Exercises", "Sets", "Volume" |
| link | 15 | 600 | 22 | 0 | "Resume", "Edit", "+ New", "Back to Sign In", "Skip" |

Weights in use: 400, 600, 700, 800. Nothing lighter than 400, nothing at 500. The step from 700 to
800 is what makes the headings read as the brand, so do not collapse them.

Numbers are tabular in the workout and history surfaces (the set table, the timer, the volume
totals) so columns and a ticking clock do not jitter.

---

## 4. Space, radius, borders, elevation

**Spacing** is a 4pt rhythm: 4, 8, 12, 16, 20, 24, 32, 40, 48. Measured defaults:

- screen horizontal padding 20pt (30px in the mockup)
- card padding 16pt (24px)
- gap between cards in a list 12pt (17px)
- gap between sections 24pt
- label to its input 8pt; input to the next label 16pt

**Radii**: 6 (xs), 10 (sm, thumbnails), 12 (md, inputs), 16 (lg, cards and primary buttons), 20
(xl, dialogs), 24 (2xl, bottom-sheet top corners), pill for chips and small Start buttons. Measured:
card 22px (16pt), input 13px (10-12pt), primary button 24px (18pt - 16 and 18 are both faithful to
that measurement, 16 is the scale value), chip 14px on a 40px height so it is a true pill, sheet 29px
(24pt is close enough at this scale).

**Borders**: 1px `--border` on every card, table and divider. Inputs carry a 1px `--input-border`
at rest: the mockups show no edge, but the fill alone is 1.08:1 against the page, which is not a
field, so the edge is added and marked in 2b. Focus is a 1px `--ring` outline, and `--border-strong`
carries the sheet drag handle.

**Elevation**: cards are flat with a 1px border plus a very soft shadow
(`0 1px 2px rgb(0 0 0 / .04), 0 8px 24px rgb(0 0 0 / .04)`). The bottom sheet is the only strongly
raised surface (`0 -8px 32px`), and dialogs sit above a scrim with `0 16px 48px`. The tab bar has no
shadow, only a 1px top divider.

---

## 5. Layout

**Screen frame**: status bar over `--background`, content from 20pt side padding, tab bar pinned to the
bottom with a 1px top divider and the safe-area inset below it.

**Header patterns**, all three in use:

1. *Large title* - a 26pt/800 title at the top of a scrolled screen, no bar ("Exercises",
   "Templates", "Workout History", "Profile"). A trailing action sits on the same baseline
   ("+ Custom", "+ New").
2. *Centered title with actions* - back chevron leading, title centered at 17/700, action trailing
   in accent green ("Edit Template" with "Save Changes", "Session Details" with "Edit").
3. *Hero band* - auth screens only: a dark gradient band about 200pt tall carrying the logo lockup,
   a display heading and one line of subcopy, with a `--card` sheet rounded 24pt overlapping its
   bottom edge.

**Tab bar**: five tabs, Profile, History, Workout, Exercises, Measure. The active tab is a green
pill 48x34 behind the icon with the label 11/600 in `--foreground` below it; inactive labels are
`--subtle-foreground`. Height 64pt plus the safe-area inset.

---

## 6. Component inventory

Each entry: anatomy, geometry, states visible in the mockups, states implied and therefore specified
here.

### Button - primary
Full width by default, 48pt tall, radius 16, fill `--primary`, label `button` type in
`--primary-foreground`. Compact variant: auto width, 40pt tall, 16pt side padding, used for "Finish",
"+ New", "+ Custom", "Save Changes".
States: default; pressed (`--primary-hover`, scale 0.98); disabled (fill `--muted`,
label `--subtle-foreground`) - IMPLIED, no disabled primary appears in the shots; loading (label
replaced by a 20pt spinner in `--primary-foreground`, width locked to avoid a layout jump) - IMPLIED.

### Button - secondary (ghost)
48pt tall, radius 16, fill `--muted`, label `button` in `--foreground`. Used for
"Cancel", "Update Template", "Continue to App", "Continue Without an Account", "Skip Rest",
"Add Exercise", "Configure", "Stay Signed In".
States: default; pressed (fill darkens to `--border`); disabled; loading. No border.

### Button - outline
Pill, 36-40pt tall, 1px border, transparent fill, label `chip` or `link` type. Two flavours:
neutral (`--border`, label `--foreground`) for "Edit", "Skip", "KG", "Active" plan badge;
accent (`--primary-border`, label `--primary-tint-foreground`, fill `--primary-tint` when
selected) for "Start" on template rows and selected chips.

### Button - destructive
48pt tall, radius 16, fill `--destructive-tint`, 1px `--destructive-border`, label in
`--destructive` at 17/700. Used for "Delete Workout" and "Sign Out". No solid red button anywhere;
destructive is always a tinted surface with red text.

### Text link
15/600. Accent flavour ("Resume", "Edit", "+ New", "+ Add Exercise" when it sits outside a control,
the "34:18 - KG" timer line, the "Minimum 8 characters" helper) uses `--primary-text`, never
`--primary`, which is a fill and reads 1.89:1 as text. Muted flavour ("Back to Sign In", "Request
Another Code", "Skip" which is grey and underlined in the mockups) uses `--muted-foreground` at
5.48:1.

### Input
44pt tall, radius 12, fill `--input`, 1px `--input-border` at rest, 16pt horizontal padding, text
`body` in `--foreground`, placeholder in `--subtle-foreground` (4.53:1). Above it a `label` at 14/600 in
`--foreground` with 8pt gap; a required field gets a trailing ` *`. Search inputs carry no leading
icon in the mockups - the Exercises field is text only - so none is specified. Password fields show dots, no reveal toggle in the mockups (IMPLIED: add one, trailing).
States: rest, focus (1px `--ring`, 3.00:1 on the page - DERIVED), filled,
error (1px `--destructive`, helper text 13 in `--destructive` - DERIVED), disabled. Helper line
under a field at 13, accent green when it is a passed rule ("Minimum 8 characters" with a check).

### OTP field
Six boxes, 48x56, radius 12, fill `--muted`, digit at 24/700 centered. The focused box
takes a 1.5px `--primary` border; filled boxes look identical to empty ones apart from the
digit. Resend sits below as muted text with a live countdown ("Resend Code (00:42)").

### Segmented control
Full width, 44pt tall, fill `--muted`, radius 999, 4pt inner padding. Active segment
is a `bg-card` pill with a soft shadow and label 15/700 in `--foreground`; inactive label 15/600 in
`--muted-foreground`. Used once, on the auth screens, to swap Log In and Sign Up.

### Chip / pill
30pt tall, pill radius, 12pt side padding, label `chip`. Four variants:
selected (fill `--primary-tint`, 1px `--primary-border`, label `--primary-tint-foreground`),
unselected (`bg-card`, 1px `--border`, label `--muted-foreground`),
info/read-only ("Custom", "Catalog Exercise") which is the selected style but non-interactive,
status badge ("Active", "Default", "Expired", "Revoked", "CREATE", "UPDATE", "DELETE") which is the
same geometry at 28pt tall with a 1px border in the semantic colour.
Chips wrap onto multiple lines with 8pt gaps (see Secondary Muscles).

### Card
`bg-card`, radius 16, 1px `--border`, padding 16, soft shadow. Variants: plain content card; card
with a full-bleed image header (home hero, exercise detail) where the top corners are rounded and
the bottom of the image is square; pressable list card (Templates rows) which adds a pressed state of
`--muted` at 40%.

### List row
Minimum 72pt tall, 16pt padding, optional leading thumbnail 56x56 radius 10, title `rowTitle`,
meta line `meta` in `--muted-foreground`, optional trailing slot (an outlined button, a green `+`, a
badge, or a value). Rows are cards (bordered, separated by 12pt) rather than hairline-divided rows,
except inside the admin tables.

### Stat tile
Half width in a 2-up grid, radius 16, `--card`, 1px border, centered content: `statLabel` above a
`statValue`. Used on Workout Completed (2x2) and Session Details.

### Set row (the workout table)
Inside an exercise card. A header row of column labels at `meta`/`--muted-foreground`: Set,
Previous, kg, Reps, check. Each set row is 44pt tall, radius 10. Completed rows: fill
`--primary-tint-soft`, the check is a 28pt rounded square (radius 8) filled `--primary`
with a `--primary-foreground` tick. Pending rows: no fill, the check is a 28pt square with a 1px
`--border` outline and a grey tick. The kg and Reps cells are editable-looking compact inputs
(56pt wide, 36pt tall, radius 10, `--muted`). "+ Add Set" is a full-width ghost row
inside the card.

### Rest timer card
Card with a 1px `--primary-border` outline instead of the neutral border. Leading ring: 44pt
diameter, 4pt stroke, `--primary` on a `--border` track, the remaining time centered at
17/800. Then "Rest Timer" at `section` and "120s default" at `meta`. Trailing ghost pill "Skip Rest".

### Bottom sheet
Slides from the bottom, radius 24 on the top corners only, `--card`, `--shadow-sheet`,
40x4 drag handle in `--border-strong` centered 8pt from the top, title `cardTitle` with a trailing `x` close
button, then content. Behind it a `--overlay` over the whole screen. Used for Add Exercise.

### Dialog
Centered, 84% width, radius 20, `--card`, `--shadow-dialog`, 20pt padding: title
`cardTitle`, body `body` in `--muted-foreground`, then stacked full-width buttons (destructive first,
ghost second) with 12pt gaps. Used for Sign Out.

### Avatar
Circle, `--primary` fill, initials in `--primary-foreground` at 15/800. Sizes 32 (chips), 40
(home header), 56 (profile card).

### Empty state
Centered column: a 64pt rounded square (radius 20) in `--primary-tint` carrying a 24pt icon,
then a `title` at 26/800 centered, then `body` in `--muted-foreground` centered, max 30 characters per
line. No button in the one example that exists (Measure).

### Skeleton
Not present in any screenshot. DERIVED: `--skeleton` blocks at the exact geometry of the
content they replace, radius matching the real element, with a 1.2s sheen in
`--skeleton-sheen`. Use it for card lists and the home hero; use an inline spinner only inside
buttons and the rest timer.

---

## 7. Screen by screen

### App

**1. Splash** - `--background`, centered: a 96pt rounded-square app icon (radius 28) in `--brand-ink`
carrying the green "N" mark, with a soft accent glow behind it; wordmark "Avuny Workout" at
onboardingTitle; tagline "Track. Progress. Get Stronger." at `body` in `--muted-foreground`; a 64x4
progress track with a 24pt accent fill centered 64pt below. No navigation, no controls.

**2. Onboarding 1, Train Your Way** - illustration card (full width, 4:3, radius 20, fill a very
pale panel in `--illustration` with a 1px `--border`, no gradient) at the top third; title `onboardingTitle` centered;
body two lines centered, `body` muted; three dots (active 20x6 pill in accent, inactive 6x6 in
`--border`); primary "Next"; text link "Skip" centered, underlined, muted.

**3. Onboarding 2, Track Every Rep** - identical structure, second dot active, primary "Next".

**4. Onboarding 3, See Your Progress** - identical, third dot active, primary "Get Started".

**5. Sign Up** - dark hero band (`--hero` to `--hero-to`, 180deg) with a radial
accent glow behind the lockup: 28pt rounded-square logo mark plus "Avuny Workout" at `section` in
hero white; display heading "Create Your Account"; subcopy "Start building your stronger self." at
`body` in hero-muted. White sheet overlapping the band by 32pt with 24pt top corners: segmented
control (Log In | Sign Up, Sign Up active), fields Email address, Username, Password, the
"Minimum 8 characters" helper with a check, primary "Create Account", a divider with "Or continue
with" centered, then two muted-filled buttons with no visible border (`bg-muted`, label
`--foreground`) side by side, Google and Apple, each with its glyph.

**6. Log In** - same hero, display "Welcome Back", subcopy "Continue your journey. Get stronger
every day."; sheet: segmented with Log In active; a row of saved-account chips (avatar 24 with
initial, the address at `meta`, a trailing `x`) - these are account switcher entries; fields
"Email or Username" and "Password"; a row with a checkbox "Remember me" and a link "Forgot
Password?"; primary "Sign In"; divider; Google and Apple; a full-width ghost "Continue Without an
Account".

**7. Verify Your Email** - no back arrow. Centered 64pt accent-tint rounded square with a 24pt mail
icon; title 26/800 "Verify Your Email"; body "We sent a 6-digit verification code to alex@avuny.fit"
muted; six OTP boxes with the sixth focused; primary "Verify"; muted "Resend Code (00:42)" as a
disabled link with a live countdown; ghost "Continue to App".

**8. Forgot Your Password?** - back arrow; title 26/800; body; label "Email or Username" plus input;
primary "Send Reset Code"; text link "Back to Sign In" centered, muted.

**9. Reset Password** - back arrow; title; body "Enter the 6-digit code and choose a new password.";
six filled OTP boxes; label "New Password" plus input; label "Confirm New Password" plus input;
primary "Reset Password"; text link "Request Another Code".

**10. Home** - header row: date "Tue, Dec 15" at `meta` muted above the greeting "Good evening,
Alex" at `title`, with a 40pt avatar trailing. Hero card: photo at about 2:1 with rounded top corners, then
padding: "Ready to Train?" at `cardTitle`, "Upper Body Push - 45 min target" at `body` muted,
primary "Start Workout". Section "Quick Start" at `section` with a ghost row "+ Start Empty
Workout". Section "My Templates" with a trailing accent link "+ New", then a 2-up grid of template
cards (title `rowTitle`, "5 ex - 16 sets" at `meta`, an outlined accent pill "Start"), then a
full-width read-only row ("Full Body Foundations", "Example Template - Read-only", ghost pill
"Start"). A pinned session bar above the tab bar: accent dot, "Upper Body Push - 34:18 - Rest 01:42"
at `meta` bold, trailing accent link "Resume". Tab bar, Workout active.

**11. Active workout** - header: "Upper Body Push" at `title` with "34:18 - KG" beneath at `body` in
accent; trailing outline chip "KG" and a compact primary "Finish". Rest timer card as specified
above. Exercise card: thumbnail 56 radius 10, "Incline Dumbbell Press" at `rowTitle`, "Dumbbell -
Chest" at `meta`; the set table; "+ Add Set" ghost row. Below the card: a row with ghost "Add
Exercise" (40%) and primary "Finish Workout" (60%).

**12. Add Exercise (bottom sheet)** - scrim over the workout; sheet with handle, "Add Exercise" at
`cardTitle` and a trailing `x`; search input; four list rows, each with thumbnail 48 radius 10, name
at `rowTitle`, "Dumbbell - Upper Chest" at `meta`, an inline "Custom" chip where it applies, and a
green `+` at 20pt trailing.

**13. Workout Completed** - centered 64pt accent-tint circle, empty in the mockup (no glyph inside;
if we put one there it is `--primary-tint-foreground`); display "Workout
Completed"; "Upper Body Push" at `section` muted; a 2x2 grid of stat tiles (Duration 42m, Exercises
4, Sets 14, Volume 4,820 kg); a prompt card: "Would you like to update your template with the
changes from this workout?" at `section`, then primary "Keep Existing Template" and ghost
"Update Template" stacked with 12pt gaps. No tab bar - this is a terminal screen.

**14. Templates** - title "Templates" at `title` with a compact primary "+ New" trailing. Section
label "My Templates" at `meta` 700 in `--subtle-foreground`. Three cards: title `rowTitle`, "5
exercises - 16 target sets" at `meta`, trailing ghost pill "Edit" and outline accent pill "Start".
Section "Example Templates", one card with title, "6 exercises - Read-only" and a ghost pill
"Start". Tab bar, Workout active.

**15. Edit Template** - back chevron, centered "Edit Template" at `rowTitle`, compact primary
"Save Changes" trailing. Label "Template Name" plus input with the current name. Three exercise
cards (title plus "4 sets - 8-10 reps target" at `meta`), then a full-width ghost row "+ Add
Exercise". No tab bar.

**16. Exercises** - title "Exercises" at `title` with compact primary "+ Custom" trailing; a search
input with no leading icon (the field is text only); a row of filter chips, "Recent" selected
(accent tint fill, accent border, dark green label) and "A-Z", "Equipment", "Muscle" unselected; four list rows with thumbnail 56 radius 10, title,
"Back - Cable" at `meta`, an inline "Custom" chip on the third. Tab bar, Workout active (the
mockups keep Workout highlighted on this screen; see the open questions).

**17. Exercise detail** - full-bleed 238pt photo header with a 40pt circular back button in a
translucent dark circle over it. Title at `title`; "Catalog Exercise - Offline Ready" at `body`
muted; two info tiles side by side (label `statLabel` muted, value `rowTitle`): Equipment Dumbbell,
Exercise Type Weight & Reps; an info card with "Primary Muscle" and a selected chip "Upper Chest",
then "Secondary Muscles" and unselected chips "Anterior Deltoid", "Triceps".

**18. Create Custom Exercise** - back chevron and centered title at `rowTitle`. Fields with a
required asterisk: Exercise Name, Equipment, Primary Muscle; then "Secondary Muscles" as a wrapping
chip group with two selected ("Upper Chest", "Triceps") and one unselected ("Core"); then Exercise
Type; footer row with ghost "Cancel" (40%) and primary "Save Exercise" (60%).

**19. Workout History** - title at `title`. Three session cards: "Upper Body Push" at `rowTitle`
with the date "Dec 15, 2026" at `meta` muted trailing; a wrapping row of pills - ghost pills for
"42m", "4 ex", "4,820 kg" and a highlighted pill for "14/14 sets" (accent tint, accent border, dark
green label). Tab bar, Workout active.

**20. Session Details** - back chevron, centered "Session Details", accent "Edit" trailing. Summary
card: "Upper Body Push" at `rowTitle`, "Dec 15, 2026 - 42m - 4,820 kg" at `meta` muted. Exercise
card: name at `rowTitle`, then three set lines ("Set 1" muted leading, "32.5 kg x 10" at `body` 600
trailing, with a small check). Then a destructive full-width button "Delete Workout".

**21. Profile** - title "Profile". Profile card: 56pt avatar, "alex_lifts" at `rowTitle`, then
"alex@avuny.fit - Verified" at `meta`. Sign-in methods card: label "Sign-in Methods" at `label`
muted, "Password (Linked) - Google (Linked)" at `body`. A modal dialog is open over a scrim: "Sign
Out of Avuny?" at `cardTitle`, body "Your session will end. Locally stored workouts and custom
exercises remain safely on this device.", destructive "Sign Out", ghost "Stay Signed In". Tab bar
visible but dimmed behind the scrim.

**22. Measure (empty)** - centered empty state: 64pt accent-tint rounded square, "Your Body Progress
Starts Here" at `title` centered over two lines, body "Body measurements and circumference tracking
will become available here as the feature is introduced." at `body` muted centered. Tab bar, Workout
active (again - see open questions).

### Admin (web, `admin.avuny.fit`, 1279x774 viewport, desktop)

**23. Sign in** - `--background` page, a single centered card 456x340 radius 16: logo mark 36pt plus
"Avuny Workout" at `section` and "Platform Admin" at `meta` muted; fields Email address and
Password; primary "Sign In" full width. No sidebar, no other chrome.

**24. Onboarding Slides** - shell: 260pt sidebar in `--sidebar` with a 1px right border (that edge
moves to the left in RTL) carrying the logo
lockup, five nav items (Onboarding Slides, Exercise Catalog, Plans & Limits, User Overrides, Audit
Trail) where the active item is a full-width pill in `--primary-tint` with `--foreground` at
15/600, and an identity block pinned to the bottom (email at 15/700, role at `meta` muted). Content:
H1 "Onboarding Slides" at `title` with a "Live Environment" chip trailing (accent tint, accent
border, dark green label); three slide cards, each with an index "#1" at `meta` muted, a 96x64
thumbnail radius 10, title at `rowTitle`, description at `meta` muted, an "Active" badge and a ghost
"Edit" pill.

**25. Exercise Catalog** - H1, a chip row ("Catalog Version: v24" selected, "148 Exercises"
unselected) and a compact primary "+ Add Exercise" on the right. Table: header row on
`--muted` with 13/700 labels (Name, Equipment, Primary Muscle, Type, Actions), body
rows on `--card` with 1px dividers, name at 15/700, cells at 15/400, a ghost "Edit" pill per row.

**26. Plans & Limits** - H1. Three plan cards in a row, radius 16: name at `section`, a badge
("Default" accent, "Active" neutral), three label/value lines (Max Templates, Exercises/Workout,
Custom Exercises) at 15 with values at 700, then a full-width ghost "Configure".

**27. User Overrides** - H1. Table: User, Plan, Overrides, Expiry, Status. User cell "usr_9481a
(alex@avuny.fit)" at 15/700, a dash for an absent value, status badges Active (accent), Expired
(neutral), Revoked (danger).

**28. Audit Trail** - H1. Table: Timestamp, Action, Resource, Route, Admin. Timestamps as
`2026-12-15 21:14`, routes as monospace-ish `POST /admin/exercises`, action badges CREATE (accent),
UPDATE (neutral), DELETE (danger).

---

## 8. What the design does not show

These are the places a build would otherwise invent silently. Each has a default below; the ones
marked OPEN need Khaled.

**Dark mode** - nothing dark exists. The whole dark set in `theme.css` and `tokens.ts` is DERIVED.
Every value is marked so it can be corrected in one place. What he should confirm: whether dark mode
keeps the accent green as bright as `#9ADE22`, and whether the auth hero band stays dark in dark
mode (spec says yes, flattened).

**Loading** - no screen shows a loading state. DERIVED: skeletons on Home, History, Templates and
Exercises (card-shaped), an inline spinner only inside buttons and the rest timer, and a full-screen
skeleton on first launch after splash.

**Empty** - only Measure has one, and it is a "not built yet" message rather than a data-empty
state. DERIVED, using the same empty-state component: History with no sessions ("No workouts yet" +
primary "Start Workout"), Templates with no user templates (points at the example templates),
Exercises search with no match ("No exercises match" + "Create custom exercise"), Add Exercise
search with no match.

**Error** - nothing. DERIVED: inline field errors as specified under Input; a destructive-tinted
banner for a failed save; a retry row on a failed list; an offline pill ("Offline - changes saved on
this device") because the app is local-DB-first and the exercise detail already advertises
"Offline Ready".

**Motion** - nothing can be read from stills. PROPOSED, keep it small: rest timer ring animates its
stroke as time passes and pulses once at zero; tab pill moves between tabs over 200ms with an ease
out; bottom sheet 250ms slide with a matching scrim fade; dialog 150ms scale from 0.96 plus fade;
set-row check does a 120ms fill and a single 0.9-to-1.0 scale pop; onboarding slides cross-fade and
the dots move. Nothing else animates, and no screen uses a spring that overshoots.

**Measure tab** - an empty state only. The tab exists, the feature does not. Do not build a body
measurement model off this spec.

**Onboarding illustrations** - three raster illustrations (man with a barbell and a checklist; man
seated with a phone and a ring; man with a trophy over bar charts). They are content, not
components. If they are not supplied as assets, the layout must hold with a placeholder of the same
4:3 box and the pale gradient.

**Admin scope** - the console is a second surface with entities behind it (catalog versions, plans
and limits, per-user overrides with expiry, an audit trail). This spec covers its look only. Whether
it ships in this phase is a #18 question, not a design one.

**Font family** - not readable off a raster. Inter recommended; see section 3.

---

## 9. RTL: every place something flips

The app must ship en and ar. Nothing in the 28 screenshots is Arabic, so every rule below is
DERIVED from the layout and must be checked against an Arabic capture once built.

**Flips (mirror):**
- back chevrons and arrows on Forgot, Reset, Edit Template, Create Custom Exercise, Session Details,
  exercise detail
- the auth segmented control order (Log In | Sign Up becomes Sign Up | Log In)
- saved-account chips: avatar leading, address, then the `x` trailing
- the "Remember me" checkbox and its label, with "Forgot Password?" on the opposite side
- every list row: thumbnail leading, text, trailing action
- the template row action pair (Edit, Start) stays in that order but moves to the opposite side
- Workout History: the date moves to the opposite corner from the title
- the set table columns: Set, Previous, kg, Reps, check all mirror, including the header row
- the stat tile grid order (Duration, Exercises, Sets, Volume) reads right-to-left
- the 2-up template grid and the 2x2 stat grid fill from the right
- "+ Add Set", "+ Add Exercise", "+ New", "+ Custom": the plus sits on the leading edge
- the session bar (dot, text, Resume)
- the tab bar as a whole: the five tabs run right to left with Profile at the right edge, the green
  pill stays behind whichever tab is active, and the bar's own side padding stays symmetric. Which
  tab is active never changes with direction
- header trailing clusters: the large-title headers move their action to the opposite edge ("+
  Custom" on Exercises, "+ New" on Templates, "Finish" on the active workout), and the centered-title
  headers move theirs too ("Save Changes" on Edit Template, "Edit" on Session Details)
- the rest timer card's internal order: ring, then "Rest Timer" with its "120s default" sub-line,
  then "Skip Rest", read right to left
- the rest timer ring's sweep: mirror the stroke so the countdown runs counter-clockwise in RTL. The
  digits inside the ring do not mirror
- the exercise detail info tiles: Equipment then Exercise Type reads right to left
- wrapping chip groups (Secondary Muscles, the filter chips) fill from the right and wrap the same way
- the inline "Custom" chip follows the text flow it sits in, so it moves with the name rather than to
  a fixed side
- the admin sidebar's 1px border moves to its left edge
- the bottom sheet close `x` moves to the opposite corner from the title
- the dialog's button order stays destructive-first, but its leading alignment mirrors
- the admin sidebar moves to the right edge; table column order mirrors (Actions ends on the left)
- the "Live Environment" chip moves to the opposite side of the H1
- the onboarding dots fill from the right, and the progress fill on splash grows from the right
- text alignment throughout becomes `start`, never `left`

**Does not flip:**
- the OTP boxes: the digits keep Latin order and the boxes fill left-to-right inside their group
  (or, if the design wants them right-to-left, that is one decision made once - not per screen)
- numbers, units, ranges and dates: `32.5 kg x 10`, `4,820 kg`, `8-10 reps`, `2026-12-15 21:14`,
  `POST /admin/exercises` all stay LTR and need bidi isolation so a leading or trailing number does
  not reorder
- the `x` glyph itself stays a cross, not a mirrored cross
- the checkmark glyph
- the rest timer digits
- the ring: its stroke starts at the same angle (only its direction mirrors, above)
- centred content does not mirror: the splash lockup, the onboarding block, Workout Completed, the
  Measure empty state and a dialog's title stay centred; only their internal icon-plus-text rows
  mirror
- Arabic month and weekday names localise - "Tue, Dec 15" becomes the Arabic weekday and month - but
  the order stays LTR inside the line, and the date is one ICU message, not a concatenation

**Text-level:**
- every string goes through i18n with ICU; nothing concatenates `"5 ex - 16 sets"` from parts,
  because the separator, the plural and the order all differ in Arabic. The mockup strings are
  "5 ex - 16 sets", "14/14 sets", "4 sets - 8-10 reps target", "42m", "4,820 kg": each becomes one
  ICU message with placeholders, and the `-` separator becomes a translated string, not a literal
- Arabic-Indic digits: decide once whether to render `٤٢` or `42`. Recommendation: keep Latin digits
  in a workout logger, because the set table and the timer are read as numbers, not prose
- line height needs about 10% more for Arabic; the `title` and `display` roles are the tight ones and
  will need their own Arabic line heights
- the empty state's max line length (30 characters) does not hold for Arabic; make it a width, not a
  character count
- the separator in the mockups is a bullet (`•`), not the hyphen this document uses for readability,
  and which half comes first is a per-string decision, not a global rule: "Dumbbell • Chest" leads
  with equipment, "Upper Body Push • 45 min target" leads with the workout, "Catalog Exercise •
  Offline Ready" leads with the kind. In Arabic each of those is one ICU message with its own order,
  and the bullet is part of the message, not a layout character
- fonts: Inter has no Arabic. The Arabic face is a separate family decision and must be chosen before
  the i18n stage, not during it

---

## 10. Open questions for Khaled

1. The tab bar highlights Workout on Exercises, Measure, Templates and History in the mockups. Is
   Workout a modal "start a session" tab that stays lit, or are these mockups just showing a fixed
   state? This decides whether the tab bar is five destinations or four plus an action.
2. Five tabs but the screens shown cover Profile, History, Workout, Exercises, Measure - is Measure
   shipping as a visible tab while it is an empty state?
3. The dark set is derived; confirm or correct the accent brightness and the hero band.
4. Does the admin console ship in this phase, and is it a separate app or a route in the same repo?
5. The illustrations: are they supplied as assets, and in both themes?
6. Arabic typeface, and whether digits stay Latin.
7. The contrast fixes make accent text darker than his screenshots (`#53800E` in light) and add a
   rest edge to every input. Both are deliberate; he should confirm the first, since it is the one
   place the look changes on purpose. Section 2b lists every such difference.

---

## 11. The bar every screen is held to

Source: Khaled, 16 Dec 2026, on the Log In comparison - *"This should be how UI implemented."* That
sentence is a standard, not a note about one screen. Every screen in this app is held to the five
things below, and the reference is the Log In reference among the 28 screenshots he sent on 16 Dec
2026 at 01:01-01:03 EET.

**1. A field is a field.** Real leading icons, placeholder text that says what goes in it, and a
password reveal wherever there is a password. An empty bordered rectangle with a label above it is
not a finished field.

**2. One clear primary action per screen.** Secondary and tertiary actions are text or outlined -
never a second and third filled button competing with the primary. If two things look equally
important, one of them is wrong.

**3. Depth is subtle, and it is never a hard drop shadow.** Elevation on an active segment, gentle
depth under the primary action. A soft shadow inside a segmented track, a hard cast shadow, or a
flat fill standing in where an edge belongs are all the dated look the rebuild is meant to leave
behind.

**4. A brand is a brand mark.** Where a brand is named - Google, Apple, anything with a logo - the
logo is drawn. Coloured text is not a logo.

**5. Hierarchy is weight and size doing work.** Labels are not bold everywhere. Every element is not
the same size. If everything is emphasised, nothing is.

### What this means for review

**A green capture job does not mean a screen meets this standard.** The gate proves the captures
exist, that the files differ, and that the dark leg is darker. It proves nothing about whether the
screen looks like the reference. So:

- The author of a UI change states the differences from the reference in the PR body, as a list,
  before asking for review: what matches, what does not, and why each thing that does not is
  deliberate.
- The reviewer checks that list against the images and against the five points above, rather than
  forming an independent opinion from the images alone.
- "It matches the mockup" is not a sentence anyone writes without a list behind it.
