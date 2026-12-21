#!/usr/bin/env bash
# One stage of the capture harness, on its own (#278 Lane F).
#
# The full matrix photographs every screen in both locales and schemes on two
# devices. That is the final evidence stage and it stays. This is the cheap
# verdict in front of it: install the APK, take the guest path, drive ONE
# stage of scripts/capture-create-flows.sh, and report that stage and nothing
# else. A green smoke run is not coverage and must never read as coverage,
# so every line this script prints about its own result says so.
#
# Usage: capture-smoke.sh <stage>
# Stages: exercises, create-workout, log-workout, settings. The selector is
# the harness's own STAGES environment variable; this script passes exactly
# one value through. `settings` joins the list when its stage lands (#271);
# until the harness on this ref carries a stage, asking for it fails here,
# before any device work, rather than running a different stage and
# reporting the one that was asked for.
set -uo pipefail

STAGE="${1:?usage: capture-smoke.sh <exercises|create-workout|log-workout|settings>}"
LOCALE=en
SCHEME=light
OUT_DIR="${OUT_DIR:-captures}"
SETTLE="${CAPTURE_SETTLE_SECONDS:-4}"
POLL="${CAPTURE_POLL_SECONDS:-2}"
PACKAGE="${CAPTURE_PACKAGE:-com.avuny.workout}"
HARNESS="$(dirname "$0")/capture-create-flows.sh"

case "$STAGE" in
  exercises|create-workout|log-workout|settings) ;;
  *)
    echo "capture-smoke: unknown stage '$STAGE' (exercises, create-workout, log-workout, settings)" >&2
    exit 2
    ;;
esac

# The selector lives in the harness, and a ref whose harness does not carry
# it yet would ignore STAGES and run every path while this script reported
# one stage. That is a verdict nobody ran, so refuse before touching the
# device. On dev the selector arrives with the #241 stack; `settings`
# arrives with #271.
if ! grep -q 'STAGES=' "$HARNESS"; then
  echo "capture-smoke: $HARNESS on this ref has no STAGES selector, so one stage cannot be run on its own yet (the selector lands with the #241 stack). Refusing to run every path and report one stage." >&2
  exit 1
fi
if ! grep -q "$STAGE" "$HARNESS"; then
  echo "capture-smoke: stage '$STAGE' is not in $HARNESS on this ref yet. Refusing to substitute another stage." >&2
  exit 1
fi

APK="${APK_PATH:-}"
if [ -z "$APK" ]; then
  APK="$(ls apk/*.apk 2>/dev/null | head -1 || true)"
fi
if [ -z "$APK" ] || [ ! -f "$APK" ]; then
  echo "capture-smoke: no APK to install: set APK_PATH or put one in apk/*.apk" >&2
  exit 1
fi

# Same boot discipline as capture-screens.sh: a leg either gets a booted
# device or fails here naming the boot, never in the middle of a stage.
adb start-server > /dev/null 2>&1 || true
if ! timeout 180 adb wait-for-device; then
  echo "capture-smoke: adb never saw a device (adb wait-for-device timed out after 180s)" >&2
  exit 1
fi
booted=0
for _ in $(seq 1 90); do
  if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then
    booted=1
    break
  fi
  sleep "$POLL"
done
if [ "$booted" -ne 1 ]; then
  echo "capture-smoke: sys.boot_completed never became 1 within 180s" >&2
  exit 1
fi
echo "capture-smoke: device booted, $(adb shell wm size 2>/dev/null | tr -d '\r')"

mkdir -p "$OUT_DIR"

if ! install_out="$(adb install -r "$APK" 2>&1)"; then
  echo "capture-smoke: adb install failed:" >&2
  echo "$install_out" >&2
  exit 1
fi
echo "capture-smoke: installed $APK"

adb shell cmd uimode night no > /dev/null 2>&1 || true
if ! start_out="$(adb shell am start -W -a android.intent.action.VIEW -d "workout://sign-in" < /dev/null 2>&1)"; then
  echo "capture-smoke: am start failed for the sign-in deep link:" >&2
  echo "$start_out" >&2
  exit 1
fi
sleep "$SETTLE"

# The guest path is the harness's own script, reused rather than copied, so
# the way into the tabs cannot drift between the matrix and the smoke run.
# Its frames ride along in the artifact; they are not the smoke verdict.
if ! bash "$(dirname "$0")/capture-signed-in.sh" "$LOCALE" "$SCHEME"; then
  echo "capture-smoke: the guest path failed, so stage '$STAGE' never ran (smoke, one stage: no verdict)" >&2
  exit 1
fi

echo "capture-smoke: running stage '$STAGE' (smoke, one stage, $LOCALE/$SCHEME - not the full matrix)"
STAGES="$STAGE" bash "$HARNESS" "$LOCALE" "$SCHEME"
status=$?

# The harness writes what it shot beside the frames; quote it rather than
# re-deriving the promise here.
frames_file="$OUT_DIR/.frames-${LOCALE}-${SCHEME}"
if [ -f "$frames_file" ]; then
  echo "capture-smoke: stage '$STAGE' shot: $(tr '\n' ' ' < "$frames_file")"
fi
if [ "$status" -eq 0 ]; then
  echo "capture-smoke: PASS stage '$STAGE' (smoke, one stage - not the full matrix, not coverage)"
else
  echo "capture-smoke: FAIL stage '$STAGE' (exit $status, smoke, one stage - not the full matrix)" >&2
fi
exit "$status"
