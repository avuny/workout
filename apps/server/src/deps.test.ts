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

  it('allows explicit development and test environments', () => {
    expect(createDeps({ APP_ENV: 'development' }).authService).toBeDefined();
    expect(createDeps({ NODE_ENV: 'test' }).authService).toBeDefined();
  });
});
