#!/usr/bin/env bash
# Frames from the two create paths: a new exercise, and a workout built from one.
#
# The capture set photographs screens; it never taps Create, so the two create
# forms have no frame in any artifact and the path that produces a user's first
# exercise and first workout is unproven on a device. This drives it:
#
#   create-exercise: Exercises tab -> New custom exercise -> name it -> Save
#                    -> the list with the new exercise in it
#   create-workout:  template editor -> title -> Add exercise -> pick one
#                    -> Save template -> the Workout tab with the new template
#
# Both run on a fresh emulator per leg, so the rows are created on a throwaway
# local database and nothing reaches a server: the app is offline-first and
# these writes never leave the device.
#
# It fails loudly rather than uploading a frame of the wrong screen: every step
# that cannot find its target prints the UI tree it saw.
set -uo pipefail

LOCALE="${1:?usage: capture-create-flows.sh <locale> <scheme>}"
SCHEME="${2:?usage: capture-create-flows.sh <locale> <scheme>}"
OUT_DIR="${OUT_DIR:-captures}"
SETTLE="${CAPTURE_SETTLE_SECONDS:-4}"
mkdir -p "$OUT_DIR"

EXERCISE_NAME="Probe Cable Row"
WORKOUT_NAME="Probe Full Body"

dump() {
  adb shell uiautomator dump /sdcard/window.xml < /dev/null > /dev/null 2>&1 || true
  adb shell cat /sdcard/window.xml < /dev/null 2>&1 || true
}
# Bounds of the first node whose text is one of the given labels, tried in
# order. The app's Arabic falls back to the English string for keys with no
# shipped Arabic, so the same label can serve both locales - but the order is
# per-locale so a real Arabic label wins when it exists.
bounds_for_text() {
  tree="$1"; shift
  for label in "$@"; do
    b="$(printf '%s' "$tree" | tr '<' '\n' \
      | grep -F "text=\"$label\"" | head -1 \
      | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p')"
    if [ -n "$b" ]; then printf '%s' "$b"; return 0; fi
  done
  return 1
}
# The nth EditText in the tree, by order. Labels are translated per direction
# and the tree order is not, which is why this is an index and not a label.
bounds_for_edit() {
  printf '%s' "$1" | tr '<' '\n' \
    | grep -F 'class="android.widget.EditText"' \
    | sed -n "$(( $2 + 1 ))p" \
    | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p'
}
tap_center() {
  read -r x1 y1 x2 y2 <<< "$1"
  adb shell input tap "$(( (x1 + x2) / 2 ))" "$(( (y1 + y2) / 2 ))" < /dev/null > /dev/null
}
tap_text() {
  name="$1"; shift
  for _ in $(seq 1 10); do
    tree="$(dump)"
    if b="$(bounds_for_text "$tree" "$@")"; then tap_center "$b"; return 0; fi
    sleep 2
  done
  echo "capture-create-flows: no '$name' on screen; labels tried: $*" >&2
  printf '%s' "${tree:-}" | grep -o 'text="[^"]*"' | head -40 >&2 || true
  return 1
}
type_into_edit() {
  for _ in $(seq 1 10); do
    tree="$(dump)"
    b="$(bounds_for_edit "$tree" "$1")"
    if [ -n "$b" ]; then
      tap_center "$b"; sleep 1
      adb shell input text "$2" < /dev/null > /dev/null
      sleep 1
      adb shell input keyevent 111 < /dev/null > /dev/null 2>&1 || true
      sleep 2
      return 0
    fi
    sleep 2
  done
  echo "capture-create-flows: no EditText #$1 on screen" >&2
  printf '%s' "${tree:-}" | grep -o 'text="[^"]*"' | head -40 >&2 || true
  return 1
}
shoot() { adb exec-out screencap -p < /dev/null > "$OUT_DIR/$1-${LOCALE}-${SCHEME}.png"; echo "captured $1"; }
open() { adb shell am start -W -a android.intent.action.VIEW -d "$1" < /dev/null > /dev/null 2>&1 || true; sleep "$SETTLE"; }

fail=0

echo "create-exercise ($LOCALE/$SCHEME)"
open "workout://exercises"
shoot "exercises-before"
if tap_text "New custom exercise" "New custom exercise" "تمرين مخصص جديد"; then
  sleep "$SETTLE"
  shoot "create-exercise-form"
  if type_into_edit 0 "$EXERCISE_NAME"; then
    if tap_text "Save" "Save" "حفظ"; then
      sleep "$SETTLE"
      shoot "create-exercise"
      tree="$(dump)"
      if ! printf '%s' "$tree" | grep -q "text=\"$EXERCISE_NAME\""; then
        echo "capture-create-flows: '$EXERCISE_NAME' is not in the list after Save" >&2
        fail=1
      fi
    else fail=1; fi
  else fail=1; fi
else fail=1; fi

echo "create-workout ($LOCALE/$SCHEME)"
open "workout://template-editor"
shoot "create-workout-form"
if type_into_edit 0 "$WORKOUT_NAME"; then
  if tap_text "Add exercise" "Add exercise" "إضافة تمرين"; then
    sleep "$SETTLE"
    if tap_text "an exercise row" "Barbell Squat"; then
      sleep "$SETTLE"
      shoot "create-workout-exercise"
      if tap_text "Save template" "Save template" "حفظ القالب"; then
        sleep "$SETTLE"
        shoot "create-workout"
        tree="$(dump)"
        if ! printf '%s' "$tree" | grep -q "text=\"$WORKOUT_NAME\""; then
          echo "capture-create-flows: '$WORKOUT_NAME' is not on the Workout tab after Save" >&2
          fail=1
        fi
      else fail=1; fi
    else fail=1; fi
  else fail=1; fi
else fail=1; fi

if [ "$fail" -ne 0 ]; then
  echo "capture-create-flows: a step failed; the frames it did take are in $OUT_DIR" >&2
  exit 1
fi
echo "capture-create-flows: both paths completed and both rows are in their lists"
