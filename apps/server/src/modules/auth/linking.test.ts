import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { registerRoutes, type AuthVariables } from '../../route-builder';
import {
  ProviderTokenInvalidError,
  type ProviderVerifier,
  type VerifiedProviderIdentity,
} from './linking';
import { InMemoryAuthRepository, type StoredUser } from './repository';
import { authRoutes, bearerToken } from './routes';
import { createAuthService } from './service';

/**
 * #6 account linking. The verifier is a test double for the provider
 * port: it maps a token string to the identity a real provider would
 * have proven. No provider is configured in production yet (#4/#5 +
 * owner credentials), and that fail-closed path is tested below too.
 */
const IDENTITIES: Record<string, VerifiedProviderIdentity> = {
  'google-token-a': { subject: 'google-sub-a', email: 'a@b.co', emailVerified: true },
  'google-token-other': { subject: 'google-sub-other', email: 'other@b.co', emailVerified: true },
  'facebook-token-a': { subject: 'facebook-sub-a', email: 'a@b.co', emailVerified: true },
  'apple-token-a': { subject: 'apple-sub-a', email: 'a@b.co', emailVerified: true },
  'google-unverified': { subject: 'google-sub-unverified', email: 'a@b.co', emailVerified: false },
  'google-no-email': { subject: 'google-sub-no-email', email: null, emailVerified: false },
};

const fakeVerifier: ProviderVerifier = {
  async verify(_provider, providerToken) {
    const identity = IDENTITIES[providerToken];
    if (!identity) throw new ProviderTokenInvalidError();
    return identity;
  },
};

function setup(verifier: ProviderVerifier = fakeVerifier) {
  const repository = new InMemoryAuthRepository();
  const service = createAuthService({
    repository,
    mailer: { async sendOtpEmail() { return false; } },
    providerVerifier: verifier,
  });
  return { repository, service };
}

async function registerA(service: ReturnType<typeof setup>['service']) {
  const result = await service.register(
    { email: 'a@b.co', username: 'user_1', password: 'password8' });
  return { user: result.user, token: result.session.token };
}

