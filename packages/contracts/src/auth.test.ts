import { describe, expect, it } from 'vitest';
import { authErrorMessages, registerRequestSchema } from './auth';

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
