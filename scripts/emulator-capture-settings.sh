#!/usr/bin/env bash
# Emulator settings the capture legs depend on, set and printed.
#
# `disable-animations: true` on the emulator action already sets these three,
# but a value only the action knows cannot be read back from a failed leg's
# log. A leg that dies on a window that will not go idle has then already said
# whether animations were off, which is the first thing to rule out.
#
# The workflow calls this as one command in its single-line script chain: the
# capture workflow test forbids an inline multi-line `script:` block, and that
# rule exists because the block form is where this workflow broke before.
set -uo pipefail

for scale in window_animation_scale transition_animation_scale animator_duration_scale; do
  adb shell settings put global "$scale" 0 < /dev/null > /dev/null 2>&1 || true
done

echo "animation scales: window=$(adb shell settings get global window_animation_scale < /dev/null 2>&1 | tr -d '\r') transition=$(adb shell settings get global transition_animation_scale < /dev/null 2>&1 | tr -d '\r') animator=$(adb shell settings get global animator_duration_scale < /dev/null 2>&1 | tr -d '\r')"
