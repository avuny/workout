import { describe, expect, it } from 'vitest';
import { InMemoryAuthRepository } from './repository';
import { AuthServiceError, createAuthService, hashPassword } from './service';

function setup(now?: () => Date) {
  const sent: Array<{ email: string; token: string }> = [];
  const repository = new InMemoryAuthRepository();
  const service = createAuthService({
    repository,
    mailer: {
      async sendVerificationEmail(email, token) {
        sent.push({ email, token });
      },
    },
    now,
  });
  return { service, repository, sent };
}

describe('auth register (P1-S1-T1)', () => {
  it('registers, sends verification, and allows local use while unverified', async () => {
    const { service, sent } = setup();
    const result = await service.register({ email: 'User@Example.com', password: 'password8' });
    expect(result.user.email).toBe('user@example.com');
    expect(result.user.emailVerified).toBe(false);
    expect(result.verificationEmailSent).toBe(true);
    expect(result.canUseAppLocally).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.email).toBe('user@example.com');
    expect(sent[0]?.token.length).toBeGreaterThan(10);
  });

  it('stores only a PBKDF2 hash, never the password', async () => {
    const { service, repository } = setup();
    await service.register({ email: 'a@b.co', password: 'password8' });
    const stored = await repository.findByEmail('a@b.co');
    expect(stored?.passwordHash).toMatch(/^pbkdf2\$600000\$/);
    expect(stored?.passwordHash).not.toContain('password8');
    expect(stored?.verificationTokenHash).not.toContain('.');
  });

  it('rejects duplicate email with a clear typed error', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', password: 'password8' });
    await expect(
      service.register({ email: 'A@B.co', password: 'password9' }),
    ).rejects.toMatchObject({ code: 'EMAIL_ALREADY_REGISTERED', status: 409 });
  });

  it('rejects invalid email and short password', async () => {
    const { service } = setup();
    await expect(service.register({ email: 'nope', password: 'password8' })).rejects.toBeInstanceOf(
      AuthServiceError,
    );
    await expect(service.register({ email: 'a@b.co', password: 'short' })).rejects.toMatchObject({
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
    await service.register({ email: 'a@b.co', password: 'password8' });
    const result = await service.signIn({ identifier: 'A@B.co', password: 'password8' });
    expect(result.user.email).toBe('a@b.co');
    expect(result.session.token.length).toBeGreaterThan(10);
    expect(new Date(result.session.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('generic error for wrong password and unknown identifier alike', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', password: 'password8' });
    await expect(service.signIn({ identifier: 'a@b.co', password: 'wrong-pass' }))
      .rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
    await expect(service.signIn({ identifier: 'nobody@b.co', password: 'password8' }))
      .rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
  });

  it('rate limits repeated failures', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', password: 'password8' });
    for (let i = 0; i < 5; i++) {
      await expect(service.signIn({ identifier: 'a@b.co', password: 'wrong-pass' })).rejects.toBeInstanceOf(AuthServiceError);
    }
    await expect(service.signIn({ identifier: 'a@b.co', password: 'password8' }))
      .rejects.toMatchObject({ code: 'RATE_LIMITED', status: 429 });
  });

  it('sign-out revokes the session token', async () => {
    const { service } = setup();
    await service.register({ email: 'a@b.co', password: 'password8' });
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
    await service.register({ email: 'a@b.co', password: 'password8' });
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
