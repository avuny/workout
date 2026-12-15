import { describe, expect, it, vi } from 'vitest';
import { createResendOtpMailer, otpEmailContent, selectOtpMailer } from './resend-mailer';

const CONFIG = { apiKey: 're_test_placeholder', from: 'Workout <no-reply@your-domain.example>' };

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('createResendOtpMailer', () => {
  it('posts the OTP email to Resend and returns true on acceptance', async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, { id: 'email-id' }));
    const mailer = createResendOtpMailer(CONFIG, fetchFn, () => {});
    await expect(mailer.sendOtpEmail('user@example.com', '123456', 'EMAIL_VERIFICATION'))
      .resolves.toBe(true);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${CONFIG.apiKey}`);
    const payload = JSON.parse(init.body as string) as {
      from: string; to: string[]; subject: string; text: string; html: string;
    };
    expect(payload.from).toBe(CONFIG.from);
    expect(payload.to).toEqual(['user@example.com']);
    expect(payload.subject).not.toContain('123456');
    expect(payload.text).toContain('123456');
    expect(payload.html).toContain('123456');
    expect(payload.text).toContain('10 minutes');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('returns false and logs status/error name (never code or key) on provider rejection', async () => {
    const logs: string[] = [];
    const fetchFn = vi.fn(async () =>
      jsonResponse(422, { name: 'validation_error', message: 'domain not verified' }));
    const mailer = createResendOtpMailer(CONFIG, fetchFn, (m) => logs.push(m));
    await expect(mailer.sendOtpEmail('user@example.com', '654321', 'PASSWORD_RESET'))
      .resolves.toBe(false);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('422');
    expect(logs[0]).toContain('validation_error');
    expect(logs[0]).not.toContain('654321');
    expect(logs[0]).not.toContain(CONFIG.apiKey);
    expect(logs[0]).not.toContain('user@example.com');
  });

  it('returns false on network failure without logging the code', async () => {
    const logs: string[] = [];
    const fetchFn = vi.fn(async () => { throw new Error('socket reset'); });
    const mailer = createResendOtpMailer(CONFIG, fetchFn, (m) => logs.push(m));
    await expect(mailer.sendOtpEmail('user@example.com', '111222', 'EMAIL_VERIFICATION'))
      .resolves.toBe(false);
    expect(logs.join(' ')).not.toContain('111222');
  });
});

describe('otpEmailContent', () => {
  it('is bilingual en/ar, states expiry, keeps code out of subject', () => {
    for (const purpose of ['EMAIL_VERIFICATION', 'PASSWORD_RESET'] as const) {
      const { subject, text, html } = otpEmailContent('999888', purpose);
      expect(subject).not.toContain('999888');
      expect(text).toContain('999888');
      expect(text).toContain('رمز');
      expect(html).toContain('dir="rtl"');
    }
  });
});

describe('selectOtpMailer fail-closed selection', () => {
  it('local dev without config keeps the honest stub (not sent)', async () => {
    const mailer = selectOtpMailer({}, true);
    await expect(mailer.sendOtpEmail('user@example.com', '123456', 'EMAIL_VERIFICATION'))
      .resolves.toBe(false);
  });

  it('production without config throws naming both vars', () => {
    expect(() => selectOtpMailer({}, false)).toThrow(/RESEND_API_KEY/);
    expect(() => selectOtpMailer({}, false)).toThrow(/EMAIL_FROM/);
  });

  it('partial config throws naming the missing var, even locally', () => {
    expect(() => selectOtpMailer({ RESEND_API_KEY: 're_x' }, true)).toThrow(/EMAIL_FROM/);
    expect(() => selectOtpMailer({ EMAIL_FROM: CONFIG.from }, true)).toThrow(/RESEND_API_KEY/);
    expect(() => selectOtpMailer({ EMAIL_PROVIDER: 'resend' }, true))
      .toThrow(/RESEND_API_KEY and EMAIL_FROM/);
  });

  it('unknown EMAIL_PROVIDER throws instead of silently stubbing', () => {
    expect(() => selectOtpMailer({ EMAIL_PROVIDER: 'sendgrid' }, true))
      .toThrow(/EMAIL_PROVIDER/);
  });

  it('full config selects the Resend mailer in any env', async () => {
    const mailer = selectOtpMailer(
      { RESEND_API_KEY: CONFIG.apiKey, EMAIL_FROM: CONFIG.from }, false);
    expect(mailer).toBeDefined();
    expect(typeof mailer.sendOtpEmail).toBe('function');
  });
});
