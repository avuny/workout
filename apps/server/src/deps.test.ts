import { describe, expect, it } from 'vitest';
import { createDeps } from './deps';

const PROD_ENV = {
  APP_ENV: 'production',
  DATABASE_URL: 'postgresql://user:pass@host-pooler.example.com/db?sslmode=require',
  OTP_SECRET: 'x'.repeat(64),
  RESEND_API_KEY: 're_test_placeholder',
  EMAIL_FROM: 'Workout <no-reply@example.com>',
};

describe('createDeps fail-closed guard', () => {
  it('throws naming APP_ENV when no environment is set', () => {
    expect(() => createDeps({})).toThrow(/APP_ENV/);
  });

  it('names every missing production variable, never values', () => {
    expect(() => createDeps({ APP_ENV: 'production' })).toThrow(
      /DATABASE_URL, OTP_SECRET, RESEND_API_KEY, EMAIL_FROM/,
    );
    expect(() =>
      createDeps({ APP_ENV: 'production', DATABASE_URL: PROD_ENV.DATABASE_URL }),
    ).toThrow(/OTP_SECRET, RESEND_API_KEY, EMAIL_FROM/);
  });

  it('rejects a short OTP_SECRET by name', () => {
    expect(() => createDeps({ ...PROD_ENV, OTP_SECRET: 'short' })).toThrow(/OTP_SECRET/);
  });

  it('binds production deps when every variable is present', () => {
    const deps = createDeps(PROD_ENV);
    expect(deps.authService).toBeDefined();
    expect(deps.corsOrigins).toEqual([]);
  });

  it('binds production entitlements to Postgres, local to the seed (#15 slice 6)', async () => {
    // Local: guest entitlements resolve from the seeded defaults.
    const local = createDeps({ APP_ENV: 'development' });
    expect(await local.entitlements.getEntitlements(null)).toMatchObject({
      plan: 'free',
      source: 'guest',
    });
    // Production: the same call goes to Postgres (unreachable here),
    // proving the shared plans store is bound, not the seed.
    const prod = createDeps({
      ...PROD_ENV,
      DATABASE_URL: 'postgresql://user:pass@localhost:1/workout',
    });
    await expect(prod.entitlements.getEntitlements(null)).rejects.toThrow();
  });

  it('parses CORS_ORIGINS and allows explicit development/test', () => {
    const deps = createDeps({
      APP_ENV: 'development',
      CORS_ORIGINS: 'https://admin.example.com, https://app.example.com',
    });
    expect(deps.authService).toBeDefined();
    expect(deps.corsOrigins).toEqual([
      'https://admin.example.com',
      'https://app.example.com',
    ]);
    expect(createDeps({ NODE_ENV: 'test' }).authService).toBeDefined();
  });
});
