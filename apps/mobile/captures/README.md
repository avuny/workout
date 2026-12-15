# Device captures

The acceptance bar for a UI change is device screenshots in en and ar, light and
dark, from the exact head. This directory holds the manifest that says which
screens must be captured; the images themselves come from the
`Android captures` workflow and are uploaded as artifacts, not committed.

- `manifest.json` - the screens, their deep links, and the locale and scheme
  matrix. `requiresAuth: true` entries are listed but not produced yet; they
  need a seeded session, which is the next increment.
- `.github/workflows/android-captures.yml` - builds a debug APK, boots one
  emulator per matrix cell, deep-links each screen, and screenshots it as
  `captures/<screen>-<locale>-<scheme>.png`.
- `scripts/check-captures.mjs` - the gate. `node scripts/check-captures.mjs
  <dir> --allow-auth` exits non-zero and lists every missing capture, so a
  screen that produced nothing is red rather than silent. `--list-screens`
  prints `id|deepLink` for the job.

To add a screen, add it to the manifest with its deep link. To use the captures
on a PR, dispatch the workflow on that head, download `captures-all`, and cite
the artifact in the PR's evidence.
