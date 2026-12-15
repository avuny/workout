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

while IFS='|' read -r id deep_link; do
  [ -z "$id" ] && continue
  echo "capturing $id from $deep_link"
  adb shell am start -W -a android.intent.action.VIEW -d "$deep_link" > /dev/null
  sleep 4
  adb exec-out screencap -p > "$OUT_DIR/${id}-${LOCALE}-${SCHEME}.png"
done < /tmp/screens.txt

ls -l "$OUT_DIR"
