import { z } from 'zod';

/** P1-S1-T1 email/password registration contract, shared by mobile and server. */
export const registerRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ message: 'Enter a valid email address.' })),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be at most 128 characters.'),
});
export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export const registerResponseSchema = z.object({
  user: z.object({
    id: z.uuid(),
    email: z.email(),
    emailVerified: z.boolean(),
  }),
  verificationEmailSent: z.boolean(),
  /** Unverified accounts can still use the app locally (offline-first). */
  canUseAppLocally: z.literal(true),
});
export type RegisterResponse = z.infer<typeof registerResponseSchema>;

export const authErrorCodeSchema = z.enum([
  'VALIDATION',
  'EMAIL_ALREADY_REGISTERED',
]);
export type AuthErrorCode = z.infer<typeof authErrorCodeSchema>;

/** Localised, user-facing auth errors. Single source: contracts. */
export const authErrorMessages: Record<AuthErrorCode, { en: string; ar: string }> = {
  VALIDATION: {
    en: 'Check the email and password and try again.',
    ar: 'تحقق من البريد الإلكتروني وكلمة المرور وحاول مرة أخرى.',
  },
  EMAIL_ALREADY_REGISTERED: {
    en: 'An account with this email already exists. Try signing in instead.',
    ar: 'يوجد حساب بهذا البريد الإلكتروني بالفعل. جرّب تسجيل الدخول بدلاً من ذلك.',
  },
};
