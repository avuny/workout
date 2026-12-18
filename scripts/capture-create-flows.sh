#!/usr/bin/env bash
# Frames from the two create paths: a new exercise, and a workout built from one.
#
# The capture set photographs screens; it never taps Create, so the two create
# forms have no frame in any artifact and the path that produces a user's first
# exercise and first workout is unproven on a device. This drives it:
#
#   create-exercise: Exercises tab -> New custom exercise -> name it, pick
#                    equipment/primary muscle/type -> Save -> the list with the
#                    new exercise in it
#   create-workout:  Workout tab -> Create template -> title -> Add exercise
#                    -> pick one -> Save template -> the Workout tab with the
#                    new template in it
#
# Both run on a fresh emulator per leg, so the rows are created on a throwaway
# local database and nothing reaches a server: the app is offline-first and
# these writes never leave the device.
#
# Save on the exercise form stays disabled until the form validates (name +
# equipment + primary muscle + type), so the run selects one option in each of
# those three rows before it taps Save. Typing alone is not a create.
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
# First option in each required row, so the tap lands on a chip that is on
# screen at the start of the row in both directions: a horizontal ScrollView in
# RTL starts at the right edge, where a later option would be off screen.
EXERCISE_EQUIPMENT="None"
EXERCISE_MUSCLE="Abdominals"
EXERCISE_TYPE="Weight reps"

