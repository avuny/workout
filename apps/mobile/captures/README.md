# Device captures

The acceptance bar for a UI change is device screenshots in en and ar, light and
dark, from the exact head. This directory holds the manifest that says which
screens must be captured; the images themselves come from the
`Android captures` workflow and are uploaded as artifacts, not committed.

- `manifest.json` - the screens, their deep links, and the locale and scheme
  matrix. The tab bar is three destinations, owner decision 2026-12-16:
  Profile, Workout, Exercises, in that order. Templates and History live under
  Workout and Measure is out of this phase, so none of the three has a tab of
  its own. `requiresAuth: true` entries are listed but not produced yet; they
  need a seeded session, which is the next increment.
- `.github/workflows/android-captures.yml` - builds a release APK, boots one
  emulator per matrix cell, deep-links each screen, and screenshots it as
  `captures/<screen>-<locale>-<scheme>.png`. Two device profiles run the same
  locale/scheme matrix: a tall phone (`captures-*` artifacts) and a small one
  (`small-device-*` artifacts, #136), so a small-screen regression in dark or
  Arabic is visible to the gate rather than only in en/light.
- `scripts/check-captures.mjs` - the gate, run by the workflow on both the
  tall set and the small set. `node scripts/check-captures.mjs
  <dir> --allow-auth` exits non-zero and lists every capture that is missing,
  empty, too small to be a screen, or not a PNG at all, so a screen that
  produced nothing is red rather than silent. Existence alone is not enough:
  `adb exec-out screencap > file` creates the file even when screencap fails or
  the device is not ready, which would upload a blank capture and pass a
  naive check. `--list-screens` prints `id|deepLink` for the job.

To add a screen, add it to the manifest with its deep link; both device sets
and the gate follow the manifest. To use the captures on a PR, dispatch the
workflow on that head, download `captures-all` (and `captures-small-all` for
the small device), and cite the artifacts in the PR's evidence.

## Screens behind the session guard (#153, #155)

`requiresAuth: true` entries are listed but not produced by the ordinary loop.
The two marked `guest: true` are the exception: `scripts/capture-signed-in.sh`
takes the guest path from the sign-in screen - a real state the app offers with
no account - then deep links to the Workout tab and photographs the bar with
each segment active. No credential and no production account is involved.

The tall legs produce those frames and the gate requires them there
(`--allow-auth --require-guest`); the small legs do not, so their gate call
stays `--allow-auth` alone. Everything else marked `requiresAuth` still needs a
seeded session, which is the next increment.
