import { z } from 'zod';

/** Username: normalised lowercase, 3-30 chars, letters/digits/underscore. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,30}$/, 'Username must be 3-30 letters, numbers or underscores.');

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must be at most 128 characters.');

const userSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  username: usernameSchema,
  emailVerified: z.boolean(),
});
const sessionSchema = z.object({ token: z.string().min(1), expiresAt: z.iso.datetime() });

/** P1-S1-T1 email/password registration contract, shared by mobile and server. */
export const registerRequestSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ message: 'Enter a valid email address.' })),
  username: usernameSchema,
  password: passwordSchema,
});
export type RegisterRequest = z.infer<typeof registerRequestSchema>;

/** OTP challenge for email verification / password reset (adapted from books OTP module). */
export const otpChallengeSchema = z.object({
  challengeId: z.uuid(),
  expiresAt: z.iso.datetime(),
  resendAvailableAt: z.iso.datetime(),
});
export type OtpChallenge = z.infer<typeof otpChallengeSchema>;

export const registerResponseSchema = z.object({
  user: userSchema,
  /** Registration issues a session: unverified accounts land on protected tabs. */
  session: sessionSchema,
  /** False when no email provider is configured; UI must say so honestly. */
  verificationEmailSent: z.boolean(),
  otp: otpChallengeSchema,
  canUseAppLocally: z.literal(true),
});
export type RegisterResponse = z.infer<typeof registerResponseSchema>;

export const signInRequestSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(128),
});
export type SignInRequest = z.infer<typeof signInRequestSchema>;

export const signInResponseSchema = z.object({ user: userSchema, session: sessionSchema });
export type SignInResponse = z.infer<typeof signInResponseSchema>;

/** Silent refresh rotates the session token; same shape as sign-in. */
export const refreshResponseSchema = signInResponseSchema;
export type RefreshResponse = z.infer<typeof refreshResponseSchema>;

export const currentUserResponseSchema = z.object({
  user: userSchema,
  session: z.object({ expiresAt: z.iso.datetime() }),
});
export type CurrentUserResponse = z.infer<typeof currentUserResponseSchema>;

export const otpCodeSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.');

export const verifyEmailOtpRequestSchema = z.object({ challengeId: z.uuid(), code: otpCodeSchema });
export type VerifyEmailOtpRequest = z.infer<typeof verifyEmailOtpRequestSchema>;
export const verifyEmailOtpResponseSchema = z.object({ user: userSchema });
export type VerifyEmailOtpResponse = z.infer<typeof verifyEmailOtpResponseSchema>;

export const resendEmailOtpResponseSchema = z.object({
  verificationEmailSent: z.boolean(),
  otp: otpChallengeSchema,
});
export type ResendEmailOtpResponse = z.infer<typeof resendEmailOtpResponseSchema>;

export const forgotPasswordRequestSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(1).max(254),
});
export const forgotPasswordResponseSchema = z.object({
  otp: otpChallengeSchema.nullable(),
  verificationEmailSent: z.boolean(),
});
export type ForgotPasswordResponse = z.infer<typeof forgotPasswordResponseSchema>;

export const resetPasswordRequestSchema = z.object({
  challengeId: z.uuid(),
  code: otpCodeSchema,
  password: passwordSchema,
});
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;

/**
 * Account linking (#6, P1-S1-T4). One account across providers; linking
 * requires the signed-in account — a provider sign-in whose verified
 * email matches an existing account prompts to link and never silently
 * merges (board default, #18 7726923070). The provider subject is a
 * server-side identifier and is never returned to clients.
 */
export const identityProviderSchema = z.enum(['google', 'facebook', 'apple']);
export type IdentityProvider = z.infer<typeof identityProviderSchema>;

export const linkedIdentitySchema = z.object({
  provider: identityProviderSchema,
  /** Email the provider reported when the identity was linked. */
  email: z.email(),
  linkedAt: z.iso.datetime(),
});
export type LinkedIdentity = z.infer<typeof linkedIdentitySchema>;

/** Sign-in methods on the account: password (if set) plus linked providers. */
export const linkedIdentitiesResponseSchema = z.object({
  identities: z.array(linkedIdentitySchema),
  hasPassword: z.boolean(),
  signInMethodCount: z.number().int().min(0),
});
export type LinkedIdentitiesResponse = z.infer<typeof linkedIdentitiesResponseSchema>;

export const linkIdentityRequestSchema = z.object({
  provider: identityProviderSchema,
  /** Provider-issued token (ID token / access token), verified server-side. */
  providerToken: z.string().min(1).max(8192),
});
export type LinkIdentityRequest = z.infer<typeof linkIdentityRequestSchema>;

export const unlinkIdentityRequestSchema = z.object({
  provider: identityProviderSchema,
});
export type UnlinkIdentityRequest = z.infer<typeof unlinkIdentityRequestSchema>;

