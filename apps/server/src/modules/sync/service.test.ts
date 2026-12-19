import { describe, expect, it } from 'vitest';
import type { Plan, SyncChange } from '@avuny/workout-contracts';
import { InMemoryEntitlementsRepository } from '../entitlements/repository';
import { createEntitlementsService } from '../entitlements/service';
import {
  InMemorySyncRepository,
  SyncNotPersistedError,
  type SyncRepository,
} from './repository';
import {
  createSyncService,
  SyncFeatureNotEnabledError,
  type SyncService,
} from './service';

const USER_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_USER_ID = '55555555-5555-4555-8555-555555555555';
const NOW = new Date('2026-12-15T12:00:00.000Z');

let seq = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

/** Default plan with the sync feature and tight caps, for limit tests. */
function syncPlan(patch: Partial<Plan> = {}): Plan {
  return {
    id: '00000000-0000-4000-8000-0000000000aa',
    createdAt: '2026-12-15T00:00:00.000Z',
    updatedAt: '2026-12-15T00:00:00.000Z',
    deletedAt: null,
    slug: 'sync-capped',
    name: 'Sync capped',
    description: null,
    isDefault: true,
    isActive: true,
    sortOrder: 0,
    features: ['sync'],
    limits: {
      'max-templates': 2,
      'max-exercises-per-workout': 2,
      'max-custom-exercises': 1,
    },
    ...patch,
  };
}

/**
 * The sync suites exercise push/pull semantics, so they bind the
 * in-memory store as a stand-in for the durable one: `durable: true`
 * is what a store that survives a restart reports, and production
 * wiring never passes it (see SyncNotPersistedError and the refusal
 * test at the end of this file).
 */
function service(
  plans: Plan[] = [syncPlan()],
  repository = new InMemorySyncRepository({ durable: true }),
): { sync: SyncService; repository: InMemorySyncRepository } {
  return {
    repository,
    sync: createSyncService({
      repository,
      entitlements: createEntitlementsService({
        repository: new InMemoryEntitlementsRepository(plans),
        now: () => NOW,
      }),
      now: () => NOW,
    }),
  };
}

function change(patch: Partial<SyncChange> = {}): SyncChange {
  const recordId = patch.recordId ?? uuid();
  return {
    table: 'workouts',
    operation: 'upsert',
    payload: {
      id: recordId,
      owner_user_id: USER_ID,
      title: 'Leg day',
      updated_at: '2026-12-15T11:00:00.000Z',
      deleted_at: null,
    },
    idempotencyKey: uuid(),
    clientUpdatedAt: '2026-12-15T11:00:00.000Z',
    ...patch,
    recordId,
  };
}

const template = (patch: Partial<SyncChange> = {}): SyncChange => {
  const recordId = patch.recordId ?? uuid();
  return change({
    table: 'workout_templates',
    payload: {
      id: recordId,
      owner_user_id: USER_ID,
      is_example: 0,
      title: 'Push day',
      updated_at: '2026-12-15T11:00:00.000Z',
      deleted_at: null,
    },
    ...patch,
    recordId,
  });
};

