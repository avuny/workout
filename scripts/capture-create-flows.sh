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
# Every frame each stage promises, and the stages a leg runs. The union is the
# coverage claim (#260): a leg that reports success with a shorter set than the
# stages it ran promised is the bug. STAGES selects a subset - "STAGES=log-workout
# ./scripts/capture-create-flows.sh" drives one stage instead of the matrix, so a
# harness change costs a minute rather than a leg.
STAGES="${STAGES:-exercises create-workout log-workout}"

# A system dialog is not the app and the harness cannot see it. On en light at
# 26fc205 the IME raised "Allow Android Keyboard (AOSP) to access your
# contacts?", the dump returned the dialog's window, and every session control
# read as absent while the pixels showed the session intact behind it. A dump
# cannot tell "gone" from "covered" (#271).
#
# So the IME's contacts access is settled before the flow rather than answered
# when it appears. Denying it did not work: at 9d53017 the harness printed that
# the IME's contacts access was denied (appops set ... deny, pm revoke) and the
# dialog was raised anyway, over an intact session. A runtime permission dialog
# is raised because the permission is not held, and an appop is not the grant
# state it reads, so the appop left it something to ask for.
#
# Grant instead: with READ_CONTACTS already held, the IME's request returns
# granted and there is nothing to raise. The harness types through the IME and
# needs no contacts itself, so the grant costs the run nothing, and it is
# deterministic - no dialog to find, nothing to tap, no dump that has to tell
# "gone" from "covered".
#
# And the result is asserted, not the intent: the grant is read back from the
# package, and a package that holds the permission or never requests it is the
# only pass. A message that says the dialog "is not raised" because a command
# was issued is the claim that failed at 9d53017.
settle_ime_permissions() {
  local ime pkg state
  ime="$(adb shell settings get secure default_input_method < /dev/null 2>/dev/null \
    | tr -d '\r')"
  case "$ime" in
    ""|null) ime="com.android.inputmethod.latin" ;;
  esac
  pkg="${ime%%/*}"
  adb shell pm grant "$pkg" android.permission.READ_CONTACTS < /dev/null > /dev/null 2>&1 || true
  # Every READ_CONTACTS line, not the first: `dumpsys package` lists the
  # permission twice for an app that holds it - once under requested
  # permissions, once under runtime permissions with `granted=true`. Reading
  # only the first line found reads the declaration and concludes "not granted",
  # which is what this check did at 730bae9 on all four legs while the frames
  # showed no dialog at all.
  state="$(adb shell dumpsys package "$pkg" < /dev/null 2>/dev/null \
    | tr -d '\r' | grep 'android.permission.READ_CONTACTS' || true)"
  case "$state" in
    *granted=true*)
      echo "the IME holds READ_CONTACTS, so its contacts request returns granted and raises no dialog ($pkg)"
      return 0
      ;;
    "")
      echo "the IME does not request READ_CONTACTS, so it has no contacts dialog to raise ($pkg)"
      return 0
      ;;
  esac
  # Declared, and no line reports it granted. That is a read that did not
  # confirm the settlement, which is not the same as a permission that is
  # absent - so it prints every line it read and fails, rather than claiming
  # either state.
  echo "capture-create-flows: the IME declares READ_CONTACTS and no line in dumpsys package reports it granted, so the harness cannot confirm the settlement; this is a read that did not confirm, not a permission that is absent ($pkg). Every READ_CONTACTS line:" >&2
  printf '%s\n' "$state" >&2
  return 1
}

# And asserted, not assumed: if a system window is in the foreground the app's
# controls are not what a dump will return, and every absence after that is a
# statement about the dialog. Prints the window it found and fails the step.
assert_app_in_foreground() {
  local focus pkg
  focus="$(adb shell dumpsys window < /dev/null 2>/dev/null \
    | grep -m1 'mCurrentFocus' || true)"
  pkg="$(printf '%s' "$focus" | sed -n 's/.* mCurrentFocus=.* \([A-Za-z0-9_.]*\)\/[A-Za-z0-9_.]*}.*/\1/p')"
  case "$pkg" in
    ""|*"avuny"*|*"workout"*) echo "the app holds the foreground: $focus"; return 0 ;;
  esac
  echo "capture-create-flows: a window other than the app holds the foreground, so a dump returns that window and not the app's controls: $focus" >&2
  return 1
}

stage_frames() {
  case "$1" in
    exercises)
      echo "exercises-before create-exercise-form create-exercise-filled create-exercise"
      ;;
    create-workout)
      echo "create-workout-form create-workout-exercise create-workout"
      ;;
    log-workout)
      echo "log-session-empty log-session-exercise log-session-typed log-session-logged log-session-save-template log-session-finished"
      ;;
  esac
}

EXPECTED_FRAMES=""
# Both checks below run before the leg's failure accumulator exists, and that
# accumulator is reset to 0 when the stages start. So their results are held
# here and folded in at the reset: the `fail=1` this used to set at startup was
# overwritten a few hundred lines later, and the leg went green with a broken
# instrument - a check whose result is discarded is not a check.
SETUP_FAIL=0
settle_ime_permissions || SETUP_FAIL=1
assert_app_in_foreground || SETUP_FAIL=1

for stage in $STAGES; do
  EXPECTED_FRAMES="$EXPECTED_FRAMES $(stage_frames "$stage")"
done
SETTLE="${CAPTURE_SETTLE_SECONDS:-4}"
# The pauses are knobs, not constants: a device needs two seconds between a dump
# and the next look, and a test that drives this script against a stubbed adb
# needs none. The harness stays testable without a device because the wall clock
# is an input (coordinator ruling 7810853410).
POLL="${CAPTURE_POLL_SECONDS:-2}"
TICK="${CAPTURE_TICK_SECONDS:-1}"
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

