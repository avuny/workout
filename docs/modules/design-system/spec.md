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
speak: `background`, `foreground`, `card`, `card-foreground`, `popover`, `muted`,
`muted-foreground`, `subtle-foreground`, `border`, `input`, `ring`, `primary`,
`primary-foreground`, `primary-tint`, `destructive`, `destructive-foreground`, `destructive-tint`,
`success`, `success-foreground`, `success-tint`, `warning`, `hero`, `sidebar`, `overlay`,
`skeleton`. Nothing called `--color-light-grey` or `--color-green-dark`, because those stop meaning
anything the moment the theme flips.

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
| `bg-primary-tint` (selected chip, badge, medallion) | `text-primary-foreground` | `text-white` or `text-primary` - the tint is pale in light and dark green in dark, so the label has to come from the role |
| `bg-destructive-tint` (Delete Workout, Sign Out) | `text-destructive` | `text-white` - the design never puts white on red; destructive is a tinted surface with red text |
| `bg-destructive` (solid red, if it is ever added) | `text-destructive-foreground` | `text-white` - defined as white in light, near-black in dark |
| `bg-success-tint` (completed set rows) | `text-foreground`, icon `text-success` | `text-white` - the row is a pale green surface, its text is the normal foreground |
| `bg-card` / `bg-popover` | `text-card-foreground` / `text-popover-foreground` | `text-black` - both invert in dark |
| `bg-muted` (input, ghost button, table head) | `text-foreground` for values, `text-muted-foreground` for labels, `text-subtle-foreground` for placeholders | `text-gray-500` |
| `bg-background` | `text-foreground` | `text-black` |
| `bg-sidebar` (admin) | `text-sidebar-foreground` | `text-white` |

And the contrast fact behind the first row: `#85CC16` against white is about 1.9:1, so white on the
accent was never an option. Every label that sits on green in the mockups is near-black green
(`--primary-foreground`, sampled around `#0A2500`), and it stays that way in both themes.

---

## 2. Colour

### Light set (read from the pixels)

| Role | Value | Where it appears |
| --- | --- | --- |
| `--background` | `#FAFAF8` | page background on every app screen and the admin shell |
| `--card` | `#FFFFFF` | cards, sheets, dialogs, tab bar, sidebar, table body |
| `--muted` | `#F1F2ED` | inputs, ghost buttons, segmented-control track, table header |
| `--border` | `#E6E6E4` | card outline, table row dividers, tab-bar divider |
| `--foreground` | `#151513` | headings, row titles, values, tab labels when active |
| `--muted-foreground` | `#656762` | body copy, meta lines, inactive labels |
| `--subtle-foreground` | `#8E908A` DERIVED | placeholders ("Search exercises..."), disabled |
| `--primary` | `#85CC16` | primary button fill, active tab pill, checkmarks, ring |
| `--primary-foreground` | `#0B2500` | text and icons on any accent surface |
| `--primary-tint` | `#E9F3D8` | selected chip fill, icon medallions, "Default" badge |
| `--primary-tint-soft` | `#EEF8DF` | completed set rows, success rows |
| `--primary-border` | `#A8C96E` | outline of a selected chip, outlined "Start" button |
| `--destructive` | `#C42B32` | "Delete Workout", "Sign Out", "Revoked", "DELETE" |
| `--destructive-tint` | `#F9E7E6` | destructive button fill |
| `--popover` | `#FFFFFF` | dialogs and bottom sheets |
| `--input` | `#F1F2ED` | input fill (same value as muted, separate role) |
| `--border-strong` | `#D5D7D0` DERIVED | focused input outline |
| `--destructive-foreground` | `#FFFFFF` DERIVED | text on a solid red fill; no solid red exists in the mockups |
| `--success` | `#85CC16` | same as primary in this design |
| `--success-foreground` | `#0B2500` | checkmark and icon on a success row |
| `--success-tint` | `#EEF8DF` | completed set row, success row |
| `--warning` | `#B7791F` DERIVED | not present in any mockup; reserved |
| `--sidebar` / `--sidebar-foreground` / `--sidebar-primary` | `#FFFFFF` / `#151513` / `#E9F3D8` | admin shell, active nav pill |
| `--skeleton` | `#EEEFEA` DERIVED | loading placeholders |
| `--overlay` | `rgba(18,20,16,0.46)` | backdrop behind sheet and dialog |
| hero from / to | `#2F3E1D` -> `#141613` | the dark band on Log In / Sign Up only |

Two tints, not one: `#E9F3D8` is the stronger selected/medallion tint, `#EEF8DF` is the softer
row tint. They are 6 units apart and the mockups use them in different places, so both are kept.

The grey `#DEE0DD` that appears in all 22 app images at about 1% is the mockup's own backdrop
behind the phone, not a UI colour. Do not use it.

