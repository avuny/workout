import { describe, expect, it } from 'vitest';
import { InMemoryAuthRepository } from './repository';
import { AuthServiceError, createAuthService, hashPassword } from './service';

function setup() {
  const sent: Array<{ email: string; token: string }> = [];
  const repository = new InMemoryAuthRepository();
  const service = createAuthService({
    repository,
    mailer: {
      async sendVerificationEmail(email, token) {
        sent.push({ email, token });
      },
    },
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
    expect(stored?.passwordHash).toMatch(/^pbkdf2\$100000\$/);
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