# Whether the last dump could read the screen. This is a FILE, not a variable,
# because every caller reads the tree through command substitution - $(dump) -
# and a variable dump() sets dies with that subshell. On the first blind run the
# flag never escaped, so every guard meant to fail fast read 0 and the harness
# walked nine steps, each dumping ten times and each reporting the same control
# missing. One read failure wearing nine names is what cost the leg.
READ_BROKEN_FILE="${TMPDIR:-/tmp}/capture-read-broken-$$"
printf '0' > "$READ_BROKEN_FILE"
read_broken() { [ "$(cat "$READ_BROKEN_FILE" 2>/dev/null || echo 0)" = "1" ]; }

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
  # A one-node tree is not evidence about a screen, and the rule already in this
  # script ("an empty tree is not evidence that a control is missing", #240) was
  # applied to the picker and not to Finish. It belongs to the dump itself, so
  # every caller gets it: a tree under MIN_NODES is thrown away and taken again,
  # and the caller sees the last attempt with the count in the log either way.
  MIN_NODES=3
  attempt=0
  while :; do
    attempt=$((attempt + 1))
    adb shell rm -f /sdcard/window.xml < /dev/null > /dev/null 2>&1 || true
    said="$(adb shell uiautomator dump --compressed /sdcard/window.xml < /dev/null 2>&1 || true)"
    case "$said" in
      *ERROR*|*error*)
        echo "capture-create-flows: uiautomator dump: $(printf '%s' "$said" | tr '\n' ' ')" >&2
        ;;
    esac
    tree="$(adb shell cat /sdcard/window.xml < /dev/null 2>&1 || true)"
    # Count NODES, not lines: a uiautomator dump is one line, so `grep -c`
    # answers 1 for every tree ever returned and the harness calls a readable
    # screen unreadable. That is how the first blind run reported "1 node(s)"
    # on screens the app was drawing normally (#241).
    nodes="$(printf '%s' "$tree" | grep -o '<node' | wc -l | tr -d ' ')"
    if [ "${nodes:-0}" -ge "$MIN_NODES" ]; then
      printf '0' > "$READ_BROKEN_FILE"
      printf '%s' "$tree"
      return 0
    fi
    echo "capture-create-flows: the dump returned ${nodes:-0} node(s), which is not evidence about a screen; re-dumping (attempt $attempt)" >&2
    if [ "$attempt" -ge 2 ]; then
      # Stop here rather than walking nine more steps that will each report a
      # missing control: one read failure wearing nine names is what cost the
      # last hour (#240). The two lines below decide whether it is the app or
      # the harness, and they cost a second.
      printf '1' > "$READ_BROKEN_FILE"
      echo "capture-create-flows: the harness cannot read the screen: ${nodes:-0} node(s) after 3 dumps" >&2
      echo "capture-create-flows: mCurrentFocus, and the enabled accessibility services:" >&2
      adb shell dumpsys window < /dev/null 2>/dev/null | grep -m2 'mCurrentFocus' >&2 || true
      adb shell settings get secure enabled_accessibility_services < /dev/null >&2 2>/dev/null || true
      printf '%s' "$tree"
      return 0
    fi
    # The second consecutive thin tree is the dumper wedged, not the screen: kill
    # it so the next call starts a fresh process instead of inheriting a stuck
    # one. A restarted dumper costs a second; nine steps reporting missing
    # controls cost a leg.
    adb shell pkill -f uiautomator < /dev/null > /dev/null 2>&1 || true
    sleep "$TICK"
  done
}

# Cached bounds: the tree finds the tap, the log proves it (#240).
#
# When every dump comes back root-only the screen is still there - the app logs
# prove it - so the harness remembers where a control last was and taps that,
# with two rules that keep a stale coordinate from becoming a wrong tap: a cached
# centre is used ONLY when the dump is root-only (never when a readable tree says
# the control is absent), and the whole cache is dropped on navigation, because a
# coordinate from the previous screen points at something else on the next one.
declare -A CACHED_BOUNDS=()
cache_bounds() { CACHED_BOUNDS["$1"]="$2"; }
cached_bounds() { printf '%s' "${CACHED_BOUNDS[$1]:-}"; }
clear_bounds_cache() { CACHED_BOUNDS=(); }

# A step that needed more than one attempt is reported, not absorbed: a retry can
# turn a genuine product defect into a pass, so the evidence has to say which
# steps only passed on the second or third try (#240).
RETRIED=""
note_retry() {
  case " $RETRIED " in
    *" $1 "*) ;;
    *) RETRIED="$RETRIED $1" ;;
  esac
  echo "capture-create-flows: '$1' needed $2 attempts" >&2
}

# How many times a line has appeared, so a tap can be judged by a NEW one rather
# than by a line an earlier step left in the buffer.
log_count() { adb logcat -d -s ReactNativeJS:V < /dev/null 2>&1 | grep -cF "$1" || true; }
# The count has to be taken BEFORE the action that logs the line, so the caller
# passes it in. Taken inside, after the tap, the baseline already holds the line
# the tap just produced - the app logs synchronously - so the wait looks for a
# second occurrence that never comes and reports a tap that landed as one that
# landed on nothing. Run 50604649928 did exactly that twice: en light and ar dark
# both logged `session: finished` and both were told they had not (#241).
wait_for_log() {
  local pattern="$1" name="$2" before="$3"
  if [ -z "$before" ]; then
    echo "capture-create-flows: wait_for_log needs the count from before the action; pass it as the third argument" >&2
    return 2
  fi
  for _ in $(seq 1 20); do
    if [ "$(log_count "$pattern")" -gt "${before:-0}" ]; then
      echo "the $name tap landed: the app logged '$pattern'"
      return 0
    fi
    sleep "$TICK"
  done
  echo "capture-create-flows: the $name tap produced no '$pattern' line, so it landed on nothing" >&2
  return 1
}