screen_h() {
  adb shell wm size 2>/dev/null | sed -n 's/.*: \([0-9]*\)x\([0-9]*\).*/\2/p' | head -1
}
SCREEN_H="$(screen_h)"
SCREEN_H="${SCREEN_H:-1600}"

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
# A node can be in the tree and off the screen - its bounds then point outside
# the device and a tap there does nothing. Swipe it into view first.
visible() {
  read -r x1 y1 x2 y2 <<< "$1"
  [ "$y1" -gt 0 ] && [ "$y2" -lt "$(( SCREEN_H - 60 ))" ]
}
swipe_up() { adb shell input swipe 360 1300 360 500 300 < /dev/null > /dev/null 2>&1 || true; sleep 1; }
tap_text() {
  name="$1"; shift
  for _ in $(seq 1 10); do
    tree="$(dump)"
    if b="$(bounds_for_text "$tree" "$@")"; then
      if visible "$b"; then tap_center "$b"; return 0; fi
      swipe_up
      continue
    fi
    sleep 2
  done
  echo "capture-create-flows: no '$name' on screen; labels tried: $*" >&2
  printf '%s' "${tree:-}" | grep -o 'text="[^"]*"' | head -40 >&2 || true
  return 1
}
# Labels in a list that sits below the fold: scroll until the label is there.
tap_text_in_list() {
  name="$1"; shift
  for _ in $(seq 1 8); do
    tree="$(dump)"
    if b="$(bounds_for_text "$tree" "$@")"; then
      if visible "$b"; then tap_center "$b"; return 0; fi
    fi
    swipe_up
  done
  echo "capture-create-flows: '$name' never came into view after 8 scrolls; labels tried: $*" >&2
  printf '%s' "${tree:-}" | grep -o 'text="[^"]*"' | head -40 >&2 || true
  return 1
}
# `adb shell input text` runs through the device shell: an unescaped space ends
# the argument and the rest of the name is dropped, which silently created
# "Probe" instead of "Probe Cable Row" on run 50353939232. %s is a space.
type_into_edit() {
  escaped="${2// /%s}"
  for _ in $(seq 1 10); do
    tree="$(dump)"
    b="$(bounds_for_edit "$tree" "$1")"
    if [ -n "$b" ]; then
      tap_center "$b"; sleep 1
      adb shell input text "$escaped" < /dev/null > /dev/null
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
# The templates section sits below the workout screen on the Workout tab, so
# the created row can be in the tree only after a scroll.
text_in_view() {
  for _ in $(seq 1 6); do
    tree="$(dump)"
    if printf '%s' "$tree" | grep -q "text=\"$1\""; then return 0; fi
    swipe_up
  done
  tree="$(dump)"
  printf '%s' "$tree" | grep -q "text=\"$1\""
}
# A chip press that does not register looks exactly like a chip press that did:
# the form simply keeps rendering. Count the tree's selected nodes so a tap that
# changed nothing is retried instead of carried into the Save.
count_selected() {
  dump | tr '<' '\n' | grep -c 'selected="true"' || true
}
has_selected_attr() {
  if dump | tr '<' '\n' | grep -q 'selected="'; then echo yes; else echo no; fi
}
select_chip() {
  name="$1"; shift
  verify="$HAS_SELECTED"
  before="$(count_selected)"
  for label in "$@"; do
    for attempt in 1 2 3; do
      tap_text "$name ($label, attempt $attempt)" "$label" || continue
      sleep 2
      after="$(count_selected)"
      if [ "$verify" = "no" ] || [ "$after" -gt "$before" ]; then
        echo "selected $name: $after selected node(s) in the tree"
        return 0
      fi
    done
  done
  echo "capture-create-flows: could not select '$name' - selected nodes still $before" >&2
  dump | grep -o 'text="[^"]*"' | head -40 >&2 || true
  return 1
}
shoot() { adb exec-out screencap -p < /dev/null > "$OUT_DIR/$1-${LOCALE}-${SCHEME}.png"; echo "captured $1"; }
open() { adb shell am start -W -a android.intent.action.VIEW -d "$1" < /dev/null > /dev/null 2>&1 || true; sleep "$SETTLE"; }
# Each path starts from a cold app: a form left open by the previous path stays
# on the stack, and a deep link then pushes the next screen on top of it, so the
# frame after a Save shows the old form instead of the result.
cold_start() { adb shell am force-stop com.avuny.workout < /dev/null > /dev/null 2>&1 || true; sleep 1; open "$1"; }

fail=0

cold_start "workout://exercises"
HAS_SELECTED="$(has_selected_attr)"
echo "capture-create-flows: selected attribute in the tree: $HAS_SELECTED"
shoot "exercises-before"
if tap_text "New custom exercise" "New custom exercise" "تمرين مخصص جديد"; then
  sleep "$SETTLE"
  shoot "create-exercise-form"
  if type_into_edit 0 "$EXERCISE_NAME"; then
    if select_chip "equipment" "$EXERCISE_EQUIPMENT" "Barbell" \
      && select_chip "primary muscle" "$EXERCISE_MUSCLE" \
      && select_chip "type" "$EXERCISE_TYPE"; then
      shoot "create-exercise-filled"
      if tap_text "Save" "Save" "حفظ"; then
        sleep "$SETTLE"
        shoot "create-exercise"
        tree="$(dump)"
        # The form holds the typed name in its own EditText, so grepping the
        # tree for the name passes on the form itself - which is how run
        # 50360727765 reported a create that never happened. The form has to be
        # gone before the name means anything.
        if printf '%s' "$tree" | grep -q 'text="New custom exercise"'; then
          echo "capture-create-flows: the form is still open after Save, so nothing was created" >&2
          printf '%s' "$tree" | grep -o 'text="[^"]*"' | head -40 >&2 || true
          fail=1
        elif ! printf '%s' "$tree" | grep -q "text=\"$EXERCISE_NAME\""; then
          echo "capture-create-flows: '$EXERCISE_NAME' is not in the list after Save" >&2
          printf '%s' "$tree" | grep -o 'text="[^"]*"' | head -40 >&2 || true
          fail=1
        fi
      else fail=1; fi
    else fail=1; fi
  else fail=1; fi
else fail=1; fi

echo "create-workout ($LOCALE/$SCHEME)"
cold_start "workout://workout"
if tap_text_in_list "Create template" "Create template" "إنشاء قالب"; then
  sleep "$SETTLE"
  shoot "create-workout-form"
  if type_into_edit 0 "$WORKOUT_NAME"; then
    if tap_text "Add exercise" "Add exercise" "إضافة تمرين"; then
      sleep "$SETTLE"
      if tap_text_in_list "an exercise row" "Barbell Squat"; then
        sleep "$SETTLE"
        shoot "create-workout-exercise"
        if tap_text "Save template" "Save template" "حفظ القالب"; then
          sleep "$SETTLE"
          cold_start "workout://workout"
          if text_in_view "$WORKOUT_NAME"; then
            shoot "create-workout"
          else
            shoot "create-workout"
            echo "capture-create-flows: '$WORKOUT_NAME' is not on the Workout tab after Save" >&2
            printf '%s' "$tree" | grep -o 'text="[^"]*"' | head -40 >&2 || true
            fail=1
          fi
        else fail=1; fi
      else fail=1; fi
    else fail=1; fi
  else fail=1; fi
else fail=1; fi

if [ "$fail" -ne 0 ]; then
  echo "capture-create-flows: a step failed; the frames it did take are in $OUT_DIR" >&2
  exit 1
fi
echo "capture-create-flows: both paths completed and both rows are in their lists"
