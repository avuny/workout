#!/usr/bin/env bash
# Frames from three paths: a new exercise, a workout built from one, and a
# session logged end to end.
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
#   log-workout:     Workout tab -> Start Empty Workout -> Add exercise -> pick
#                    one -> Add set -> type 80 kg x 12 -> Complete -> the
#                    session with Sets and Volume moved -> Finish -> the empty
#                    state again
#
# The third path exists because the first two never started a session: the app
# had no way to begin one except a template card, so the loop the owner's
# logging spec is about (start, log a set, watch the numbers move, finish) had
# no device evidence at all (#240). It asserts the strip by value, not by
# finding the words: a frame of a strip frozen at zero would otherwise pass.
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

# Every frame this leg promises. This list is the coverage claim: a leg that
# reports success with a shorter set than this is the bug (#260), because a
# green leg used to mean "the steps that ran passed", not "the flows were
# captured". Adding a flow means adding its frames here in the same commit; a
# frame that cannot be shot is red, whatever the steps returned.
EXPECTED_FRAMES="
exercises-before
create-exercise-form
create-exercise-filled
create-exercise
create-workout-form
create-workout-exercise
create-workout
log-session-empty
log-session-exercise
log-session-typed
log-session-logged
log-session-finished
"
SETTLE="${CAPTURE_SETTLE_SECONDS:-4}"
mkdir -p "$OUT_DIR"

EXERCISE_NAME="Probe Cable Row"
WORKOUT_NAME="Probe Full Body"
# The values the chips are keyed on: contract enum values, not copy.
# `chip-equipment-none` is the same resource-id in English and in Arabic. Each
# one is the first option in its row, so the chip is on screen at the start of
# the row in both directions - a horizontal ScrollView in RTL starts at the right
# edge, where a later option would be off screen.
EXERCISE_EQUIPMENT="none"
EXERCISE_MUSCLE="abdominals"
EXERCISE_TYPE="weight-reps"

screen_h() {
  adb shell wm size 2>/dev/null | sed -n 's/.*: \([0-9]*\)x\([0-9]*\).*/\2/p' | head -1
}
SCREEN_H="$(screen_h)"
SCREEN_H="${SCREEN_H:-1600}"