describe('account linking (#6)', () => {
  it('links a provider from the signed-in account and lists it without the subject', async () => {
    const { service } = setup();
    const { token } = await registerA(service);
    const linked = await service.linkIdentity(
      token, { provider: 'google', providerToken: 'google-token-a' });
    expect(linked.hasPassword).toBe(true);
    expect(linked.signInMethodCount).toBe(2);
    expect(linked.identities).toHaveLength(1);
    expect(linked.identities[0]).toMatchObject({ provider: 'google', email: 'a@b.co' });
    expect(JSON.stringify(linked)).not.toContain('google-sub-a');
    expect(await service.listIdentities(token)).toEqual(linked);
  });

  it('linking the same identity again is idempotent for the owner', async () => {
    const { service } = setup();
    const { token } = await registerA(service);
    await service.linkIdentity(token, { provider: 'google', providerToken: 'google-token-a' });
    const again = await service.linkIdentity(
      token, { provider: 'google', providerToken: 'google-token-a' });
    expect(again.identities).toHaveLength(1);
  });

  it('refuses an identity already linked to another account, generically', async () => {
    const { service } = setup();
    const { token } = await registerA(service);
    await service.linkIdentity(token, { provider: 'google', providerToken: 'google-token-a' });
    const other = await service.register(
      { email: 'other@b.co', username: 'user_2', password: 'password8' });
    await expect(service.linkIdentity(
      other.session.token, { provider: 'google', providerToken: 'google-token-a' },
    )).rejects.toMatchObject({ code: 'IDENTITY_ALREADY_LINKED', status: 409 });
  });

  it('refuses a provider email that belongs to a different account', async () => {
    const { service } = setup();
    await registerA(service);
    const other = await service.register(
      { email: 'other@b.co', username: 'user_2', password: 'password8' });
    // google-token-a proves a@b.co, which is user_1's email: it must not
    // be attached to user_2's account.
    await expect(service.linkIdentity(
      other.session.token, { provider: 'google', providerToken: 'google-token-a' },
    )).rejects.toMatchObject({ code: 'IDENTITY_ALREADY_LINKED', status: 409 });
  });

  it('refuses unverified or missing provider email', async () => {
    const { service } = setup();
    const { token } = await registerA(service);
    await expect(service.linkIdentity(
      token, { provider: 'google', providerToken: 'google-unverified' },
    )).rejects.toMatchObject({ code: 'PROVIDER_EMAIL_UNVERIFIED', status: 400 });
    await expect(service.linkIdentity(
      token, { provider: 'google', providerToken: 'google-no-email' },
    )).rejects.toMatchObject({ code: 'PROVIDER_EMAIL_UNVERIFIED', status: 400 });
  });

  it('fails closed when no provider is configured (the bound default)', async () => {
    const repository = new InMemoryAuthRepository();
    const service = createAuthService({
      repository,
      mailer: { async sendOtpEmail() { return false; } },
    });
    const { token } = await registerA(service);
    await expect(service.linkIdentity(
      token, { provider: 'google', providerToken: 'anything' },
    )).rejects.toMatchObject({ code: 'PROVIDER_NOT_CONFIGURED', status: 503 });
  });

  it('rate limits repeated invalid provider tokens', async () => {
    const { service } = setup();
    const { token } = await registerA(service);
    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(service.linkIdentity(
        token, { provider: 'google', providerToken: 'bogus' },
      )).rejects.toMatchObject({ code: 'PROVIDER_TOKEN_INVALID', status: 401 });
    }
    await expect(service.linkIdentity(
      token, { provider: 'google', providerToken: 'bogus' },
    )).rejects.toMatchObject({ code: 'RATE_LIMITED', status: 429 });
  });

  it('unlinks a provider while another sign-in method remains', async () => {
    const { service } = setup();
    const { token } = await registerA(service);
    await service.linkIdentity(token, { provider: 'google', providerToken: 'google-token-a' });
    const after = await service.unlinkIdentity(token, { provider: 'google' });
    expect(after.identities).toHaveLength(0);
    expect(after.signInMethodCount).toBe(1);
    await expect(service.unlinkIdentity(token, { provider: 'google' }))
      .rejects.toMatchObject({ code: 'IDENTITY_NOT_LINKED', status: 404 });
  });

  it('refuses to unlink the last remaining sign-in method (social-only account)', async () => {
    const { repository, service } = setup();
    // A social-only account (#4 shape): no password, one linked identity.
    const at = new Date();
    const socialOnly: StoredUser = {
      id: crypto.randomUUID(), email: 'social@b.co', username: 'social_1',
      passwordHash: null, emailVerifiedAt: at, createdAt: at, updatedAt: at,
    };
    await repository.create(socialOnly);
    await repository.createIdentity({
      id: crypto.randomUUID(), userId: socialOnly.id, provider: 'google',
      providerSubject: 'google-sub-social', emailAtProvider: 'social@b.co', createdAt: at,
    });
    // Password sign-in against a social-only account fails generically.
    await expect(service.signIn({ identifier: 'social@b.co', password: 'password8' }))
      .rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
    const result = await repository.unlinkIdentity(socialOnly.id, 'google');
    expect(result).toBe('last_method');
    expect(await repository.listIdentities(socialOnly.id)).toHaveLength(1);
  });

  it('parallel unlinks cannot remove the final two methods', async () => {
    const { repository } = setup();
    const at = new Date();
    const socialOnly: StoredUser = {
      id: crypto.randomUUID(), email: 'social@b.co', username: 'social_1',
      passwordHash: null, emailVerifiedAt: at, createdAt: at, updatedAt: at,
    };
    await repository.create(socialOnly);
    for (const provider of ['google', 'facebook'] as const) {
      await repository.createIdentity({
        id: crypto.randomUUID(), userId: socialOnly.id, provider,
        providerSubject: `${provider}-sub-social`, emailAtProvider: 'social@b.co',
        createdAt: at,
      });
    }
    const results = await Promise.all([
      repository.unlinkIdentity(socialOnly.id, 'google'),
      repository.unlinkIdentity(socialOnly.id, 'facebook'),
    ]);
    expect(results.sort()).toEqual(['last_method', 'unlinked']);
    expect(await repository.listIdentities(socialOnly.id)).toHaveLength(1);
  });

  it('same verified email across providers resolves to one account, never a silent merge', async () => {
    const { service } = setup();
    const { user, token } = await registerA(service);
    // Not linked yet: the verified email matches the existing account,
    // so #4 must prompt to link from the signed-in account instead of
    // creating a duplicate or merging silently.
    expect(await service.resolveProviderAccount(
      'google', IDENTITIES['google-token-a'] as VerifiedProviderIdentity,
    )).toEqual({ status: 'link_required', userId: user.id });
    await service.linkIdentity(token, { provider: 'google', providerToken: 'google-token-a' });
    await service.linkIdentity(token, { provider: 'facebook', providerToken: 'facebook-token-a' });
    // Both providers now resolve to the same one account.
    expect(await service.resolveProviderAccount(
      'google', IDENTITIES['google-token-a'] as VerifiedProviderIdentity,
    )).toEqual({ status: 'linked', userId: user.id });
    expect(await service.resolveProviderAccount(
      'facebook', IDENTITIES['facebook-token-a'] as VerifiedProviderIdentity,
    )).toEqual({ status: 'linked', userId: user.id });
    // An unknown verified email is a new account for #4 to create.
    expect(await service.resolveProviderAccount('apple', {
      subject: 'apple-sub-new', email: 'new@b.co', emailVerified: true,
    })).toEqual({ status: 'new_account' });
  });
});

describe('identity routes (#6)', () => {
  function app() {
    const { service } = setup();
    const hono = new Hono<{ Variables: AuthVariables }>();
    registerRoutes(hono, authRoutes(service), {
      authenticate: async (c) => {
        const session = await service.authenticate(bearerToken(c));
        return session
          ? { userId: session.user.id, permissions: session.permissions }
          : null;
      },
    });
    return { hono, service };
  }

  it('requires a session, links, lists and unlinks over HTTP', async () => {
    const { hono, service } = app();
    expect((await hono.request('/auth/identities')).status).toBe(401);
    const { token } = await registerA(service);
    const headers = {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    };
    const linked = await hono.request('/auth/identities/link', {
      method: 'POST', headers,
      body: JSON.stringify({ provider: 'google', providerToken: 'google-token-a' }),
    });
    expect(linked.status).toBe(200);
    expect(await linked.json()).toMatchObject({
      identities: [{ provider: 'google', email: 'a@b.co' }],
      hasPassword: true,
      signInMethodCount: 2,
    });
    const list = await hono.request('/auth/identities', { headers });
    expect(list.status).toBe(200);
    const unlinked = await hono.request('/auth/identities/unlink', {
      method: 'POST', headers, body: JSON.stringify({ provider: 'google' }),
    });
    expect(unlinked.status).toBe(200);
    expect(await unlinked.json()).toMatchObject({ identities: [], signInMethodCount: 1 });
    const again = await hono.request('/auth/identities/unlink', {
      method: 'POST', headers: { ...headers, 'accept-language': 'ar' },
      body: JSON.stringify({ provider: 'google' }),
    });
    expect(again.status).toBe(404);
    const body = (await again.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('IDENTITY_NOT_LINKED');
    expect(body.error.message).toContain('غير مرتبط');
  });
});
