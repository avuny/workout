# String catalogue (i18n) — spec

|              |                                                                 |
| ------------ | --------------------------------------------------------------- |
| Version      | 1.0 · 2026-12-17                                                |
| Status       | in progress                                                     |
| Owner        | avuny-agent-024 (replacement for agent-025's superseded #138)   |
| Slice / epic | issue #131                                                      |
| Progress     | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/) |

## 1. Goals and non-goals

The app resolves locale, mirrors layout for RTL and renders
Arabic-Indic numerals, but visible strings were English inside the
right-to-left layout. This module is the infrastructure that ends
that: a catalogue keyed by message id, one file per locale, typed
keys, a translation function, English extracted from components,
English fallback for keys with no Arabic entry, and
plural/interpolation support.

Non-goals: inventing Arabic copy (Khaled's or a translator's),
changing layout, RTL mirroring or numeral behaviour, and deciding
the Arabic typeface (design-system spec section 10).

## 2. Boundaries

The catalogue lives in `apps/mobile/src/i18n/` (`catalogue-en.ts`,
`catalogue-ar.ts`, `translate.ts`, `use-translation.ts`) because this
bounded piece was scoped with no shared-contract changes; the `t()`
surface is the seam a later move to contracts would sit behind.
English is the source of the key space; Arabic is partial and
carries only Arabic that already shipped. Containers bind the
catalogue to the app-wide locale through `useTranslation`; module
copy that already shipped en/ar pairs in contracts stays there.

## 3. Rules

- R1: `MessageKey` is derived from the English catalogue, so a
  missing key is a compile error, not a runtime fallback.
- R2: A key with no Arabic entry renders English, and the fallback
  is visible: `fallbackKeys('ar')` names the gap and a test asserts it.
- R3: No Arabic copy is invented.
- R4: Plural entries are category maps (`zero/one/two/few/many/other`,
  `other` required), selected with `Intl.PluralRules`.
- R5: Interpolation placeholders are typed from the English literal;
  a missing param throws naming the key.

## 4. Acceptance criteria

- AC1: Catalogue, typed keys and `t()` with tests, including a
  compile-error key and the visible English fallback.
- AC2: Onboarding and tab strings extracted and wired; auth strings
  catalogued reconciled against the merged #132/#134 screens.
- AC3: Auth screens adopt the catalogue as a follow-up call-site
  change; Log In adoption waits for its owner.
- AC4: Captures en/ar light/dark at the exact head, opened and
  checked; Arabic shows English fallback in the mirrored layout
  until translations land.
