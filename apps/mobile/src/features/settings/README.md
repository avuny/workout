# settings

The screen behind the Profile tab's gear (#246).

Four preferences plus a guide, and only things the app actually
honours: **Language** (the stored locale, which the app has shipped
without a control for), **Units** (weight only, the same
`local_settings['weight-unit']` key the in-session kg/lb toggle
writes), **Theme** (`system` / `light` / `dark`, a stored choice that
selects between the two existing palettes and changes neither),
and **Getting Started Guide** (replays the onboarding carousel).

**No About row.** It was built, then dropped: the only version this app
carries is `package.json`'s `0.0.0` (`app.json` has none,
`expo-constants` is not a dependency), so the row would show a
placeholder to the person who owns the app. `lib/version.ts` still pins
the read and `lib/version.test.ts` still fails when it drifts, so the
row is one line away when a real version exists.

Deliberately absent: the owner's reference screen draws nineteen rows
across five sections, and fourteen of them have no screen, no route and
in three cases no server surface at all. A row that opens nothing is
worse than an absent row. Export/Import is filed separately because
it can lose training history, and the subscription row needs billing
that does not exist.