# uiautomator cannot dump a window while the keyboard is animating in: the
# window is focused (mCurrentFocus named the activity twenty-four times over
# while every dump returned one node) and the read still fails. So after a tap
# that raises the IME, wait until the keyboard reports itself shown before the
# first dump (#240).
# What the IME reports right now, as a fact to print rather than a cause to
# infer. "unknown" when the dumpsys line is missing - a measurement that failed
# is not a measurement that said "down".
keyboard_state() {
  local shown
  shown="$(adb shell dumpsys input_method < /dev/null 2>/dev/null \
    | grep -m1 'mInputShown=' \
    | sed -n 's/.*mInputShown=\(true\|false\).*/\1/p')"
  printf '%s' "${shown:-unknown}"
}
wait_for_ime() {
  for _ in $(seq 1 20); do
    shown="$(adb shell dumpsys input_method < /dev/null 2>/dev/null | grep -m1 'mInputShown=' | sed -n 's/.*mInputShown=\(true\|false\).*/\1/p')"
    if [ "$shown" = "true" ]; then
      echo "the keyboard is shown; dumping"
      return 0
    fi
    sleep 0.5
  done
  echo "capture-create-flows: the keyboard never reported itself shown; dumping anyway" >&2
  return 0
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
  local first second a b
  first="$(dump)"
  sleep "$POLL"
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
# A toggle needs a different retry from a button. `Complete set` toggles: tapping
# it a second time UNCOMPLETES the set the first tap completed. The strip line
# lags the tap, so a retry judged on the line arrives while the app has already
# done the right thing and inverts it - en dark and ar light both read sets=0/1
# at 26fc205 for exactly that reason, with `uncompleteSet` in the log twelve to
# twenty-two seconds after `completeSet`.
#
# So: tap, settle, read. If the state is right, stop - do not retry. If it is
# wrong, the next tap is a second action rather than a repeat, and the settle is
# what makes the read trustworthy.
tap_toggle_until() {
  local name="$1" id="$2" check="$3" attempt
  for attempt in 1 2 3; do
    tap_id "$name" "$id" || true
    sleep "$SETTLE"
    if "$check"; then
      echo "the $name tap took (attempt $attempt)"
      return 0
    fi
    echo "capture-create-flows: the $name tap left the state unmet (attempt $attempt); this control toggles, so the next tap is a second action, not a retry" >&2
  done
  return 1
}
tap_id() {
  local name="$1" id="$2"
  for _ in $(seq 1 10); do
    if read_broken; then
      # Root-only dump: the screen is there (the app is logging) but cannot be
      # read, so tap where the control was and let the caller prove it by the
      # log line the tap should produce.
      b="$(cached_bounds "$id")"
      if [ -n "$b" ]; then
        echo "capture-create-flows: the screen cannot be read; tapping '$id' at its last known bounds [$b] ($name)" >&2
        tap_center "$b"
        return 0
      fi
      echo "capture-create-flows: stopping: the screen cannot be read and '$id' has no cached bounds, so it is unverified rather than missing ($name)" >&2
      return 1
    fi
    tree="$(dump)"
    if b="$(bounds_for_id "$tree" "$id")"; then
      if [ -n "$b" ]; then
        cache_bounds "$id" "$b"
        if visible "$b"; then tap_center "$b"; return 0; fi
        swipe_up
        continue
      fi
    fi
    sleep "$POLL"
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
  echo "capture-create-flows: the tree has $(printf '%s' "${tree:-}" | grep -o '<node' | wc -l | tr -d ' ') nodes" >&2
  printf '%s' "${tree:-}" | grep -o 'resource-id="[^"]*"' | sort -u >&2 || true
  return 1
}
# Controls that sit below the fold: scroll until the testID is there.
tap_id_in_list() {
  local name="$1" id="$2"
  for _ in $(seq 1 8); do
    if read_broken; then
      echo "capture-create-flows: stopping: the screen cannot be read, so '$id' is unverified rather than missing ($name)" >&2
      return 1
    fi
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
  local tree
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
  local name="$1" id="$2" attempt
  for attempt in 1 2 3; do
    tap_id "$name (attempt $attempt)" "$id" || continue
    sleep "$POLL"
    if chip_selected_by_id "$id"; then
      [ "$attempt" -gt 1 ] && note_retry "$name" "$attempt"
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
# A control that renders a moment after the screen settles is not absent. The row
# under an exercise appears when the picker closes, and a single sample lands in
# that gap: in run 50600842490 the pre-check missed 'workout-exercise-0-add-set'
# 2.1s after the frame was shot, and the next dump 2.1s later had it - 59 nodes
# and 59 ids, so the tree was never thin, the control simply was not drawn yet.
#
# The window is wall-clock, not a sample count, because a sample is not a second:
# `id_present` dumps the tree, and on the emulator that dump costs about three
# seconds. The old twenty samples read as "at most twenty seconds" and were
# fifty-nine in practice - measured on the ar dark leg at 3bc15824, job
# 156806834588, where the twenty samples ran from 13:48:58 to 13:49:57.
#
# Generous rather than tuned, and deliberately so. Measured draw times for
# 'workout-exercise-0-add-set' in run 50809062526 were 0.4s (en light), 6.1s (ar
# light), 12.4s (ar dark) and 30.8s (en dark); then 75s was not enough on en light
# at 8d8b27a (job 156847655962), where the control was in the dump four seconds
# after the deadline expired. That is not a distribution a timeout should be tuned
# against - it is a first paint that sometimes takes a minute on a cold emulator.
# So the deadline is three times the window that failed, 180s, and the question
# stops being "what should the number be": every leg prints how long the control
# took to be drawn, pass or fail, and the matrix answers it.
#
# A control that needs more than this still fails: that is a real signal about the
# app, not something a timeout should absorb, and it belongs to whoever owns the
# first paint rather than to the harness.
PRECHECK_DEADLINE="${CAPTURE_PRECHECK_DEADLINE_SECONDS:-180}"
tap_until() {
  local name="$1" id="$2" check="$3" attempt seen
  for attempt in 1 2 3; do
    # On a broken read the tree cannot say whether the control is there, so the
    # pre-check would answer "not on screen" and skip the cached-bounds path in
    # tap_id - which is exactly the failure this harness had on its first blind
    # run. The log check is the judge instead (#240).
    if ! read_broken; then
      # A control that is already gone is the outcome of the tap, not a reason to
      # tap again: Finish removes itself when the session closes, so a retry that
      # cannot find the control it already removed is the harness arguing with its
      # own success.
      seen=1
      wait_start="$(date +%s)"
      while :; do
        if id_present "$id"; then
          seen=0
          waited=$(( $(date +%s) - wait_start ))
          # Every control reports its draw time, on every leg, whether it was
          # quick or slow: one number per control per leg is a distribution, and a
          # distribution is what answers whether this deadline is right.
          echo "the $name control was drawn after ${waited}s (attempt $attempt)"
          break
        fi
        # An unreadable sample is not an absent control either: hand the tap to
        # tap_id, which knows about the bounds cache.
        if read_broken; then seen=2; break; fi
        if [ $(( $(date +%s) - wait_start )) -ge "$PRECHECK_DEADLINE" ]; then
          echo "capture-create-flows: $name was not drawn within ${PRECHECK_DEADLINE}s of the frame that promised it" >&2
          break
        fi
        sleep "$TICK"
      done
      if [ "$seen" = 1 ] && ! id_present "$id"; then
        # The observation is printed before any judgement about the outcome. On
        # the first attempt no tap has been made in this call, so an outcome check
        # here can only wait on a state this path never produced: at 3bc15824 the
        # ar dark leg spent 16s inside set_row_exists waiting for a strip that no
        # tap could have moved, and the control was in the dump taken two seconds
        # after that wait expired.
        echo "capture-create-flows: $name is not on screen after ${PRECHECK_DEADLINE}s" >&2
        # The screen is readable and the id is not in it. Three different fixes
        # hide behind that: the id is absent, it is named differently, or the
        # dumper dropped the node it sits on. Print EVERY resource-id in the
        # tree, not the ones near where the control should be, and the log says
        # which. Run 50597525531 reported "Add set is not on screen" while the
        # frame showed Barbell Squat with Add set directly under it (#241).
        tree="$(dump)"
        # If the control is in this dump, it arrived after the deadline - say how
        # long it took rather than only that it was late. That is the number the
        # next reader needs to decide whether the app or the deadline is wrong.
        if printf '%s' "$tree" | grep -qF "resource-id=\"$id\""; then
          echo "capture-create-flows: $name was drawn after $(( $(date +%s) - wait_start ))s - after the ${PRECHECK_DEADLINE}s deadline expired" >&2
        fi
        echo "capture-create-flows: the tree has $(printf '%s' "$tree" | grep -o '<node' | wc -l | tr -d ' ') node(s) and $(printf '%s' "$tree" | grep -o 'resource-id=' | wc -l | tr -d ' ') of them carry an id; every id in it:" >&2
        printf '%s' "$tree" | grep -o 'resource-id="[^"]*"' | sort -u >&2 || true
        # Only a tap made earlier in this call can explain a control that has
        # gone: Finish removes itself when the session closes, and a retry that
        # cannot find the control it already removed is the harness arguing with
        # its own success.
        if [ "$attempt" -gt 1 ] && "$check"; then
          echo "the $name control is gone and the check passed (attempt $attempt)"
          return 0
        fi
        return 1
      fi
    fi
    tap_id "$name" "$id" || return 1
    sleep 3
    if "$check"; then
      [ "$attempt" -gt 1 ] && note_retry "$name" "$attempt"
      echo "the $name tap took (attempt $attempt)"
      return 0
    fi
    if ! read_broken && ! id_present "$id"; then
      echo "the $name tap took: the control is gone (attempt $attempt)"
      return 0
    fi
    echo "capture-create-flows: $name did not take (attempt $attempt)" >&2
    sleep "$POLL"
  done
  echo "capture-create-flows: $name never took after 3 attempts" >&2
  return 1
}
# The strip's acceptance is two independent artefacts (#240): the app's own line,
# printed where the values are derived from the same summary the strip draws, and
# the PNG of that frame. The tree is used only to find something to tap, because
# a blinking caret in a focused field can break uiautomator - and that must not be
# able to fail a product assertion.
# The row, not the summary. `sets=1/1` is what the app says; this is what the
# database holds. Pulls the app's own workout.db off the device and reads the set
# with sqlite3, printing the row. Fails the leg when the row is missing or its
# values are not the ones typed - a summary that agrees with itself is not
# evidence that anything was stored.
read_back_set_row() {
  # The app reads its own rows back through the repository's read path and logs
  # them - `[workout] store: session=... set=... weight=80 reps=12 completed=yes`
  # and a `rows=N` line - behind STORE_READ_BACK in sqlite-repository.ts, which
  # lands with #266 (`feat/240-product`). This is the acceptance: it is a read of
  # the database through the app's own query, it needs no run-as, and it works on
  # a release build.
  #
  # It replaces a file pull that could not work where it mattered. `run-as` needs
  # a debuggable app, so on the release build the pull failed - and when it failed
  # it printed "the store holds no completed set row" from a file that was never a
  # database. That is a read failure reported as an absence, the sixth instance of
  # this class and the worst place to find one: inside the instrument built to
  # catch it.
  #
  # So this check distinguishes the three states rather than collapsing them:
  # no store line at all is a head that cannot produce the verdict, a line saying
  # `read failed` is a read failure, and only a completed read that does not
  # contain the row is "the row is not there".
  local log store_lines set_line rows_line
  log="$(adb logcat -d -s ReactNativeJS:V < /dev/null 2>&1 || true)"
  store_lines="$(printf '%s\n' "$log" | grep -o '\[workout\] store: .*' || true)"
  if [ -z "$store_lines" ]; then
    echo "capture-create-flows: the app logged no [workout] store line, so this head cannot show the row either way - the in-app read-back lands with #266 (feat/240-product) and this build does not carry it. An unmeasurable head is not a red one, and it is not a green one." >&2
    return 1
  fi
  case "$store_lines" in
    *"store: read failed"*)
      echo "capture-create-flows: the app's own read of the store failed, so this is a read failure and not a missing row:" >&2
      printf '%s\n' "$store_lines" | grep 'store: read failed' | tail -1 >&2
      return 1
      ;;
  esac
  set_line="$(printf '%s\n' "$store_lines" | grep -E 'weight=80 reps=12 completed=yes' | tail -1 || true)"
  rows_line="$(printf '%s\n' "$store_lines" | grep -E 'rows=[0-9]+' | tail -1 || true)"
  if [ -z "$set_line" ]; then
    echo "capture-create-flows: the app read the store and no completed 80x12 set row was in it. What it read:" >&2
    printf '%s\n' "$store_lines" >&2
    return 1
  fi
  case "$rows_line" in
    "") echo "capture-create-flows: the app logged set rows but no rows= count, so the count cannot be read" >&2
        return 1 ;;
    *"rows=1") echo "the app read its own store: $set_line; $rows_line" ;;
    *) echo "capture-create-flows: the app read $rows_line, expected rows=1" >&2
       return 1 ;;
  esac
}

