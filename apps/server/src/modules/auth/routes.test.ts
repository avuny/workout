import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { registerRoutes } from '../../route-builder';
import { InMemoryAuthRepository } from './repository';
import { authRoutes } from './routes';
import { createAuthService } from './service';

function app() {
  const service = createAuthService({
    repository: new InMemoryAuthRepository(),
    mailer: { async sendVerificationEmail() {} },
  });
  const hono = new Hono();
  registerRoutes(hono, authRoutes(service));
  return hono;
}

const post = (hono: Hono, body: unknown, headers: Record<string, string> = {}) =>
  hono.request('/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

describe('POST /auth/register', () => {
  it('201 with unverified user usable locally; password never returned', async () => {
    const res = await post(app(), { email: 'a@b.co', password: 'password8' });
    expect(res.status).toBe(201);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toMatchObject({
      user: { email: 'a@b.co', emailVerified: false },
      verificationEmailSent: true,
      canUseAppLocally: true,
    });
    expect(JSON.stringify(body)).not.toContain('password8');
  });

  it('409 duplicate email with localised (ar) message', async () => {
    const hono = app();
    await post(hono, { email: 'a@b.co', password: 'password8' });
    const res = await post(
      hono,
      { email: 'a@b.co', password: 'password9' },
      { 'accept-language': 'ar' },
    );
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    expect(body.error.message).toContain('يوجد حساب');
  });

  it('400 on invalid email / short password', async () => {
    expect((await post(app(), { email: 'nope', password: 'password8' })).status).toBe(400);
    expect((await post(app(), { email: 'a@b.co', password: 'short' })).status).toBe(400);
  });
});
