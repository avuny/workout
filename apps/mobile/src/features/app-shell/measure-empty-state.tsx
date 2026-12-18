import { useTranslation } from '../../i18n/use-translation';
import { EmptyState } from './empty-state';

/**
 * Composition only: the Measure tab's empty state (#131). The route
 * mounts this and nothing else; the copy comes from the catalogue.
 * No Arabic entry exists for these keys yet, so ar renders the English
 * fallback visibly (`fallbackKeys` names both keys in tests) until
 * Arabic copy is supplied — none is invented here.
 */
export function MeasureEmptyState() {
  const t = useTranslation();
  return (
    <EmptyState
      copy={{ title: t('measure.emptyTitle'), body: t('measure.emptyBody') }}
    />
  );
}
