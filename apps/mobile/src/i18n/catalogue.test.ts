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
    expect(t('auth.forgot.emailOrUsernamePlaceholder')).toBe(
      'Enter email or username',
    );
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
    expect(translate('en', 'templates.exerciseCount', { count: 1 })).toBe(
      '1 exercise',
    );
    expect(translate('en', 'templates.exerciseCount', { count: 3 })).toBe(
      '3 exercises',
    );
    expect(translate('en', 'workout.targetMinutes', { count: 45 })).toBe(
      '45 min target',
    );
    // The Arabic plural entries are the single shipped form from the
    // contracts template copy, carried across as the `other` category
    // until a translator supplies the remaining Arabic categories.
    expect(translate('ar', 'templates.exerciseCount', { count: 1 })).toBe(
      '1 تمرين',
    );
    expect(translate('ar', 'templates.exerciseCount', { count: 3 })).toBe(
      '3 تمرين',
    );
    expect(fallbackKeys('ar')).not.toContain('templates.exerciseCount');
    expect(fallbackKeys('ar')).not.toContain('templates.setCount');
  });

  it('interpolates named placeholders', () => {
    expect(translate('en', 'onboarding.stepOf', { step: 2, total: 3 })).toBe(
      'Step 2 of 3',
    );
    expect(
      translate('en', 'onboarding.illustration', { title: 'Train Your Way' }),
    ).toBe('Train Your Way illustration');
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

  it('carries the adopted auth strings, interpolating provider, email and countdown', () => {
    const t = createTranslator('en');
    expect(t('auth.signUp.providerUnavailable', { provider: 'Google' })).toBe(
      'Google sign-up is not available yet. Use your email and password for now.',
    );
    expect(t('auth.verify.codeSentTo', { email: 'a@b.co' })).toBe(
      'We sent a 6-digit verification code to a@b.co',
    );
    expect(t('auth.verify.resendCountdown', { countdown: '00:30' })).toBe(
      'Resend Code (00:30)',
    );
    // No Arabic copy has been supplied for the adopted auth screen
    // keys, so each is named in the visible fallback rather than
    // silently English. The auth error entries are the exception:
    // their Arabic already shipped in the contracts
    // `authErrorMessages`, carried across unchanged, while the
    // client-only failures (network, malformed response, field
    // validation) still fall back visibly.
    const fallingBack = fallbackKeys('ar');
    const shippedArabicErrors = [
      'auth.errors.validation',
      'auth.errors.emailAlreadyRegistered',
      'auth.errors.usernameAlreadyTaken',
      'auth.errors.invalidCredentials',
      'auth.errors.rateLimited',
      'auth.errors.unauthorized',
      'auth.errors.forbidden',
      'auth.errors.otpInvalid',
      'auth.errors.otpExpired',
      'auth.errors.otpAttemptsExceeded',
      'auth.errors.otpResendTooSoon',
      'auth.errors.otpRateLimited',
      'auth.errors.identityAlreadyLinked',
      'auth.errors.identityNotLinked',
      'auth.errors.unlinkLastMethod',
      'auth.errors.providerNotConfigured',
      'auth.errors.providerTokenInvalid',
      'auth.errors.providerEmailUnverified',
    ];
    for (const key of Object.keys(en).filter((k) => k.startsWith('auth.'))) {
      if (shippedArabicErrors.includes(key)) {
        expect(fallingBack, key).not.toContain(key);
      } else {
        expect(fallingBack, key).toContain(key);
      }
    }
    expect(translate('ar', 'auth.errors.otpRateLimited')).toBe(
      'طلبات كثيرة جدًا. يرجى المحاولة لاحقًا.',
    );
  });

  it('carries the Measure empty state and shell defaults, falling back visibly in ar', () => {
    const t = createTranslator('en');
    expect(t('measure.emptyTitle')).toBe('Nothing measured yet');
    expect(t('measure.emptyBody')).toBe(
      'Body measures land here once the Measure slice is scoped.',
    );
    expect(t('common.errorTitle')).toBe('Something went wrong');
    expect(t('common.retry')).toBe('Try again');
    expect(t('common.choose')).toBe('Choose');
    expect(t('common.close')).toBe('Close');
    // No Arabic copy has been supplied for these keys, so each one is
    // named in the visible fallback rather than silently English.
    const fallingBack = fallbackKeys('ar');
    for (const key of [
      'measure.emptyTitle',
      'measure.emptyBody',
      'common.errorTitle',
      'common.retry',
      'common.choose',
      'common.close',
    ] as const) {
      expect(fallingBack, key).toContain(key);
      expect(translate('ar', key)).toBe(t(key));
    }
  });

  it('carries the shipped Arabic Profile copy, with only the onboarding label falling back', () => {
    expect(translate('ar', 'profile.signOut')).toBe('تسجيل الخروج');
    expect(translate('ar', 'profile.providers.title')).toBe(
      'وسائل تسجيل الدخول',
    );
    const fallingBack = fallbackKeys('ar');
    for (const key of Object.keys(en).filter((k) => k.startsWith('profile.'))) {
      if (key === 'profile.showOnboardingAgain') {
        expect(fallingBack, key).toContain(key);
      } else {
        expect(fallingBack, key).not.toContain(key);
      }
    }
  });

  it('carries the accessibility labels, falling back visibly in ar (#131)', () => {
    const t = createTranslator('en');
    expect(t('common.showPassword')).toBe('Show password');
    expect(t('common.hidePassword')).toBe('Hide password');
    expect(t('common.otpDigit', { digit: 2, total: 6 })).toBe('Digit 2 of 6');
    expect(
      t('common.setFieldLabel', {
        exercise: 'Barbell Squat',
        set: 1,
        field: 'Weight (kg)',
      }),
    ).toBe('Barbell Squat set 1 Weight (kg)');
    // No Arabic copy has been supplied for these labels, so each is
    // named in the visible fallback rather than silently English.
    const fallingBack = fallbackKeys('ar');
    for (const key of [
      'common.showPassword',
      'common.hidePassword',
      'common.otpDigit',
      'common.setFieldLabel',
    ] as const) {
      expect(fallingBack, key).toContain(key);
    }
    expect(translate('ar', 'common.otpDigit', { digit: 2, total: 6 })).toBe(
      'Digit 2 of 6',
    );
  });
});
