import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerRoutes, type AuthVariables } from '../../route-builder';
import { InMemoryAuthRepository } from './repository';
import { authRoutes, bearerToken } from './routes';
import { createAuthService } from './service';

/**
 * #3 criterion 4, "never logged": the server has no logger today, so a code
 * read says the password is safe. That is not evidence. This run spies every
 * console method through a real registration, sign-in and failed sign-in and
 * fails if the password appears in anything written, so the next log line
 * added anywhere on that path is caught here instead of in production.
 */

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

const PASSWORD = 'password8-not-logged';

function spyConsole() {
  const methods = ['log', 'info', 'warn', 'error', 'debug', 'trace'] as const;
  return methods.map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
}

function written(spies: ReturnType<typeof spyConsole>): string {
  return JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('registration never logs the password (#3 criterion 4)', () => {
  it('writes nothing containing the password through register, sign-in and a failed sign-in', async () => {
    const spies = spyConsole();
    const hono = app();

    const registered = await hono.request('/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'log@b.co', username: 'log_user', password: PASSWORD }),
    });
    expect(registered.status).toBe(201);

    const signedIn = await hono.request('/auth/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: 'log@b.co', password: PASSWORD }),
    });
    expect(signedIn.status).toBe(200);

    const failed = await hono.request('/auth/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: 'log@b.co', password: `${PASSWORD}-wrong` }),
    });
    expect(failed.status).toBe(401);

    const out = written(spies);
    expect(out).not.toContain(PASSWORD);
    expect(out).not.toContain(`${PASSWORD}-wrong`);
  });
});
