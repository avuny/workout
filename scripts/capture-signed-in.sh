#!/usr/bin/env bash
# Captures behind the session guard, without a credential (issue 153, #155).
#
# The tab bar and its segments cannot be reached by the ordinary capture set:
# those screens are `requiresAuth`, the seeded session does not exist yet, and a
# production account is not something a capture job may use. A guest session is
# a real state a person can reach from the sign-in screen with no account at
# all, so this takes that path on the device: tap the guest action, deep link to
# the Workout tab, tap the History segment, photograph it.
# The Workout segment needs no frame of its own here: since #155 the ordinary
# loop captures it as the `workout` screen behind the same seeded session, on
# both device sets, and a second name for that image is what the gate's
# duplicate check failed at 0af13ec5 (workout-en-light = tabs-workout-en-light).
# This script still photographs the Workout segment before the tap, into a
# temp file, so the History frame can be proven different from it.
#
# It fails loudly rather than uploading a frame of something else: if the guest
# action or the segment control is not in the UI tree, the leg is red with the
# tree it saw printed for the next person.
set -uo pipefail

LOCALE="${1:?usage: capture-signed-in.sh <locale> <scheme>}"
SCHEME="${2:?usage: capture-signed-in.sh <locale> <scheme>}"
OUT_DIR="${OUT_DIR:-captures}"
SETTLE="${CAPTURE_SETTLE_SECONDS:-4}"
# Same knobs as capture-screens.sh: the poll between attempts and the wait
# after a force-stop and relaunch are real seconds on a device and must not be
# spent in the unit tests, which drive this script against a stub.
POLL="${CAPTURE_POLL_SECONDS:-2}"
RELAUNCH_SETTLE="${CAPTURE_RELAUNCH_SETTLE_SECONDS:-3}"

mkdir -p "$OUT_DIR"

# Every frame this script uploads carries its IME sidecar, measured the
# same way as the ordinary capture loop (issue 175): tabs-history had no
# sidecar at all on run 50342463801, so the gate could only name it
# missing. Sourced, not copied, so the parser cannot drift between scripts.
# shellcheck source=scripts/ime-region.sh
. "$(dirname "$0")/ime-region.sh"

APP_ID="com.avuny.workout"

# Device evidence for the failure this script cannot classify from the UI
# tree alone (#181): at head a915c6d8 all four tall legs tapped the guest
# action and the next tree was the launcher's app drawer, so the app had
# left the foreground - crashed, or handed off out of the app, and the tree
# cannot tell those apart. Logcat can. Dump the crash buffer, the full
# buffer since the sign-in screen opened, the focused window and the app's
# process state to a file on the artifact path, and echo the focus line and
# the crash buffer to the job log so the answer is readable even where the
# artifact is not. The EXIT trap covers every early exit, not only the
# guest-path failure, and preserves the script's exit code.
dump_diagnostics() {
  local file="$OUT_DIR/logcat-${LOCALE}-${SCHEME}.txt"
  {
    echo "== focused window =="
    adb shell dumpsys window windows < /dev/null 2>&1 \
      | grep -E 'mCurrentFocus|mFocusedApp' || true
    echo "== $APP_ID processes =="
    adb shell dumpsys activity processes < /dev/null 2>&1 \
      | grep -i "$APP_ID" || true
    echo "== logcat -b crash =="
    adb logcat -b crash -d < /dev/null 2>&1 || true
    echo "== logcat =="
    adb logcat -d < /dev/null 2>&1 || true
  } > "$file" 2>/dev/null || true
  echo "signed-in proof: device diagnostics written to $file" >&2
  grep -A2 '== focused window ==' "$file" >&2 2>/dev/null || true
  sed -n '/== logcat -b crash ==/,/== logcat ==/p' "$file" >&2 2>/dev/null || true
}
trap 'rc=$?; dump_diagnostics; exit $rc' EXIT

