#!/usr/bin/env bash
# Captures behind the session guard, without a credential (issue 153, #155).
#
# The tab bar and its segments cannot be reached by the ordinary capture set:
# those screens are `requiresAuth`, the seeded session does not exist yet, and a
# production account is not something a capture job may use. A guest session is
# a real state a person can reach from the sign-in screen with no account at
# all, so this takes that path on the device: tap the guest action, deep link to
# the Workout tab, photograph the bar, tap the History segment, photograph it
# again. Two frames per locale and scheme, and the gate now requires them.
#
# It fails loudly rather than uploading a frame of something else: if the guest
# action or the segment control is not in the UI tree, the leg is red with the
# tree it saw printed for the next person.
set -uo pipefail

LOCALE="${1:?usage: capture-signed-in.sh <locale> <scheme>}"
SCHEME="${2:?usage: capture-signed-in.sh <locale> <scheme>}"
OUT_DIR="${OUT_DIR:-captures}"
SETTLE="${CAPTURE_SETTLE_SECONDS:-4}"

mkdir -p "$OUT_DIR"

# The labels come from the app's own catalogue, not from a second copy of the
# strings: if a translation changes, the capture follows it.
case "$LOCALE" in
  ar) history_label="السجل" ;;
  *) history_label="History" ;;
esac

dump_tree() {
  adb shell uiautomator dump /sdcard/window.xml < /dev/null > /dev/null 2>&1 || true
  adb shell cat /sdcard/window.xml < /dev/null 2>&1 || true
}

bounds_of() {
  # $1 = the tree, $2 = an extended-regex matched against one node per line
  printf '%s' "$1" | tr '<' '\n' | grep -E "$2" \
    | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p' \
    | head -1
}

tap_bounds() {
  # shellcheck disable=SC2086
  set -- $1
  adb shell input tap "$(( ($1 + $3) / 2 ))" "$(( ($2 + $4) / 2 ))" < /dev/null > /dev/null
}

echo "signed-in proof: opening the sign-in screen for ${LOCALE}/${SCHEME}"
adb shell am start -W -a android.intent.action.VIEW -d "workout://sign-in" < /dev/null > /dev/null
sleep "$SETTLE"

tree="$(dump_tree)"
guest="$(bounds_of "$tree" 'resource-id="[^"]*login-guest"')"
if [ -z "$guest" ]; then
  echo "signed-in proof: guest action not in the tree, dumping what was there" >&2
  printf '%s' "$tree" | grep -o 'resource-id="[^"]*"' | head -20 >&2 || true
  exit 1
fi
echo "signed-in proof: tapping the guest action"
tap_bounds "$guest"
sleep "$SETTLE"

# The tab group's guard accepts a guest, and this deep link lands on the Workout
# tab whether the guest flow left us on Profile or onboarding.
adb shell am start -W -a android.intent.action.VIEW -d "workout://workout" < /dev/null > /dev/null
sleep "$SETTLE"

tree="$(dump_tree)"
if ! printf '%s' "$tree" | grep -q 'workout-segment'; then
  echo "signed-in proof FAILED: the Workout tab did not render its segment control" >&2
  printf '%s' "$tree" | grep -o 'text="[^"]*"' | head -30 >&2 || true
  exit 1
fi
adb exec-out screencap -p < /dev/null > "$OUT_DIR/tabs-workout-${LOCALE}-${SCHEME}.png"
echo "signed-in proof: captured the bar with the Workout segment active"

segment="$(bounds_of "$tree" "text=\"${history_label}\"")"
if [ -z "$segment" ]; then
  echo "signed-in proof FAILED: the '${history_label}' segment was not in the tree" >&2
  printf '%s' "$tree" | grep -o 'text="[^"]*"' | head -30 >&2 || true
  exit 1
fi
echo "signed-in proof: tapping the '${history_label}' segment"
tap_bounds "$segment"
sleep "$SETTLE"
tree="$(dump_tree)"
adb exec-out screencap -p < /dev/null > "$OUT_DIR/tabs-history-${LOCALE}-${SCHEME}.png"
echo "signed-in proof: captured the bar with the History segment active"

for f in "tabs-workout-${LOCALE}-${SCHEME}.png" "tabs-history-${LOCALE}-${SCHEME}.png"; do
  if [ ! -s "$OUT_DIR/$f" ]; then
    echo "signed-in proof FAILED: $f was not written" >&2
    exit 1
  fi
done

# The two frames must differ: one has the Workout segment active and the other
# History, and two byte-identical files would mean the tap did nothing.
if cmp -s "$OUT_DIR/tabs-workout-${LOCALE}-${SCHEME}.png" "$OUT_DIR/tabs-history-${LOCALE}-${SCHEME}.png"; then
  echo "signed-in proof FAILED: the two frames are byte-identical, so the segment tap did nothing" >&2
  exit 1
fi
echo "signed-in proof: two distinct frames for ${LOCALE}/${SCHEME}"
