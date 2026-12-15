import { describe, expect, it } from 'vitest';
import {
  authErrorMessages,
  linkIdentityRequestSchema,
  linkedIdentitiesResponseSchema,
  registerRequestSchema,
  unlinkIdentityRequestSchema,
} from './auth';

describe('registerRequestSchema', () => {
  it('accepts a valid email and 8+ character password, normalising email', () => {
    expect(
      registerRequestSchema.parse({ email: '  User@Example.COM ', username: ' User_1 ', password: 'password8' }),
    ).toEqual({ email: 'user@example.com', username: 'user_1', password: 'password8' });
  });
  it('rejects an invalid email', () => {
    expect(registerRequestSchema.safeParse({ email: 'not-an-email', username: 'user_1', password: 'password8' }).success).toBe(false);
  });
  it('rejects a password shorter than 8 characters', () => {
    expect(registerRequestSchema.safeParse({ email: 'a@b.co', username: 'user_1', password: 'short' }).success).toBe(false);
  });
  it('rejects invalid usernames', () => {
    expect(registerRequestSchema.safeParse({ email: 'a@b.co', username: 'ab', password: 'password8' }).success).toBe(false);
    expect(registerRequestSchema.safeParse({ email: 'a@b.co', username: 'bad name!', password: 'password8' }).success).toBe(false);
  });
  it('has en/ar messages for duplicate email and OTP errors', () => {
    expect(authErrorMessages.OTP_INVALID.ar.length).toBeGreaterThan(0);
    expect(authErrorMessages.USERNAME_ALREADY_TAKEN.en).toContain('taken');
    expect(authErrorMessages.EMAIL_ALREADY_REGISTERED.en).toContain('already exists');
    expect(authErrorMessages.EMAIL_ALREADY_REGISTERED.ar.length).toBeGreaterThan(0);
  });
});

describe('account linking schemas (#6)', () => {
  it('accepts a link request for a known provider with a token', () => {
    expect(linkIdentityRequestSchema.parse({ provider: 'google', providerToken: 'tok' }))
      .toEqual({ provider: 'google', providerToken: 'tok' });
    expect(linkIdentityRequestSchema.safeParse({ provider: 'instagram', providerToken: 'tok' }).success)
      .toBe(false);
    expect(linkIdentityRequestSchema.safeParse({ provider: 'google', providerToken: '' }).success)
      .toBe(false);
  });
  it('accepts an unlink request and a linked-identities response', () => {
    expect(unlinkIdentityRequestSchema.parse({ provider: 'apple' })).toEqual({ provider: 'apple' });
    expect(linkedIdentitiesResponseSchema.parse({
      identities: [{ provider: 'google', email: 'a@b.co', linkedAt: '2026-12-15T00:00:00.000Z' }],
      hasPassword: true,
      signInMethodCount: 2,
    }).signInMethodCount).toBe(2);
  });
  it('has en/ar messages for the linking errors, incl. last-method refusal', () => {
    expect(authErrorMessages.UNLINK_LAST_METHOD.en).toContain('last remaining sign-in method');
    expect(authErrorMessages.UNLINK_LAST_METHOD.ar.length).toBeGreaterThan(0);
    expect(authErrorMessages.IDENTITY_ALREADY_LINKED.ar.length).toBeGreaterThan(0);
    expect(authErrorMessages.PROVIDER_NOT_CONFIGURED.en).toContain('not available yet');
  });
});
