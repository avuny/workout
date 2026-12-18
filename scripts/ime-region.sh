# Record where the keyboard sits in a frame just taken, beside the frame as
# `<frame>.png.ime.json` (issue 175). Sourced by capture-screens.sh and
# capture-signed-in.sh so every uploaded frame carries its sidecar.
#
# Verify Email auto-focuses box one and the filled forms are typed into, so
# those frames carry the emulator keyboard: a bright neutral surface in both
# schemes that is not the app's, measured at rows 1499-2303 of the tall frame
# and 431-800 of the small one on run 50315602262. ESC was sent before those
# captures in the first version of this fix and that run photographed the
# keyboard still up, so dismissal is not assumed here - the IME region is
# read from `dumpsys window` at capture time and the gate scans the app
# surface above it, naming the region it scanned. No visible IME records
# `imeTop: null`, and the gate then scans the full frame; a keyboard this
# parser fails to see makes the gate red on the keyboard band, never
# silently green.
#
# Two runs of nulls taught the shape the hard way. Run 50327952003: every
# sidecar arrived recording null because the parser anchored on an
# unindented `Window #` header and `mViewVisibility`. Run 50342463801 at
# 5a239d6: sidecars still all null, and the capture log's diagnostic grep
# matched only the `Window #6 Window{... u0 InputMethod}:` header - no
# `ty=INPUT_METHOD`, no `type=ime` line in the `windows` dump at all. So
# this parser does not depend on any one line: it reads the `type=ime`
# insets source from both the `windows` and `displays` dumps (bracket and
# `Rect(l, t - r, b)` forms), and inside the InputMethod window section it
# accepts `visible=` / `content=` / `frame=` / `mFrame=` rects in either
# form plus the given-insets offset, rejecting the section only when it is
# explicitly hidden (`isVisible=false`, `mViewVisibility=0x4|0x8`,
# `isOnScreen=false`). On a miss it prints the whole InputMethod section,
# so the next shape change is diagnosable from the job log instead of
# guessed at for a third round.
record_ime_region() {
  local frame="$1"
  local dump top
  dump="$({ adb shell dumpsys window windows < /dev/null 2>/dev/null; adb shell dumpsys window displays < /dev/null 2>/dev/null; } | tr -d '\r' || true)"
  top="$(printf '%s\n' "$dump" | awk '
    function num(text, n,    parts) {
      gsub(/[^0-9]+/, " ", text)
      split(text, parts, /[ ]+/)
      # A leading non-digit leaves parts[1] empty, so the rect numbers
      # (left, top, right, bottom) start at parts[2].
      return parts[n + 1]
    }
    function consider(cand, bottom) {
      if (cand > 0 && bottom > cand && (best == "" || cand < best)) best = cand
    }
    function flush() {
      if (in_ime && !hidden) {
        consider(vis_top, vis_bottom)
        consider(frame_top, frame_bottom)
        if (given_top > 0) consider(frame_top + given_top, frame_bottom)
      }
      in_ime = 0; hidden = 0; vis_top = 0; vis_bottom = 0
      frame_top = 0; frame_bottom = 0; given_top = 0
    }
    /^[[:space:]]*Window #[0-9]+ / {
      flush()
      if ($0 ~ /[Ii]nput[Mm]ethod|inputmethod/) in_ime = 1
      next
    }
    /type=ime[[:space:]]/ && /visible=true/ {
      if (match($0, /frame=(Rect\([^)]*\)|\[[0-9]+,[[:space:]]*[0-9]+\]\[[0-9]+,[[:space:]]*[0-9]+\])/)) {
        text = substr($0, RSTART, RLENGTH)
        if (num(text, 2) > 0 && num(text, 4) > num(text, 2)) {
          if (insets == "" || num(text, 2) < insets) insets = num(text, 2)
        }
      }
    }
    /ty=INPUT_METHOD/ { in_ime = 1 }
    in_ime && (/isVisible=false/ || /isOnScreen=false/ || /mViewVisibility=0x[48]/) { hidden = 1 }
    in_ime && match($0, /(visible|content)=(Rect\([^)]*\)|\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\])/) {
      text = substr($0, RSTART, RLENGTH)
      if (vis_top == 0 || num(text, 2) < vis_top) {
        vis_top = num(text, 2); vis_bottom = num(text, 4)
      }
    }
    in_ime && match($0, /(^|[[:space:]])frame=(Rect\([^)]*\)|\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\])/) {
      text = substr($0, RSTART, RLENGTH)
      frame_top = num(text, 2); frame_bottom = num(text, 4)
    }
    in_ime && match($0, /mFrame=(Rect\([^)]*\)|\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\])/) {
      text = substr($0, RSTART, RLENGTH)
      if (frame_bottom == 0) { frame_top = num(text, 2); frame_bottom = num(text, 4) }
    }
    in_ime && match($0, /mGiven(Visible|Content)Insets=\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]/) {
      text = substr($0, RSTART, RLENGTH)
      if (num(text, 2) > given_top) given_top = num(text, 2)
    }
    END {
      flush()
      if (insets != "") print insets
      else if (best != "") print best
    }
  ' || true)"
  case "$top" in
    ''|*[!0-9]*)
      printf '{"imeTop":null}\n' > "$frame.ime.json"
      echo "capture: no IME measured for $frame, gate scans the full frame; the InputMethod section as dumped:"
      printf '%s\n' "$dump" | awk '
        /^[[:space:]]*Window #[0-9]+ / { show = ($0 ~ /[Ii]nput[Mm]ethod|inputmethod/) ? 40 : 0 }
        show > 0 { print; show-- }
        /type=ime[[:space:]]/ { print }
      ' | head -45 || true
      ;;
    *)
      printf '{"imeTop":%s}\n' "$top" > "$frame.ime.json"
      echo "capture: IME top at row $top for $frame, gate scans the app surface above it"
      ;;
  esac
}