# **uiautomator will not dump a window that never goes idle.** A screen with a
# timer, an animation or a spinner is invisible to it: the dump prints
# "ERROR: could not get idle state" and writes nothing. The session screen hit
# this with a one-second tick that re-rendered its whole tree, and the harness
# spent a run reporting a control missing from a screen whose own frame showed
# it. The fix there was to scope the re-render; here the rule is that a dump
# that fails leaves the PREVIOUS screen's XML on the device, and reading that
# file back is indistinguishable from a screen that has lost its controls. So
# the file is deleted before every dump, a failed dump reads as empty, and
# uiautomator's own message is printed instead of discarded.
dump() {
  adb shell rm -f /sdcard/window.xml < /dev/null > /dev/null 2>&1 || true
  said="$(adb shell uiautomator dump /sdcard/window.xml < /dev/null 2>&1 || true)"
  case "$said" in
    *ERROR*|*error*)
      echo "capture-create-flows: uiautomator dump: $(printf '%s' "$said" | tr '\n' ' ')" >&2
      ;;
  esac
  adb shell cat /sdcard/window.xml < /dev/null 2>&1 || true
}
# A dump is only evidence if something in it changed. An active session runs a
# live timer, so two dumps a second apart must show a different elapsed value:
# if they show the same one, the second read was the first dump's file and not
# the screen. That is the difference between "the control is not on the screen"
# and "the harness is looking at a screen that is no longer there", and the dump
# itself settles it without trusting uiautomator's error output.
# Every active-session capture from here on has a running timer, so this check
# belongs to the harness rather than to one path.
dump_advances() {
  first="$(dump)"
  sleep 2
  second="$(dump)"
  a="$(printf '%s' "$first" | grep -o 'text="[0-9][0-9]*:[0-9][0-9]"' | head -1)"
  b="$(printf '%s' "$second" | grep -o 'text="[0-9][0-9]*:[0-9][0-9]"' | head -1)"
  if [ -z "$a" ] && [ -z "$b" ]; then
    echo "capture-create-flows: no elapsed timer in either dump, so freshness is unproven ($1)" >&2
    return 2
  fi
  if [ "$a" = "$b" ]; then
    echo "capture-create-flows: the elapsed timer read $a in both dumps, two seconds apart: the dump is stale, not the screen ($1)" >&2
    return 1
  fi
  echo "the dump is live: the session timer moved $a -> $b ($1)"
  return 0
}
# Select by testID, not by label. A label is copy: it changes with the locale,
# and #231 translating the chips broke every Arabic leg of this harness the day
# it landed (#235). A testID is structure, so it reads the same in both
# languages and survives a copy edit. Every control this script drives carries
# one, keyed on the underlying value rather than the words on the button.
bounds_for_id() {
  printf '%s' "$1" | tr '<' '\n' \
    | grep -F "resource-id=\"$2\"" \
    | head -1 \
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
tap_id() {
  name="$1"; id="$2"
  for _ in $(seq 1 10); do
    tree="$(dump)"
    if b="$(bounds_for_id "$tree" "$id")"; then
      if [ -n "$b" ]; then
        if visible "$b"; then tap_center "$b"; return 0; fi
        swipe_up
        continue
      fi
    fi
    sleep 2
  done
  # An empty tree is not evidence that anything is missing. Say that, rather
  # than reporting the lookup's own message against a screen nobody saw: the
  # sentence below is the difference between twenty minutes spent looking at
  # the app and twenty seconds spent looking at the harness.
  if ! printf '%s' "${tree:-}" | grep -q '<node'; then
    echo "capture-create-flows: the dump failed and the tree was empty, so this is NOT evidence that '$id' is missing ($name)" >&2
    echo "capture-create-flows: uiautomator will not dump a window that never goes idle - a timer, an animation or a spinner makes a screen invisible to it unless its re-render is scoped" >&2
    # Does the view hierarchy name the testIDs and give bounds? A fallback
    # dumper is only worth building if it answers both: ids without bounds
    # cannot be tapped. One probe answers it here rather than in a design
    # document.
    echo "capture-create-flows: whether dumpsys activity top names testIDs or bounds:" >&2
    adb shell dumpsys activity top -a < /dev/null 2>&1 | grep -E 'mID=|bounds=|id/' | head -8 >&2 || true
    echo "capture-create-flows: the accessibility events for five seconds, which name the emitter instead of leaving it to be guessed:" >&2
    adb shell "timeout 5 uiautomator events" < /dev/null 2>&1 | tail -30 >&2 || true
    return 1
  fi
  echo "capture-create-flows: no control with testID '$id' on screen ($name)" >&2
  # Every distinct id, not the first twenty: the twenty this printed last time
  # stopped exactly one node short of the strip that would have said whether the
  # tree was the session screen or a stale one from before it.
  dump_advances "$name" || true
  echo "capture-create-flows: the tree has $(printf '%s' "${tree:-}" | grep -c '<node' || true) nodes" >&2
  printf '%s' "${tree:-}" | grep -o 'resource-id="[^"]*"' | sort -u >&2 || true
  return 1
}
# Controls that sit below the fold: scroll until the testID is there.
tap_id_in_list() {
  name="$1"; id="$2"
  for _ in $(seq 1 8); do
    tree="$(dump)"
    b="$(bounds_for_id "$tree" "$id")"
    if [ -n "$b" ] && visible "$b"; then tap_center "$b"; return 0; fi
    swipe_up
  done
  echo "capture-create-flows: '$id' never came into view after 8 scrolls ($name)" >&2
  printf '%s' "${tree:-}" | grep -o 'resource-id="[^"]*"' | head -20 >&2 || true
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
# the form simply keeps rendering. Each chip is checked by its own node - the
# testID is on the Pressable that carries accessibilityState - so a tap that
# changed nothing is retried instead of carried into the Save.
chip_selected_by_id() {
  dump | tr '<' '\n' \
    | grep -F "resource-id=\"$1\"" \
    | grep -q 'selected="true"'
}
select_chip() {
  name="$1"; id="$2"
  for attempt in 1 2 3; do
    tap_id "$name (attempt $attempt)" "$id" || continue
    sleep 2
    if chip_selected_by_id "$id"; then
      echo "selected $name: $id is selected"
      return 0
    fi
    echo "capture-create-flows: $id did not take the press (attempt $attempt)" >&2
  done
  echo "capture-create-flows: could not select '$name' ($id)" >&2
  dump | grep -o 'resource-id="[^"]*"' | sort -u >&2 || true
  return 1
}
# The text a node currently shows.
text_of() {
  dump | tr '<' '\n' \
    | grep -F "resource-id=\"$1\"" \
    | head -1 \
    | sed -n 's/.*text="\([^"]*\)".*/\1/p'
}
# A tap that follows the keyboard closing is consumed by the blur: open_picker
# has retried three times since it was written for exactly that reason, and
# Complete set and Finish never did. Tap, check what the screen says, tap again.
tap_until() {
  name="$1"; id="$2"; check="$3"
  for attempt in 1 2 3; do
    tap_id "$name" "$id" || return 1
    sleep 3
    if "$check"; then
      echo "the $name tap took (attempt $attempt)"
      return 0
    fi
    echo "capture-create-flows: $name did not take (attempt $attempt)" >&2
    sleep 2
  done
  echo "capture-create-flows: $name never took; the strip shows Sets '$(text_of workout-strip-sets)'" >&2
  return 1
}
set_is_completed() { [ "$(text_of workout-strip-sets)" = "1/1" ]; }
# The earliest signal that a set row exists at all is the strip, not the field
# inside it: one set and none completed reads 0/1. When the write path was
# broken this is what showed it (#240: Sets 0/0 at log-session-exercise), and it
# does not depend on the value in any field.
set_row_exists() { [ "$(text_of workout-strip-sets)" = "0/1" ]; }
session_is_closed() { id_present workout-start-empty; }
# Type into the field identified by its testID. Indexing EditTexts was wrong the
# moment a second screen was in the tree - the editor's title is #0 under the
# picker - and a placeholder is copy.
type_into_id() {
  id="$1"; text="$2"
  escaped="${text// /%s}"
  for attempt in 1 2 3; do
    tree="$(dump)"
    b="$(bounds_for_id "$tree" "$id")"
    if [ -z "$b" ]; then
      sleep 2
      continue
    fi
    tap_center "$b"; sleep 1
    # Clear whatever is there, so a retry types into an empty field rather than
    # appending to a half-typed one.
    for _ in $(seq 1 8); do
      adb shell input keyevent 67 < /dev/null > /dev/null 2>&1 || true
    done
    # One character at a time, about the rate a person types: a single
    # `input text` of the whole string delivers every character at once and
    # hides exactly the failure this harness exists to catch - two writes
    # overlapping because nothing serialised them (#240).
    typed=0
    while [ "$typed" -lt "${#escaped}" ]; do
      adb shell input text "${escaped:$typed:1}" < /dev/null > /dev/null 2>&1 || true
      typed=$((typed + 1))
    done
    sleep 1
    adb shell input keyevent 111 < /dev/null > /dev/null 2>&1 || true
    sleep 2
    # Read it back. `input text` can drop a character against a field that is
    # still settling, and a value nobody checked surfaces three assertions
    # later as a wrong volume - which reads like a broken repository.
    got="$(text_of "$id")"
    if [ "$got" = "$text" ]; then
      echo "the field $id reads '$got'"
      return 0
    fi
    echo "capture-create-flows: the field $id reads '$got' after typing '$text' (attempt $attempt)" >&2
  done
  echo "capture-create-flows: no field with testID '$id' took '$text'" >&2
  return 1
}
# The tap that follows the keyboard closing is consumed by the blur, so a tap on
# "Add exercise" can land and do nothing. Verify the picker is there before
# typing into it.
open_picker() {
  for attempt in 1 2 3; do
    tap_id "Add exercise (attempt $attempt)" template-add-exercise || return 1
    sleep 2
    if bounds_for_id "$(dump)" picker-close | grep -q .; then
      echo "the exercise picker is open"
      return 0
    fi
    echo "capture-create-flows: Add exercise did not open the picker (attempt $attempt)" >&2
    sleep 2
  done
  echo "capture-create-flows: the exercise picker never opened" >&2
  return 1
}
# The one control matched by text, and deliberately: "Barbell Squat" is a seeded
# exercise name, which the catalogue ruling left in English in both locales. A
# marker that is data is not a marker that is copy.
tap_seeded_row() {
  name="$1"
  for _ in $(seq 1 8); do
    tree="$(dump)"
    b="$(printf '%s' "$tree" | tr '<' '\n' \
      | grep -F "text=\"$name\"" | head -1 \
      | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p')"
    if [ -n "$b" ] && visible "$b"; then tap_center "$b"; return 0; fi
    swipe_up
  done
  echo "capture-create-flows: the seeded row '$name' never came into view" >&2
  return 1
}
# The row tap is the first tap after the keyboard closed on the search field, so
# it can be eaten by the blur. The picker is the only screen with a close
# control, so its testID is what says the picker closed.
tap_picker_row() {
  for attempt in 1 2 3; do
    tap_seeded_row "Barbell Squat" || return 1
    sleep 2
    if ! bounds_for_id "$(dump)" picker-close | grep -q .; then
      echo "the picker closed after the row tap"
      return 0
    fi
    echo "capture-create-flows: the row tap did not close the picker (attempt $attempt)" >&2
    sleep 2
  done
  echo "capture-create-flows: the picker never closed after a row tap" >&2
  return 1
}
# Save being enabled is the button's own state, not the word on it: the kit
# renders disabled as `enabled="false"` on the Pressable that carries the testID.
id_enabled() {
  dump | tr '<' '\n' \
    | grep -F "resource-id=\"$1\"" \
    | grep -q 'enabled="true"'
}
id_present() {
  dump | tr '<' '\n' | grep -qF "resource-id=\"$1\""
}
# The text a node carries, by testID. uiautomator writes text before
# resource-id on the same node, so the first matching line has both.
text_for_id() {
  dump | tr '<' '\n' \
    | grep -F "resource-id=\"$1\"" \
    | head -1 \
    | sed -n 's/.*text="\([^"]*\)".*/\1/p'
}
# The created exercise as a row in the list. The row's text is the name the user
# typed plus a locale-dependent suffix, and the list's search field is left
# holding the name after a save - so match the name as a prefix on any node that
# is not an EditText. Data, not copy, which is why this one is still text.
exercise_row_present() {
  dump | tr '<' '\n' \
    | grep -F "text=\"$EXERCISE_NAME" \
    | grep -v 'class="android.widget.EditText"' \
    | grep -q .
}
shoot() {
  adb exec-out screencap -p < /dev/null > "$OUT_DIR/$1-${LOCALE}-${SCHEME}.png"
  echo "$1" >> "$SHOT_FRAMES"
  echo "captured $1"
}
open() { adb shell am start -W -a android.intent.action.VIEW -d "$1" < /dev/null > /dev/null 2>&1 || true; sleep "$SETTLE"; }
# Each path starts from a cold app: a form left open by the previous path stays
# on the stack, and a deep link then pushes the next screen on top of it, so the
# frame after a Save shows the old form instead of the result.
cold_start() { adb shell am force-stop com.avuny.workout < /dev/null > /dev/null 2>&1 || true; sleep 1; open "$1"; }

fail=0
SHOT_FRAMES="$OUT_DIR/.frames-${LOCALE}-${SCHEME}"
: > "$SHOT_FRAMES"

cold_start "workout://exercises"
shoot "exercises-before"
if tap_id "New custom exercise" exercises-create; then
  sleep "$SETTLE"
  shoot "create-exercise-form"
  if type_into_id custom-exercise-name "$EXERCISE_NAME"; then
    if select_chip "equipment" "chip-equipment-$EXERCISE_EQUIPMENT" \
      && select_chip "primary muscle" "chip-primary-muscle-$EXERCISE_MUSCLE" \
      && select_chip "type" "chip-type-$EXERCISE_TYPE"; then
      shoot "create-exercise-filled"
      if id_enabled custom-exercise-save; then
        echo "the save control is enabled with all four required fields filled"
      else
        echo "capture-create-flows: the save control is NOT enabled although name, equipment, primary muscle and type are all selected" >&2
      fi
      if tap_id "Save" custom-exercise-save; then
        sleep "$SETTLE"
        shoot "create-exercise"
        # Three states look alike in the tree, and each one fooled an earlier
        # version of this check: the form holds the typed name in its own field;
        # the list carries its own "New custom exercise" button; the list's
        # search field is left holding the name after a save. So the form is
        # identified by its own testID, and the row by the name as a prefix on a
        # node that is not an EditText - the row's text is the user's data.
        if id_present custom-exercise-form; then
          echo "capture-create-flows: the form is still open after Save, so nothing was created" >&2
          printf '%s' "$(dump)" | grep -o 'text="[^"]*"' | head -40 >&2 || true
          fail=1
        elif ! exercise_row_present; then
          echo "capture-create-flows: '$EXERCISE_NAME' is not a row in the list after Save" >&2
          printf '%s' "$(dump)" | grep -o 'text="[^"]*"' | head -40 >&2 || true
          fail=1
        fi
      else fail=1; fi
    else fail=1; fi
  else fail=1; fi
else fail=1; fi

echo "create-workout ($LOCALE/$SCHEME)"
cold_start "workout://workout"
if tap_id_in_list "Create template" templates-create; then
  sleep "$SETTLE"
  shoot "create-workout-form"
  if type_into_id template-title "$WORKOUT_NAME"; then
    if open_picker; then
      # The picker is virtualised and a custom exercise now sits at the top of
      # it, so scrolling for the seeded row ran out of swipes. Filter to it
      # instead, through the field's testID.
      type_into_id picker-search "Barbell" || true
      sleep "$SETTLE"
      if tap_picker_row; then
        sleep "$SETTLE"
        shoot "create-workout-exercise"
        # Adding an exercise grows the editor, so the save can be below the fold
        # and absent from the tree entirely.
        if tap_id_in_list "Save template" template-save; then
          sleep "$SETTLE"
          cold_start "workout://workout"
          if text_in_view "$WORKOUT_NAME"; then
            shoot "create-workout"
          else
            shoot "create-workout"
            echo "capture-create-flows: '$WORKOUT_NAME' is not on the Workout tab after Save" >&2
            printf '%s' "$(dump)" | grep -o 'text="[^"]*"' | head -40 >&2 || true
            fail=1
          fi
        else fail=1; fi
      else fail=1; fi
    else fail=1; fi
  else fail=1; fi
else fail=1; fi

echo "log-workout ($LOCALE/$SCHEME)"
cold_start "workout://workout"
if tap_id "Start empty workout" workout-start-empty; then
  sleep "$SETTLE"
  shoot "log-session-empty"
  if tap_id "Add exercise" workout-add-exercise; then
    sleep "$SETTLE"
    type_into_id picker-search "Barbell" || true
    sleep "$SETTLE"
    if tap_picker_row; then
      sleep "$SETTLE"
      shoot "log-session-exercise"
      if tap_until "Add set" workout-exercise-0-add-set set_row_exists; then
        sleep 1
        if type_into_id workout-set-0-0-weightKg "80" \
          && type_into_id workout-set-0-0-reps "12"; then
          shoot "log-session-typed"
          if tap_until "Complete set" workout-set-0-0-complete set_is_completed; then
            sleep "$SETTLE"
            shoot "log-session-logged"
            # The interaction rule, asserted as a value: one completed set
            # moves Sets to 1/1 and Volume to 80 x 12. The unit label is
            # locale copy, so the volume is matched on the number alone.
            sets_text="$(text_for_id workout-strip-sets)"
            volume_text="$(text_for_id workout-strip-volume)"
            if [ "$sets_text" != "1/1" ]; then
              echo "capture-create-flows: the strip shows Sets '$sets_text' after one completed set, expected 1/1" >&2
              fail=1
            fi
            case "$volume_text" in
              960*) echo "the strip moved: Sets $sets_text, Volume $volume_text" ;;
              *)
                echo "capture-create-flows: the strip shows Volume '$volume_text' after a completed 80x12 set, expected 960" >&2
                fail=1
                ;;
            esac
            if tap_until "Finish" workout-finish session_is_closed; then
              sleep "$SETTLE"
              shoot "log-session-finished"
              # Finishing closes the session, so the tab is back to its empty
              # state. That is the loop closing, and it costs one assertion.
              # Taken after the save-as-template prompt has had time to draw:
              # read too early, the dump still shows the session and the
              # assertion fails against a screen that has already closed.
              sleep "$SETTLE"
              if ! session_is_closed; then
                echo "capture-create-flows: the session did not close after Finish" >&2
                fail=1
              fi
            else fail=1; fi
          else fail=1; fi
        else fail=1; fi
      else fail=1; fi
    else fail=1; fi
  else fail=1; fi
