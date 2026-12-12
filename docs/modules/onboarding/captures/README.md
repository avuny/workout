# Captures

Exact-head UI captures here, named `slice<N>-<NN>-<screen>-<WxH>.png`, source
labelled `device` / `emulator` / `web`. No invented captures.

## Present

All three are **web** captures of `apps/platform-admin` in headless Chrome
driven over CDP, against `wrangler dev` on :8788 and the vite dev server on
:5174, at head `47c57bc`, with the admin account seeded from
`ADMIN_EMAIL`/`ADMIN_PASSWORD`. The form was filled through native setters and
submitted by clicking the real button, and the image went through the real file
input.

| File | What it shows |
|---|---|
| `slice2-01-admin-sign-in-900x1100.png` | signed-out state: the admin sign-in form, Sign in disabled until both fields are filled |
| `slice2-02-admin-slides-empty-900x1100.png` | signed in: slides screen with `0 of 10 slides`, the New slide form, Add slide disabled with no image |
| `slice2-03-admin-slide-created-900x1100.png` | after a real upload + create: `1 of 10 slides`, the row reads `Slide 1 · image/png · 70 B · active` |
| `slice2-04-admin-full-flow-859x1337.png` | the whole adapter driven through the UI: two slides, the second edited to `Track every single set`, moved to position 1, then deactivated (row reads `inactive` and offers Activate); the New slide form shows `No file chosen` after the create, which is the input-reset fix |

The first set of these captures was taken before the byte-size rendering was
fixed and showed `0 KB` for a 70-byte image; they were re-taken at `47c57bc`
after the fix rather than left under a head that no longer produces them.

## Still owed, and not replaced by the above

The carousel on a device (and offline with cached slides), and #9's relaunch
frames. Neither agent has a device or an emulator; a web capture is not a
substitute for those. The ask is #18 comment 7634908701: record them, or a
written waiver naming each as a `dev`->`main` release gate.
