import { describe, expect, it } from 'vitest';
import { registerWithEmail, validateRegistration } from './register';

describe('mobile registration client', () => {
  it('validates email format and password length locally', () => {
    expect(validateRegistration('nope', 'user_1', 'password8')).toContain('valid email');
    expect(validateRegistration('a@b.co', 'user_1', 'short')).toContain('at least 8');
    expect(validateRegistration('a@b.co', 'user_1', 'password8')).toBeNull();
  });

  it('posts to /auth/register and returns unverified-but-locally-usable user', async () => {
    const fetchFn = (async (url: string, init: RequestInit) => {
      expect(url).toBe('http://api.test/auth/register');
      expect(JSON.parse(String(init.body))).toEqual({ email: 'a@b.co', username: 'user_1', password: 'password8' });
      return new Response(
        JSON.stringify({
          user: { id: '00000000-0000-4000-8000-000000000001', email: 'a@b.co', username: 'user_1', emailVerified: false },
          session: { token: 'tok', expiresAt: '2027-01-01T00:00:00.000Z' },
          verificationEmailSent: false,
          otp: { challengeId: '00000000-0000-4000-8000-000000000002', expiresAt: '2027-01-01T00:10:00.000Z', resendAvailableAt: '2027-01-01T00:01:00.000Z' },
          canUseAppLocally: true,
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch;
    const result = await registerWithEmail('A@B.co', 'User_1', 'password8', fetchFn, 'http://api.test');
    expect(result).toMatchObject({ ok: true, data: { canUseAppLocally: true } });
  });

  it('surfaces the duplicate-email error from the server', async () => {
    const fetchFn = (async () =>
      new Response(
        JSON.stringify({
          error: { code: 'EMAIL_ALREADY_REGISTERED', message: 'An account with this email already exists.' },
        }),
        { status: 409, headers: { 'content-type': 'application/json' } },
      )) as typeof fetch;
    const result = await registerWithEmail('a@b.co', 'user_1', 'password8', fetchFn, 'http://api.test');
    expect(result).toMatchObject({ ok: false, code: 'EMAIL_ALREADY_REGISTERED' });
  });
});
