# Device captures

The acceptance bar for a UI change is device screenshots in en and ar, light and
dark, from the exact head. This directory holds the manifest that says which
screens must be captured; the images themselves come from the
`Android captures` workflow and are uploaded as artifacts, not committed.

- `manifest.json` - the screens, their deep links, and the locale and scheme
  matrix. The tab bar is three destinations, owner decision 2026-12-16:
  Profile, Exercises, Workout, in that order (issue 153). Templates and History live under
  Workout and Measure is out of this phase, so none of the three has a tab of
  its own. `requiresAuth: true` entries are produced behind a local guest
  session (#155): before the first of them the capture script opens sign-in
  and taps its guest action, so the app writes its own guest marker and the
  tabs open with no backend and no credentials. A signed-in frame that
  bounced back to sign-in fails the script, and a missing one fails the gate.
- `.github/workflows/android-captures.yml` - builds a release APK, boots one
  emulator per matrix cell, deep-links each screen, and screenshots it as
  `captures/<screen>-<locale>-<scheme>.png`. Two device profiles run the same
  locale/scheme matrix: a tall phone (`captures-*` artifacts) and a small one
  (`small-device-*` artifacts, #136), so a small-screen regression in dark or
  Arabic is visible to the gate rather than only in en/light.
- `scripts/check-captures.mjs` - the gate, run by the workflow on both the
  tall set and the small set. `node scripts/check-captures.mjs
  <dir>` exits non-zero and lists every capture that is missing,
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

`requiresAuth: true` entries are produced by the ordinary loop behind the
seeded guest session (#155) and gated on both device sets. The one marked
`guest: true` is the exception: it is the History segment frame, and
`scripts/capture-signed-in.sh` photographs it on the tall legs by taking
the guest path from the sign-in screen - a real state the app offers with no
account - then deep linking to the Workout tab and tapping the History
segment. No credential and no production account is involved, and
`--list-screens` never lists it for the ordinary loop, which would
photograph the Workout segment under the History name. There is no separate
`tabs-workout` frame: the `workout` entry is that screen, Workout segment
active, captured behind the same seeded session; listing it twice was one
image under two names and the gate's duplicate check failed it.

The tall gate call therefore carries no scope flag and expects every screen;
the small legs do not produce the History segment frame, so their gate call
carries `--skip-guest`, which drops only that one. There is no flag that
un-gates a signed-in tab.
