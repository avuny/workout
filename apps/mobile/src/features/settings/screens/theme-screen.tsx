import { settingsCopy } from '../../../i18n/screen-copy';
import { createTranslator } from '../../../i18n/translate';
import { useLocale } from '../../../i18n';
import { useThemeMode } from '../lib/theme-provider';
import { OptionListView } from '../../../../components/avuny/settings/option-list-view';

/**
 * Theme (#246). Three choices, and the first one is the default: "Use
 * OS setting" is what the app did before this screen existed, so a user
 * who never opens it keeps the behaviour they had.
 *
 * This selects between the two existing palettes; it does not change
 * either of them. A failed write reverts to the stored choice inside
 * the provider (see lib/theme-choice.ts), so the screen cannot show a
 * scheme the app is not painting.
 */
export default function ThemeScreen({
  locale: injectedLocale,
  onBack,
}: {
  locale?: 'en' | 'ar';
  onBack: () => void;
}) {
  const { locale: deviceLocale } = useLocale();
  const locale = injectedLocale ?? deviceLocale;
  const copy = settingsCopy(createTranslator(locale));
  const { mode, setMode } = useThemeMode();

  return (
    <OptionListView
      title={copy.themeTitle}
      backLabel={copy.back}
      options={[
        { id: 'system', label: copy.themeSystem },
        { id: 'dark', label: copy.themeDark },
        { id: 'light', label: copy.themeLight },
      ]}
      selectedId={mode}
      onSelect={(id) => {
        const next =
          id === 'dark' ? 'dark' : id === 'light' ? 'light' : 'system';
        void setMode(next).catch(() => {
          // The provider has already reverted to the stored choice.
        });
      }}
      onBack={onBack}
      testIDPrefix="theme"
      locale={locale}
    />
  );
}
