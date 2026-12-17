> **Authority.** Khaled's auth restyle spec, issued 17 Dec 2026 11:07 EET. It supersedes the
> looser section 11 standard for the auth screens and it is the design authority for that work,
> not a summary of it. The reference image it was issued with is
> [`captures/auth-restyle-reference-576x1280.jpg`](./captures/auth-restyle-reference-576x1280.jpg),
> and every stage is compared against that image rather than against a description of it.
> Tracked as its own issue; this file is committed verbatim apart from this header.

# Auth screens restyle - reference spec (from Khaled, 17 Dec 2026 11:07 EET)

Restyle the Avuny Workout screens to match the attached reference image.

Stack: Expo + React Native, Uniwind (className), React Native Reusables. Build with the
existing Reusables components (Button, Input, Label, Checkbox, Tabs, Separator, Text) and
extend them with variants. No one-off inline styles and no hardcoded hex values in screens.

## PRINCIPLES
1. Depth, not decoration: soft light and soft shadow, no hard edges, no heavy borders.
2. One accent: lime for the primary action and focus only, olive for text links, everything
   else neutral.
3. Clear hierarchy: primary (lime CTA), secondary (outlined social), tertiary (plain text
   link for guest). Never equal weight.
4. Every control shows its affordance: icon, placeholder, states.
5. One system: one spacing scale (4/8), one radius scale, one border color, one font.
6. Calm and spacious: 24dp side padding, 20dp between fields.

## TOKENS (define once in the theme)
- Colors: hero near-black (#111411), sheet white, field fill neutral-50, border neutral-200,
  text neutral-950, muted neutral-500/600, accent lime-400 to lime-500 (#A3E635 to #84CC16),
  link olive (lime-900), error red-500.
- Radius: sheet top 32, controls 16 (borderCurve continuous), tab track and pill full,
  logo tile 14.
- Font: Inter 400/500/600/700, loaded with expo-font before first render. Never the system
  default.
- Type: title 32-36/700 tight tracking, subtitle 16/400 white at 65%, label 14/600,
  input 16/400, button 16/600, caption 13.

## HERO
- Dark hero about 28% of screen height. White sheet overlaps it with rounded top corners and
  runs to the bottom edge (safe-area aware).
- Soft glow top-left: radial gradient (react-native-svg RadialGradient or a pre-rendered
  WebP), olive to transparent, oversized, around 50% opacity. No hard-edged circles and no
  reliance on blur filters.
- Logo lockup: 28-32dp tile (white 6% fill, 1px white 12% border, lime glyph) + "Avuny
  Workout" 17/600. 24dp gap to the title, 8dp to the subtitle. Light status bar.

## FORM
- Segmented Log In / Sign Up: neutral-100 track with 4dp padding, white active pill with a
  soft shadow, spring-animated sliding indicator (Reanimated), selection haptic. Headline
  crossfades between "Welcome Back" and "Create your account".
- Inputs: 52dp tall, neutral-50 fill, 1px neutral-200 border, 20dp leading icon (lucide Mail
  / Lock), neutral-500 placeholder. Password gets an Eye/EyeOff toggle with hitSlop and
  accessibilityLabel. Focus = lime border + soft lime ring. Error = red border + 13px
  message with icon. Disabled = 50% opacity.
- Set autoComplete, textContentType, autoCapitalize none, keyboardType and returnKeyType.
  Enter on the last field submits.
- Row: checkbox (20dp, radius 6, checked = near-black fill + white check) on the left,
  "Forgot Password?" olive 600 on the right.
- Primary button: 54dp, radius 16, subtle lime-400 to lime-500 gradient, dark text 16/600,
  colored glow via boxShadow (0 8 20 rgba(132,204,22,0.35)). Pressed = scale 0.98 spring +
  light haptic. Loading = spinner replaces label, same width. Disabled = no glow.
- Divider: 1px neutral-200 lines, "Or continue with" 13 neutral-500.
- Social: two equal buttons, 52dp, white, 1px neutral-200 border, radius 16, official Google
  and Apple SVG logos (20dp) + 15/500 label. On iOS use the native Apple button
  (expo-apple-authentication).
- Guest: text only, neutral-500, 15/500, centered, no background.

## QUALITY BAR
- Text contrast 4.5:1 or better, touch targets 48dp or larger, font scaling without clipping,
  respect Reduce Motion (useReducedMotion).
- Dark mode through tokens: sheet neutral-900, fields neutral-800, accent unchanged.
- Keyboard-safe: the sheet scrolls and the CTA is never hidden.
- Extract AuthHeader, SegmentedTabs, AuthInput, SocialButton as reusable components. Keep the
  screen file thin.
- When done: list the files changed, run typecheck and lint, and compare against the
  reference at 360 and 412dp widths.
