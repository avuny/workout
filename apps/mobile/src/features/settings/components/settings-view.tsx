import { Pressable, ScrollView, View } from 'react-native';
import type { SettingsCopy } from '../../../i18n/screen-copy';
import { KitIcon } from '../../../ui/kit/icon';
import { Text } from '../../../ui/text';
import { useTheme } from '../../../ui/theme';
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
 */
export interface SettingsViewProps {
  copy: SettingsCopy;
  /** Current values, shown as each row's trailing text. */
  languageValue: string;
  unitsValue: string;
  themeValue: string;
  version: string;
  onBack: () => void;
  onOpenLanguage: () => void;
  onOpenUnits: () => void;
  onOpenTheme: () => void;
  onGettingStarted: () => void;
}

function Row({
  label,
  value,
  onPress,
  testID,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  testID: string;
}) {
  const theme = useTheme();
  const body = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        minHeight: 52,
      }}
    >
      <Text
        style={{
          ...typeStyle('rowTitle'),
          color: theme.color.foreground,
          flex: 1,
        }}
      >
        {label}
      </Text>
      {value ? (
        <Text
          style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}
        >
          {value}
        </Text>
      ) : null}
      {onPress ? (
        <KitIcon
          name="chevron-forward"
          size={18}
          color={theme.color.mutedForeground}
        />
      ) : null}
    </View>
  );
  const card = {
    backgroundColor: theme.color.card,
    borderColor: theme.color.border,
    borderWidth: theme.border.hairline,
    borderRadius: theme.radius.lg,
    paddingHorizontal: theme.spacing.lg,
  } as const;
  if (!onPress) {
    return (
      <View style={card} testID={testID}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({ ...card, opacity: pressed ? 0.8 : 1 })}
    >
      {body}
    </Pressable>
  );
}

export function SettingsView(props: SettingsViewProps) {
  const theme = useTheme();
  const { copy } = props;
  return (
    <ScrollView
      testID="settings-screen"
      style={{ flex: 1, backgroundColor: theme.color.background }}
      contentContainerStyle={{
        paddingHorizontal: theme.spacing.xl,
        paddingTop: theme.spacing.lg,
        paddingBottom: theme.spacing.xxl,
        gap: theme.spacing.sm,
      }}
    >
      <SettingsHeader
        title={copy.title}
        backLabel={copy.back}
        onBack={props.onBack}
      />
      <Text
        style={{
          ...typeStyle('label'),
          color: theme.color.mutedForeground,
          marginTop: theme.spacing.md,
        }}
      >
        {copy.preferences}
      </Text>
      <Row
        label={copy.language}
        value={props.languageValue}
        onPress={props.onOpenLanguage}
        testID="settings-language"
      />
      <Row
        label={copy.units}
        value={props.unitsValue}
        onPress={props.onOpenUnits}
        testID="settings-units"
      />
      <Row
        label={copy.theme}
        value={props.themeValue}
        onPress={props.onOpenTheme}
        testID="settings-theme"
      />
      <Row
        label={copy.gettingStarted}
        onPress={props.onGettingStarted}
        testID="settings-getting-started"
      />
      <Row
        label={copy.about}
        value={copy.version(props.version)}
        testID="settings-about"
      />
    </ScrollView>
  );
}