describe('sync service (#16 server slice)', () => {
  it('accepts a push and pulls it back since a null cursor', async () => {
    const { sync } = service();
    const pushed = change();
    const res = await sync.push(USER_ID, { changes: [pushed] });
    expect(res.acceptedKeys).toEqual([pushed.idempotencyKey]);
    expect(res.rejected).toEqual([]);
    expect(res.serverTime).toBe(NOW.toISOString());

    const pull = await sync.pull(USER_ID, { cursor: null });
    expect(pull.changes).toHaveLength(1);
    expect(pull.changes[0]).toMatchObject({
      table: 'workouts',
      recordId: pushed.recordId,
      operation: 'upsert',
      serverUpdatedAt: NOW.toISOString(),
    });
    expect(pull.nextCursor).toBe(res.cursor);

    // Pulling since that cursor returns nothing new.
    const again = await sync.pull(USER_ID, { cursor: pull.nextCursor });
    expect(again.changes).toEqual([]);
    expect(again.nextCursor).toBe(pull.nextCursor);
  });

  it('pull cursor never skips a change pushed during the pull', async () => {
    const repository = new InMemorySyncRepository({ durable: true });
    const { sync } = service([syncPlan()], repository);
    const first = await sync.push(USER_ID, { changes: [change()] });

    // Another device pushes after this pull has listed its (empty)
    // rows but before it reads the cursor: that change was not in
    // `changes`, so nextCursor must not advance past it.
    const concurrent = change();
    let interleaved = false;
    const racing: SyncRepository = {
      transact: (userId, fn) => repository.transact(userId, fn),
      listSince: async (userId, afterSeq) => {
        const rows = await repository.listSince(userId, afterSeq);
        if (!interleaved) {
          interleaved = true;
          await sync.push(USER_ID, { changes: [concurrent] });
        }
        return rows;
      },
      currentSeq: (userId) => repository.currentSeq(userId),
    };
    const pulling = createSyncService({
      repository: racing,
      entitlements: createEntitlementsService({
        repository: new InMemoryEntitlementsRepository([syncPlan()]),
        now: () => NOW,
      }),
      now: () => NOW,
    });

    const pull = await pulling.pull(USER_ID, { cursor: first.cursor });
    expect(pull.changes).toEqual([]);
    expect(pull.nextCursor).toBe(first.cursor);

    // The interleaved change is still reachable from that cursor.
    const next = await sync.pull(USER_ID, { cursor: pull.nextCursor });
    expect(next.changes.map((c) => c.recordId)).toEqual([concurrent.recordId]);
  });

  it('dedupes a retried push by idempotency key, applying nothing twice', async () => {
    const { sync } = service();
    const first = template();
    await sync.push(USER_ID, { changes: [first] });
    // Same key, mutated payload: the retry is accepted as already
    // seen and the stored row is the first write, not the mutation.
    const retry = {
      ...first,
      payload: { ...first.payload, title: 'Mutated on retry' },
    };
    const res = await sync.push(USER_ID, { changes: [retry] });
    expect(res.acceptedKeys).toEqual([first.idempotencyKey]);
    const pull = await sync.pull(USER_ID, { cursor: null });
    expect(pull.changes).toHaveLength(1);
    expect(pull.changes[0]?.payload.title).toBe('Push day');
  });

  it('last write wins on server time, never the device clock', async () => {
    const { sync } = service();
    const recordId = uuid();
    await sync.push(USER_ID, {
      changes: [
        change({
          recordId,
          clientUpdatedAt: '2026-12-15T23:59:00.000Z', // clock far ahead
          payload: {
            id: recordId,
            owner_user_id: USER_ID,
            title: 'First accepted',
            deleted_at: null,
          },
        }),
      ],
    });
    await sync.push(USER_ID, {
      changes: [
        change({
          recordId,
          clientUpdatedAt: '2026-12-15T01:00:00.000Z', // clock behind
          payload: {
            id: recordId,
            owner_user_id: USER_ID,
            title: 'Second accepted wins',
            deleted_at: null,
          },
        }),
      ],
    });
    const pull = await sync.pull(USER_ID, { cursor: null });
    expect(pull.changes).toHaveLength(1);
    expect(pull.changes[0]?.payload.title).toBe('Second accepted wins');
    expect(pull.changes[0]?.serverUpdatedAt).toBe(NOW.toISOString());
  });

  it('stores deletes as tombstones and pulls them since the cursor', async () => {
    const { sync } = service();
    const created = change();
    const first = await sync.push(USER_ID, { changes: [created] });
    const tombstone = change({
      recordId: created.recordId,
      operation: 'delete',
      payload: {
        id: created.recordId,
        owner_user_id: USER_ID,
        deleted_at: '2026-12-15T11:30:00.000Z',
      },
    });
    await sync.push(USER_ID, { changes: [tombstone] });

    const pull = await sync.pull(USER_ID, { cursor: first.cursor });
    expect(pull.changes).toHaveLength(1);
    expect(pull.changes[0]).toMatchObject({
      recordId: created.recordId,
      operation: 'delete',
    });
    expect(pull.changes[0]?.payload.deleted_at).toBe(
      '2026-12-15T11:30:00.000Z',
    );
  });

  it('refuses push and pull without the sync feature, storing nothing', async () => {
    const free = syncPlan({ features: [] });
    const { sync, repository } = service([free]);
    await expect(
      sync.push(USER_ID, { changes: [change()] }),
    ).rejects.toBeInstanceOf(SyncFeatureNotEnabledError);
    await expect(sync.pull(USER_ID, { cursor: null })).rejects.toMatchObject({
      code: 'FEATURE_NOT_ENABLED',
      status: 403,
    });
    expect(await repository.currentSeq(USER_ID)).toBe(0);
    expect(await repository.listSince(USER_ID, 0)).toEqual([]);
  });

  it('rejects an over-limit template create per change, no partial insert', async () => {
    const { sync } = service(); // max-templates = 2
    const batch = [template(), template(), template()];
    const res = await sync.push(USER_ID, { changes: batch });
    expect(res.acceptedKeys).toEqual([
      batch[0]!.idempotencyKey,
      batch[1]!.idempotencyKey,
    ]);
    expect(res.rejected).toEqual([
      expect.objectContaining({
        idempotencyKey: batch[2]!.idempotencyKey,
        code: 'LIMIT_EXCEEDED',
        limit: 'max-templates',
        cap: 2,
        count: 2,
      }),
    ]);
    const pull = await sync.pull(USER_ID, { cursor: null });
    expect(pull.changes).toHaveLength(2);
  });

  it('charges each create to the limit it names', async () => {
    const { sync } = service();
    const customExercise = (): SyncChange => {
      const recordId = uuid();
      return change({
        table: 'exercises',
        payload: {
          id: recordId,
          owner_user_id: USER_ID,
          is_custom: 1,
          name: 'Sled push',
          deleted_at: null,
        },
        recordId,
      });
    };
    const workoutId = uuid();
    const workoutExercise = (): SyncChange => {
      const recordId = uuid();
      return change({
        table: 'workout_exercises',
        payload: {
          id: recordId,
          workout_id: workoutId,
          exercise_id: uuid(),
          deleted_at: null,
        },
        recordId,
      });
    };
    // max-custom-exercises = 1, max-exercises-per-workout = 2.
    const res = await sync.push(USER_ID, {
      changes: [
        customExercise(),
        customExercise(),
        workoutExercise(),
        workoutExercise(),
        workoutExercise(),
      ],
    });
    expect(res.acceptedKeys).toHaveLength(3);
    expect(res.rejected).toEqual([
      expect.objectContaining({
        code: 'LIMIT_EXCEEDED',
        limit: 'max-custom-exercises',
        cap: 1,
        count: 1,
      }),
      expect.objectContaining({
        code: 'LIMIT_EXCEEDED',
        limit: 'max-exercises-per-workout',
        cap: 2,
        count: 2,
      }),
    ]);
  });

  it('does not charge updates or deletes, and a delete frees the slot', async () => {
    const { sync } = service();
    const a = template();
    const b = template();
    await sync.push(USER_ID, { changes: [a, b] }); // at cap 2
    // Updating an existing template at the cap is not a create.
    const update = template({
      recordId: a.recordId,
      payload: { ...a.payload, title: 'Renamed' },
    });
    expect((await sync.push(USER_ID, { changes: [update] })).rejected).toEqual(
      [],
    );
    // Deleting one frees a slot for the next create.
    const del = template({
      recordId: b.recordId,
      operation: 'delete',
      payload: { ...b.payload, deleted_at: '2026-12-15T11:30:00.000Z' },
    });
    await sync.push(USER_ID, { changes: [del] });
    const res = await sync.push(USER_ID, { changes: [template()] });
    expect(res.rejected).toEqual([]);
    expect(res.acceptedKeys).toHaveLength(1);
  });

  it('a rejected key is not recorded: the retry after an upgrade lands', async () => {
    const repository = new InMemorySyncRepository({ durable: true });
    const { sync } = service([syncPlan()], repository);
    await sync.push(USER_ID, { changes: [template(), template()] });
    const overLimit = template();
    const refused = await sync.push(USER_ID, { changes: [overLimit] });
    expect(refused.rejected).toHaveLength(1);

    const upgraded = service(
      [
        syncPlan({
          limits: {
            'max-templates': null,
            'max-exercises-per-workout': null,
            'max-custom-exercises': null,
          },
        }),
      ],
      repository,
    ).sync;
    const retry = await upgraded.push(USER_ID, { changes: [overLimit] });
    expect(retry.acceptedKeys).toEqual([overLimit.idempotencyKey]);
    expect(retry.rejected).toEqual([]);
  });

  it('count and insert are atomic: concurrent creates cannot both pass', async () => {
    const { sync } = service([
      syncPlan({
        limits: {
          'max-templates': 1,
          'max-exercises-per-workout': null,
          'max-custom-exercises': null,
        },
      }),
    ]);
    const [a, b] = await Promise.all([
      sync.push(USER_ID, { changes: [template()] }),
      sync.push(USER_ID, { changes: [template()] }),
    ]);
    const accepted = [...a.acceptedKeys, ...b.acceptedKeys];
    const rejected = [...a.rejected, ...b.rejected];
    expect(accepted).toHaveLength(1);
    expect(rejected).toEqual([
      expect.objectContaining({ code: 'LIMIT_EXCEEDED', cap: 1, count: 1 }),
    ]);
  });

  it('partial acceptance: valid changes land beside typed rejections', async () => {
    const { sync } = service();
    const good = change();
    const foreign = change({
      payload: {
        id: uuid(),
        owner_user_id: OTHER_USER_ID,
        deleted_at: null,
      },
    });
    foreign.payload.id = foreign.recordId;
    const catalog = change({
      table: 'exercises',
      payload: { id: '', is_custom: 0, deleted_at: null },
    });
    catalog.payload.id = catalog.recordId;
    const res = await sync.push(USER_ID, {
      changes: [foreign, good, catalog],
    });
    expect(res.acceptedKeys).toEqual([good.idempotencyKey]);
    expect(res.rejected).toEqual([
      expect.objectContaining({
        idempotencyKey: foreign.idempotencyKey,
        code: 'VALIDATION',
      }),
      expect.objectContaining({
        idempotencyKey: catalog.idempotencyKey,
        code: 'VALIDATION',
      }),
    ]);
    const pull = await sync.pull(USER_ID, { cursor: null });
    expect(pull.changes.map((c) => c.recordId)).toEqual([good.recordId]);
  });

  it('isolates users and rejects an unrecognised cursor', async () => {
    const { sync } = service();
    await sync.push(USER_ID, { changes: [change()] });
    const other = await sync.pull(OTHER_USER_ID, { cursor: null });
    expect(other.changes).toEqual([]);
    await expect(
      sync.pull(USER_ID, { cursor: 'not-a-cursor' }),
    ).rejects.toMatchObject({ code: 'VALIDATION', status: 400 });
  });
});

