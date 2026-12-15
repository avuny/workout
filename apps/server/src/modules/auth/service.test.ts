import { describe, expect, it } from 'vitest';
import { InMemoryAuthRepository } from './repository';
import { AuthServiceError, createAuthService, hashPassword } from './service';

function setup(now?: () => Date) {
  const sent: Array<{ email: string; code: string; purpose: string }> = [];
  const repository = new InMemoryAuthRepository();
  const service = createAuthService({
    repository,
    mailer: {
      async sendOtpEmail(email, code, purpose) {
        sent.push({ email, code, purpose });
        return true;
      },
    },
    now,
  });
  return { service, repository, sent };
}

describe('auth register (P1-S1-T1)', () => {
  it('registers, sends verification, and allows local use while unverified', async () => {
    const { service, sent } = setup();
    const result = await service.register({ email: 'User@Example.com', username: 'user_1', password: 'password8' });
    expect(result.user.email).toBe('user@example.com');
    expect(result.user.emailVerified).toBe(false);
    expect(result.verificationEmailSent).toBe(true);
    expect(result.canUseAppLocally).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.email).toBe('user@example.com');
    expect(sent[0]?.code).toMatch(/^\d{6}$/);
    expect(result.session.token.length).toBeGreaterThan(10);
    expect(result.otp.challengeId).toBeTruthy();
  });

  it('stores only a PBKDF2 hash, never the password', async () => {
    const { service, repository } = setup();
    await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    const stored = await repository.findByEmail('a@b.co');
    expect(stored?.passwordHash).toMatch(/^pbkdf2\$600000\$/);
    expect(stored?.passwordHash).not.toContain('password8');
    expect(stored?.username).toBe('user_1');
  });

  it('rejects duplicate email with a clear typed error', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    await expect(
      service.register({ email: 'A@B.co', username: 'user_1', password: 'password9' }),
    ).rejects.toMatchObject({ code: 'EMAIL_ALREADY_REGISTERED', status: 409 });
  });

  it('rejects invalid email and short password', async () => {
    const { service } = setup();
    await expect(service.register({ email: 'nope', username: 'user_1', password: 'password8' })).rejects.toBeInstanceOf(
      AuthServiceError,
    );
    await expect(service.register({ email: 'a@b.co', username: 'user_1', password: 'short' })).rejects.toMatchObject({
      code: 'VALIDATION',
      status: 400,
    });
  });

  it('hashPassword salts: same password hashes differently', async () => {
    expect(await hashPassword('password8')).not.toBe(await hashPassword('password8'));
  });
});

describe('auth sign-in/out (Slice 1)', () => {
  it('signs in with correct credentials and returns a session', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    const result = await service.signIn({ identifier: 'A@B.co', password: 'password8' });
    expect(result.user.email).toBe('a@b.co');
    expect(result.session.token.length).toBeGreaterThan(10);
    expect(new Date(result.session.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('generic error for wrong password and unknown identifier alike', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    await expect(service.signIn({ identifier: 'a@b.co', password: 'wrong-pass' }))
      .rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
    await expect(service.signIn({ identifier: 'nobody@b.co', password: 'password8' }))
      .rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
  });

  it('rate limits repeated failures', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    for (let i = 0; i < 5; i++) {
      await expect(service.signIn({ identifier: 'a@b.co', password: 'wrong-pass' })).rejects.toBeInstanceOf(AuthServiceError);
    }
    await expect(service.signIn({ identifier: 'a@b.co', password: 'password8' }))
      .rejects.toMatchObject({ code: 'RATE_LIMITED', status: 429 });
  });

  it('sign-out revokes the session token', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    const { session } = await service.signIn({ identifier: 'a@b.co', password: 'password8' });
    // Session authenticates before sign-out...
    const before = await service.authenticate(session.token);
    expect(before?.user.email).toBe('a@b.co');
    expect(before?.permissions).toContain('auth:session:read');
    await service.signOut(session.token);
    // ...and is unusable afterwards.
    expect(await service.authenticate(session.token)).toBeNull();
    // Second sign-out is a no-op, not an error.
    await expect(service.signOut(session.token)).resolves.toBeUndefined();
  });

  it('expired sessions do not authenticate', async () => {
    let clock = new Date('2026-12-11T00:00:00.000Z');
    const { service } = setup(() => clock);
    await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    const { session } = await service.signIn({ identifier: 'a@b.co', password: 'password8' });
    expect(await service.authenticate(session.token)).not.toBeNull();
    clock = new Date(clock.getTime() + 31 * 24 * 60 * 60 * 1000);
    expect(await service.authenticate(session.token)).toBeNull();
  });

  it('unknown or empty tokens do not authenticate', async () => {
    const { service } = setup();
    expect(await service.authenticate('')).toBeNull();
    expect(await service.authenticate('not-a-session')).toBeNull();
  });
});

