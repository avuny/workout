import type { OtpMailer } from './service';
import type { OtpPurpose } from './repository';

/**
 * Resend OTP mailer (owner decision 2026-12-15: Resend is the email
 * provider). Plain fetch to the Resend HTTP API — no SDK needed on
 * Workers. Returns true only when Resend accepts the message; any
 * provider/network failure returns false so the API/UI honestly report
 * "not sent" (same contract as the dev stub). Never logs the code or
 * the API key. No retries: a retry could double-send a code; the
 * existing OTP resend cooldown/rate limits govern re-sends.
 */

export interface ResendMailerConfig {
  apiKey: string;
  /** Sender identity, e.g. "Workout <no-reply@your-domain>". */
  from: string;
}

type FetchFn = typeof fetch;
type LogFn = (message: string) => void;

const RESEND_API_URL = 'https://api.resend.com/emails';
// Matches OTP_TTL_MS in service.ts (10 minutes); stated in the email so
// the user knows how long the code lives.
const OTP_TTL_MINUTES = 10;

interface OtpEmailContent {
  subject: string;
  text: string;
  html: string;
}

/**
 * Bilingual en/ar body: the mailer port carries no locale and the user
 * record stores none, so both languages ride in one email (Arabic
 * strings follow the contracts auth-error wording style). The code is
 * in the body only, never the subject.
 */
export function otpEmailContent(code: string, purpose: OtpPurpose): OtpEmailContent {
  const actionEn = purpose === 'PASSWORD_RESET' ? 'reset your password' : 'verify your email';
  const actionAr = purpose === 'PASSWORD_RESET' ? 'إعادة تعيين كلمة المرور' : 'تأكيد بريدك الإلكتروني';
  const subject = purpose === 'PASSWORD_RESET'
    ? 'Workout password reset code · رمز إعادة تعيين كلمة المرور'
    : 'Workout verification code · رمز التأكيد';
  const text = [
    `Your Workout code to ${actionEn} is: ${code}`,
    `It expires in ${OTP_TTL_MINUTES} minutes. If you did not request this, ignore this email.`,
    '',
    `رمز Workout الخاص بك لـ${actionAr} هو: ${code}`,
    `ينتهي خلال ${OTP_TTL_MINUTES} دقائق. إذا لم تطلب هذا، تجاهل هذا البريد.`,
  ].join('\n');
  const html = [
    `<p>Your Workout code to ${actionEn} is: <strong>${code}</strong></p>`,
    `<p>It expires in ${OTP_TTL_MINUTES} minutes. If you did not request this, ignore this email.</p>`,
    `<p dir="rtl" lang="ar">رمز Workout الخاص بك لـ${actionAr} هو: <strong>${code}</strong></p>`,
    `<p dir="rtl" lang="ar">ينتهي خلال ${OTP_TTL_MINUTES} دقائق. إذا لم تطلب هذا، تجاهل هذا البريد.</p>`,
  ].join('\n');
  return { subject, text, html };
}

export function createResendOtpMailer(
  config: ResendMailerConfig,
  fetchFn: FetchFn = fetch,
  log: LogFn = (message) => console.error(message),
): OtpMailer {
  return {
    async sendOtpEmail(email: string, code: string, purpose: OtpPurpose): Promise<boolean> {
      const { subject, text, html } = otpEmailContent(code, purpose);
      let response: Response;
      try {
        response = await fetchFn(RESEND_API_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ from: config.from, to: [email], subject, text, html }),
          // A hanging provider must not hang registration (review nit 3).
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        // Network failure: no code, key, or address in the log line.
        log('resend mailer: request to provider failed (network)');
        return false;
      }
      if (!response.ok) {
        // Provider error: status + Resend error name only. The response
        // body is not logged (it can echo request fields).
        let errorName = 'unknown';
        try {
          const body = (await response.json()) as { name?: unknown };
          if (typeof body.name === 'string') errorName = body.name;
        } catch {
          // Non-JSON error body; status alone is enough.
        }
        log(`resend mailer: provider rejected send (status ${response.status}, ${errorName})`);
        return false;
      }
      return true;
    },
  };
}

/** Honest dev/test stub: reports not-sent, logs nothing. */
export const stubOtpMailer: OtpMailer = {
  async sendOtpEmail(): Promise<boolean> { return false; },
};

export interface MailerEnv {
  EMAIL_PROVIDER?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

/**
 * Mailer selection, fail closed:
 * - RESEND_API_KEY + EMAIL_FROM both set -> Resend mailer (any env, so
 *   local dev with a key sends real mail).
 * - Partial config, or EMAIL_PROVIDER=resend without both vars, or an
 *   unknown EMAIL_PROVIDER -> throw naming the missing/unknown vars.
 * - Production (non-local APP_ENV) without both vars -> throw naming
 *   them; never silently fall back to the stub.
 * - Local dev/test without config -> honest stub.
 */
export function selectOtpMailer(env: MailerEnv, isLocalEnv: boolean): OtpMailer {
  const provider = env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (provider && provider !== 'resend') {
    throw new Error(
      `Refusing to start: EMAIL_PROVIDER="${env.EMAIL_PROVIDER}" is not supported. ` +
        'The email provider is Resend: set EMAIL_PROVIDER=resend with RESEND_API_KEY and EMAIL_FROM, ' +
        'or unset EMAIL_PROVIDER for the local dev stub.',
    );
  }
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  if (apiKey && from) return createResendOtpMailer({ apiKey, from });
  const missing = [
    ...(apiKey ? [] : ['RESEND_API_KEY']),
    ...(from ? [] : ['EMAIL_FROM']),
  ];
  if (provider === 'resend' || apiKey || from || !isLocalEnv) {
    throw new Error(
      `Refusing to start: Resend email is not configured; missing ${missing.join(' and ')}. ` +
        'Set RESEND_API_KEY (secret: wrangler secret put RESEND_API_KEY) and EMAIL_FROM ' +
        '(sender on a Resend-verified domain), or run with APP_ENV=development for the local stub.',
    );
  }
  return stubOtpMailer;
}
