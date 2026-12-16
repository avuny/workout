#!/usr/bin/env bash
# One bounded retry for a capture leg.
#
# This exists because the emulator action runs its `script` input line by line
# through `sh -c`, so a multi-line `for` loop in the workflow arrives as
# "for attempt in 1 2; do" on its own and dies with a shell syntax error before
# the capture script is ever called. The boot wait now happens inside
# capture-screens.sh, so a retry here is the second chance for a leg that got a
# device too late, not a cover for a leg that never worked.
set -uo pipefail

locale=${1:?locale}
scheme=${2:?scheme}
size=${3:-}

for attempt in 1 2; do
  if [ -n "$size" ]; then
    bash scripts/capture-screens.sh "$locale" "$scheme" "$size" && exit 0
  else
    bash scripts/capture-screens.sh "$locale" "$scheme" && exit 0
  fi
  echo "capture attempt $attempt failed for $locale/$scheme${size:+/$size}; retrying once" >&2
  sleep 20
done

echo "capture failed twice for $locale/$scheme${size:+/$size}: the leg produced no usable images" >&2
exit 1