strip_log() {
  adb logcat -d -s ReactNativeJS:V < /dev/null 2>&1 \
    | grep -o '\[workout\] strip: .*' \
    | tail -1
}

# A single sample is not a check. The strip line is written by the app a moment
# after the tap that caused it, so reading once and concluding turns a slow write
# into a failed one - and on this matrix it turned a first tap that took in 74 ms
# into "did not take" and then into a retry that undid it (#271).
#
# So the strip checks poll to their own deadline and print how long they waited.
# A line found late is a fact worth seeing: "found after 22s" is what tells the
# next person this class exists.
STRIP_DEADLINE="${CAPTURE_STRIP_DEADLINE_SECONDS:-15}"
strip_matches() {
  local pattern="$1" start now line
  start="$(date +%s)"
  while :; do
    line="$(strip_log)"
    if printf '%s' "$line" | grep -q "$pattern"; then
      now="$(date +%s)"
      echo "the strip read '$line' after $((now - start))s"
      return 0
    fi
    now="$(date +%s)"
    if [ $((now - start)) -ge "$STRIP_DEADLINE" ]; then
      echo "capture-create-flows: the strip still reads '${line}' after $((now - start))s, expected '$pattern'" >&2
      return 1
    fi
    sleep "$TICK"
  done
}
set_is_completed() { strip_matches 'sets=1/1 volume=960'; }