else fail=1; fi

# The app's own log, so a failed write names its error instead of leaving a
# sentence on the screen and nothing anywhere else.
echo "capture-create-flows: the app's last log lines:" >&2
# The tag filter alone, then the raw tail: a grep that also matched "avuny"
# pulled in the accessibility dumper's own lines and the tail dropped every app
# line with them, which cost a run and told nobody anything.
adb logcat -d -s ReactNativeJS:V < /dev/null 2>&1 | tail -60 >&2 || true
echo "capture-create-flows: and the raw tail, in case the app logs under another tag:" >&2
adb logcat -d -t 120 < /dev/null 2>&1 | tail -40 >&2 || true

# The coverage check (#260): every promised frame was shot, and nothing was
# shot that the promise does not name. A leg that reports success with a
# shorter set than it promised is the bug this exists to catch.
missing=""
for frame in $EXPECTED_FRAMES; do
  grep -qx "$frame" "$SHOT_FRAMES" 2>/dev/null || missing="$missing $frame"
done
unexpected=""
while IFS= read -r shot; do
  [ -n "$shot" ] || continue
  case " $(echo $EXPECTED_FRAMES) " in
    *" $shot "*) ;;
    *) unexpected="$unexpected $shot" ;;
  esac
done < "$SHOT_FRAMES"
if [ -n "$missing" ]; then
  echo "capture-create-flows: frames this leg promises but did not shoot:$missing" >&2
  fail=1
fi
if [ -n "$unexpected" ]; then
  echo "capture-create-flows: frames shot but not in the manifest (add them to EXPECTED_FRAMES):$unexpected" >&2
  fail=1
fi
echo "capture-create-flows: $(wc -l < "$SHOT_FRAMES" | tr -d ' ') frames shot, $(echo $EXPECTED_FRAMES | wc -w | tr -d ' ') promised"

if [ "$fail" -ne 0 ]; then
  echo "capture-create-flows: a step failed; the frames it did take are in $OUT_DIR" >&2
  exit 1
fi
echo "capture-create-flows: all three paths completed, both rows are in their lists, and the logged set moved the strip"
