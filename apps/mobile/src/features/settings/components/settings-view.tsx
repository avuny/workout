import { Pressable, ScrollView, View } from 'react-native';
import type { SettingsCopy } from '../../../i18n/screen-copy';
import { useTopInsetPadding } from '../../../ui/screen-inset';
import { Text } from '../../../ui/text';
import { typeStyle } from '../../../ui/type-scale';
import { SettingsHeader } from './settings-header';

/**
 * The Settings screen (#246), pure: copy and the current values arrive
 * as props, every action leaves through a callback.
 *
 * **Only rows with something behind them are here.** The owner's
 * reference app draws nineteen rows across five sections; fourteen of
 * those have no screen, no route and in three cases no server surface
 * at all, and a row that opens nothing is worse than an absent one.
 * The gap analysis behind that split is on the coordinator's thread
 * and in the issue.
 *
 * Class layer (#247 rebuild): semantic role classes carry layout and
 * colour; type roles stay `typeStyle` (spec §3). Row chevrons are text
 * glyphs, as on the Profile tab, until 033's icon layer carries a
 * chevron glyph (interface request on #18).
 */
export interface SettingsViewProps {
  copy: SettingsCopy;
  /** Current values, shown as each row's trailing text. */
  languageValue: string;
  unitsValue: string;
  themeValue: string;
  onBack: () => void;
  onOpenLanguage: () => void;
  onOpenUnits: () => void;
  onOpenTheme: () => void;
  onGettingStarted: () => void;
  locale?: 'en' | 'ar';
}

function Row({
  label,
  value,
  onPress,
  testID,
  locale,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  testID: string;
  locale: 'en' | 'ar';
}) {
  const body = (
    <View className="min-h-[52px] flex-row items-center gap-3">
      <Text tone="default" className="flex-1" style={typeStyle('rowTitle')}>
        {label}
      </Text>
      {value ? (
        <Text tone="muted" style={typeStyle('body')}>
          {value}
        </Text>
      ) : null}
      {onPress ? (
        <Text tone="muted" style={typeStyle('body')}>
          {locale === 'ar' ? '‹' : '›'}
        </Text>
      ) : null}
    </View>
  );
  const cardClass = 'rounded-lg border border-border bg-card px-4';
  if (!onPress) {
    return (
      <View className={cardClass} testID={testID}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      testID={testID}
      className={`${cardClass} active:opacity-80`}
    >
      {body}
    </Pressable>
  );
}

export function SettingsView(props: SettingsViewProps) {
  // Pushed outside the tabs, so no scene inset: the header would sit
  // under the status bar (visible in the fa22ffc captures) without this.
  const topPadding = useTopInsetPadding();
  const { copy } = props;
  const locale = props.locale ?? 'en';
  return (
    <ScrollView testID="settings-screen" className="flex-1 bg-background">
      <View className="gap-2 px-6 pb-8" style={topPadding}>
        <SettingsHeader
          title={copy.title}
          backLabel={copy.back}
          onBack={props.onBack}
          locale={locale}
        />
        <Text tone="muted" className="mt-3" style={typeStyle('label')}>
          {copy.preferences}
        </Text>
        <Row
          label={copy.language}
          value={props.languageValue}
          onPress={props.onOpenLanguage}
          testID="settings-language"
          locale={locale}
        />
        <Row
          label={copy.units}
          value={props.unitsValue}
          onPress={props.onOpenUnits}
          testID="settings-units"
          locale={locale}
        />
        <Row
          label={copy.theme}
          value={props.themeValue}
          onPress={props.onOpenTheme}
          testID="settings-theme"
          locale={locale}
        />
        <Row
          label={copy.gettingStarted}
          onPress={props.onGettingStarted}
          testID="settings-getting-started"
          locale={locale}
        />
      </View>
    </ScrollView>
  );
}
