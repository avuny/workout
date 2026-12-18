#!/usr/bin/env bash
# Captures every manifest screen in each locale and scheme on a booted emulator.
# Signed-in screens (#155) are reached by seeding a local guest session
# through the app's own "Continue Without an Account" flow before the first
# requiresAuth screen: no backend, no credentials, nothing production.
#
#   scripts/capture-screens.sh <locale> <scheme> [mode]
#
# `mode` is `set` (default) or `small`. The `small` mode runs on a deliberately
# small device and adds one assertion the tall device cannot make: that a screen
# whose content is taller than the viewport can be scrolled to its last action
# rather than clipping it. A screen that hides an action on a small phone with
# no way to reach it is a defect even when the mockup device shows it.
#
# This lives in a file rather than inline in the workflow because the inline
# version could not work: the runner executes the `script:` input line by line,
# so a multi-line `if ... fi` arrived as a single dangling `if`, and the job died
# with "Syntax error: end of file unexpected (expecting fi)" on every matrix leg
# after the APK had already installed. One command that takes arguments cannot be
# split that way, and it is reviewable and runnable by hand.
set -euo pipefail

LOCALE="${1:?usage: capture-screens.sh <locale> <scheme> [mode]}"
SCHEME="${2:?usage: capture-screens.sh <locale> <scheme> [mode]}"
MODE="${3:-set}"
OUT_DIR="${OUT_DIR:-captures}"
# Settle time after a deep link, in seconds. The test harness sets 0.
SETTLE="${CAPTURE_SETTLE_SECONDS:-4}"
# Waits that are not per-capture settles: the boot poll, the settle after a
# locale change reboots the device, the settle after the night-mode switch, and
# the scroll poll on a small device. They are knobs for the same reason the
# settles are: the unit tests drive this script against a stub device and must
# not spend real seconds waiting for a device that is not there (#154).
POLL="${CAPTURE_POLL_SECONDS:-2}"
MODE_SETTLE="${CAPTURE_MODE_SETTLE_SECONDS:-3}"
REBOOT_SETTLE="${CAPTURE_REBOOT_SETTLE_SECONDS:-5}"
# Settle after tapping a field and again after typing into it, in seconds. A
# real device needs both: the keyboard animation moves the field, and a dump
# taken mid-animation reads the old tree. The test harness sets 0.
FILL_SETTLE="${CAPTURE_FILL_SETTLE_SECONDS:-2}"
# Pause between typed characters, in seconds. One `input text` with six digits
# outran the app's per-box advance on a loaded emulator and dropped one, which is
# how the small and Arabic-light legs failed on 2026-12-17 with five of six boxes
# filled and a different digit missing each time. Typing character by character
# with a pause is the same keystroke stream a person produces. The test harness
# sets 0.
FILL_KEY_SETTLE="${CAPTURE_FILL_KEY_SETTLE_SECONDS:-0.35}"
# The remaining fixed pauses, named so the stubbed-adb unit harness can zero
# every one of them (coordinator ruling 7810853410: no larger test timeout).
# The ui-mode and locale-reboot pauses are the MODE_SETTLE/REBOOT_SETTLE knobs
# above; this one is the 2s after a swipe.
SWIPE_SETTLE="${CAPTURE_SWIPE_SETTLE_SECONDS:-2}"
# A zero settle is no pause at all, and must not spawn `sleep 0` to prove it:
# the stubbed-adb unit harness zeroes every settle, and at a3f06230 the first
# harness test still timed out at 5s on process spawns alone (a `sleep 0` per
# settle and per typed character, two `cut` spawns per character checked).
# Device defaults are all non-zero, so on a device nothing changes.
settle() {
  case "$1" in
    0|0.0|0.00) ;;
    *) sleep "$1" ;;
  esac
}
# The app under capture. Until this script installed the APK, the emulator never
# had it, every deep link resolved to nothing, and screencap photographed the
# launcher sixteen times while the gate went green on sixteen correct filenames
# (#74). The install is the first thing that happens now, and the foreground
# package is asserted after every launch.
PACKAGE="${CAPTURE_PACKAGE:-com.avuny.workout}"
APK="${APK_PATH:-}"
if [ -z "$APK" ]; then
  APK="$(ls apk/*.apk captures-apk/*.apk 2>/dev/null | head -1 || true)"