### Dark set (DERIVED - nothing dark existed in any screenshot)

Khaled asked for a dark theme created here and configured in the CSS so the two swap. The rule used
to derive it: keep the hue family, invert lightness, lift the accent so it survives a dark surface,
turn tints into dark green surfaces instead of pale ones, and lighten danger. All of it is marked
DERIVED in `theme.css` and `tokens.ts` so he can correct it in one place.

| Role | Light | Dark (DERIVED) |
| --- | --- | --- |
| background | `#FAFAF8` | `#12140F` |
| foreground | `#151513` | `#F2F4EE` |
| card / card-foreground | `#FFFFFF` / `#151513` | `#1A1D16` / `#F2F4EE` |
| popover / popover-foreground | `#FFFFFF` / `#151513` | `#20241B` / `#F2F4EE` |
| muted | `#F1F2ED` | `#23271E` |
| muted-foreground | `#656762` | `#A2A79B` |
| subtle-foreground | `#8E908A` | `#767B6F` |
| border | `#E6E6E4` | `#2C3126` |
| border-strong | `#D5D7D0` | `#3C4334` |
| input | `#F1F2ED` | `#23271E` |
| ring | `#85CC16` | `#9ADE22` |
| primary | `#85CC16` | `#9ADE22` |
| primary-foreground | `#0B2500` | `#0B1500` |
| primary-hover | `#78BA10` | `#A9EA38` |
| primary-tint | `#E9F3D8` | `#253112` |
| primary-tint-soft | `#EEF8DF` | `#1E2812` |
| primary-border | `#A8C96E` | `#4E6B24` |
| destructive | `#C42B32` | `#F2686D` |
| destructive-foreground | `#FFFFFF` | `#1A0B0C` |
| destructive-tint | `#F9E7E6` | `#3A1A1C` |
| destructive-border | `#F0C9C9` | `#5A2A2C` |
| success | `#85CC16` | `#9ADE22` |
| success-foreground | `#0B2500` | `#0B1500` |
| success-tint | `#EEF8DF` | `#1E2812` |
| warning | `#B7791F` | `#E0A33C` |
| hero / hero-to | `#2F3E1D` / `#141613` | `#1C2613` / `#0C0E09` |
| hero-foreground | `#FFFFFF` | `#F4F6F0` |
| sidebar / sidebar-foreground / sidebar-primary | `#FFFFFF` / `#151513` / `#E9F3D8` | `#16190F` / `#F2F4EE` / `#253112` |
| overlay | `rgba(18,20,16,.46)` | `rgba(0,0,0,.62)` |
| skeleton | `#EEEFEA` | `#23271E` |

Two things to check when he reviews the dark set: the accent at `#9ADE22` on `#12140F` clears
contrast for large text and icons but not for 13pt body copy, so dark mode keeps accent text rare;
and the completed-set tint (`#1E2812`) is deliberately faint, so the green check carries the
meaning rather than the row colour.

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

**Borders**: 1px `--border` on every card, table and divider. Inputs use the muted fill and no
visible border at rest, which is what the mockups show; give them a 1px `--border-strong`
outline on focus, since no focused input appears in any screenshot (DERIVED).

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
   a display heading and one line of subcopy, with a white sheet rounded 24pt overlapping its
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
accent (`--primary-border`, label `--primary-foreground`, fill `--primary-tint` when
selected) for "Start" on template rows and selected chips.

### Button - destructive
48pt tall, radius 16, fill `--destructive-tint`, 1px `--destructive-border`, label in
`--destructive` at 17/700. Used for "Delete Workout" and "Sign Out". No solid red button anywhere;
destructive is always a tinted surface with red text.

### Text link
15/600. Accent flavour ("Resume", "Edit", "+ New", "+ Add Exercise" when it sits outside a control),
muted flavour ("Back to Sign In", "Request Another Code", "Skip" which is underlined).

### Input
44pt tall, radius 12, fill `--muted`, no border at rest, 16pt horizontal padding, text
`body` in `--foreground`, placeholder in `--subtle-foreground`. Above it a `label` at 14/600 in
`--foreground` with 8pt gap; a required field gets a trailing ` *`. Search inputs carry a 16pt leading
icon. Password fields show dots, no reveal toggle in the mockups (IMPLIED: add one, trailing).
States: rest, focus (1px `--border-strong` plus a 2pt accent ring at 20% - DERIVED), filled,
error (1px `--destructive`, helper text 13 in `--destructive` - DERIVED), disabled. Helper line
under a field at 13, accent green when it is a passed rule ("Minimum 8 characters" with a check).

