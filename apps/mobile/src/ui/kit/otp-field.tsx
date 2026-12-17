import { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Text } from '../text';
import { useTheme } from '../theme';
import { typeStyle } from '../type-scale';

/**
 * Six-box OTP field (spec §6): 48x56 boxes, radius 12, `--muted` fill, the
 * focused box carrying a 1.5pt `--primary` border, the digit at 24/700.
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
  onChange,
  onComplete,
  length = 6,
  testID,
}: {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (code: string) => void;
  length?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const refs = useRef<Array<TextInput | null>>([]);
  const [focused, setFocused] = useState<number | null>(null);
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
    <View accessibilityRole="none" testID={testID} style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
      {digits.map((digit, index) => (
        <Pressable key={index} onPress={() => refs.current[index]?.focus()}>
          {/*
            The box is this wrapper, not the input. On Android something the
            platform draws lands on the input's own bounds and paints a grey
            rectangle over our fill: `#DFE0DB` where the token is `#F1F2ED`, on
            the one field every user's eye lands on when the screen opens (issue
            140). Two attempts to out-paint it failed and are on the record: a
            transparent input with the fill moved here measured the same grey,
            and so did taking the field out of autofill. The rectangle is
            square-cornered at the input's exact bounds with a darker edge, and
            it is translucent - the fill darkened 7.5% in light and lightened
            12% in dark - so it is a platform highlight drawn over the view, not
            a colour of ours, and no fill underneath can win.

            What it follows is the input's bounds. The input used to be the size
            of the box, which is why the highlight covered the fill and the
            border together; it is one point square now, and the wrapper - which
            the platform does not decorate - carries the fill and the border.
            The highlight still draws; it draws on a pixel nobody can see. Do
            not size this input back up to the box.

            Two things follow from a one-point input, and both are load-bearing.
            It cannot show the digit, so the box paints the digit itself. And it
            must stay in the accessibility tree, so it is not hidden with
            opacity: a view at zero alpha drops out of the tree, which takes the
            field away from a screen reader and from the capture harness that
            types into it - both measured, not assumed.
          */}
          <View
            style={{
              width: 48,
              height: 56,
              borderRadius: theme.radius.md,
              backgroundColor: theme.color.muted,
              borderWidth: focused === index ? 1.5 : theme.border.hairline,
              borderColor: focused === index ? theme.color.primary : theme.color.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* The digit is the box's, because the input is one point wide. */}
            <Text
              testID={`otp-digit-${index + 1}`}
              accessible={false}
              importantForAccessibility="no"
              style={{ color: theme.color.foreground, ...typeStyle('otpDigit') }}
            >
              {digit}
            </Text>
            <TextInput
              ref={(node) => {
                refs.current[index] = node;
              }}
              accessibilityLabel={`Digit ${index + 1} of ${length}`}
              keyboardType="number-pad"
              maxLength={length}
              value={digit}
              // Removes the platform's underline and with it the drawable that
              // was painting the grey. Stated here as well as in the style
              // because the two are separate mechanisms on Android.
              underlineColorAndroid="transparent"
              // And keep Android's autofill away from a one-time code on its own
              // terms: nothing should offer to remember six digits that expire
              // in ten minutes. It did not move the grey - measured at
              // `#DFE0DB` after the change, the same value as before it - so it
              // is not the mechanism, but it belongs on this field anyway.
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
              style={{
                width: 1,
                height: 1,
                backgroundColor: 'transparent',
                textAlign: 'center',
              }}
            />
          </View>
        </Pressable>
      ))}
      <Text style={{ display: 'none' }}>{value}</Text>
    </View>
  );
}