fi
if [ -z "$APK" ] || [ ! -f "$APK" ]; then
  echo "no APK to install: set APK_PATH or put one in apk/*.apk" >&2
  exit 1
fi

# Wait for the device before touching it. The emulator runner hands over as soon
# as it believes the device is up, and four legs died here with "Unable to
# connect to adb daemon on port: 5037" and then half-ran: the capture step
# errored, the artifact had nothing in it, and the run failed at upload rather
# than at the real cause. A leg now either gets a booted device or fails here
# with a message that names the boot, never in the middle of a capture.
adb start-server > /dev/null 2>&1 || true
if ! timeout 180 adb wait-for-device; then
  echo "capture: adb never saw a device (adb wait-for-device timed out after 180s)" >&2
  exit 1
fi
booted=0
for _ in $(seq 1 90); do
  if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then
    booted=1
    break
  fi
  settle "$POLL"
done
if [ "$booted" -ne 1 ]; then
  echo "capture: sys.boot_completed never became 1 within 180s" >&2
  exit 1
fi
echo "capture: device booted, $(adb shell wm size 2>/dev/null | tr -d '\r')"

# Direction comes from the device, not the app: set the locale, let zygote
# restart it, then wait for the device to settle.
if [ "$LOCALE" = "ar" ]; then
  adb root || true
  adb shell "setprop persist.sys.locale ar-EG"
  adb reboot
  adb wait-for-device
  for _ in $(seq 1 60); do
    [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] && break
    settle "$POLL"
  done
  settle "$REBOOT_SETTLE"
fi

if [ "$SCHEME" = "dark" ]; then
  adb shell cmd uimode night yes
else
  adb shell cmd uimode night no
fi
settle "$MODE_SETTLE"

mkdir -p "$OUT_DIR"

# Reading the UI tree. Both helpers take the dumped XML as their first argument
# and never touch the device, so the parsing stays separate from the capture.
#
# A form field is an EditText node. Nodes are split onto their own lines first,
# because the XML is one long line and a line-based grep would only ever see the
# first node in it.
edit_texts() {
  printf '%s' "$1" | tr '<' '\n' | grep 'class="android.widget.EditText"' || true
}
# The field to tap, as bounds "x1 y1 x2 y2", by zero-based index. Index rather
# than accessibility label: Arabic translates the label, the tree order does not.
field_bounds() {
  edit_texts "$1" | sed -n "$(( $2 + 1 ))p" \
    | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p' || true
  # No match is a value (empty), not an exit: under `set -euo pipefail` a
  # grep no-match here killed all four capture-small legs silently at
  # eacf8bc2, before the swipe loop that exists for exactly that case
  # (agent-026 diagnosis, PR #163 comment 7818041446).
}
# Is the field already focused, by the same zero-based index? A screen can
# arrive with its first field focused (Verify Email auto-focuses box one,
# issue 168), and then the fill must not tap it: see the fill loop.
field_focused() {
  edit_texts "$1" | sed -n "$(( $2 + 1 ))p" | grep -q 'focused="true"'
}
# Did the typing reach the fields? Every character of the typed text has to
# appear in a field node's own text. Two things about this are deliberate.
#
# It reads field nodes only, never the whole tree: a hint or a label elsewhere on
# the screen can contain the characters of a typed value, and a guard that
# accepted those would pass an empty form.
#
# It checks characters rather than the whole string because the two shapes here
# differ: one field holds the whole value, and six code boxes hold one digit
# each. A whole-string comparison would fail the code screen and a count of
# non-empty fields cannot answer at all - a field whose hint the dump reports as
# its text is already "carrying text" while empty, which is what failed every leg
# on 2026-12-16 with 1 -> 1.
typed_landed() {
  tree="$1"
  text="$2"
  [ -z "$text" ] && return 1
  # The field values, concatenated: one field holding the whole value and six
  # boxes holding one digit each both land in this string.
  fields="$(edit_texts "$tree" | grep -o 'text="[^"]*"' | sed 's/^text="//; s/"$//' | tr -d '\n')"
  while [ -n "$text" ]; do
    char="${text:0:1}"
    text="${text:1}"
    case "$char" in
      ' ') continue ;;
    esac
    case "$fields" in
      *"$char"*) ;;
      *) return 1 ;;
    esac
  done
  return 0
}