export const authErrorCodeSchema = z.enum([
  'VALIDATION', 'EMAIL_ALREADY_REGISTERED', 'USERNAME_ALREADY_TAKEN', 'INVALID_CREDENTIALS',
  'RATE_LIMITED', 'UNAUTHORIZED', 'FORBIDDEN',
  'OTP_INVALID', 'OTP_EXPIRED', 'OTP_ATTEMPTS_EXCEEDED', 'OTP_RESEND_TOO_SOON', 'OTP_RATE_LIMITED',
  'IDENTITY_ALREADY_LINKED', 'IDENTITY_NOT_LINKED', 'UNLINK_LAST_METHOD',
  'PROVIDER_NOT_CONFIGURED', 'PROVIDER_TOKEN_INVALID', 'PROVIDER_EMAIL_UNVERIFIED',
]);
export type AuthErrorCode = z.infer<typeof authErrorCodeSchema>;

/** Localised auth errors. Single source: contracts. OTP strings adapted from books locales. */
export const authErrorMessages: Record<AuthErrorCode, { en: string; ar: string }> = {
  VALIDATION: { en: 'Check the email, username and password and try again.', ar: 'تحقق من البريد الإلكتروني واسم المستخدم وكلمة المرور وحاول مرة أخرى.' },
  EMAIL_ALREADY_REGISTERED: { en: 'An account with this email already exists. Try signing in instead.', ar: 'يوجد حساب بهذا البريد الإلكتروني بالفعل. جرّب تسجيل الدخول بدلاً من ذلك.' },
  USERNAME_ALREADY_TAKEN: { en: 'That username is already taken. Choose another.', ar: 'اسم المستخدم هذا مستخدم بالفعل. اختر اسمًا آخر.' },
  INVALID_CREDENTIALS: { en: 'Email, username or password is incorrect.', ar: 'البريد الإلكتروني أو اسم المستخدم أو كلمة المرور غير صحيحة.' },
  RATE_LIMITED: { en: 'Too many attempts. Try again later.', ar: 'محاولات كثيرة جداً. حاول مرة أخرى لاحقاً.' },
  UNAUTHORIZED: { en: 'Sign in to continue.', ar: 'سجّل الدخول للمتابعة.' },
  FORBIDDEN: { en: 'You do not have permission to do that.', ar: 'ليس لديك إذن للقيام بذلك.' },
  OTP_INVALID: { en: 'The code is incorrect. Please try again.', ar: 'الرمز غير صحيح. يرجى المحاولة مرة أخرى.' },
  OTP_EXPIRED: { en: 'This code has expired. Please request a new one.', ar: 'انتهت صلاحية هذا الرمز. يرجى طلب رمز جديد.' },
  OTP_ATTEMPTS_EXCEEDED: { en: 'Too many incorrect attempts. The code is no longer valid.', ar: 'عدد المحاولات الخاطئة كثيرة جدًا. لم يعد هذا الرمز صالحًا.' },
  OTP_RESEND_TOO_SOON: { en: 'Please wait before requesting a new code.', ar: 'يرجى الانتظار قبل طلب رمز جديد.' },
  OTP_RATE_LIMITED: { en: 'Too many codes requested. Please try again later.', ar: 'طلبات كثيرة جدًا. يرجى المحاولة لاحقًا.' },
  IDENTITY_ALREADY_LINKED: { en: 'That provider account is already linked to an account.', ar: 'حساب المزوّد هذا مرتبط بالفعل بحساب آخر.' },
  IDENTITY_NOT_LINKED: { en: 'That provider is not linked to your account.', ar: 'هذا المزوّد غير مرتبط بحسابك.' },
  UNLINK_LAST_METHOD: { en: 'You cannot unlink your last remaining sign-in method. Add another way to sign in first.', ar: 'لا يمكنك إلغاء ربط آخر وسيلة تسجيل دخول متبقية لديك. أضف وسيلة أخرى لتسجيل الدخول أولًا.' },
  PROVIDER_NOT_CONFIGURED: { en: 'That provider is not available yet.', ar: 'هذا المزوّد غير متاح بعد.' },
  PROVIDER_TOKEN_INVALID: { en: 'That provider sign-in could not be verified. Please try again.', ar: 'تعذّر التحقق من تسجيل الدخول عبر هذا المزوّد. يرجى المحاولة مرة أخرى.' },
  PROVIDER_EMAIL_UNVERIFIED: { en: 'That provider account does not have a verified email, so it cannot be linked.', ar: 'حساب المزوّد هذا ليس لديه بريد إلكتروني مؤكد، لذا لا يمكن ربطه.' },
};

export * from './locales/en';
export * from './locales/ar';