describe('username sign-in + email OTP (Codex B3, books OTP)', () => {
  it('signs in by username, case-insensitively', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', username: 'User_1', password: 'password8' });
    const result = await service.signIn({ identifier: 'USER_1', password: 'password8' });
    expect(result.user.username).toBe('user_1');
  });

  it('rejects duplicate username with a clear typed error', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    await expect(
      service.register({ email: 'c@d.co', username: 'USER_1', password: 'password9' }),
    ).rejects.toMatchObject({ code: 'USERNAME_ALREADY_TAKEN', status: 409 });
  });

  it('verifies email with the OTP code; wrong code and reuse fail', async () => {
    const { service, sent } = setup();
    const reg = await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    await expect(
      service.verifyEmailOtp(reg.session.token, { challengeId: reg.otp.challengeId, code: '000000' }),
    ).rejects.toMatchObject({ code: 'OTP_INVALID' });
    const verified = await service.verifyEmailOtp(reg.session.token, {
      challengeId: reg.otp.challengeId, code: sent[0]!.code,
    });
    expect(verified.user.emailVerified).toBe(true);
    await expect(
      service.verifyEmailOtp(reg.session.token, { challengeId: reg.otp.challengeId, code: sent[0]!.code }),
    ).rejects.toMatchObject({ code: 'OTP_EXPIRED' });
  });

  it('concurrent verifies of one valid code: exactly one winner (review F1)', async () => {
    const { service, sent } = setup();
    const reg = await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    const attempt = () => service.verifyEmailOtp(reg.session.token, {
      challengeId: reg.otp.challengeId, code: sent[0]!.code,
    });
    const results = await Promise.allSettled([attempt(), attempt(), attempt()]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);
    for (const r of rejected) {
      expect((r as PromiseRejectedResult).reason).toMatchObject({ code: 'OTP_EXPIRED' });
    }
  });

  it('resend is cooldown-gated, then issues a fresh challenge', async () => {
    let clock = new Date('2026-12-11T00:00:00.000Z');
    const { service, sent } = setup(() => clock);
    const reg = await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    await expect(service.resendEmailOtp(reg.session.token))
      .rejects.toMatchObject({ code: 'OTP_RESEND_TOO_SOON', status: 429 });
    clock = new Date(clock.getTime() + 61_000);
    const resent = await service.resendEmailOtp(reg.session.token);
    expect(resent.otp.challengeId).not.toBe(reg.otp.challengeId);
    expect(sent).toHaveLength(2);
  });

  it('OTP expires and attempts are capped', async () => {
    let clock = new Date('2026-12-11T00:00:00.000Z');
    const { service, sent } = setup(() => clock);
    const reg = await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    for (let i = 0; i < 5; i++) {
      await expect(service.verifyEmailOtp(reg.session.token,
        { challengeId: reg.otp.challengeId, code: '000000' })).rejects.toBeInstanceOf(AuthServiceError);
    }
    await expect(service.verifyEmailOtp(reg.session.token,
      { challengeId: reg.otp.challengeId, code: sent[0]!.code }))
      .rejects.toMatchObject({ code: 'OTP_ATTEMPTS_EXCEEDED' });
    clock = new Date(clock.getTime() + 11 * 60_000);
    const reg2 = await service.register({ email: 'c@d.co', username: 'user_2', password: 'password8' });
    clock = new Date(clock.getTime() + 11 * 60_000);
    await expect(service.verifyEmailOtp(reg2.session.token,
      { challengeId: reg2.otp.challengeId, code: sent[sent.length - 1]!.code }))
      .rejects.toMatchObject({ code: 'OTP_EXPIRED' });
  });

  it('honest mailer: stub reports verificationEmailSent=false', async () => {
    const service = createAuthService({
      repository: new InMemoryAuthRepository(),
      mailer: { async sendOtpEmail() { return false; } },
    });
    const reg = await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    expect(reg.verificationEmailSent).toBe(false);
    expect(reg.session.token.length).toBeGreaterThan(10);
  });

  it('forgot-password OTP resets password and revokes sessions', async () => {
    let clock = new Date('2026-12-11T00:00:00.000Z');
    const { service, sent } = setup(() => clock);
    const reg = await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    clock = new Date(clock.getTime() + 61_000);
    const forgot = await service.forgotPassword({ identifier: 'user_1' });
    expect(forgot.otp?.challengeId).toBeTruthy();
    await service.resetPassword({
      challengeId: forgot.otp!.challengeId, code: sent[sent.length - 1]!.code, password: 'newpassword9',
    });
    expect(await service.authenticate(reg.session.token)).toBeNull();
    await expect(service.signIn({ identifier: 'a@b.co', password: 'password8' }))
      .rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect((await service.signIn({ identifier: 'user_1', password: 'newpassword9' })).user.email).toBe('a@b.co');
    // Unknown identifier: generic, no challenge.
    expect(await service.forgotPassword({ identifier: 'nobody' })).toEqual({ otp: null, verificationEmailSent: false });
  });

  it('refresh rotates: new token works, old token revoked, expired rejected', async () => {
    let clock = new Date('2026-12-11T00:00:00.000Z');
    const { service } = setup(() => clock);
    const reg = await service.register({ email: 'a@b.co', username: 'user_1', password: 'password8' });
    clock = new Date(clock.getTime() + 24 * 24 * 3600_000);
    const refreshed = await service.refresh(reg.session.token);
    expect(refreshed.session.token).not.toBe(reg.session.token);
    expect(new Date(refreshed.session.expiresAt).getTime())
      .toBeGreaterThan(new Date(reg.session.expiresAt).getTime());
    expect(await service.authenticate(reg.session.token)).toBeNull();
    expect(await service.authenticate(refreshed.session.token)).not.toBeNull();
    await expect(service.refresh(reg.session.token)).rejects.toMatchObject({ code: 'UNAUTHORIZED', status: 401 });
    clock = new Date(clock.getTime() + 31 * 24 * 3600_000);
    await expect(service.refresh(refreshed.session.token)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('concurrent refresh of one token issues exactly one new session', async () => {
    const { service } = setup();
    const reg = await service.register({ email: 'race@b.co', username: 'racer', password: 'password8' });
    const results = await Promise.allSettled([
      service.refresh(reg.session.token),
      service.refresh(reg.session.token),
      service.refresh(reg.session.token),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);
    for (const r of rejected) {
      expect((r as PromiseRejectedResult).reason).toMatchObject({ code: 'UNAUTHORIZED', status: 401 });
    }
    const winner = (fulfilled[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof service.refresh>>>).value;
    expect(await service.authenticate(reg.session.token)).toBeNull();
    expect(await service.authenticate(winner.session.token)).not.toBeNull();
  });
});