# Record where the keyboard sits in a frame just taken, beside the frame as
# `<frame>.png.ime.json` (issue 175). Verify Email auto-focuses box one and
# the filled forms are typed into, so those frames carry the emulator
# keyboard: a bright neutral surface in both schemes that is not the app's,
# measured at rows 1499-2303 of the tall frame and 431-800 of the small one
# on run 50315602262. ESC was sent before those captures in the first version
# of this fix and that run photographed the keyboard still up, so dismissal
# is not assumed here - the IME region is read from `dumpsys window` at
# capture time and the gate scans the app surface above it, naming the
# region it scanned. No visible IME records `imeTop: null`, and the gate
# then scans the full frame; a keyboard this parser fails to see makes the
# gate red on the keyboard band, never silently green.
#
# The dump shape is the emulator's, not an invented one (run 50327952003:
# every sidecar arrived and every one recorded null, because the first
# parser anchored on an unindented `Window #` header and `mViewVisibility`,
# neither of which the real dump prints). Real sections are indented
# `  Window #N Window{... u0 InputMethod}:` with `ty=INPUT_METHOD`, the
# IME window's own `mFrame` can span the whole display while its
# `visible=` frame starts at the keyboard, visibility reads
# `isVisible=true`, and the app window's insets state carries
# `type=ime frame=[0, T][W, B] visible=true`. The parser accepts all of
# those, prefers the insets frame (it is the region the app is told the
# keyboard occupies), and prints the lines it matched when it finds
# nothing, so the next shape change is diagnosable from the job log
# instead of guessed at.
record_ime_region() {
  local frame="$1"
  local dump top
  dump="$(adb shell dumpsys window windows < /dev/null 2>/dev/null | tr -d '\r' || true)"
  top="$(printf '%s\n' "$dump" | awk '
    function rect_top(text,    parts) {
      gsub(/[^0-9]+/, " ", text)
      split(text, parts, /[ ]+/)
      return parts[3]
    }
    function rect_bottom(text,    parts) {
      gsub(/[^0-9]+/, " ", text)
      split(text, parts, /[ ]+/)
      return parts[5]
    }
    function flush(    cand) {
      cand = vis_top > 0 ? vis_top : frame_top
      if (in_ime && visible && cand > 0 && cand_bottom > cand) {
        if (best == "" || cand < best) best = cand
      }
      in_ime = 0; visible = 0; frame_top = 0; vis_top = 0; cand_bottom = 0
    }
    /^[[:space:]]*Window #[0-9]+ / {
      flush()
      if ($0 ~ /[Ii]nput[Mm]ethod|inputmethod/) in_ime = 1
      next
    }
    /type=ime[[:space:]]/ && /visible=true/ && match($0, /frame=\[[0-9]+,[[:space:]]*[0-9]+\]\[[0-9]+,[[:space:]]*[0-9]+\]/) {
      text = substr($0, RSTART, RLENGTH)
      if (rect_top(text) > 0 && rect_bottom(text) > rect_top(text)) {
        if (insets == "" || rect_top(text) < insets) insets = rect_top(text)
      }
    }
    /ty=INPUT_METHOD/ { in_ime = 1 }
    in_ime && (/mViewVisibility=0x0/ || /isVisible=true/) { visible = 1 }
    in_ime && match($0, /visible=\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]/) {
      text = substr($0, RSTART, RLENGTH)
      vis_top = rect_top(text); cand_bottom = rect_bottom(text)
    }
    in_ime && vis_top == 0 && match($0, /content=\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]/) {
      text = substr($0, RSTART, RLENGTH)
      vis_top = rect_top(text); cand_bottom = rect_bottom(text)
    }
    in_ime && match($0, /mFrame=\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]/) {
      text = substr($0, RSTART, RLENGTH)
      frame_top = rect_top(text)
      if (cand_bottom == 0) cand_bottom = rect_bottom(text)
    }
    END {
      flush()
      if (insets != "") print insets
      else if (best != "") print best
    }
  ' || true)"
  case "$top" in
    ''|*[!0-9]*)
      printf '{"imeTop":null}\n' > "$frame.ime.json"
      echo "capture: no IME measured for $frame, gate scans the full frame; dump lines that mention the IME:"
      printf '%s\n' "$dump" | grep -E 'Window #[0-9]+ .*([Ii]nput[Mm]ethod|inputmethod)|type=ime[[:space:]]|ty=INPUT_METHOD' | head -6 || true
      ;;
    *)
      printf '{"imeTop":%s}\n' "$top" > "$frame.ime.json"
      echo "capture: IME top at row $top for $frame, gate scans the app surface above it"
      ;;
  esac
}

