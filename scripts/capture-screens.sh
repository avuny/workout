#!/usr/bin/env bash
# Captures every pre-auth screen in each locale and scheme on a booted emulator.
#
#   scripts/capture-screens.sh <locale> <scheme>
#
# This lives in a file rather than inline in the workflow because the inline
# version could not work: the runner executes the `script:` input line by line,
# so a multi-line `if ... fi` arrived as a single dangling `if`, and the job died
# with "Syntax error: end of file unexpected (expecting fi)" on every matrix leg
# after the APK had already installed. One command that takes arguments cannot be
# split that way, and it is reviewable and runnable by hand.
set -euo pipefail

LOCALE="${1:?usage: capture-screens.sh <locale> <scheme>}"
SCHEME="${2:?usage: capture-screens.sh <locale> <scheme>}"
OUT_DIR="${OUT_DIR:-captures}"
# Settle time after a deep link, in seconds. The test harness sets 0.
SETTLE="${CAPTURE_SETTLE_SECONDS:-4}"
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

# Direction comes from the device, not the app: set the locale, let zygote
# restart it, then wait for the device to settle.
if [ "$LOCALE" = "ar" ]; then
  adb root || true
  adb shell "setprop persist.sys.locale ar-EG"
  adb reboot
  adb wait-for-device
  for _ in $(seq 1 60); do
    [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] && break
    sleep 2
  done
  sleep 5
fi

if [ "$SCHEME" = "dark" ]; then
  adb shell cmd uimode night yes
else
  adb shell cmd uimode night no
fi
sleep 3

mkdir -p "$OUT_DIR"
node scripts/check-captures.mjs "$OUT_DIR" --allow-auth --list-screens > /tmp/screens.txt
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

while IFS='|' read -r id deep_link <&3; do
  [ -z "$id" ] && continue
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
  sleep "$SETTLE"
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
  adb exec-out screencap -p < /dev/null > "$OUT_DIR/${id}-${LOCALE}-${SCHEME}.png"
done 3< /tmp/screens.txt

expected=$(grep -c . /tmp/screens.txt || true)
actual=$(find "$OUT_DIR" -name "*-${LOCALE}-${SCHEME}.png" | wc -l | tr -d ' ')
echo "captured $actual of $expected screens for ${LOCALE}/${SCHEME}"
if [ "$actual" -lt "$expected" ]; then
  echo "capture incomplete: $actual of $expected. Refusing to upload a partial set." >&2
  exit 1
fi

ls -l "$OUT_DIR"