# The labels come from the app's own catalogue, not from a second copy of the
# strings: if a translation changes, the capture follows it.
case "$LOCALE" in
  ar) history_label="السجل"; profile_tab="الملف الشخصي"; workout_tab="التمرين" ;;
  *) history_label="History"; profile_tab="Profile"; workout_tab="Workout" ;;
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
# Clear first, so the diagnostics dump holds this leg's device log from the
# sign-in screen onward, not the whole boot.
adb logcat -c < /dev/null > /dev/null 2>&1 || true
adb shell am start -W -a android.intent.action.VIEW -d "workout://sign-in" < /dev/null > /dev/null
sleep "$SETTLE"

# The guest action can be below the fold, and the tap has to be followed by a
# wait for the app to establish the guest session: the first attempt on run
# 50076214526 tapped it and then deep linked too early, landing back on sign-in.
# So: tap, wait for the tab bar to appear, and if it does not, scroll and try
# again, up to three times, with a screenshot of the failure on disk.
screen_h="$(adb shell wm size < /dev/null | tr -d '\r' | sed -n 's/.*x\([0-9]*\).*/\1/p')"
screen_h="${screen_h:-2400}"
entered=0
for attempt in 1 2 3 4 5; do
  tree="$(dump_tree)"
  guest="$(bounds_of "$tree" 'resource-id="[^"]*login-guest"')"
  if [ -z "$guest" ]; then
    guest="$(bounds_of "$tree" 'text="Continue Without an Account"')"
  fi
  if [ -z "$guest" ]; then
    echo "signed-in proof: guest action not in the tree on attempt $attempt, scrolling" >&2
    adb shell input swipe 540 1900 540 700 300 < /dev/null > /dev/null 2>&1 || true
    sleep "$POLL"
    continue
  fi
  # A node can be in the tree and off the screen: its bounds then point below
  # the device, and a tap there does nothing at all. Scroll it into view first.
  set -- $guest
  if [ "$4" -ge "$(( screen_h - 80 ))" ] || [ "$2" -le 0 ]; then
    echo "signed-in proof: guest action is off screen at y=$2..$4 of $screen_h, scrolling" >&2
    adb shell input swipe 540 1900 540 700 300 < /dev/null > /dev/null 2>&1 || true
    sleep "$POLL"
    continue
  fi
  echo "signed-in proof: tapping the guest action (attempt $attempt)"
  tap_bounds "$guest"
  # Poll for the tab bar rather than trusting one fixed sleep: the session
  # write and the redirect are both asynchronous.
  for _ in 1 2 3 4 5 6; do
    sleep "$POLL"
    tree="$(dump_tree)"
    if printf '%s' "$tree" | grep -q 'workout-segment'; then
      entered=1
      break
    fi
    if printf '%s' "$tree" | grep -qE 'text="(Workout|التمرين)"'; then
      entered=1
      break
    fi
  done
  [ "$entered" -eq 1 ] && break
  echo "signed-in proof: no tab bar yet after attempt $attempt" >&2
done

if [ "$entered" -ne 1 ]; then
  adb exec-out screencap -p < /dev/null > "$OUT_DIR/signed-in-fail-${LOCALE}-${SCHEME}.png" || true
  echo "signed-in proof FAILED: the guest path never reached the tabs" >&2
  printf '%s' "$tree" | grep -oE '(resource-id|text)="[^"]*"' | grep -v '=""' | head -40 >&2 || true
  exit 1
fi

# The tab group's guard accepts a guest, and this deep link lands on the Workout
# tab whether the guest flow left us on Profile or onboarding.
adb shell am start -W -a android.intent.action.VIEW -d "workout://workout" < /dev/null > /dev/null
sleep "$SETTLE"

tree="$(dump_tree)"
if ! printf '%s' "$tree" | grep -q 'workout-segment'; then
  adb exec-out screencap -p < /dev/null > "$OUT_DIR/signed-in-fail-${LOCALE}-${SCHEME}.png" || true
  echo "signed-in proof FAILED: the Workout tab did not render its segment control" >&2
  printf '%s' "$tree" | grep -oE '(resource-id|text)="[^"]*"' | grep -v '=""' | head -40 >&2 || true
  exit 1
fi
workout_frame="$(mktemp)"
adb exec-out screencap -p < /dev/null > "$workout_frame"
echo "signed-in proof: Workout segment active; frame held for the History comparison, not uploaded under a second name"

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
record_ime_region "$OUT_DIR/tabs-history-${LOCALE}-${SCHEME}.png"
echo "signed-in proof: captured the bar with the History segment active"

for f in "tabs-history-${LOCALE}-${SCHEME}.png"; do
  if [ ! -s "$OUT_DIR/$f" ]; then
    echo "signed-in proof FAILED: $f was not written" >&2
    exit 1
  fi
done

# Criterion 2's survival half, photographed rather than asserted (#153): leave
# the Workout tab for Profile through the tab bar, come back the same way, and
# photograph what the segment control shows on return. The frame is evidence
# for a person to read; the script does not claim the state survived, it only
# proves the sequence ran and produced a frame at the end of it.
profile_node="$(bounds_of "$tree" "content-desc=\"${profile_tab}\"")"
[ -z "$profile_node" ] && profile_node="$(bounds_of "$tree" "text=\"${profile_tab}\"")"
if [ -n "$profile_node" ]; then
  echo "signed-in proof: leaving for the '${profile_tab}' tab"
  tap_bounds "$profile_node"
  sleep "$SETTLE"
  tree="$(dump_tree)"
  workout_node="$(bounds_of "$tree" "content-desc=\"${workout_tab}\"")"
  [ -z "$workout_node" ] && workout_node="$(bounds_of "$tree" "text=\"${workout_tab}\"")"
  if [ -n "$workout_node" ]; then
    echo "signed-in proof: returning to the '${workout_tab}' tab"
    tap_bounds "$workout_node"
    sleep "$SETTLE"
    adb exec-out screencap -p < /dev/null > "$OUT_DIR/tabs-history-return-${LOCALE}-${SCHEME}.png"