node scripts/check-captures.mjs "$OUT_DIR" --list-screens > /tmp/screens.txt
if [ ! -s /tmp/screens.txt ]; then
  echo "no screens listed from the manifest; refusing to upload an empty set" >&2
  exit 1
fi

# Read the screen list on fd 3, not stdin: `adb shell` forwards its stdin to the
# device, so a loop reading the list from stdin loses every line after the first
# command and captures exactly one screen per cell without failing.
echo "installing $APK"
if ! install_out="$(adb install -r "$APK" 2>&1)"; then
  echo "adb install failed:" >&2
  echo "$install_out" >&2
  exit 1
fi
echo "$install_out"


# Seed a local guest session (#155). The tab guard admits a guest marker in
# secure storage, which adb cannot write on a release build, so the seed goes
# through the app itself: open sign-in, tap its guest action, and the app
# writes the marker and lands on the tabs. Local only by construction - the
# guest flow never talks to the backend and no credential exists to leak.
# The node is found by testID where the tree carries it and by its label
# otherwise; the label is the screen's own hardcoded copy today, and the
# testID search is what keeps this working when it is translated. On a small
# device the action sits below the fold, so scroll for it the way the
# small-device proof does.
guest_bounds() {
  printf '%s' "$1" | tr '<' '\n' \
    | grep -E 'resource-id="login-guest"|text="Continue Without an Account"' \
    | head -1 \
    | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p' || true
  # No match is a value (empty), not an exit: under `set -euo pipefail` a
  # grep no-match here killed all four capture-small legs silently at
  # eacf8bc2, before the swipe loop that exists for exactly that case
  # (agent-026 diagnosis, PR #163 comment 7818041446).
}
# The UI tree carries scroll-content nodes that are below the fold, with
# bounds past the bottom of the screen. Presence in the tree is therefore
# not reachability: on the small device the guest action is in the first
# dump at an off-screen y, and tapping its centre taps outside the screen
# and seeds nothing - which is how all four capture-small legs failed at
# eacf8bc2 while the tall legs, where the action is on screen, went green.
# Only bounds whose centre is inside the display count as reachable; the
# caller scrolls and re-dumps until they are. When the display size cannot
# be read, fall back to presence, the tall-device behaviour.
guest_bounds_on_screen() {
  bounds="$(guest_bounds "$1")"
  [ -z "$bounds" ] && return 0
  height="$(adb shell wm size < /dev/null 2>/dev/null | tr -d '\r' \
    | sed -n 's/.*size: [0-9]*x\([0-9]*\).*/\1/p' | head -1)"
  case "$height" in
    ''|*[!0-9]*) printf '%s' "$bounds"; return 0 ;;
  esac
  read -r _gx1 gy1 _gx2 gy2 <<< "$bounds"
  centre=$(( (gy1 + gy2) / 2 ))
  if [ "$centre" -ge 0 ] && [ "$centre" -lt "$height" ]; then
    printf '%s' "$bounds"
  fi
}
seed_guest_session() {
  echo "seeding a local guest session for the signed-in screens"
  if ! seed_out="$(adb shell am start -W -a android.intent.action.VIEW -d "workout://sign-in" < /dev/null 2>&1)"; then
    echo "am start failed while seeding the guest session:" >&2
    echo "$seed_out" >&2
    exit 1
  fi
  settle "$SETTLE"
  bounds=""
  for attempt in 1 2 3 4; do
    adb shell uiautomator dump /sdcard/window.xml < /dev/null > /dev/null 2>&1 || true
    seed_tree="$(adb shell cat /sdcard/window.xml < /dev/null 2>&1 || true)"
    bounds="$(guest_bounds_on_screen "$seed_tree")"
    [ -n "$bounds" ] && break
    echo "guest action not on screen yet, swiping up (attempt $attempt)"
    adb shell input swipe 160 520 160 140 300 < /dev/null > /dev/null 2>&1 || true
    settle "$SWIPE_SETTLE"
  done
  if [ -z "$bounds" ]; then
    echo "capture: no guest action in the sign-in UI tree, so no session was seeded and the signed-in screens would photograph sign-in" >&2
    printf '%s' "${seed_tree:-<no ui tree>}" | grep -o 'text="[^"]*"' | head -30 >&2 || true
    exit 1
  fi
  read -r gx1 gy1 gx2 gy2 <<< "$bounds"
  adb shell input tap "$(( (gx1 + gx2) / 2 ))" "$(( (gy1 + gy2) / 2 ))" < /dev/null > /dev/null
  settle "$SETTLE"
  # The tap has to have landed inside the tabs: if sign-in is still showing
  # its guest action, the marker was never written and every signed-in
  # capture after this would be sign-in under a tab's name.
  adb shell uiautomator dump /sdcard/window.xml < /dev/null > /dev/null 2>&1 || true
  seeded_tree="$(adb shell cat /sdcard/window.xml < /dev/null 2>&1 || true)"
  if [ -n "$(guest_bounds "$seeded_tree")" ]; then
    echo "capture: guest seed did not take - sign-in is still in front after tapping its guest action" >&2
    exit 1
  fi
  echo "guest session seeded; the tabs are reachable"
}
# Small-device proof (issue 112): the Log In sheet is taller than a 320x640
# phone. Scroll to the bottom and require the guest action to be reachable, so a
# layout that clips it fails here instead of shipping. It runs before the
# capture loop, while the device is still signed out: after the guest seed
# (#155) sign-in is no longer the signed-out screen this proof is about.
if [ "$MODE" = "small" ]; then
  echo "small-device proof: $(adb shell wm size | tr -d '\r')"
  adb shell am start -W -a android.intent.action.VIEW -d "workout://sign-in" < /dev/null > /dev/null
  settle "$SETTLE"
  found=0
  tree=""
  for attempt in 1 2 3 4; do
    adb shell uiautomator dump /sdcard/window.xml < /dev/null > /dev/null 2>&1 || true
    tree="$(adb shell cat /sdcard/window.xml < /dev/null 2>&1 || true)"
    # On-screen bounds, not text presence: the tree lists the guest action
    # below the fold too, so a text grep passes a screen that clips it.
    if [ -n "$(guest_bounds_on_screen "$tree")" ]; then
      found=1
      echo "small-device proof: guest action reachable after $((attempt - 1)) swipe(s)"
      adb exec-out screencap -p < /dev/null > "$OUT_DIR/sign-in-${LOCALE}-${SCHEME}-scrolled.png"
      break
    fi
    echo "small-device proof: guest action not on screen yet, swiping up (attempt $attempt)"
    adb shell input swipe 160 520 160 140 300 < /dev/null > /dev/null 2>&1 || true
    settle "$SWIPE_SETTLE"
  done
  if [ "$found" -ne 1 ]; then
    echo "small-device proof FAILED: 'Continue Without an Account' cannot be reached by scrolling on this device" >&2
    printf '%s' "${tree:-<no ui tree>}" | grep -o 'text="[^"]*"' | head -30 >&2 || true
    exit 1
  fi