describe('sync without a durable store', () => {
  // The default construction is the production wiring's, and it
  // refuses. Proven at this layer too because this is where a future
  // binding swaps in: a Drizzle repository replaces the store and the
  // refusal goes with it, while the service contract stays the same.
  it('refuses push and pull, naming the migration and the binding', async () => {
    const { sync } = service([syncPlan()], new InMemorySyncRepository());
    await expect(sync.push(USER_ID, { changes: [change()] })).rejects.toThrow(
      SyncNotPersistedError,
    );
    await expect(sync.pull(USER_ID, { cursor: null })).rejects.toThrow(
      SyncNotPersistedError,
    );
    // The message is the handover: it names which migration and which
    // binding are missing, so the next person does not have to
    // rediscover why sync is off.
    await expect(sync.push(USER_ID, { changes: [change()] })).rejects.toThrow(
      /0008_sync_records\.sql/,
    );
    await expect(sync.push(USER_ID, { changes: [change()] })).rejects.toThrow(
      /apps\/server\/src\/deps\.ts/,
    );
  });

  it('a plan without sync is refused by the feature gate, before the store is reached', async () => {
    // The two refusals sit in this order, and both are refusals: a
    // plan without the feature answers FEATURE_NOT_ENABLED (403) and
    // never touches the store, while a plan with the feature on a
    // non-durable store answers SYNC_NOT_PERSISTED (503). No
    // combination of plan and store gets a 200 from a store that would
    // lose the batch.
    const { sync } = service(
      [syncPlan({ features: [] })],
      new InMemorySyncRepository(),
    );
    await expect(sync.push(USER_ID, { changes: [change()] })).rejects.toThrow(
      SyncFeatureNotEnabledError,
    );
  });
});