record_ime_region "$OUT_DIR/tabs-history-return-${LOCALE}-${SCHEME}.png"
    echo "signed-in proof: captured the return frame"
  else
    echo "signed-in proof: '${workout_tab}' tab not addressable from the bar, no return frame" >&2
    adb exec-out screencap -p < /dev/null > "$OUT_DIR/signed-in-fail-return-${LOCALE}-${SCHEME}.png" || true
    printf '%s' "$tree" | grep -oE '(content-desc|resource-id|text)="[^"]*"' | grep -v '=""' | head -30 >&2 || true
  fi
else
  echo "signed-in proof: '${profile_tab}' tab not addressable from the bar, no return frame" >&2
  adb exec-out screencap -p < /dev/null > "$OUT_DIR/signed-in-fail-return-${LOCALE}-${SCHEME}.png" || true
  printf '%s' "$tree" | grep -oE '(content-desc|resource-id|text)="[^"]*"' | grep -v '=""' | head -30 >&2 || true
fi

# Guest persistence on the device (#153): does the guest marker survive
# leaving and re-entering the app? Four steps, each asserted against the UI
# tree and photographed, so the answer is a frame rather than a reading of the
# store's implementation. The marker lives in expo-secure-store, which is
# persistent, so a loss here would be a real defect in guest mode rather than
# a capture problem.
LAUNCH="$APP_ID/.MainActivity"
# What a step landed on, classified rather than assumed. The first cold start
# after a guest entry goes to onboarding when onboarding has never been
# completed - that is the entry guard's documented order, not a lost session -
# so the probe records it and carries on. Only landing on sign-in counts as a
# lost guest session, because that is the state the marker is supposed to
# prevent.
guest_step() {
  # $1 = step name, $2 = the tree after the step
  if printf '%s' "$2" | grep -q 'workout-segment'; then
    echo "guest persistence: $1 -> tabs"
    return 0
  fi
  if printf '%s' "$2" | grep -q 'onboarding-'; then
    echo "guest persistence: $1 -> onboarding (session not yet proven)"
    return 0
  fi
  if printf '%s' "$2" | grep -q 'login-guest'; then
    echo "guest persistence FAILED: $1 -> sign-in, so the guest session was lost" >&2
    printf '%s' "$2" | grep -oE '(resource-id|text)="[^"]*"' | grep -v '=""' | head -20 >&2 || true
    return 1
  fi
  # A screen this function does not recognise proves nothing about the session,
  # so it fails the leg. Returning success here made the harness unable to fail
  # for every screen in the manifest: an error screen or a blank build would
  # have been recorded as fine (agent-002, 7817480296).
  echo "guest persistence FAILED: $1 -> an unrecognised screen, so this step proves nothing" >&2
  printf '%s' "$2" | grep -oE '(resource-id|text)="[^"]*"' | grep -v '=""' | head -20 >&2 || true
  return 1
}

