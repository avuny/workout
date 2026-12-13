# Captures

UI evidence for this module lives here, next to `spec.md` and `PROGRESS.md`
(books pattern, e.g. `docs/modules/auth/captures/`).

Rules (`.agents/rules/60-module-docs.md`):

- Captures come from the exact head being reviewed/merged, never an older
  head. If the head moves and the UI changed, recapture.
- Name files `slice<N>-<NN>-<screen>-<width>x<height>.png`
  (e.g. `slice1-03-protected-tabs-390x844.png`); admin captures use the
  browser viewport instead of a phone size.
- Inspect every image before claiming it as evidence; a green capture job
  with captures skipped is not evidence.
- Label the source honestly in `PROGRESS.md`: device recording, emulator,
  or web-export/headless. A web export never proves device behaviour
  (kill/relaunch, offline relaunch).
- No secrets, tokens, real email addresses or other personal data in a
  capture. Use seeded/demo data.
- Link each capture set from the `PROGRESS.md` verification log with the
  head SHA and run it came from.
- No invented captures: exact-head only, source labelled device/emulator/web-export.
