import {
  historyAr,
  historyEn,
  upgradePromptAr,
  upgradePromptEn,
  workoutsAr,
  workoutsEn,
  workoutTemplatesAr,
  workoutTemplatesEn,
} from '@avuny/workout-contracts';
import { describe, expect, it } from 'vitest';

import { en } from './catalogue-en';
import {
  exercisesCopy,
  historyCopy,
  templatesCopy,
  workoutCopy,
} from './screen-copy';
import { createTranslator, fallbackKeys, translate } from './translate';

/**
 * The workout / exercises / templates / history adoption (#131): the
 * catalogue copy is the shipped contracts copy carried across
 * unchanged, proved by parity against the contracts locales in both
 * languages rather than by reading the catalogue. Exercises copy was
 * inline English, so its untranslated keys are named as fallbacks.
 */
describe('screen copy from the catalogue (#131)', () => {
  it('workout copy matches the shipped contracts copy in en and ar', () => {
    for (const [locale, shipped] of [
      ['en', workoutsEn],
      ['ar', workoutsAr],
    ] as const) {
      const copy = workoutCopy(createTranslator(locale));
      const { setFieldLabel, defaultTitle, ...workout } = copy.workout;
      expect(workout).toEqual(shipped.workout);
      // The set-field accessibility label is catalogue-only (#131);
      // no Arabic copy supplied yet, so ar renders the English form.
      expect(setFieldLabel('Barbell Squat', 1, 'Weight (kg)')).toBe(
        'Barbell Squat set 1 Weight (kg)',
      );
      // The generated default title is catalogue-only (#131); no
      // Arabic copy supplied yet, so ar renders the English form and
      // the key is named in the fallback test below.
      expect(defaultTitle('2026-12-18')).toBe('Workout 2026-12-18');
      expect(copy.picker).toEqual(shipped.picker);
      const { defaultTitle: barDefaultTitle, ...bar } = copy.bar;
      expect(bar).toEqual(shipped.bar);
      expect(barDefaultTitle('2026-12-18')).toBe('Workout 2026-12-18');
      const { exerciseLimit, ...errors } = copy.errors;
      const { exerciseLimit: shippedLimit, ...shippedErrors } = shipped.errors;
      expect(errors).toEqual(shippedErrors);
      expect(exerciseLimit(5)).toBe(shippedLimit(5));
    }
  });

  it('history copy matches the shipped contracts copy in en and ar', () => {
    for (const [locale, shipped] of [
      ['en', historyEn],
      ['ar', historyAr],
    ] as const) {
      const copy = historyCopy(createTranslator(locale));
      const { setFieldLabel, ...detail } = copy.detail;
      const { weightKg, weightLb, ...list } = copy.list;
      expect({ ...copy, list, detail }).toEqual(shipped);
      // Volume unit labels are the shipped detail labels, so the
      // history list stops printing raw 'kg'/'lb' in Arabic (#131).
      expect(weightKg).toBe(shipped.detail.weightKg);
      expect(weightLb).toBe(shipped.detail.weightLb);
      expect(setFieldLabel('Barbell Squat', 2, 'Reps')).toBe(
        'Barbell Squat set 2 Reps',
      );
    }
  });

  it('template copy matches the shipped contracts copy in en and ar', () => {
    for (const [locale, shipped] of [
      ['en', workoutTemplatesEn],
      ['ar', workoutTemplatesAr],
    ] as const) {
      const copy = templatesCopy(createTranslator(locale));
      const { exerciseCount, setCount, exerciseFallback: listFallback, ...list } =
        copy.list;
      const {
        exerciseCount: shippedExerciseCount,
        setCount: shippedSetCount,
        ...shippedList
      } = shipped.list;
      expect(list).toEqual(shippedList);
      for (const count of [1, 3]) {
        expect(exerciseCount(count)).toBe(shippedExerciseCount(count));
        expect(setCount(count)).toBe(shippedSetCount(count));
        expect(copy.editor.targetSets(count)).toBe(
          shipped.editor.targetSets(count),
        );
      }
      const { restSeconds, targetSets: _targetSets, exerciseFallback, ...editor } =
        copy.editor;
      const {
        restSeconds: shippedRest,
        targetSets: _shippedTargetSets,
        ...shippedEditor
      } = shipped.editor;
      expect(editor).toEqual(shippedEditor);
      expect(restSeconds(90)).toBe(shippedRest(90));
      // The one editor string with no shipped Arabic: the unknown
      // exercise name fallback, named rather than silent.
      expect(exerciseFallback).toBe('Exercise');
      // The list summary threads the same catalogue fallback (#131).
      expect(listFallback).toBe('Exercise');
      const { title, ...updatePrompt } = copy.updatePrompt;
      const { title: shippedTitle, ...shippedPrompt } = shipped.updatePrompt;
      expect(updatePrompt).toEqual(shippedPrompt);
      expect(title('Push')).toBe(shippedTitle('Push'));
      const { defaultTitle: templateDefaultTitle, ...saveAsTemplate } =
        copy.saveAsTemplate;
      expect(saveAsTemplate).toEqual(shipped.saveAsTemplate);
      // Generated default title, English-first with named Arabic
      // fallback (#131).
      expect(templateDefaultTitle).toBe('Workout template');
    }
  });

  it('no workout, history or template key falls back except the named one', () => {
    const fallingBack = fallbackKeys('ar');
    for (const key of Object.keys(en)) {
      if (
        key.startsWith('workout.') ||
        key.startsWith('history.') ||
        key.startsWith('templates.')
      ) {
        // exerciseFallback and templates.defaultTitle have no shipped
        // Arabic; targetMinutes is the pre-existing #156 plural
        // example, not wired to a screen yet, and likewise has no
        // Arabic entry.
        if (
          key === 'templates.editor.exerciseFallback' ||
          key === 'templates.defaultTitle' ||
          key === 'workout.targetMinutes' ||
          key === 'workout.defaultTitle'
        ) {
          expect(fallingBack, key).toContain(key);
        } else {
          expect(fallingBack, key).not.toContain(key);
        }
      }
    }
    expect(translate('ar', 'workout.finish')).toBe('إنهاء التمرين');
    expect(translate('ar', 'history.list.title')).toBe('السجل');
    expect(translate('ar', 'templates.list.quickStart')).toBe('بدء سريع');
    expect(translate('ar', 'templates.exerciseCount', { count: 3 })).toBe(
      '3 تمرين',
    );
    expect(translate('ar', 'templates.setCount', { count: 3 })).toBe(
      '3 مجموعة',
    );
  });

  it('exercises copy keeps the inline English, reusing shipped Arabic only', () => {
    const copy = exercisesCopy(createTranslator('en'));
    const { enumLabels, ...list } = copy.list;
    expect(list).toEqual({
      title: 'Exercises',
      searchPlaceholder: 'Search exercises',
      alphabetical: 'Alphabetical',
      recent: 'Recent',
      allEquipment: 'All equipment',
      allMuscles: 'All muscles',
      loading: 'Loading exercises…',
      empty: 'No exercises match. Try a different search or filter.',
      custom: 'Custom',
      create: 'New custom exercise',
    });
    expect(enumLabels['resistance-band']).toBe('Resistance band');
    expect(enumLabels['weight-reps']).toBe('Weight reps');
    expect(copy.detail.back).toBe('Back to exercises');
    expect(copy.form.title).toBe('New custom exercise');
    expect(copy.loadError).toBe(
      'Exercises could not be loaded from this device.',
    );
    expect(copy.upgrade.title).toBe(
      upgradePromptEn['max-custom-exercises'].title,
    );
    expect(copy.upgrade.body(3)).toBe(
      upgradePromptEn['max-custom-exercises'].body(3),
    );

    const ar = exercisesCopy(createTranslator('ar'));
    // Shipped Arabic for the identical English string elsewhere.
    expect(ar.list.title).toBe('التمارين');
    expect(ar.list.searchPlaceholder).toBe(workoutsAr.picker.searchPlaceholder);
    expect(ar.list.loading).toBe(workoutsAr.picker.loading);
    expect(ar.list.custom).toBe(workoutsAr.picker.custom);
    expect(ar.loadError).toBe(workoutsAr.errors.pickerLoadError);
    expect(ar.upgrade.title).toBe(
      upgradePromptAr['max-custom-exercises'].title,
    );
    expect(ar.upgrade.body(3)).toBe(
      upgradePromptAr['max-custom-exercises'].body(3),
    );
    // Everything else was inline English with no Arabic supplied, so
    // it falls back visibly and is named here, key by key.
    const exercisesFallback = fallbackKeys('ar').filter((key) =>
      key.startsWith('exercises.'),
    );
    // Every enum option label falls back too: no Arabic has shipped
    // for equipment, muscle or exercise-type values.
    expect(
      exercisesFallback.filter((key) => key.startsWith('exercises.enum.')),
    ).toHaveLength(36);
    expect(
      exercisesFallback.filter((key) => !key.startsWith('exercises.enum.')),
    ).toEqual([
      'exercises.alphabetical',
      'exercises.recent',
      'exercises.allEquipment',
      'exercises.allMuscles',
      'exercises.empty',
      'exercises.create',
      'exercises.detail.back',
      'exercises.detail.noImage',
      'exercises.form.namePlaceholder',
      'exercises.equipment',
      'exercises.primaryMuscle',
      'exercises.secondaryMuscles',
      'exercises.type',
      'exercises.save',
      'exercises.cancel',
    ]);
    expect(ar.list.alphabetical).toBe('Alphabetical');
  });
});
