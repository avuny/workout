import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { FormField } from './form';
import { Text } from './text';
import { useTheme } from './theme';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

/**
 * Select field (#65 slice 2). A pressable field that opens a sheet of
 * options, which is how the books app does it and what a native picker
 * cannot give us in two languages with RTL. Presentational only: it
 * reports the chosen value and nothing else. Copy is required, never
 * defaulted (#131): the container passes already-translated strings
 * (the extracted defaults live in the catalogue as `common.*`).
 */
export function FormSelect<T extends string = string>({
  label,
  value,
  options,
  onChange,
  error = null,
  placeholder,
  closeLabel,
}: {
  label: string;
  value: T | null;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  error?: string | null;
  placeholder: string;
  /** Accessible label for the backdrop that dismisses the sheet. */
  closeLabel: string;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <FormField label={label} error={error}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected?.label ?? placeholder }}
        onPress={() => setOpen(true)}
        style={{
          minHeight: 44,
          justifyContent: 'center',
          paddingHorizontal: theme.spacing.md,
          borderRadius: theme.radius.md,
          borderWidth: theme.border.hairline,
          borderColor: error ? theme.color.destructive : theme.color.border,
          backgroundColor: theme.color.card,
        }}
      >
        <Text tone={selected ? 'default' : 'muted'}>{selected?.label ?? placeholder}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          accessibilityLabel={closeLabel}
          onPress={() => setOpen(false)}
          style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: theme.color.overlay }}
        >
          <View
            style={{
              backgroundColor: theme.color.background,
              borderTopStartRadius: theme.radius.lg,
              borderTopEndRadius: theme.radius.lg,
              padding: theme.spacing.lg,
              gap: theme.spacing.xs,
            }}
          >
            {options.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected: option.value === value }}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: theme.spacing.sm }}
              >
                <Text tone={option.value === value ? 'primary' : 'default'}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </FormField>
  );
}
