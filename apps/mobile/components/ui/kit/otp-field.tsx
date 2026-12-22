import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Text } from '../text';
import { useResolvedScheme, useTheme } from '../theme';
import { typeStyle } from '../type-scale';

/**
 * Six-box OTP field (spec §6): 48x56 boxes, radius 12, `--muted` fill, the
 * focused box carrying a 1.5pt `--primary` border, the digit at 24/700.
 * On a narrow screen the boxes shrink to the row's container instead of
 * clipping: six 48pt boxes plus five 8pt gaps are 328pt, wider than a
 * 320pt phone before its padding, so the first box ran off the edge
 * (issue 142). Height, gap and digit stay; only the width gives.
 *
 * One input per box rather than one field of six characters: the spec draws
 * boxes, a screen reader needs one labelled control per box, and per-box
 * inputs give backspace and paste somewhere to land.
 *
 * Paste is the normal path on this screen, not an edge case: a code arrives in
 * a message and the whole thing is pasted at once, so an input that keeps only
 * its first digit loses the code. `maxLength` is therefore the field length
 * rather than 1, and a multi-digit change is spread rightwards from the box
 * that received it. `onComplete` fires once, when the last empty box fills.
 */
export function OtpField({
  value,
  digitLabel,
  onChange,
  onComplete,
  length = 6,
  testID,
}: {
  value: string;
  digitLabel: (digit: number, total: number) => string;
  onChange: (next: string) => void;
  onComplete?: (code: string) => void;
  length?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const scheme = useResolvedScheme();
  const refs = useRef<Array<TextInput | null>>([]);
  const [focused, setFocused] = useState<number | null>(null);
  const [rowWidth, setRowWidth] = useState<number | null>(null);
  const boxWidth =
    rowWidth === null ? 48 : Math.max(32, Math.min(48, Math.floor((rowWidth - 8 * (length - 1)) / length)));
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  function commit(next: string[]) {
    const joined = next.join('');
    onChange(joined);
    if (next.every((digit) => digit !== '')) onComplete?.(joined);
  }

  function handleInput(index: number, text: string) {
    const typed = text.replace(/\D/g, '');
    const next = digits.slice();
    if (typed.length === 0) {
      next[index] = '';
      commit(next);
      return;
    }
    if (typed.length === 1) {
      next[index] = typed;
      commit(next);
      if (index < length - 1) refs.current[index + 1]?.focus();
      return;
    }
    const spread = typed.slice(0, length - index).split('');
    spread.forEach((digit, offset) => {
      next[index + offset] = digit;
    });
    commit(next);
    refs.current[Math.min(index + spread.length, length - 1)]?.focus();
  }

  return (
    <View
      accessibilityRole="none"
      testID={testID}
      onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
      // #250: shell on the class layer — flex-row, gap-2 the 8pt gap,
      // justify-center, self-stretch; the values the style object carried.
      className="flex-row justify-center gap-2 self-stretch"
    >
      {digits.map((digit, index) => (
        // No pressable ancestor (issue 140). Measured on the empty Verify
        // captures: box one, the box the platform focuses on arrival, paints
        // a translucent grey rectangle over fill and border together
        // (#DFE0DB light, #3E4139 dark). Ruled out with measurements at each
        // head: wrapper fill, transparent input/underline, autofill
        // exclusion, a one-point input, and a non-focusable pressable
        // wrapper (48d7c841: centre unchanged, grey merely clipped to the
        // radius). The input fills the box, so tap-to-focus is the input's
        // own and no pressable is needed; this plain wrapper only clips.
        <View key={index} className="overflow-hidden rounded-md">
          <TextInput
            ref={(node) => {
              refs.current[index] = node;
            }}
            accessibilityLabel={digitLabel(index + 1, length)}
            // Arrival focus is box one in both directions (issue 168).
            // Without this the platform focuses the leftmost box, which in
            // RTL is box six: the Arabic empty frame showed the green ring
            // there before anything was typed, and the capture takes the
            // empty frame before any tap, so that was arrival focus.
            autoFocus={index === 0}
            keyboardType="number-pad"
            // As TextField: the keyboard follows the resolved scheme where
            // the platform lets the app say so (issue 175).
            keyboardAppearance={scheme}
            maxLength={length}
            value={digit}
            // A one-time code is not something to remember or to fill from a
            // stored profile: the digits expire in ten minutes and the field is
            // the whole of what the screen asks for. Android offers to do both
            // by default, and its suggestion bar sits over the keyboard on this
            // screen, so the field is taken out of autofill (issue 140).
            importantForAutofill="no"
            autoComplete="off"
            onFocus={() => setFocused(index)}
            onBlur={() => setFocused((current) => (current === index ? null : current))}
            onChangeText={(text) => handleInput(index, text)}
            onKeyPress={(event) => {
              if (event.nativeEvent.key === 'Backspace' && !digit && index > 0) {
                refs.current[index - 1]?.focus();
              }
            }}
            // #250: h-14 the 56pt height, rounded-md radius.md 12, bg-muted,
            // border-primary focused / border-border at rest, text-center.
            // Width stays a style object (it shrinks to the measured row),
            // as do the 1.5pt focused border width (no class carries it;
            // `border` is the 1pt hairline) and the digit type/colour.
            className={`h-14 rounded-md bg-muted text-center ${
              focused === index ? 'border-primary' : 'border-border'
            }`}
            style={{
              width: boxWidth,
              borderWidth: focused === index ? 1.5 : theme.border.hairline,
              color: theme.color.foreground,
              ...typeStyle('otpDigit'),
            }}
          />
        </View>
      ))}
      <Text style={{ display: 'none' }}>{value}</Text>
    </View>
  );
}
