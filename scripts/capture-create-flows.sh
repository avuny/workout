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
# These are the underlying contract values, never labels: chip labels
# translate (#231) and a label selector broke both Arabic legs the moment
# they did. The form keys each chip's testID by group and value, and the
# tree carries that as resource-id, the way login-guest already works.
EXERCISE_EQUIPMENT="none"
EXERCISE_MUSCLE="abdominals"
EXERCISE_TYPE="weight-reps"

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
# the form simply keeps rendering. On run 50366266468 the Equipment press did
# nothing while Abdominals and Weight reps took theirs, and the form sat with
# three of four required fields filled and a dead Save - so each chip is checked
# by its own node, not by a count of selected nodes somewhere in the tree. The
# count moved on that run (0 -> 1) for a reason that was not the chip.
#
# Chips are found by testID, which the tree carries as resource-id
# (custom-exercise-<group>-<value>), never by label: labels translate, and
# selecting equipment/muscle/type by their English words is what failed both
# Arabic legs at #231's head once the catalogue filled. The Pressable node
# itself carries accessibilityState, so selected="true" on that same node is
# the check.
bounds_for_resource_id() {
  printf '%s' "$1" | tr '<' '\n' \
    | grep -F "resource-id=\"$2\"" | head -1 \
    | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p'
}
chip_selected() {
  dump | tr '<' '\n' \
    | grep -F "resource-id=\"custom-exercise-$1-$2\"" \
    | grep -q 'selected="true"'
}
select_chip() {
  group="$1"; shift
  for value in "$@"; do
    for attempt in 1 2 3; do
      tapped=0
      for _ in $(seq 1 10); do
        tree="$(dump)"
        if b="$(bounds_for_resource_id "$tree" "custom-exercise-$group-$value")" && [ -n "$b" ]; then
          if visible "$b"; then tap_center "$b"; tapped=1; break; fi
          swipe_up
          continue
        fi
        sleep 2
      done
      if [ "$tapped" -ne 1 ]; then
        echo "capture-create-flows: no chip custom-exercise-$group-$value on screen (attempt $attempt)" >&2
        continue
      fi
      sleep 2
      if chip_selected "$group" "$value"; then
        echo "selected $group: $value is selected"
        return 0
      fi
      echo "capture-create-flows: $group/$value did not take the press (attempt $attempt)" >&2
    done
  done
  echo "capture-create-flows: could not select '$group'; values tried: $*" >&2
  dump | grep -o 'resource-id="[^"]*"' | head -40 >&2 || true
  return 1
}
# Type into the EditText identified by its own label, not by index. The picker
# overlays the editor, and the editor's title field is still EditText #0 in the
# tree - on run 50403792101 "Barbell" was appended to the workout title for
# exactly that reason.
type_into_labelled_edit() {
  text="$1"; shift
  escaped="${text// /%s}"
  for _ in $(seq 1 10); do
    tree="$(dump)"
    b=""
    for label in "$@"; do
      b="$(printf '%s' "$tree" | tr '<' '\n' \
        | grep -F "text=\"$label\"" \
        | grep -F 'class="android.widget.EditText"' \
        | head -1 \
        | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p')"
      [ -n "$b" ] && break
    done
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
  echo "capture-create-flows: no EditText labelled '$*' on screen" >&2
  return 1
}
# The tap that follows the keyboard closing is consumed by the blur, so a tap
# on "Add exercise" can land and do nothing. Verify the picker is actually
# there before typing into it.
open_picker() {
  for attempt in 1 2 3; do
    tap_text "Add exercise (attempt $attempt)" "Add exercise" "إضافة تمرين" || return 1
    sleep 2
    tree="$(dump)"
    if printf '%s' "$tree" | grep -q 'Search exercises' || printf '%s' "$tree" | grep -q 'Barbell Squat'; then
      echo "the exercise picker is open"
      return 0
    fi
    echo "capture-create-flows: Add exercise did not open the picker (attempt $attempt)" >&2
    sleep 2
  done
  echo "capture-create-flows: the exercise picker never opened" >&2
  return 1
}
# Is the created exercise a row in the list? The row's own text carries a
# locale-dependent suffix ("(Custom)" in English, Arabic in the Arabic
# catalogue), and the list's search field is left holding the name after a
# save - so match the name as a prefix on any node that is not an EditText.
# Locale-blind on purpose: run 50403792101 passed in English and failed in
# Arabic on the suffix alone.
exercise_row_present() {
  dump | tr '<' '\n' \
    | grep -F "text=\"$EXERCISE_NAME" \
    | grep -v 'class="android.widget.EditText"' \
    | grep -q .
}
# The row tap is the first tap after the keyboard closed on the search field, so
# it can be eaten by the blur: run 50417311894 photographed the picker still
# open with "Barbell Squat" plainly on screen, untouched. The picker is the only
# screen with a Close action, so that is what says it closed.
tap_picker_row() {
  for attempt in 1 2 3; do
    tap_text_in_list "an exercise row (attempt $attempt)" "Barbell Squat" || return 1
    sleep 2
    tree="$(dump)"
    if ! printf '%s' "$tree" | grep -qE 'text="(Close|إغلاق)"'; then
      echo "the picker closed after the row tap"
      return 0
    fi
    echo "capture-create-flows: the row tap did not close the picker (attempt $attempt)" >&2
    sleep 2
  done
  echo "capture-create-flows: the picker never closed after a row tap" >&2
  return 1
}
# Log-only, so it cannot gate on a guess: does the tree say Save is enabled once
# every required field is filled? If a filled form still reports no, the defect
# is in the app and the log says so rather than leaving the next reader to work
# it out from a screenshot.
label_enabled() {
  dump | tr '<' '\n' | awk '
    { if ((index($0, "text=\"Save\"") > 0 || index($0, "text=\"حفظ\"") > 0) && index(prev, "enabled=\"true\"") > 0) found = 1; prev = $0 }
    END { exit(found ? 0 : 1) }'
}
shoot() { adb exec-out screencap -p < /dev/null > "$OUT_DIR/$1-${LOCALE}-${SCHEME}.png"; echo "captured $1"; }
open() { adb shell am start -W -a android.intent.action.VIEW -d "$1" < /dev/null > /dev/null 2>&1 || true; sleep "$SETTLE"; }
# Each path starts from a cold app: a form left open by the previous path stays
# on the stack, and a deep link then pushes the next screen on top of it, so the
# frame after a Save shows the old form instead of the result.
cold_start() { adb shell am force-stop com.avuny.workout < /dev/null > /dev/null 2>&1 || true; sleep 1; open "$1"; }