### OTP field
Six boxes, 48x56, radius 12, fill `--muted`, digit at 24/700 centered. The focused box
takes a 1.5px `--primary` border; filled boxes look identical to empty ones apart from the
digit. Resend sits below as muted text with a live countdown ("Resend Code (00:42)").

### Segmented control
Full width, 44pt tall, fill `--muted`, radius 999, 4pt inner padding. Active segment
is a white pill with a soft shadow and label 15/700 in `--foreground`; inactive label 15/600 in
`--muted-foreground`. Used once, on the auth screens, to swap Log In and Sign Up.

### Chip / pill
30pt tall, pill radius, 12pt side padding, label `chip`. Four variants:
selected (fill `--primary-tint`, 1px `--primary-border`, label `--primary-foreground`),
unselected (white fill, 1px `--border`, label `--muted-foreground`),
info/read-only ("Custom", "Catalog Exercise") which is the selected style but non-interactive,
status badge ("Active", "Default", "Expired", "Revoked", "CREATE", "UPDATE", "DELETE") which is the
same geometry at 28pt tall with a 1px border in the semantic colour.
Chips wrap onto multiple lines with 8pt gaps (see Secondary Muscles).

### Card
White, radius 16, 1px `--border`, padding 16, soft shadow. Variants: plain content card; card
with a full-bleed image header (home hero, exercise detail) where the top corners are rounded and
the bottom of the image is square; pressable list card (Templates rows) which adds a pressed state of
`--muted` at 40%.

### List row
Minimum 72pt tall, 16pt padding, optional leading thumbnail 56x56 radius 10, title `rowTitle`,
meta line `meta` in `--muted-foreground`, optional trailing slot (an outlined button, a green `+`, a
badge, or a value). Rows are cards (bordered, separated by 12pt) rather than hairline-divided rows,
except inside the admin tables.

### Stat tile
Half width in a 2-up grid, radius 16, white, 1px border, centered content: `statLabel` above a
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
40x4 drag handle in `#D1D4C9` centered 8pt from the top, title `cardTitle` with a trailing `x` close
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

**1. Splash** - `--background`, centered: a 96pt rounded-square app icon (radius 28) in `#1C1E1B`
carrying the green "N" mark, with a soft accent glow behind it; wordmark "Avuny Workout" at
onboardingTitle; tagline "Track. Progress. Get Stronger." at `body` in `--muted-foreground`; a 64x4
progress track with a 24pt accent fill centered 64pt below. No navigation, no controls.

**2. Onboarding 1, Train Your Way** - illustration card (full width, 4:3, radius 20, fill a very
pale green-to-white gradient around `#F8F9F4`) at the top third; title `onboardingTitle` centered;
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
with" centered, then two outline buttons side by side, Google and Apple, each with its glyph.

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
Alex" at `title`, with a 40pt avatar trailing. Hero card: 16:9 photo with rounded top corners, then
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

**13. Workout Completed** - centered 64pt accent-tint circle with a 24pt check; display "Workout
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

**16. Exercises** - title "Exercises" at `title` with compact primary "+ Custom" trailing; search
input; a row of filter chips, "Recent" selected (accent tint fill, accent border, dark green label)
and "A-Z", "Equipment", "Muscle" unselected; four list rows with thumbnail 56 radius 10, title,
"Back - Cable" at `meta`, an inline "Custom" chip on the third. Tab bar, Workout active (the
mockups keep Workout highlighted on this screen; see the open questions).

**17. Exercise detail** - full-bleed 260pt photo header with a 40pt circular back button in a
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

**24. Onboarding Slides** - shell: 260pt white sidebar with a 1px right border carrying the logo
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
rows on white with 1px dividers, name at 15/700, cells at 15/400, a ghost "Edit" pill per row.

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
- the ring: its stroke starts at the same angle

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

---

## 11. Owner answers, 2026-12-16

Recorded here so the spec and the decision cannot drift. Both questions in
section 10 were answered by Khaled on his channel at 01:12.

**Tab bar: three destinations, for now.** Profile, Workout, Exercises, in that
order. Templates and History live under Workout rather than having tabs of their
own, and Measure is out of this phase.

Consequences this spec now carries:

- The green pill is the **selection indicator** and moves with the active tab.
  It is not a permanent weight on Workout. Section 5's five-tab paragraph is
  superseded: read it as three.
- Workout is the **default landing tab** and sits in the middle.
- History has no tab, so the Workout home needs an entry point for it. Default:
  a History action in the Workout home header, on the same baseline as the
  screen title and beside the My Templates entry, opening the existing History
  screen. Templates already has its entry through My Templates.
- Measure keeps its screen and its copy, and its tab is gated out of this phase.
- The capture matrix drops to three tab routes: `workout`, `exercises`,
  `profile`.

**Measure: out of this phase.** It ships as a screen, not as a tab.
