import { describe, expect, it } from 'vitest';
import { authErrorMessages, registerRequestSchema } from './auth';

describe('registerRequestSchema', () => {
  it('accepts a valid email and 8+ character password, normalising email', () => {
    expect(
      registerRequestSchema.parse({ email: '  User@Example.COM ', password: 'password8' }),
    ).toEqual({ email: 'user@example.com', password: 'password8' });
  });
  it('rejects an invalid email', () => {
    expect(registerRequestSchema.safeParse({ email: 'not-an-email', password: 'password8' }).success).toBe(false);
  });
  it('rejects a password shorter than 8 characters', () => {
    expect(registerRequestSchema.safeParse({ email: 'a@b.co', password: 'short' }).success).toBe(false);
  });
  it('has en/ar messages for duplicate email', () => {
    expect(authErrorMessages.EMAIL_ALREADY_REGISTERED.en).toContain('already exists');
    expect(authErrorMessages.EMAIL_ALREADY_REGISTERED.ar.length).toBeGreaterThan(0);
  });
});
