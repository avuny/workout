import { describe, expect, it, vi } from 'vitest';
import { createResendOtpMailer } from './resend-mailer';

describe('createResendOtpMailer', () => {
  it('posts to Resend with bearer key and returns true on acceptance', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 200 }));
    const mailer = createResendOtpMailer({
      apiKey: 'test-key',
      emailFrom: 'Workout <no-reply@example.com>',
      fetchFn: fetchFn as typeof fetch,
    });
    await expect(
      mailer.sendOtpEmail('user@example.com', '123456', 'EMAIL_VERIFICATION'),
    ).resolves.toBe(true);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer test-key');
    const body = JSON.parse(String(init.body)) as { from: string; to: string[]; text: string };
    expect(body.from).toBe('Workout <no-reply@example.com>');
    expect(body.to).toEqual(['user@example.com']);
    expect(body.text).toContain('123456');
  });

  it('returns false when Resend rejects or the request throws', async () => {
    const rejected = createResendOtpMailer({
      apiKey: 'test-key',
      emailFrom: 'no-reply@example.com',
      fetchFn: (async () => new Response('{}', { status: 422 })) as typeof fetch,
    });
    await expect(
      rejected.sendOtpEmail('user@example.com', '123456', 'PASSWORD_RESET'),
    ).resolves.toBe(false);

    const throwing = createResendOtpMailer({
      apiKey: 'test-key',
      emailFrom: 'no-reply@example.com',
      fetchFn: (async () => {
        throw new Error('network down');
      }) as typeof fetch,
    });
    await expect(
      throwing.sendOtpEmail('user@example.com', '123456', 'PASSWORD_RESET'),
    ).resolves.toBe(false);
  });
});
