import { describe, expect, it } from 'vitest';
import {
  CATALOG_SEED,
  CATALOG_SEED_VERSION,
  InMemoryCatalogRepository,
  createCatalogService,
} from '@avuny/workout-catalog';
import {
  InMemorySlideImageStorage,
  InMemorySlideRepository,
  createSlideService,
} from '@avuny/workout-slides';
import type { AdminAuditResponse, Permission } from '@avuny/workout-contracts';
import { InMemoryAuditRepository } from '@avuny/workout-db';
import { createApp } from '../../index';
import type { Deps } from '../../deps';
import { InMemoryAdminAuthRepository } from '../admin-auth/repository';
import { createAdminAuthService } from '../admin-auth/service';
import { createAuditLog, resourceFromPath, type AuditLog } from './log';
import { createPlanService } from '../plans/service';
import { createOverrideService } from '../overrides/service';

const SEED = { email: 'admin@example.com', password: 'correct horse battery' };

function deps(audit: AuditLog = createAuditLog()): Deps {
  const adminAuthRepository = new InMemoryAdminAuthRepository();
  return {
    appEnv: 'development',
    adminAuthRepository,
    adminAuth: createAdminAuthService({ repository: adminAuthRepository }),
    slides: createSlideService({
      repository: new InMemorySlideRepository(),
      storage: new InMemorySlideImageStorage(),
    }),
    catalog: createCatalogService({
      repository: new InMemoryCatalogRepository(CATALOG_SEED, CATALOG_SEED_VERSION),
    }),
    audit,
    plans: createPlanService(),
    overrides: createOverrideService({ plans: createPlanService() }),
  };
}

async function signedIn(audit?: AuditLog) {
  const d = deps(audit);
  await d.adminAuth.seed(SEED);
  const session = await d.adminAuth.signIn(SEED);
  return { ...d, app: createApp(d), token: session.token };
}

function auth(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
}

const NEW_EXERCISE = {
  name: 'Audit Test Row',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: ['triceps'],
  exerciseType: 'weight-reps',
  assetUrl: null,
};

async function createExercise(app: ReturnType<typeof createApp>, token: string, name: string) {
  return app.request('/admin/catalog/exercises', {
    method: 'POST',
    headers: auth(token),
    body: JSON.stringify({ ...NEW_EXERCISE, name }),
  });
}