fail=0

cold_start "workout://exercises"
shoot "exercises-before"
if tap_text "New custom exercise" "New custom exercise" "تمرين مخصص جديد"; then
  sleep "$SETTLE"
  shoot "create-exercise-form"
  if type_into_edit 0 "$EXERCISE_NAME"; then
    if select_chip "equipment" "$EXERCISE_EQUIPMENT" "barbell" \
      && select_chip "primary-muscle" "$EXERCISE_MUSCLE" \
      && select_chip "type" "$EXERCISE_TYPE"; then
      shoot "create-exercise-filled"
      if label_enabled; then
        echo "capture-create-flows: the tree reports Save enabled with all four required fields filled"
      else
        echo "capture-create-flows: the tree reports Save NOT enabled although name, equipment, primary muscle and type are all selected" >&2
      fi
      if tap_text "Save" "Save" "حفظ"; then
        sleep "$SETTLE"
        shoot "create-exercise"
        tree="$(dump)"
        # Three states look alike in the tree, and each one fooled an earlier
        # version of this check:
        #   the form holds the typed name in its own EditText (run 50360727765
        #   reported a create that never happened because the name was there);
        #   the list carries its own "New custom exercise" button (run
        #   50396527916 reported the form still open after a save that worked);
        #   the list's search field is left holding the name after a save.
        # So the form is identified by the Cancel button it alone has, and the
        # row by the "(Custom)" suffix the list alone renders.
        if printf '%s' "$tree" | grep -qE 'text="(Cancel|إلغاء)"'; then
          echo "capture-create-flows: the form is still open after Save, so nothing was created" >&2
          printf '%s' "$tree" | grep -o 'text="[^"]*"' | head -40 >&2 || true
          fail=1
        elif ! exercise_row_present; then
          echo "capture-create-flows: '$EXERCISE_NAME' is not a row in the list after Save" >&2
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
    if open_picker; then
      # The picker is virtualised and a custom row now sits at the top of it, so
      # scrolling for "Barbell Squat" ran out of swipes on run 50396527916.
      # Filter to it instead, through the field that says it is the search box.
      type_into_labelled_edit "Barbell" "Search exercises" "ابحث عن التمارين" || true
      sleep "$SETTLE"
      if tap_picker_row; then
        sleep "$SETTLE"
        shoot "create-workout-exercise"
        # Adding an exercise grows the editor, so "Save template" can be below
        # the fold and absent from the tree entirely - tap_text only scrolls for
        # a label it can already see. Run 50412099404 failed here.
        if tap_text_in_list "Save template" "Save template" "حفظ القالب"; then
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
