import { HistoryScreen } from '../../src/features/history';
import { useLocale } from '../../src/i18n';

export default function Screen() {
  const { locale } = useLocale();
  return <HistoryScreen locale={locale} />;
}
