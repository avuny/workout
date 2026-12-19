import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../../i18n';
import { settingsCopy } from '../../../i18n/screen-copy';
import { createTranslator } from '../../../i18n/translate';
import { useThemeMode } from '../../../ui/theme';
import { getLocalWorkoutRepository } from '../../workouts/lib/local-repository';
import type { WorkoutRepository } from '../../workouts/lib/repository';
import type { WeightUnit } from '../../workouts/types';
import { SettingsView } from '../components/settings-view';
import { APP_VERSION } from '../lib/version';

/**
 * Settings container (#246): reads the three preferences the app
 * already honours and hands their current values to the view.
 *
 * The weight unit comes from the workout repository on purpose. That
 * repository is the only writer of `local_settings['weight-unit']`, so
 * the row here and the kg/lb toggle inside a live session are two doors
 * to one preference rather than two preferences that can disagree.
 */
export default function SettingsScreen({
  repository: injectedRepository,
  locale: injectedLocale,
  onBack,
  onOpenLanguage,
  onOpenUnits,
  onOpenTheme,
  onGettingStarted,
}: {
  repository?: WorkoutRepository;
  locale?: 'en' | 'ar';
  onBack: () => void;
  onOpenLanguage: () => void;
  onOpenUnits: () => void;
  onOpenTheme: () => void;
  onGettingStarted: () => void;
}) {
  const { locale: deviceLocale } = useLocale();
  const locale = injectedLocale ?? deviceLocale;
  const copy = settingsCopy(createTranslator(locale));
  const { mode } = useThemeMode();
  const [weightUnit, setWeightUnit] = useState<WeightUnit | null>(null);

  const load = useCallback(async () => {
    try {
      const repository =
        injectedRepository ?? (await getLocalWorkoutRepository());
      setWeightUnit(await repository.getWeightUnit());
    } catch {
      // The row shows no value rather than a wrong one: a failed read
      // must not claim the user's preference is kg.
      setWeightUnit(null);
    }
  }, [injectedRepository]);

  useEffect(() => {
    void load();
  }, [load]);

  const themeValue =
    mode === 'system'
      ? copy.systemValue
      : mode === 'dark'
        ? copy.themeDark
        : copy.themeLight;

  return (
    <SettingsView
      copy={copy}
      languageValue={locale === 'ar' ? 'العربية' : 'English'}
      unitsValue={weightUnit ?? ''}
      themeValue={themeValue}
      version={APP_VERSION}
      onBack={onBack}
      onOpenLanguage={onOpenLanguage}
      onOpenUnits={onOpenUnits}
      onOpenTheme={onOpenTheme}
      onGettingStarted={onGettingStarted}
    />
  );
}
