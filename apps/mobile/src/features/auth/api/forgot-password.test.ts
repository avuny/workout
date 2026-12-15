import { describe, expect, it } from 'vitest';
import { requestPasswordReset, resetPasswordWithCode } from './forgot-password';

const challenge = {
  challengeId: '00000000-0000-4000-8000-000000000002',
  expiresAt: '2027-01-01T00:10:00.000Z',
  resendAvailableAt: '2027-01-01T00:01:00.000Z',
};

describe('mobile forgot-password client (#45)', () => {
  it('posts the normalised identifier to /auth/forgot-password and returns the challenge', async () => {
    const fetchFn = (async (url: string, init: RequestInit) => {
      expect(url).toBe('http://api.test/auth/forgot-password');
      expect(JSON.parse(String(init.body))).toEqual({ identifier: 'a@b.co' });
      return new Response(
        JSON.stringify({ otp: challenge, verificationEmailSent: true }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch;
    const result = await requestPasswordReset(' A@B.co ', fetchFn, 'http://api.test');
    expect(result).toMatchObject({ ok: true, data: { verificationEmailSent: true, otp: challenge } });
  });

  it('treats the generic null challenge as success, not an error (no enumeration)', async () => {
    const fetchFn = (async () =>
      new Response(
        JSON.stringify({ otp: null, verificationEmailSent: false }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )) as typeof fetch;
    const result = await requestPasswordReset('nobody@example.com', fetchFn, 'http://api.test');
    expect(result).toEqual({ ok: true, data: { otp: null, verificationEmailSent: false } });
  });

  it('rejects an empty identifier locally without calling the server', async () => {
    let called = false;
    const fetchFn = (async () => { called = true; throw new Error('must not be called'); }) as typeof fetch;
    const result = await requestPasswordReset('  ', fetchFn, 'http://api.test');
    expect(result).toMatchObject({ ok: false, code: 'VALIDATION' });
    expect(called).toBe(false);
  });

  it('surfaces a network failure as NETWORK', async () => {
    const fetchFn = (async () => { throw new Error('offline'); }) as typeof fetch;
    const result = await requestPasswordReset('a@b.co', fetchFn, 'http://api.test');
    expect(result).toMatchObject({ ok: false, code: 'NETWORK' });
  });

  it('posts code + new password to /auth/reset-password', async () => {
    const fetchFn = (async (url: string, init: RequestInit) => {
      expect(url).toBe('http://api.test/auth/reset-password');
      expect(JSON.parse(String(init.body))).toEqual({
        challengeId: challenge.challengeId, code: '123456', password: 'newpassword8',
      });
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    const result = await resetPasswordWithCode(challenge.challengeId, '123456', 'newpassword8', fetchFn, 'http://api.test');
    expect(result).toEqual({ ok: true, data: { ok: true } });
  });

  it('surfaces the server OTP error on reset', async () => {
    const fetchFn = (async () =>
      new Response(
        JSON.stringify({ error: { code: 'OTP_INVALID', message: 'That code is not valid.' } }),
        { status: 400, headers: { 'content-type': 'application/json' } },
      )) as typeof fetch;
    const result = await resetPasswordWithCode(challenge.challengeId, '000000', 'newpassword8', fetchFn, 'http://api.test');
    expect(result).toMatchObject({ ok: false, code: 'OTP_INVALID' });
  });

  it('validates code shape and password length locally', async () => {
    const fetchFn = (async () => { throw new Error('must not be called'); }) as typeof fetch;
    expect(await resetPasswordWithCode(challenge.challengeId, '123', 'newpassword8', fetchFn, 'http://api.test'))
      .toMatchObject({ ok: false, code: 'VALIDATION' });
    expect(await resetPasswordWithCode(challenge.challengeId, '123456', 'short', fetchFn, 'http://api.test'))
      .toMatchObject({ ok: false, code: 'VALIDATION' });
  });
});