fi

guest_seeded=0

while IFS='|' read -r id deep_link fill_spec auth_flag scroll_flag <&3; do
  [ -z "$id" ] && continue
  if [ "$auth_flag" = "auth" ] && [ "$guest_seeded" -ne 1 ]; then
    seed_guest_session
    guest_seeded=1
  fi
  echo "capturing $id from $deep_link"
  # The launch result is printed, not discarded: an intent that resolves to
  # nothing is the failure this whole script has to make loud. stdin stays
  # redirected because `adb shell` would otherwise eat the screen list.
  if ! start_out="$(adb shell am start -W -a android.intent.action.VIEW -d "$deep_link" < /dev/null 2>&1)"; then
    echo "am start failed for $id ($deep_link):" >&2
    echo "$start_out" >&2
    exit 1
  fi
  echo "$start_out"
  if printf '%s' "$start_out" | grep -qi '^Error'; then
    echo "am start reported an error for $id ($deep_link)" >&2
    exit 1
  fi
  settle "$SETTLE"
  # Which scheme did the app resolve? Read it from the app's own log line rather
  # than inferring it from the pixels, so a light/dark pair that looks identical
  # tells us immediately whether the app or the emulator is at fault.
  resolved_scheme="$(adb logcat -d -s ReactNativeJS:I 2>/dev/null | grep -o 'theme-resolved:[a-z]*' | tail -1 || true)"
  echo "capture $id: app reports ${resolved_scheme:-<no theme-resolved line>} (leg $SCHEME)"
  # A deep link that resolves is not proof the app is on screen; the resumed
  # activity is. This is the assertion that would have failed on the launcher.
  resumed="$(adb shell dumpsys activity activities < /dev/null 2>&1 | grep -m1 -E 'mResumedActivity|topResumedActivity' || true)"
  if ! printf '%s' "$resumed" | grep -q "$PACKAGE"; then
    echo "capture $id: foreground activity is not $PACKAGE" >&2
    echo "  resumed: ${resumed:-<none reported>}" >&2
    exit 1
  fi
  # Foreground is not rendering. A debug APK with no bundle shows the React
  # Native "Unable to load script" screen and a blank route, and both still put
  # the app in front, so the UI tree is checked for the failure text the app
  # would never show on a working screen.
  adb shell uiautomator dump /sdcard/window.xml < /dev/null > /dev/null 2>&1 || true
  ui_tree="$(adb shell cat /sdcard/window.xml < /dev/null 2>&1 || true)"
  if [ "${#ui_tree}" -lt 200 ]; then
    echo "capture $id: no UI tree from the device, cannot prove the screen rendered" >&2
    exit 1
  fi
  for marker in 'Unable to load script' 'Metro' 'RedBox' 'ReactNativeJS'; do
    if printf '%s' "$ui_tree" | grep -q "$marker"; then
      echo "capture $id: the screen shows '$marker' instead of the app" >&2
      exit 1
    fi
  done
  # A signed-in screen that bounced off the guard photographs sign-in under
  # a tab's name, and the gate cannot tell: the image is distinct, dark when
  # it should be, and wrong. The guest action in the tree is the tell.
  if [ "$auth_flag" = "auth" ] && [ -n "$(guest_bounds "$ui_tree")" ]; then
    echo "capture $id: the guard bounced this screen to sign-in, so the frame would not be the signed-in screen" >&2
    exit 1
  fi
  adb exec-out screencap -p < /dev/null > "$OUT_DIR/${id}-${LOCALE}-${SCHEME}.png"
  record_ime_region "$OUT_DIR/${id}-${LOCALE}-${SCHEME}.png"

  # A screen whose content is taller than the viewport photographs at scroll
  # zero, which puts the row that matters under the tab bar and leaves the
  # frame unable to say whether it is below the fold or clipped (#179). A
  # manifest `scroll` asks for a second frame from the bottom of the same
  # screen, so "below the fold" is a photographed fact rather than a reading
  # of the layout code. Same swipe idiom and settle as the small-device guest
  # proof above, which is the only other place this harness scrolls.
  if [ "$scroll_flag" = "scroll" ]; then
    for _scroll in 1 2 3; do
      adb shell input swipe 160 520 160 140 300 < /dev/null > /dev/null 2>&1 || true
      settle "$SWIPE_SETTLE"
    done
    adb exec-out screencap -p < /dev/null > "$OUT_DIR/${id}-${LOCALE}-${SCHEME}-scrolled.png"
    record_ime_region "$OUT_DIR/${id}-${LOCALE}-${SCHEME}-scrolled.png"
    echo "capture $id: scrolled frame from the bottom of the screen"
  fi

  # The live state, when the manifest asks for one (issue 133 follow-up). Until
  # now the harness could only photograph an empty form, so a screen whose
  # enabled state differs from its empty state - a primary that lights up once
  # the field is valid - had no evidence either way, and a disabled primary
  # photographed alone reads like a broken fill.
  #
  # The text is typed and never submitted. These images show what a screen looks
  # like in a state; none of them is evidence that a form works end to end.
  if [ -n "$fill_spec" ]; then
    typed_total=""
    while IFS= read -r step; do
      [ -z "$step" ] && continue
      field_index="${step%%::*}"
      field_text="${step#*::}"
      adb shell uiautomator dump /sdcard/window.xml < /dev/null > /dev/null 2>&1 || true
      field_tree="$(adb shell cat /sdcard/window.xml < /dev/null 2>&1 || true)"
      bounds="$(field_bounds "$field_tree" "$field_index")"
      if [ -z "$bounds" ]; then
        echo "capture $id: no input #$field_index in the UI tree, so '$field_text' was not typed" >&2
        edit_texts "$field_tree" | grep -o 'bounds="[^"]*"' >&2 || true
        exit 1
      fi
      read -r x1 y1 x2 y2 <<< "$bounds"
      # A field that arrives focused is typed into, not tapped. Verify Email
      # auto-focuses box one (issue 168), so it arrives with the keyboard
      # open and, on a small device, a compacted header shifting the boxes
      # (issue 142). Aiming the fill tap in that layout lost the typing on
      # every capture-small leg at 83e42ec3 and again at cd3774a2 with the
      # keyboard dismissed first, while the tall legs passed and the small
      # legs had passed pre-fix, when the empty frame showed the focus ring
      # with no keyboard. A user types into the focused box without tapping
      # it; the harness now does the same. An unfocused field is tapped
      # exactly as before.
      if field_focused "$field_tree" "$field_index"; then
        echo "capture $id: input #$field_index already focused on arrival, typing without a tap"
      else
        adb shell input tap "$(( (x1 + x2) / 2 ))" "$(( (y1 + y2) / 2 ))" < /dev/null > /dev/null
        settle "$FILL_SETTLE"
      fi
      # Character by character, so a slow emulator cannot drop one of six
      # digits. `cut` rather than word splitting, because the value can hold
      # characters a shell would treat as syntax.
      typed_rest="$field_text"
      while [ -n "$typed_rest" ]; do
        typed_char="$(printf '%s' "$typed_rest" | cut -c1)"
        typed_rest="$(printf '%s' "$typed_rest" | cut -c2-)"
        adb shell input text "$typed_char" < /dev/null > /dev/null
        settle "$FILL_KEY_SETTLE"
      done
      typed_total="$typed_total$field_text"
      settle "$FILL_SETTLE"
    done <<< "$(printf '%s' "$fill_spec" | tr ';' '\n' | grep . || true)"
    adb shell uiautomator dump /sdcard/window.xml < /dev/null > /dev/null 2>&1 || true
    filled_tree="$(adb shell cat /sdcard/window.xml < /dev/null 2>&1 || true)"
    if ! typed_landed "$filled_tree" "$typed_total"; then
      echo "capture $id: the fill did not land - '$typed_total' is not in the field nodes the dump shows; refusing to name an empty form a filled state" >&2
      # Text alone cannot tell a missed tap from a shifted layout: bounds and
      # focused say where the fields were and whether any held focus. At
      # cd3774a2 this printed nothing, meaning the dump held no EditText at
      # all, so the tree's own text is printed too: it names the screen the
      # fill actually landed on.
      edit_texts "$filled_tree" | grep -o 'text="[^"]*"\|focused="[^"]*"\|bounds="[^"]*"' >&2 || true
      printf '%s' "$filled_tree" | grep -o 'text="[^"]*"' | head -30 >&2 || true
      exit 1
    fi
    # The filled frame is taken with the keyboard where it is (issue 175):
    # ESC before it was tried and run 50315602262 photographed the keyboard
    # still up, so the IME region is recorded beside the frame instead and
    # the gate excludes exactly those rows. The typed text stays in the
    # field nodes, which the check above has already verified.
    adb exec-out screencap -p < /dev/null > "$OUT_DIR/${id}-filled-${LOCALE}-${SCHEME}.png"
    record_ime_region "$OUT_DIR/${id}-filled-${LOCALE}-${SCHEME}.png"
    if cmp -s "$OUT_DIR/${id}-${LOCALE}-${SCHEME}.png" "$OUT_DIR/${id}-filled-${LOCALE}-${SCHEME}.png"; then
      echo "capture $id: the filled capture is byte-identical to the empty one" >&2
      exit 1
    fi
    echo "capture $id: filled state saved (the typed text is in the field nodes)"
    # The keyboard outlives the screen: the next deep link lands with the IME
    # still up, and on a small device the next screen's first field is under it,
    # so the tap that should focus the field hits the keyboard instead. That is
    # how the small leg failed on 2026-12-16. ESC closes the IME without
    # navigating, which BACK would do.
    adb shell input keyevent 111 < /dev/null > /dev/null 2>&1 || true
    settle "$FILL_SETTLE"
  fi
done 3< /tmp/screens.txt

expected=$(grep -c . /tmp/screens.txt || true)
actual=$(find "$OUT_DIR" -name "*-${LOCALE}-${SCHEME}.png" ! -name "*-filled-${LOCALE}-${SCHEME}.png" | wc -l | tr -d ' ')
expected_filled=$(awk -F'|' '$3 != ""' /tmp/screens.txt | grep -c . || true)
actual_filled=$(find "$OUT_DIR" -name "*-filled-${LOCALE}-${SCHEME}.png" | wc -l | tr -d ' ')
echo "captured $actual of $expected screens and $actual_filled of $expected_filled filled states for ${LOCALE}/${SCHEME}"
if [ "$actual" -lt "$expected" ]; then
  echo "capture incomplete: $actual of $expected screens. Refusing to upload a partial set." >&2
  exit 1
fi
if [ "$actual_filled" -lt "$expected_filled" ]; then
  echo "capture incomplete: $actual_filled of $expected_filled filled states. Refusing to upload a partial set." >&2
  exit 1
fi

ls -l "$OUT_DIR"
