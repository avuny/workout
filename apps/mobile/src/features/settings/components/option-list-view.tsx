import { Pressable, ScrollView, View } from 'react-native';
import { useTopInsetPadding } from '../../../ui/screen-inset';
import { Text } from '../../../ui/text';
import { typeStyle } from '../../../ui/type-scale';
import { SettingsHeader } from './settings-header';

/**
 * One screen of options with a check on the selected one (#246). The
 * Language, Units and Theme screens are the same shape, so they share
 * this view rather than three near-identical copies of it.
 *
 * The selected row is marked twice: a check glyph for sight and
 * `accessibilityState.selected` for everything else, which is also
 * what the render tests assert, so a check that stops rendering fails
 * a test instead of only a screen.
 *
 * Class layer (#247 rebuild): semantic role classes carry layout and
 * colour; type roles stay `typeStyle` (spec §3). The check is a text
 * glyph until 033's icon layer carries a checkmark glyph (interface
 * request on #18).
 */
export interface OptionItem {
  id: string;
  label: string;
}

export function OptionListView({
  title,
  backLabel,
  sectionLabel,
  options,
  selectedId,
  onSelect,
  onBack,
  testIDPrefix,
  locale = 'en',
}: {
  title: string;
  backLabel: string;
  sectionLabel?: string;
  options: readonly OptionItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onBack: () => void;
  /** Each option's testID is `<prefix>-<id>`, so tests read structure, not copy. */
  testIDPrefix: string;
  locale?: 'en' | 'ar';
}) {
  // Pushed outside the tabs, so no scene inset: the header would sit
  // under the status bar (visible in the fa22ffc captures) without this.
  const topPadding = useTopInsetPadding();
  return (
    <ScrollView className="flex-1 bg-background">
      <View className="gap-2 px-6 pb-8" style={topPadding}>
        <SettingsHeader
          title={title}
          backLabel={backLabel}
          onBack={onBack}
          locale={locale}
        />
        {sectionLabel ? (
          <Text tone="muted" className="mt-3" style={typeStyle('label')}>
            {sectionLabel}
          </Text>
        ) : null}
        {options.map((option) => {
          const selected = option.id === selectedId;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelect(option.id)}
              testID={`${testIDPrefix}-${option.id}`}
              className="min-h-[52px] flex-row items-center gap-3 rounded-lg border border-border bg-card px-4 active:opacity-80"
            >
              <Text
                tone="default"
                className="flex-1"
                style={typeStyle('rowTitle')}
              >
                {option.label}
              </Text>
              {selected ? (
                <View testID={`${testIDPrefix}-${option.id}-check`}>
                  <Text tone="primary" style={typeStyle('section')}>
                    {'✓'}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
