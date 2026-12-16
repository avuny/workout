import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { FormField } from './form';
import { Text } from './text';
import { useTheme } from './theme';
import { useTranslation } from '../i18n/use-translation';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

/**
 * Select field (#65 slice 2). A pressable field that opens a sheet of
 * options, which is how the books app does it and what a native picker
 * cannot give us in two languages with RTL. Presentational only: it
 * reports the chosen value and nothing else.
 */
export function FormSelect<T extends string = string>({
  label,
  value,
  options,
  onChange,
  error = null,
  placeholder,
}: {
  label: string;
  value: T | null;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  error?: string | null;
  placeholder?: string;
}) {
  const theme = useTheme();
  const t = useTranslation();
  const placeholderText = placeholder ?? t('common.choose');
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <FormField label={label} error={error}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected?.label ?? placeholderText }}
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
        <Text tone={selected ? 'default' : 'muted'}>
          {selected?.label ?? placeholderText}
        </Text>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          accessibilityLabel={t('common.close')}
          onPress={() => setOpen(false)}
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: theme.color.overlay,
          }}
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
                style={{
                  minHeight: 44,
                  justifyContent: 'center',
                  paddingHorizontal: theme.spacing.sm,
                }}
              >
                <Text tone={option.value === value ? 'primary' : 'default'}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </FormField>
  );
}
