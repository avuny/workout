import { useLocale } from '../../../i18n';
import { settingsCopy } from '../../../i18n/screen-copy';
import { createTranslator } from '../../../i18n/translate';
import { OptionListView } from '../../../../components/avuny/settings/option-list-view';

/**
 * Language (#246). This row is the whole point of the screen: the app
 * ships an Arabic catalogue, an RTL-aware direction layer and a
 * persisted locale store, and until now nothing in the UI could reach
 * `setLocale`. Tapping a language here changes the app's language
 * immediately, because the provider repaints on the optimistic choice
 * and reverts if the write fails.
 *
 * The two labels are endonyms, which is what a language list should
 * show: someone looking for Arabic looks for العربية, not for the word
 * "Arabic" in a language they may not read.
 */
export default function LanguageScreen({
  locale: injectedLocale,
  onBack,
}: {
  locale?: 'en' | 'ar';
  onBack: () => void;
}) {
  const { locale: deviceLocale, setLocale } = useLocale();
  const locale = injectedLocale ?? deviceLocale;
  const copy = settingsCopy(createTranslator(locale));

  return (
    <OptionListView
      title={copy.languageTitle}
      backLabel={copy.back}
      options={[
        { id: 'en', label: 'English' },
        { id: 'ar', label: 'العربية' },
      ]}
      selectedId={locale}
      onSelect={(id) => {
        void setLocale(id === 'ar' ? 'ar' : 'en').catch(() => {
          // The provider reverts the choice on a failed write; there is
          // nothing else for this screen to do, and it must not claim a
          // language the app is not showing.
        });
      }}
      onBack={onBack}
      testIDPrefix="language"
      locale={locale}
    />
  );
}
