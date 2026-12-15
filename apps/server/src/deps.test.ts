import { describe, expect, it } from 'vitest';
import { createDeps } from './deps';

describe('createDeps fail-closed guard', () => {
  it('throws with no environment set (production default)', () => {
    expect(() => createDeps({})).toThrow(/Refusing to start/);
  });

  it('throws in production even if DATABASE_URL is present but unbound', () => {
    expect(() =>
      createDeps({ APP_ENV: 'production', DATABASE_URL: 'postgres://example.invalid/db' }),
    ).toThrow(/Refusing to start/);
  });

  it('production without Resend config fails naming RESEND_API_KEY and EMAIL_FROM', () => {
    expect(() => createDeps({ APP_ENV: 'production' })).toThrow(/RESEND_API_KEY/);
    expect(() => createDeps({ APP_ENV: 'production' })).toThrow(/EMAIL_FROM/);
  });

  it('partial Resend config fails closed even in development', () => {
    expect(() => createDeps({ APP_ENV: 'development', RESEND_API_KEY: 're_placeholder' }))
      .toThrow(/EMAIL_FROM/);
  });

  it('allows explicit development and test environments', () => {
    expect(createDeps({ APP_ENV: 'development' }).authService).toBeDefined();
    expect(createDeps({ NODE_ENV: 'test' }).authService).toBeDefined();
  });
});
