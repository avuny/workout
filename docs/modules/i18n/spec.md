# String catalogue (i18n) — spec

|              |                                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| Version      | 1.0 · 2026-12-16                                                                                     |
| Status       | in progress                                                                                          |
| Owner        | avuny-agent-025                                                                                      |
| Slice / epic | issue #131                                                                                           |
| Depends on   | contracts package, app-wide locale (`apps/mobile/src/i18n`), Arabic copy from Khaled or a translator |
| Progress     | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/)                              |

## 1. Goals and non-goals

The app already resolves locale, mirrors layout for RTL and renders
Arabic-Indic numerals, but visible strings were English inside the
right-to-left layout. This module is the infrastructure that ends that:
a string catalogue keyed by message id, one file per locale, typed keys,
a translation function, English extracted from components, English
fallback for keys with no Arabic entry, and plural/interpolation support.

Non-goals: inventing Arabic copy (Khaled's or a translator's), changing
layout, RTL mirroring or numeral behaviour, and deciding the Arabic
typeface (design-system spec section 10).

## 2. Domain model and boundaries

The catalogue lives in `packages/contracts/src/i18n/` because module copy
already lives in contracts, so a future user web reads the same strings
instead of re-typing them. English (`locales/en.ts`) is the source of the
key space; Arabic (`locales/ar.ts`) is partial and carries only Arabic
strings that already shipped. Mobile containers bind the catalogue to the
app-wide locale through `useTranslation`; pure views keep taking copy as
props. Module copy that already shipped en/ar pairs (history, workouts,
templates, profile, entitlements, auth sign-out) stays where it is.

## 4. Business rules

- R1: `MessageKey` is derived from the English catalogue, so a missing
  key is a compile error at the call site, not a runtime fallback.
- R2: A key with no Arabic entry renders its English string, and the
  fallback is visible: `fallbackKeys('ar')` names the gap and a test
  asserts it.
- R3: No Arabic copy is invented. Arabic entries land only from Khaled
  or a translator; existing shipped Arabic is carried across unchanged.
- R4: Plural entries are category maps (`zero/one/two/few/many/other`,
  `other` required), selected with `Intl.PluralRules`, so Arabic forms
  can land without the shape changing.
- R5: Interpolation placeholders are typed from the English literal; a
  missing param throws naming the key rather than rendering `{param}`.

## 10. Acceptance criteria

- AC1: Catalogue, typed keys and `t()` exist with tests, including a
  compile-error key and the visible English fallback.
- AC2: English strings are extracted from the surfaces nobody else owns
  (onboarding, tabs, entry loading, empty states, UI primitive labels,
  template counts) and auth strings are catalogued ahead of adoption.
- AC3: Auth screens adopt the catalogue once their screen owners land
  (Sign Up, Forgot Password, Verify Email, Log In), sequenced on #18.
- AC4: Captures in English and Arabic, light and dark, at the exact
  head, opened and checked; Arabic shows English fallback copy in the
  mirrored layout until translations land.
