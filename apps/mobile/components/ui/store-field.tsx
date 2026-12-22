import { useState } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

/**
 * A text field over a value it does not own.
 *
 * A field that renders straight from a store cannot hold a keystroke: the user
 * types, a write starts, and the next render paints the value the store had
 * *before* that write, so the character disappears. On the workout screen that
 * was a weight field reading 0 after 80 was typed, and the same shape clears a
 * search box while its query is in flight (#240).
 *
 * So the field keeps what was typed in its own state and renders that while it
 * is being edited. The store stays the source of truth: the field reconciles
 * from it on blur, and while nothing has been typed it follows the store (a
 * unit switch, a reload, another screen's write). The write-through still
 * happens on every change and is deliberately not awaited - the field does not
 * wait for the store to agree before it shows the character.
 *
 * This is the one place that rule lives. Every text field that writes through
 * to a store should be this component; a field that re-implements it will
 * rediscover the same defect on its first slow write.
 */
export function StoreField({
  value,
  onChangeText,
  onBlur,
  className = 'text-foreground',
  ...rest
}: TextInputProps) {
  // null means "nothing typed here since the last blur": show the store's value.
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (typeof value === 'string' ? value : '');

  return (
    <TextInput
      {...rest}
      className={className}
      value={shown}
      onChangeText={(text) => {
        setDraft(text);
        onChangeText?.(text);
      }}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
    />
  );
}
