import { describe, expect, it } from 'vitest';

import { en } from './catalogue-en';
import { createTranslator, fallbackKeys, translate } from './translate';

/**
 * The catalogue mechanism (#131): typed keys, English fallback made
 * visible, plural categories shaped for Arabic, interpolation that
 * fails loudly. No Arabic copy is asserted beyond what already shipped.
 */
describe('string catalogue (#131)', () => {
  it('resolves English keys through the translation function', () => {
    const t = createTranslator('en');
    expect(t('onboarding.train.title')).toBe('Train Your Way');
    expect(t('auth.signUp.title')).toBe('Create Your Account');
    expect(t('auth.forgot.emailOrUsernamePlaceholder')).toBe('Enter email or username');
  });

  it('has no empty English entry', () => {
    for (const [key, entry] of Object.entries(en)) {
      const text = typeof entry === 'string' ? entry : entry.other;
      expect(text.length, key).toBeGreaterThan(0);
    }
  });

  it('falls back to English when a key has no Arabic entry, visibly', () => {
    expect(translate('ar', 'onboarding.train.title')).toBe('Train Your Way');
    const fallingBack = fallbackKeys('ar');
    expect(fallingBack).toContain('onboarding.train.title');
    expect(fallingBack.length).toBeGreaterThan(0);
    expect(fallingBack.length).toBeLessThan(Object.keys(en).length);
  });

  it('uses shipped Arabic where it exists, without fallback', () => {
    expect(translate('ar', 'tabs.workout')).toBe('التمرين');
    expect(translate('ar', 'common.loading')).toBe('جارٍ التحميل…');
    expect(fallbackKeys('ar')).not.toContain('tabs.workout');
    expect(fallbackKeys('en')).toEqual([]);
  });

  it('selects plural categories by count, with interpolation', () => {
    expect(translate('en', 'templates.exerciseCount', { count: 1 })).toBe('1 exercise');
    expect(translate('en', 'templates.exerciseCount', { count: 3 })).toBe('3 exercises');
    expect(translate('en', 'workout.targetMinutes', { count: 45 })).toBe('45 min target');
    // No Arabic plural entry shipped in the app catalogue, so Arabic
    // renders the English entry under English plural rules until a
    // translator supplies the Arabic categories.
    expect(translate('ar', 'templates.exerciseCount', { count: 1 })).toBe('1 exercise');
    expect(fallbackKeys('ar')).toContain('templates.exerciseCount');
  });

  it('interpolates named placeholders', () => {
    expect(translate('en', 'onboarding.stepOf', { step: 2, total: 3 })).toBe('Step 2 of 3');
    expect(translate('en', 'onboarding.illustration', { title: 'Train Your Way' })).toBe(
      'Train Your Way illustration',
    );
  });

  it('throws naming the key when a placeholder param is missing', () => {
    expect(() =>
      // @ts-expect-error - typed params require step and total
      translate('en', 'onboarding.stepOf', { step: 2 }),
    ).toThrow('onboarding.stepOf');
  });

  it('makes a missing key a compile error, not a runtime fallback', () => {
    // @ts-expect-error - this key is not in the English catalogue
    expect(() => translate('en', 'onboarding.noSuchKey')).toThrow();
  });
});
