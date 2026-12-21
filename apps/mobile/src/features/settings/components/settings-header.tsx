import { Pressable, View } from 'react-native';
import { Text } from '../../../ui/text';
import { typeStyle } from '../../../ui/type-scale';

/**
 * Back chevron plus a title, drawn by the screen itself.
 *
 * The root layout hides the navigator header app-wide (`app/_layout.tsx`,
 * `headerShown: false`), so every pushed screen draws its own. This is
 * that header for the settings stack (#246), and it is the only shared
 * piece of chrome in the feature: three of the four screens are the
 * same list of options under it.
 *
 * Class layer (#247 rebuild): layout and colour are semantic classes;
 * the type roles stay `typeStyle` because the spec scale (§3) is not
 * the five-step class scale. The chevron is a text glyph, as on the
 * Profile tab's onboarding row and the forgot-password back control:
 * `ui/kit/icon.tsx` is 033's layer and carries no chevron glyph yet,
 * so the named-glyph version is an interface request to 033 on #18,
 * not a commit here.
 */
export function SettingsHeader({
  title,
  backLabel,
  onBack,
  locale = 'en',
}: {
  title: string;
  backLabel: string;
  onBack: () => void;
  locale?: 'en' | 'ar';
}) {
  return (
    <View className="flex-row items-center gap-2 pb-4">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        onPress={onBack}
        testID="settings-back"
        className="px-1 py-1"
      >
        <Text tone="default" style={typeStyle('section')}>
          {locale === 'ar' ? '›' : '‹'}
        </Text>
      </Pressable>
      <Text
        tone="default"
        className="flex-1 text-center"
        style={typeStyle('section')}
      >
        {title}
      </Text>
      {/* Balances the chevron so the title centres on the screen. */}
      <View className="w-6" />
    </View>
  );
}