# Whether this build logs the strip at all. A predicate that greps for a line the
# build never writes cannot tell "the set did not complete" from "the strip is not
# instrumented here", and it said the first while meaning the second: on #266's
# head the harness reported "the keyboard is eating taps" for a strip line that
# could not exist in that build at all, and a reader reasoned from it (#288).
# An absent line is a fact about the build, not about the tap.
strip_is_instrumented() {
  [ "$(adb logcat -d -s ReactNativeJS:V < /dev/null 2>&1 | grep -cF '[workout] strip:' || true)" -gt 0 ]
}
# The first tap after typing is judged on the app's own line, and only after the
# app has had the chance to write and re-render (#290). The wait itself lives in
# strip_matches, which polls to a deadline instead of sampling once (#271), so this
# is the named call site the judgement is made at and not a second loop around it:
# nesting the two would turn one 15-second deadline into twenty of them.
await_set_completed() { set_is_completed; }
# The sentence a failure owes when the strip is not instrumented: it names what
# the harness could not see instead of the nearest known cause.
strip_uninstrumented_note() {
  if ! strip_is_instrumented; then
    echo "capture-create-flows: this build has logged no '[workout] strip:' line at all, so the set cannot be judged here - the strip is not instrumented in this build, and the tap is not the finding" >&2
    return 0
  fi
  return 1
}
# The earliest signal that a set row exists at all is the strip, not the field
# inside it: one set and none completed reads 0/1. When the write path was
# broken this is what showed it (#240: Sets 0/0 at log-session-exercise), and it
# does not depend on the value in any field.
set_row_exists() { strip_matches 'sets=0/1'; }
# Closure, as the screen a person sees: the tab is back to its empty state and
# nothing the session owns is on it. A single testID is not enough - the Start
# button can sit in the tree under the save-as-template prompt - so this asserts
# the empty state and the absence of every session control, which can only be
# true once the session is genuinely gone (#240).
# The finish flow mounts the save-as-template prompt over the workout tab, and a
# modal is its own window: while it is up the tab is not the tree, so
# session_is_closed cannot see the empty state and reports a session that has
# closed as one that has not (run 50604649928, en light). Dismiss it by its own
# control and the assertion has something that cannot be covered to look at.
# Before #241's testIDs are in the app the id is absent and the closure check
# below fails loudly with its named clause - it does not pass on a screen it
# could not read.
dismiss_save_as_template_prompt() {
  # The prompt is state set in an effect after the session, the entitlements and
  # the repository resolve, so it can mount seconds after Finish. Deciding once
  # that it is absent recorded nothing and dismissed nothing at 730bae9: the
  # check said "not in the tree" four seconds after Finish and the frame, shot
  # thirteen seconds after, showed it painted across the hub - which is how an
  # unstyled prompt (#257) ended up in the visual record by accident.
  #
  # So it waits, to a deadline, and says which of the two happened. "Had not
  # appeared within N seconds" is a fact about the window that was watched; it
  # is not the claim that the prompt does not exist.
  local deadline start waited
  deadline="${CAPTURE_PROMPT_DEADLINE_SECONDS:-20}"
  start="$(date +%s)"
  while :; do
    if id_present save-workout-as-template-dismiss; then
      waited=$(( $(date +%s) - start ))
      # The frame is deliberate: this prompt is the one moment the app asks
      # whether to keep the session, and it is in the record on purpose rather
      # than because it arrived too late to be dismissed (#257).
      shoot "log-session-save-template"
      tap_id "Not now (save as template)" save-workout-as-template-dismiss || true
      echo "the save-as-template prompt was up after ${waited}s, is in log-session-save-template, and is dismissed"
      return 0
    fi
    waited=$(( $(date +%s) - start ))
    if [ "$waited" -ge "$deadline" ]; then
      # The frame is still shot, so the coverage claim holds, and the message
      # says what it therefore shows: the hub in the window the prompt did not
      # appear in.
      shoot "log-session-save-template"
      echo "the save-as-template prompt had not appeared within ${deadline}s of Finish, so log-session-save-template shows the hub in that window and nothing was dismissed"
      return 0
    fi
    sleep "$TICK"
  done
}
session_is_closed() {
  local tree start finish addset weight
  # One dump, so every clause is about the same instant: four dumps in a row
  # assert four different screens and cannot say which clause failed. When the
  # save-as-template prompt mounts over the tab, the tab is no longer the tree,
  # so this now names the clause instead of reporting "did not close" (#241).
  tree="$(dump | tr '<' '\n')"
  if printf '%s' "$tree" | grep -qF 'resource-id="workout-start-empty"'; then start=present; else start=absent; fi
  if printf '%s' "$tree" | grep -qF 'resource-id="workout-finish"'; then finish=present; else finish=absent; fi
  if printf '%s' "$tree" | grep -qF 'resource-id="workout-exercise-0-add-set"'; then addset=present; else addset=absent; fi
  if printf '%s' "$tree" | grep -qF 'resource-id="workout-set-0-0-weightKg"'; then weight=present; else weight=absent; fi
  if [ "$start" = present ] && [ "$finish" = absent ] && [ "$addset" = absent ] && [ "$weight" = absent ]; then
    return 0
  fi
  echo "capture-create-flows: the session is not closed: workout-start-empty=$start workout-finish=$finish workout-exercise-0-add-set=$addset workout-set-0-0-weightKg=$weight" >&2
  return 1
}
# Type into the field identified by its testID. Indexing EditTexts was wrong the
# moment a second screen was in the tree - the editor's title is #0 under the
# picker - and a placeholder is copy.
# Type a string one character at a time. "%s" is this script's escape for a
# space, and it is only an escape when the whole string goes to `input text` at
# once: sent character by character it arrives as a percent and an s, which is
# exactly what run 50592166739 typed into the create form ('Probe%sCable%sRow').
# A space is the space key.
type_chars() {
  local escaped="$1" typed=0 ch
  while [ "$typed" -lt "${#escaped}" ]; do
    ch="${escaped:$typed:1}"
    if [ "$ch" = "%" ]; then
      adb shell input keyevent 62 < /dev/null > /dev/null 2>&1 || true
      typed=$((typed + 2))
    else
      adb shell input text "$ch" < /dev/null > /dev/null 2>&1 || true
      typed=$((typed + 1))
    fi
  done
}

