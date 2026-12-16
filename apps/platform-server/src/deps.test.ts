import { describe, expect, it } from 'vitest';
import { createDeps } from './deps';

describe('admin seed configuration', () => {
  it('refuses to start when only one seed value is set', async () => {
    await expect(createDeps({ APP_ENV: 'development', ADMIN_EMAIL: 'admin@example.com' })).rejects.toThrow(
      /ADMIN_EMAIL and ADMIN_PASSWORD must be set together/,
    );
    await expect(createDeps({ APP_ENV: 'development', ADMIN_PASSWORD: 'a-long-password' })).rejects.toThrow(
      /must be set together/,
    );
  });

  it('seeds the first admin and leaves an existing account alone on later boots', async () => {
    const first = await createDeps({
      APP_ENV: 'development',
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: 'first-password',
    });
    expect((await first.adminAuth.signIn({ email: 'admin@example.com', password: 'first-password' })).token).toBeTruthy();

    // Same process, same in-memory store: the second boot must not re-hash.
    const again = await first.adminAuth.seed({ email: 'admin@example.com', password: 'second-password' });
    expect(again.created).toBe(false);
    await expect(
      first.adminAuth.signIn({ email: 'admin@example.com', password: 'second-password' }),
    ).rejects.toThrow(/incorrect/);
    expect(
      (await first.adminAuth.signIn({ email: 'admin@example.com', password: 'first-password' })).token,
    ).toBeTruthy();
  });

  it('binds plans/overrides/audit to Postgres when DATABASE_URL is set (#15 slice 6, #27 gap 7)', async () => {
    // Seeded in-memory store: the seed plans answer with no database.
    const memory = await createDeps({ APP_ENV: 'development' });
    expect((await memory.plans.listAdmin()).plans.map((plan) => plan.slug)).toEqual([
      'free',
      'pro',
    ]);
    // With DATABASE_URL the same call goes to Postgres (unreachable
    // here), proving the Drizzle store is bound, not the seed.
    const postgres = await createDeps({
      APP_ENV: 'development',
      DATABASE_URL: 'postgresql://user:pass@localhost:1/workout',
    });
    await expect(postgres.plans.listAdmin()).rejects.toThrow();
    await expect(postgres.overrides.listAdmin()).rejects.toThrow();
    // The audit trail binds the same way (#27 gap 7): no seed answers.
    await expect(postgres.audit.list()).rejects.toThrow();
    expect((await memory.audit.list()).total).toBe(0);
  });

  it('refuses to start outside an explicit development/test environment', async () => {
    await expect(createDeps({ APP_ENV: 'production' })).rejects.toThrow(/Refusing to start/);
  });
});
