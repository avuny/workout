import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { registerRoutes, type AuthVariables } from '../../route-builder';
import { InMemoryAuthRepository } from './repository';
import { authRoutes, bearerToken } from './routes';
import { createAuthService } from './service';

function app() {
  const service = createAuthService({
    repository: new InMemoryAuthRepository(),
    mailer: { async sendOtpEmail() { return false; } },
  });
  const hono = new Hono<{ Variables: AuthVariables }>();
  registerRoutes(hono, authRoutes(service), {
    authenticate: async (c) => {
      const session = await service.authenticate(bearerToken(c));
      return session ? { userId: session.user.id, permissions: session.permissions } : null;
    },
  });
  return hono;
}

const post = (hono: Hono<{ Variables: AuthVariables }>, body: unknown, headers: Record<string, string> = {}) =>
  hono.request('/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

describe('POST /auth/register', () => {
  it('201 with unverified user usable locally; password never returned', async () => {
    const res = await post(app(), { email: 'a@b.co', username: 'user_1', password: 'password8' });
    expect(res.status).toBe(201);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toMatchObject({
      user: { email: 'a@b.co', username: 'user_1', emailVerified: false },
      verificationEmailSent: false,
      canUseAppLocally: true,
    });
    expect(JSON.stringify(body)).not.toContain('password8');
  });

  it('409 duplicate email with localised (ar) message', async () => {
    const hono = app();
    await post(hono, { email: 'a@b.co', username: 'user_1', password: 'password8' });
    const res = await post(
      hono,
      { email: 'a@b.co', username: 'user_1', password: 'password9' },
      { 'accept-language': 'ar' },
    );
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    expect(body.error.message).toContain('يوجد حساب');
  });

  it('400 on invalid email / short password', async () => {
    expect((await post(app(), { email: 'nope', username: 'user_1', password: 'password8' })).status).toBe(400);
    expect((await post(app(), { email: 'a@b.co', username: 'user_1', password: 'short' })).status).toBe(400);
  });
});

describe('POST /auth/sign-in, GET /auth/me, POST /auth/sign-out', () => {
  async function signedIn() {
    const hono = app();
    await post(hono, { email: 'a@b.co', username: 'user_1', password: 'password8' });
    const res = await hono.request('/auth/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: 'a@b.co', password: 'password8' }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { session: { token: string } };
    return { hono, token: body.session.token };
  }

  it('sign-in returns a session; wrong password is a generic 401', async () => {
    const hono = app();
    await post(hono, { email: 'a@b.co', username: 'user_1', password: 'password8' });
    const bad = await hono.request('/auth/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: 'a@b.co', password: 'wrong-pass' }),
    });
    expect(bad.status).toBe(401);
    expect(((await bad.json()) as { error: { code: string } }).error.code).toBe(
      'INVALID_CREDENTIALS',
    );
  });

  it('/auth/me reads the session token and rejects missing/garbage tokens', async () => {
    const { hono, token } = await signedIn();
    const me = await hono.request('/auth/me', {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ user: { email: 'a@b.co' } });
    expect((await hono.request('/auth/me')).status).toBe(401);
    expect(
      (await hono.request('/auth/me', { headers: { authorization: 'Bearer garbage' } })).status,
    ).toBe(401);
  });

  it('sign-out revokes: /auth/me is 401 afterwards', async () => {
    const { hono, token } = await signedIn();
    const out = await hono.request('/auth/sign-out', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(out.status).toBe(200);
    expect(
      (await hono.request('/auth/me', { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(401);
  });

  it('permissioned routes fail closed without authenticate or permission', async () => {
    const service = createAuthService({
      repository: new InMemoryAuthRepository(),
      mailer: { async sendOtpEmail() { return false; } },
    });
    const unconfigured = new Hono<{ Variables: AuthVariables }>();
    registerRoutes(unconfigured, authRoutes(service));
    expect((await unconfigured.request('/auth/me')).status).toBe(403);

    const noPermission = new Hono<{ Variables: AuthVariables }>();
    registerRoutes(noPermission, authRoutes(service), {
      authenticate: async () => ({ userId: 'u1', permissions: [] }),
    });
    expect((await noPermission.request('/auth/me')).status).toBe(403);
  });

  it('refresh route rotates token over HTTP', async () => {
    const { hono, token } = await signedIn();
    const res = await hono.request('/auth/refresh', {
      method: 'POST', headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json() as { session: { token: string } };
    expect(body.session.token).not.toBe(token);
    expect((await hono.request('/auth/me', { headers: { authorization: `Bearer ${token}` } })).status).toBe(401);
    expect((await hono.request('/auth/me', { headers: { authorization: `Bearer ${body.session.token}` } })).status).toBe(200);
    expect((await hono.request('/auth/refresh', { method: 'POST' })).status).toBe(401);
  });
});

describe('POST /auth/guest/claim (#7)', () => {
  const claimBody = {
    entities: [{ type: 'workout', clientId: '11111111-1111-4111-8111-111111111111', updatedAt: '2026-12-14T09:00:00.000Z' }],
  };
  const claim = (hono: Hono<{ Variables: AuthVariables }>, body: unknown, token?: string) =>
    hono.request('/auth/guest/claim', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });

  it('refuses a claim with no session', async () => {
    const res = await claim(app(), claimBody);
    expect(res.status).toBe(401);
  });

  it('claims for the signed-in account and repeats idempotently', async () => {
    const hono = app();
    const registered = await post(hono, { email: 'guest@example.com', username: 'guestuser', password: 'Passw0rd!123' });
    const { session } = (await registered.json()) as { session: { token: string } };

    const first = await claim(hono, claimBody, session.token);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({
      results: [{ type: 'workout', clientId: claimBody.entities[0]!.clientId, status: 'claimed' }],
    });

    const second = await claim(hono, claimBody, session.token);
    const body = (await second.json()) as { results: Array<{ status: string }> };
    expect(body.results[0]?.status).toBe('already-claimed');
  });

  it('answers per entry when another account owns the row, instead of failing the whole batch', async () => {
    const hono = app();
    const first = await post(hono, { email: 'owner@example.com', username: 'owneruser', password: 'Passw0rd!123' });
    const firstToken = ((await first.json()) as { session: { token: string } }).session.token;
    const second = await post(hono, { email: 'other@example.com', username: 'otheruser', password: 'Passw0rd!123' });
    const secondToken = ((await second.json()) as { session: { token: string } }).session.token;

    expect((await claim(hono, claimBody, firstToken)).status).toBe(200);
    const conflict = await claim(hono, claimBody, secondToken);
    expect(conflict.status).toBe(200);
    expect(await conflict.json()).toEqual({
      results: [{ type: 'workout', clientId: claimBody.entities[0]!.clientId, status: 'conflict' }],
    });
  });
});