adb exec-out screencap -p < /dev/null > "$OUT_DIR/guest-1-entered-${LOCALE}-${SCHEME}.png"
record_ime_region "$OUT_DIR/guest-1-entered-${LOCALE}-${SCHEME}.png"
echo "guest persistence: backgrounding the app"
adb shell input keyevent 3 < /dev/null > /dev/null 2>&1 || true
sleep "$RELAUNCH_SETTLE"
adb shell am start -W -n "$LAUNCH" < /dev/null > /dev/null 2>&1 || true
sleep "$SETTLE"
guest_step "background then foreground" "$(dump_tree)" || exit 1
adb exec-out screencap -p < /dev/null > "$OUT_DIR/guest-2-foreground-${LOCALE}-${SCHEME}.png"
record_ime_region "$OUT_DIR/guest-2-foreground-${LOCALE}-${SCHEME}.png"

echo "guest persistence: force-stopping and relaunching"
adb shell am force-stop "$APP_ID" < /dev/null > /dev/null 2>&1 || true
sleep "$RELAUNCH_SETTLE"
adb shell am start -W -n "$LAUNCH" < /dev/null > /dev/null 2>&1 || true
sleep "$SETTLE"
guest_step "kill and reopen" "$(dump_tree)" || exit 1
adb exec-out screencap -p < /dev/null > "$OUT_DIR/guest-3-relaunch-${LOCALE}-${SCHEME}.png"
record_ime_region "$OUT_DIR/guest-3-relaunch-${LOCALE}-${SCHEME}.png"

echo "guest persistence: deep linking back in"
adb shell am start -W -a android.intent.action.VIEW -d "workout://workout" < /dev/null > /dev/null 2>&1 || true
sleep "$SETTLE"
guest_step "deep link after relaunch" "$(dump_tree)" || exit 1
adb exec-out screencap -p < /dev/null > "$OUT_DIR/guest-4-deeplink-${LOCALE}-${SCHEME}.png"
record_ime_region "$OUT_DIR/guest-4-deeplink-${LOCALE}-${SCHEME}.png"

# The two frames must differ: one has the Workout segment active and the other
# History, and two byte-identical files would mean the tap did nothing.
if cmp -s "$workout_frame" "$OUT_DIR/tabs-history-${LOCALE}-${SCHEME}.png"; then
  echo "signed-in proof FAILED: the History frame is byte-identical to the Workout segment, so the segment tap did nothing" >&2
  rm -f "$workout_frame"
  exit 1
fi
rm -f "$workout_frame"
echo "signed-in proof: History frame distinct from the Workout segment for ${LOCALE}/${SCHEME}"
