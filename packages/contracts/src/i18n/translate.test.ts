import { describe, expect, it } from 'vitest';

import { en } from './locales/en';
import { createTranslator, fallbackKeys, translate } from './translate';

/**
 * The catalogue mechanism (#131): typed keys, English fallback made visible,
 * plural categories shaped for Arabic, and interpolation that fails loudly.
 * No Arabic copy is asserted beyond the strings that already shipped.
 */
describe('string catalogue (#131)', () => {
  it('resolves an English key through the translation function', () => {
    const t = createTranslator('en');
    expect(t('auth.signIn.welcomeBack')).toBe('Welcome Back');
    expect(t('onboarding.skip')).toBe('Skip');
  });

  it('falls back to English when a key has no Arabic entry, visibly', () => {
    // The fallback is the point of this test: an Arabic user reads the
    // English string in the mirrored layout until a translator supplies
    // the Arabic entry, and the gap is a named number, not a silence.
    expect(translate('ar', 'auth.signIn.welcomeBack')).toBe('Welcome Back');
    const fallingBack = fallbackKeys('ar');
    expect(fallingBack).toContain('auth.signIn.welcomeBack');
    expect(fallingBack.length).toBeGreaterThan(0);
    expect(fallingBack.length).toBeLessThan(Object.keys(en).length);
  });

  it('uses the Arabic entry where one already shipped, without fallback', () => {
    expect(translate('ar', 'tabs.workout')).toBe('التمرين');
    expect(translate('ar', 'common.loading')).toBe('جارٍ التحميل…');
    expect(fallbackKeys('ar')).not.toContain('tabs.workout');
    expect(fallbackKeys('en')).toEqual([]);
  });

  it('selects English plural categories by count', () => {
    expect(translate('en', 'templates.exerciseCount', { count: 1 })).toBe(
      '1 exercise',
    );
    expect(translate('en', 'templates.exerciseCount', { count: 3 })).toBe(
      '3 exercises',
    );
    expect(translate('en', 'templates.setCount', { count: 1 })).toBe('1 set');
    expect(translate('en', 'templates.setCount', { count: 45 })).toBe(
      '45 sets',
    );
  });

  it('keeps the shipped Arabic count form for every Arabic plural category', () => {
    // Arabic plural rules select zero/one/two/few/many/other; the one form
    // that already shipped is the `other` entry, so every category resolves
    // to it until a translator supplies the rest. The shape does not change
    // when those forms land.
    for (const count of [0, 1, 2, 3, 11, 100]) {
      expect(translate('ar', 'templates.exerciseCount', { count })).toBe(
        `${count} تمرين`,
      );
    }
  });

  it('interpolates named placeholders', () => {
    expect(translate('en', 'onboarding.stepOf', { step: 2, total: 3 })).toBe(
      'Step 2 of 3',
    );
    expect(
      translate('en', 'auth.verify.codeSentTo', { email: 'a@example.com' }),
    ).toBe('We sent a 6-digit verification code to a@example.com');
  });

  it('throws naming the key when a placeholder param is missing', () => {
    expect(() =>
      // @ts-expect-error - the typed params require step and total
      translate('en', 'onboarding.stepOf', { step: 2 }),
    ).toThrow('onboarding.stepOf');
  });

  it('makes a missing key a compile error, not a runtime fallback', () => {
    // @ts-expect-error - this key is not in the English catalogue
    expect(() => translate('en', 'auth.signIn.noSuchKey')).toThrow();
  });
});
