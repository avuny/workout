import { useRef } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Text } from '../text';
import { useTheme } from '../theme';
import { typeStyle } from '../type-scale';

/**
 * Six-box OTP field (spec §6): 48x56 boxes, radius 12, `--muted` fill, the
 * focused box carrying a 1.5pt `--primary` border, the digit at 24/700.
 *
 * One hidden-ish input per box rather than one field of six characters: the
 * spec draws boxes, a screen reader needs one labelled control, and per-box
 * inputs give backspace and paste somewhere to land. `onComplete` fires once
 * when the last box is filled, which is what a screen wants for auto-submit.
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
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  function setDigit(index: number, digit: string) {
    const next = digits.slice();
    next[index] = digit.replace(/\D/g, '').slice(-1);
    const joined = next.join('');
    onChange(joined);
    if (digit && index < length - 1) refs.current[index + 1]?.focus();
    if (joined.length === length && !joined.includes(' ') && digits.every((_, i) => next[i])) {
      onComplete?.(joined);
    }
  }

  return (
    <View accessibilityRole="none" testID={testID} style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
      {digits.map((digit, index) => (
        <Pressable key={index} onPress={() => refs.current[index]?.focus()}>
          <TextInput
            ref={(node) => {
              refs.current[index] = node;
            }}
            accessibilityLabel={`Digit ${index + 1} of ${length}`}
            keyboardType="number-pad"
            maxLength={1}
            value={digit}
            onChangeText={(text) => setDigit(index, text)}
            onKeyPress={(event) => {
              if (event.nativeEvent.key === 'Backspace' && !digit && index > 0) {
                refs.current[index - 1]?.focus();
              }
            }}
            style={{
              width: 48,
              height: 56,
              borderRadius: theme.radius.md,
              backgroundColor: theme.color.muted,
              borderWidth: digit ? theme.border.hairline : 1.5,
              borderColor: digit ? theme.color.border : theme.color.primary,
              textAlign: 'center',
              color: theme.color.foreground,
              ...typeStyle('statValue'),
            }}
          />
        </Pressable>
      ))}
      <Text style={{ display: 'none' }}>{value}</Text>
    </View>
  );
}