type_into_id() {
  local id="$1" text="$2" attempt focus_try
  escaped="${text// /%s}"
  for attempt in 1 2 3; do
    if read_broken; then
      # A root-only dump cannot find the field, but the app can still be typed
      # into at the place the field last was. The read-back below is impossible
      # here, so the commit is proved by the app's own "[workout] set:" line -
      # which the caller waits for (#240).
      b="$(cached_bounds "$id")"
      if [ -z "$b" ]; then
        echo "capture-create-flows: stopping: the screen cannot be read and '$id' has no cached bounds, so it is unverified rather than empty" >&2
        return 1
      fi
      echo "capture-create-flows: the screen cannot be read; typing into '$id' at its last known bounds [$b]" >&2
      tap_center "$b"
      sleep "$TICK"
      wait_for_ime
      for _ in $(seq 1 8); do
        adb shell input keyevent 67 < /dev/null > /dev/null 2>&1 || true
      done
      type_chars "$escaped"
      sleep "$TICK"
      echo "capture-create-flows: typed '$text' into '$id' without reading it back (the screen is unreadable); the log line is the proof" >&2
      return 0
    fi
    tree="$(dump)"
    b="$(bounds_for_id "$tree" "$id")"
    if [ -z "$b" ]; then
      sleep "$POLL"
      continue
    fi
    tap_center "$b"; sleep "$TICK"
    wait_for_ime
    # adb input text goes to whatever holds focus, so the question is not "is
    # something focused" but "is the target the focused node". Run 50558154870
    # typed into custom-exercise-name and read back an empty field while the
    # picker's search field - auto-focused on arrival - took text fine in the
    # same leg. Either the tap was eaten by the blur, focus was still on the
    # field behind this screen, or a focused field dropped the input; naming the
    # field that actually holds focus is what tells those apart.
    focus_try=1
    until id_focused "$id"; do
      if [ "$focus_try" -ge 3 ]; then
        echo "capture-create-flows: '$id' never took focus after 3 taps; the focused node is '$(focused_id)'" >&2
        return 1
      fi
      focus_try=$((focus_try + 1))
      note_retry "focus $id" "$focus_try"
      tap_center "$b"; sleep "$TICK"
      wait_for_ime
    done
    # Clear whatever is there, so a retry types into an empty field rather than
    # appending to a half-typed one. Eight deletes was a guess that held only
    # for short values: a fifteen-character name kept seven characters and the
    # retry appended to them. Ask the field how long it is.
    present="$(text_of "$id")"
    for _ in $(seq 0 $(( ${#present} + 1 ))); do
      adb shell input keyevent 67 < /dev/null > /dev/null 2>&1 || true
    done
    # One character at a time, about the rate a person types: a single
    # `input text` of the whole string delivers every character at once and
    # hides exactly the failure this harness exists to catch - two writes
    # overlapping because nothing serialised them (#240).
    type_chars "$escaped"
    sleep "$TICK"
    adb shell input keyevent 111 < /dev/null > /dev/null 2>&1 || true
    sleep "$POLL"
    # Read it back. `input text` can drop a character against a field that is
    # still settling, and a value nobody checked surfaces three assertions
    # later as a wrong volume - which reads like a broken repository.
    got="$(text_of "$id")"
    if [ "$got" = "$text" ]; then
      [ "$attempt" -gt 1 ] && note_retry "typing $id" "$attempt"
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
  local attempt
  for attempt in 1 2 3; do
    tap_id "Add exercise (attempt $attempt)" template-add-exercise || return 1
    sleep "$POLL"
    if bounds_for_id "$(dump)" picker-close | grep -q .; then
      # "$name" here was tap_seeded_row's, which is unset in this function: under
      # `set -u` the retry killed the leg instead of reporting itself, and only on
      # the second attempt, which is why no head ever showed it.
      [ "$attempt" -gt 1 ] && note_retry "Add exercise" "$attempt"
      echo "the exercise picker is open"
      return 0
    fi
    echo "capture-create-flows: Add exercise did not open the picker (attempt $attempt)" >&2
    sleep "$POLL"
  done
  echo "capture-create-flows: the exercise picker never opened" >&2
  return 1
}
# The one control matched by text, and deliberately: "Barbell Squat" is a seeded
# exercise name, which the catalogue ruling left in English in both locales. A
# marker that is data is not a marker that is copy.
tap_seeded_row() {
  local name="$1"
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
    sleep "$POLL"
    if ! bounds_for_id "$(dump)" picker-close | grep -q .; then
      [ "$attempt" -gt 1 ] && note_retry "picker row tap" "$attempt"
      echo "the picker closed after the row tap"
      return 0
    fi
    echo "capture-create-flows: the row tap did not close the picker (attempt $attempt)" >&2
    # The picker is still open, and two different things look identical from
    # here: the tap missed the row, or the tap landed and the app ignored it.
    # Print what the picker holds, where the row is now, and whether the session
    # gained an exercise - so the next log names the owner instead of leaving it
    # to a guess (#241, run 50597525531: the row tap needed two attempts and the
    # session did end up with Barbell Squat, so the first tap was lost).
    tree="$(dump)"
    row_bounds="$(printf '%s' "$tree" | tr '<' '\n' \
      | grep -F 'text="Barbell Squat"' | head -1 \
      | sed -n 's/.*bounds="\(\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]\)".*/\1/p')"
    echo "capture-create-flows: the picker after the tap: ids=$(printf '%s' "$tree" | grep -o 'resource-id="picker-[^"]*"' | sort -u | tr '\n' ' ')" >&2
    echo "capture-create-flows:   the row 'Barbell Squat' is at ${row_bounds:-<not in the tree>}; texts=$(printf '%s' "$tree" | grep -o 'text="[^"]*"' | head -10 | tr '\n' ' ')" >&2
    echo "capture-create-flows:   the session's exercise ids: $(printf '%s' "$tree" | grep -o 'resource-id="workout-exercise-[^"]*"' | sort -u | tr '\n' ' ')" >&2
    sleep "$POLL"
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
# The focused node, by testID. A field can be on screen with bounds and still not
# be the one receiving keys: adb input text goes to whatever holds focus.
focused_id() {
  dump | tr '<' '\n' \
    | grep 'focused="true"' \
    | head -1 \
    | sed -n 's/.*resource-id="\([^"]*\)".*/\1/p'
}
id_focused() {
  [ "$(focused_id)" = "$1" ]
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
cold_start() {
  clear_bounds_cache
  adb shell am force-stop com.avuny.workout < /dev/null > /dev/null 2>&1 || true
  sleep "$TICK"
  open "$1"
}

fail=$SETUP_FAIL
SHOT_FRAMES="$OUT_DIR/.frames-${LOCALE}-${SCHEME}"
: > "$SHOT_FRAMES"

# Each stage is a function so one can be driven on its own: a harness change
# costs a minute instead of the whole matrix.
stage_exercises() {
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
}

stage_create_workout() {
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
}

stage_log_workout() {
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
        strip_uninstrumented_note || true
        if tap_until "Add set" workout-exercise-0-add-set set_row_exists; then
          sleep "$TICK"
          typed_before="$(log_count "[workout] set: id=")"
          if type_into_id workout-set-0-0-weightKg "80" \
            && type_into_id workout-set-0-0-reps "12"; then
            wait_for_log "[workout] set: id=" "typing the weight" "$typed_before" || fail=1
            shoot "log-session-typed"
            # The keyboard is still up. One tap, no retry, so the leg exercises
            # a person pressing Complete set with the IME open rather than the
            # harness's retry (#240, #267). What the tap did is judged by the
            # app's own line below, not by this comment.
            # The count is taken before the tap so the message can say whether a
            # NEW line appeared, not whether the pattern exists anywhere.
            typed_after="$(log_count '[workout] set: id=')"
            keyboard_at_tap="$(keyboard_state)"
            tap_id "Complete set (first tap, keyboard up)" workout-set-0-0-complete || true
            if ! await_set_completed; then
              if ! strip_uninstrumented_note; then
                # What was observed, and the facts around it. No cause: on all four
                # legs the cause this used to print was wrong, and a wrong cause is
                # what everyone quotes afterwards (#267, #271).
                set_lines_now="$(log_count '[workout] set: id=')"
                # A fresh dump, taken while composing this message - two dumps a
                # second apart are two observations and the wording must not imply
                # one.
                if dump | grep -qF 'resource-id="workout-set-0-0-complete"'; then
                  control_state="present in a fresh dump taken while composing this message"
                else
                  control_state="absent from a fresh dump taken while composing this message"
                fi
                # The app's own failure line, when it is there: the count delta says
                # whether the app logged a write, this says why it did not. Quoted,
                # with no conclusion drawn beyond it (#271).
                app_write_failure="$(adb logcat -d -s ReactNativeJS:V < /dev/null 2>&1 \
                  | grep -F '[workout] write failed' | tail -1 || true)"
                echo "capture-create-flows: the first tap after typing did not complete the set. observed: '[workout] set: id=' count ${typed_after} -> ${set_lines_now} (no new line means the app did not log a write); keyboard mInputShown=${keyboard_at_tap} at the tap; control workout-set-0-0-complete ${control_state}" >&2
                if [ -n "$app_write_failure" ]; then
                  echo "capture-create-flows: the app reported a write failure: ${app_write_failure}" >&2
                else
                  echo "capture-create-flows: the app logged no '[workout] write failed' line" >&2
                fi
              fi
              fail=1
            fi
            complete_ok=0
            if set_is_completed; then complete_ok=1; fi
            if [ "$complete_ok" = 0 ]; then
              if tap_toggle_until "Complete set" workout-set-0-0-complete set_is_completed; then complete_ok=1; fi
            fi
            if [ "$complete_ok" = 1 ]; then
              sleep "$SETTLE"
              shoot "log-session-logged"
              # The interaction rule, asserted from the app's own line: one
              # completed set moves Sets to 1/1 and Volume to 80 x 12. The PNG of
              # this frame is the independent check that the pixels agree with it.
              strip_line="$(strip_log)"
              # The strip is the app's own summary. This is the store: the
              # app's own read of its rows, logged, so "the row is there" is a
              # fact about the database rather than about a string the UI drew
              # (#266). The harness does not pull the file - a release build
              # refuses run-as, and a pull that fails must not read as an absent
              # row.
              read_back_set_row set || fail=1
              echo "capture-create-flows: the strip line reads: $strip_line"
              case "$strip_line" in
                *"sets=1/1 volume=960"*) echo "the strip moved: $strip_line" ;;
                *)
                  echo "capture-create-flows: the strip line reads '$strip_line' after a completed 80x12 set, expected sets=1/1 volume=960" >&2
                  fail=1
                  ;;
              esac
              finished_before="$(log_count "[workout] session: finished")"
              if tap_until "Finish" workout-finish session_is_closed; then
                wait_for_log "[workout] session: finished" "Finish" "$finished_before" || fail=1
                sleep "$SETTLE"
                dismiss_save_as_template_prompt
                sleep "$TICK"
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
}

for stage in $STAGES; do
  case "$stage" in
    exercises) stage_exercises ;;
    create-workout) stage_create_workout ;;
    log-workout) stage_log_workout ;;
    *)
      echo "capture-create-flows: unknown stage '$stage' (exercises, create-workout, log-workout)" >&2
      exit 2
      ;;
  esac
done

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
RETRY_FILE="$OUT_DIR/.retries-${LOCALE}-${SCHEME}"
printf '%s\n' "${RETRIED# }" > "$RETRY_FILE"
if [ -n "${RETRIED# }" ]; then
  echo "capture-create-flows: steps that needed a retry:${RETRIED} (evidence for this leg includes retried steps)" >&2
fi

if [ "$fail" -ne 0 ]; then
  echo "capture-create-flows: a step failed; the frames it did take are in $OUT_DIR" >&2
  exit 1
fi
echo "capture-create-flows: all three paths completed, both rows are in their lists, and the logged set moved the strip"
