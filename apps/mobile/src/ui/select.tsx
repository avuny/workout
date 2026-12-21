import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { FormField } from './form';
import { Text } from './text';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

/**
 * Select field (#65 slice 2). A pressable field that opens a sheet of
 * options, which is how the books app does it and what a native picker
 * cannot give us in two languages with RTL. (#250: class layer —
 * min-h-11 the 44pt target, px-3 spacing.md, px-2 spacing.sm, p-4
 * spacing.lg, gap-1 spacing.xs, rounded-md radius.md, rounded-t-lg
 * the sheet's two top corners at radius.lg, the hairline border in
 * border-destructive/border-border, bg-card/bg-overlay/bg-background
 * the roles the token style objects carried.) Presentational only: it
 * reports the chosen value and nothing else. Copy is required, never
 * defaulted (#131): the container passes already-translated strings
 * (the extracted defaults live in the catalogue as `common.*`).
 *
 * Sheet accessibility (#282): the trigger reports its expanded state,
 * the backdrop is a labelled button rather than an unroled pressable,
 * and the option list scrolls inside a height-capped sheet
 * (max-h-96 on the sheet, max-h-80 on the scroll region) so a long
 * list cannot run off-screen on a small device. The backdrop is a
 * sibling of the sheet, not its parent, so scrolling the options
 * never reads as a backdrop press.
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
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <FormField label={label} error={error}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected?.label ?? placeholder }}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        className={`min-h-11 justify-center rounded-md border bg-card px-3 ${error ? 'border-destructive' : 'border-border'}`}
      >
        <Text tone={selected ? 'default' : 'muted'}>{selected?.label ?? placeholder}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 justify-end bg-overlay">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            onPress={() => setOpen(false)}
            className="absolute inset-0"
          />
          <View className="max-h-96 rounded-t-lg bg-background p-4">
            <ScrollView testID="select-options-scroll" className="max-h-80">
              {options.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: option.value === value }}
                  onPress={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className="min-h-11 justify-center px-2"
                >
                  <Text tone={option.value === value ? 'primary' : 'default'}>{option.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </FormField>
  );
}
