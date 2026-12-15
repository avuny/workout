import type { OtpPurpose } from './repository';
import type { OtpMailer } from './service';

/**
 * Resend OTP mailer (owner decision 15 Dec 2026). Plain fetch against
 * the Resend HTTP API — no SDK, so nothing Node-specific enters the
 * Worker. Returns true only when Resend accepts the message; the code
 * and the API key are never logged.
 */
export function createResendOtpMailer(deps: {
  apiKey: string;
  emailFrom: string;
  fetchFn?: typeof fetch;
}): OtpMailer {
  const fetchFn = deps.fetchFn ?? fetch;
  return {
    async sendOtpEmail(email: string, code: string, purpose: OtpPurpose): Promise<boolean> {
      const subject =
        purpose === 'PASSWORD_RESET'
          ? 'Your Workout password reset code'
          : 'Your Workout verification code';
      const text =
        purpose === 'PASSWORD_RESET'
          ? `Your password reset code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.`
          : `Your verification code is ${code}. It expires in 10 minutes. If you did not create a Workout account, ignore this email.`;
      try {
        const response = await fetchFn('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            authorization: `Bearer ${deps.apiKey}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({ from: deps.emailFrom, to: [email], subject, text }),
        });
        return response.ok;
      } catch {
        return false;
      }
    },
  };
}
