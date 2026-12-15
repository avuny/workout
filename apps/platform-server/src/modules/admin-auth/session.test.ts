import { describe, expect, it } from 'vitest';
import {
  InMemorySlideImageStorage,
  InMemorySlideRepository,
  createSlideService,
} from '@avuny/workout-slides';
import {
  CATALOG_SEED,
  CATALOG_SEED_VERSION,
  InMemoryCatalogRepository,
  createCatalogService,
} from '@avuny/workout-catalog';
import { createApp } from '../../index';
import type { Deps } from '../../deps';
import { InMemoryAdminAuthRepository } from './repository';
import { createAdminAuthService } from './service';
import { createAuditLog } from '../audit/log';
import { createPlanService } from '../plans/service';
import { createOverrideService } from '../overrides/service';

const SEED = { email: 'admin@example.com', password: 'correct horse battery' };
const image = {
  imageUrl: 'https://cdn.example.com/slides/a.webp',
  imageMimeType: 'image/webp' as const,
  imageByteSize: 1024,
};

function clockedDeps(): { deps: Deps; advance: (ms: number) => void } {
  let now = new Date('2026-12-12T00:00:00.000Z');
  const adminAuthRepository = new InMemoryAdminAuthRepository();
  return {
    deps: {
      appEnv: 'development',
      adminAuthRepository,
      adminAuth: createAdminAuthService({ repository: adminAuthRepository, now: () => now }),
      audit: createAuditLog({ now: () => now }),
      plans: createPlanService(),
    overrides: createOverrideService({ plans: createPlanService() }),
      slides: createSlideService({
        repository: new InMemorySlideRepository(),
        storage: new InMemorySlideImageStorage(),
      }),
      catalog: createCatalogService({
        repository: new InMemoryCatalogRepository(CATALOG_SEED, CATALOG_SEED_VERSION),
      }),
    },
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
  };
}

describe('admin session lifetime and revocation', () => {
  it('rejects a token once the session has expired', async () => {
    const { deps, advance } = clockedDeps();
    await deps.adminAuth.seed(SEED);
    const app = createApp(deps);
    const session = await deps.adminAuth.signIn(SEED);
    expect(
      (await app.request('/admin/slides', { headers: { authorization: `Bearer ${session.token}` } })).status,
    ).toBe(200);

    advance(12 * 60 * 60 * 1000 + 1000); // past the 12 hour TTL
    const expired = await app.request('/admin/slides', {
      headers: { authorization: `Bearer ${session.token}` },
    });
    expect(expired.status).toBe(401);
    expect(((await expired.json()) as { error: { code: string } }).error.code).toBe('UNAUTHORIZED');
  });

  it('rejects a token whose admin account has been deactivated', async () => {
    const { deps } = clockedDeps();
    await deps.adminAuth.seed(SEED);
    const app = createApp(deps);
    const session = await deps.adminAuth.signIn(SEED);
    expect(
      (await app.request('/admin/slides', { headers: { authorization: `Bearer ${session.token}` } })).status,
    ).toBe(200);

    const admin = await deps.adminAuthRepository.findByEmail(SEED.email);
    expect(admin).not.toBeNull();
    admin!.isActive = false;

    const after = await app.request('/admin/slides', {
      headers: { authorization: `Bearer ${session.token}` },
    });
    expect(after.status).toBe(401);
  });
});

describe('admin slide request shape', () => {
  it('rejects an update whose fields have the wrong types', async () => {
    const { deps } = clockedDeps();
    await deps.adminAuth.seed(SEED);
    const app = createApp(deps);
    const session = await deps.adminAuth.signIn(SEED);
    const auth = { authorization: `Bearer ${session.token}`, 'content-type': 'application/json' };
    const created = (await (
      await app.request('/admin/slides', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ title: 'One', ...image }),
      })
    ).json()) as { id: string };

    const res = await app.request(`/admin/slides/${created.id}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ title: 42 }),
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('VALIDATION');
  });

  it('rejects a reorder that repeats an id at the contract, before the service', async () => {
    const { deps } = clockedDeps();
    await deps.adminAuth.seed(SEED);
    const app = createApp(deps);
    const session = await deps.adminAuth.signIn(SEED);
    const auth = { authorization: `Bearer ${session.token}`, 'content-type': 'application/json' };
    const first = (await (
      await app.request('/admin/slides', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ title: 'One', ...image }),
      })
    ).json()) as { id: string };
    await app.request('/admin/slides', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ title: 'Two', ...image }),
    });

    const res = await app.request('/admin/slides/reorder', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ slideIds: [first.id, first.id] }),
    });
    // The contract forbids duplicates, so this is a 400 before the service sees it.
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('VALIDATION');
  });
});
