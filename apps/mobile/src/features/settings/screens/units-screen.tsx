import { useCallback, useEffect, useState } from 'react';
import { settingsCopy } from '../../../i18n/screen-copy';
import { createTranslator } from '../../../i18n/translate';
import { useLocale } from '../../../i18n';
import { getLocalWorkoutRepository } from '../../workouts/lib/local-repository';
import type { WorkoutRepository } from '../../workouts/lib/repository';
import type { WeightUnit } from '../../workouts/types';
import { OptionListView } from '../../../../components/avuny/settings/option-list-view';

/**
 * Units (#246). Only weight exists as a preference today, so only
 * weight is offered: distance has no stored preference (`formatDistance`
 * picks metres or kilometres by magnitude) and body measurements have
 * nothing to apply to, because the Measure screen is an empty state.
 *
 * The write goes through the workout repository, which is the single
 * owner of `local_settings['weight-unit']`. A failed write reverts the
 * selection to what is stored rather than leaving the screen showing a
 * unit the app is not using.
 */
export default function UnitsScreen({
  repository: injectedRepository,
  locale: injectedLocale,
  onBack,
}: {
  repository?: WorkoutRepository;
  locale?: 'en' | 'ar';
  onBack: () => void;
}) {
  const { locale: deviceLocale } = useLocale();
  const locale = injectedLocale ?? deviceLocale;
  const copy = settingsCopy(createTranslator(locale));
  const [unit, setUnit] = useState<WeightUnit | null>(null);
  const [repository, setRepository] = useState<WorkoutRepository | null>(
    injectedRepository ?? null,
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const repo = injectedRepository ?? (await getLocalWorkoutRepository());
        const stored = await repo.getWeightUnit();
        if (cancelled) return;
        setRepository(repo);
        setUnit(stored);
      } catch {
        if (!cancelled) setUnit(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [injectedRepository]);

  const choose = useCallback(
    (id: string) => {
      if (!repository) return;
      const next = id === 'lb' ? 'lb' : 'kg';
      const previous = unit;
      setUnit(next);
      void repository.setWeightUnit(next).catch(() => {
        // Persisted value is the truth: revert to it.
        setUnit(previous);
      });
    },
    [repository, unit],
  );

  return (
    <OptionListView
      title={copy.unitsTitle}
      backLabel={copy.back}
      sectionLabel={copy.unitsWeight}
      options={[
        { id: 'kg', label: 'kg' },
        { id: 'lb', label: 'lb' },
      ]}
      selectedId={unit}
      onSelect={choose}
      onBack={onBack}
      testIDPrefix="units"
      locale={locale}
    />
  );
}