describe('admin audit trail (#27)', () => {
  it('records a successful catalog create with the acting admin and route', async () => {
    const { app, token, adminAuth } = await signedIn();
    const created = await createExercise(app, token, 'audit-create');
    expect(created.status).toBe(201);

    const session = await adminAuth.session(token);
    const res = await app.request('/admin/audit', { headers: auth(token) });
    expect(res.status).toBe(200);
    const body = (await res.json()) as AdminAuditResponse;
    expect(body.total).toBe(1);
    expect(body.entries).toHaveLength(1);
    expect(body.entries[0]).toMatchObject({
      actorAdminId: session.admin.id,
      action: 'create',
      method: 'POST',
      path: '/admin/catalog/exercises',
      resource: 'catalog',
    });
    const createdId = ((await created.json()) as { id: string }).id;
    expect(body.entries[0]?.resourceId).toBe(createdId);
  });

  it('records nothing when the write is refused', async () => {
    const audit = createAuditLog();
    const d = deps(audit);
    await d.adminAuth.seed(SEED);
    // Authenticated, but without catalog:write: the handler never runs.
    const app = createApp(d, {
      authenticate: async () => ({ userId: crypto.randomUUID(), permissions: ['audit:read'] as Permission[] }),
    });
    const res = await app.request('/admin/catalog/exercises', {
      method: 'POST',
      headers: auth('any-token'),
      body: JSON.stringify(NEW_EXERCISE),
    });
    expect(res.status).toBe(403);
    expect((await audit.list()).total).toBe(0);
    expect((await audit.list()).entries).toHaveLength(0);
  });

  it('names the record an update and a delete touched', async () => {
    const { app, token } = await signedIn();
    const created = await createExercise(app, token, 'Audit Target Row');
    const id = ((await created.json()) as { id: string }).id;

    expect(
      (
        await app.request(`/admin/catalog/exercises/${id}`, {
          method: 'PATCH',
          headers: auth(token),
          body: JSON.stringify({ name: 'Audit Target Renamed' }),
        })
      ).status,
    ).toBe(200);
    expect(
      (await app.request(`/admin/catalog/exercises/${id}`, { method: 'DELETE', headers: auth(token) }))
        .status,
    ).toBe(200);

    const trail = (await (await app.request('/admin/audit', { headers: auth(token) })).json()) as AdminAuditResponse;
    expect(trail.entries[0]).toMatchObject({ action: 'delete', resourceId: id });
    expect(trail.entries[1]).toMatchObject({ action: 'update', resourceId: id });
  });

  it('a failing audit write never fails a mutation that already committed', async () => {
    const audit = createAuditLog();
    const throwing = { ...audit, record: async () => { throw new Error('audit store unavailable'); } };
    const d = deps(throwing);
    await d.adminAuth.seed(SEED);
    const session = await d.adminAuth.signIn(SEED);
    const app = createApp(d);
    const errors: string[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => { errors.push(args.map(String).join(' ')); };
    try {
      const res = await app.request('/admin/catalog/exercises', {
        method: 'POST',
        headers: auth(session.token),
        body: JSON.stringify(NEW_EXERCISE),
      });
      expect(res.status).toBe(201);
      const list = (await (await app.request('/admin/catalog/exercises', { headers: auth(session.token) })).json()) as { exercises: unknown[] };
      expect(list.exercises.length).toBeGreaterThan(0);
      expect(errors.join(' ')).toContain('audit record failed');
    } finally {
      console.error = original;
    }
  });

  it('floors a fractional cap instead of throwing on the first record', async () => {
    const audit = createAuditLog({ limit: 1.5 });
    expect((await audit.list()).limit).toBe(1);
    await expect(
      audit.record({
        principal: { userId: crypto.randomUUID(), permissions: [] },
        method: 'post',
        path: '/admin/catalog/exercises',
        resourceId: null,
      }),
    ).resolves.toMatchObject({ resource: 'catalog' });
  });

  it('records nothing when the handler refuses the payload', async () => {
    const audit = createAuditLog();
    const { app, token } = await signedIn(audit);
    // Permission passes, the service rejects the body: no change, no entry.
    const res = await app.request('/admin/catalog/exercises', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ name: '', equipment: 'barbell' }),
    });
    expect(res.status).toBe(400);
    expect((await audit.list()).total).toBe(0);
  });

  it('keeps the newest entries first and windows the read at the limit', async () => {
    const audit = createAuditLog({ limit: 2 });
    const { app, token } = await signedIn(audit);
    expect((await createExercise(app, token, 'audit-1')).status).toBe(201);
    expect((await createExercise(app, token, 'audit-2')).status).toBe(201);
    expect((await createExercise(app, token, 'audit-3')).status).toBe(201);

    const res = await app.request('/admin/audit', { headers: auth(token) });
    const body = (await res.json()) as AdminAuditResponse;
    expect(body.total).toBe(3);
    expect(body.limit).toBe(2);
    expect(body.entries).toHaveLength(2);
    expect(body.entries[0]?.at >= body.entries[1]!.at).toBe(true);
    expect(body.entries[0]?.id).not.toBe(body.entries[1]?.id);
  });

  it('survives a store reopen: a fresh log over the same store reads the trail (#27 gap 7)', async () => {
    const repository = new InMemoryAuditRepository();
    const { app, token } = await signedIn(createAuditLog({ repository }));
    expect((await createExercise(app, token, 'audit-durable')).status).toBe(201);

    // A restart is a new log with no entries of its own; only the
    // store carries the trail. The Postgres binding makes that real
    // across processes, this pins the shape it relies on.
    const reopened = createAuditLog({ repository });
    const { entries, total } = await reopened.list();
    expect(total).toBe(1);
    expect(entries[0]).toMatchObject({ action: 'create', resource: 'catalog' });
  });

  it('requires audit:read to read the trail', async () => {
    const d = deps();
    await d.adminAuth.seed(SEED);
    const app = createApp(d, {
      authenticate: async () => ({ userId: crypto.randomUUID(), permissions: ['catalog:write'] as Permission[] }),
    });
    const res = await app.request('/admin/audit', { headers: auth('any-token') });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('FORBIDDEN');
  });

  it('records a slide mutation under its own resource, so the trail is not catalog-only', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/slides', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({
        title: 'Audit slide',
        subtitle: null,
        imageUrl: 'https://example.com/audit-slide.png',
        imageMimeType: 'image/png',
        imageByteSize: 1024,
      }),
    });
    expect([200, 201]).toContain(res.status);
    const trail = (await (await app.request('/admin/audit', { headers: auth(token) })).json()) as AdminAuditResponse;
    expect(trail.entries[0]?.resource).toBe('slides');
    expect(trail.entries[0]?.action).toBe('create');
  });

  it('derives the resource from the first segment under /admin', () => {
    expect(resourceFromPath('/admin/catalog/exercises')).toBe('catalog');
    expect(resourceFromPath('/admin/catalog/exercises/:id')).toBe('catalog');
    expect(resourceFromPath('/admin/slides/:id')).toBe('slides');
    expect(resourceFromPath('/health')).toBe('health');
  });
});
