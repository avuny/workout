import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real engine, real transactions: the queue's whole job is the order statements
// reach one connection, which a fake would decide for itself.
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
// The stores, not the screens: the feature indexes re-export screen components,
// which pull expo-sqlite into a node test. What is under test here is the store's
// transaction plumbing, so the store modules are imported directly and the
// no-restricted-imports rule is waived for these two lines only (#292).
/* eslint-disable no-restricted-imports */
import { CATALOG_SEED } from '../features/exercises/lib/catalog-seed';
import { createSqliteExerciseRepository } from '../features/exercises/lib/sqlite-repository';
import { createSqliteWorkoutTemplateRepository } from '../features/workout-templates/lib/sqlite-repository';
import type { WorkoutTemplateDb } from '../features/workout-templates/lib/sqlite-repository';
/* eslint-enable no-restricted-imports */
import { queueHandle } from './connection-queue';
import { LOCAL_MIGRATIONS } from './migrations';

const NOW = '2026-12-20T00:00:00.000Z';
const dir = mkdtempSync(join(tmpdir(), 'workout-queue-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

type Queued = WorkoutTemplateDb;

/** The `node:sqlite` adapter, with expo's BEGIN/COMMIT/ROLLBACK contract. */
function transactional(db: InstanceType<typeof DatabaseSync>): Queued {
  const direct: Queued = {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params) {
      return db.prepare(sql).run(...(params as never[]));
    },
    async getAllAsync<T>(sql: string, params: readonly unknown[] = []) {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    async getFirstAsync<T>(sql: string, params: readonly unknown[] = []) {
      return (db.prepare(sql).get(...(params as never[])) as T) ?? null;
    },
    async withTransactionAsync(task) {
      db.exec('BEGIN IMMEDIATE;');
      try {
        await task(direct);
        db.exec('COMMIT;');
      } catch (error) {
        db.exec('ROLLBACK;');
        throw error;
      }
    },
  };
  return direct;
}

function queued(db: InstanceType<typeof DatabaseSync>): Queued {
  return queueHandle(transactional(db), [
    'execAsync',
    'runAsync',
    'getAllAsync',
    'getFirstAsync',
  ]);
}

describe('one queue on the one connection (#292)', () => {
  it('a statement issued while a transaction is open waits for it and survives its rollback', async () => {
    const db = new DatabaseSync(join(dir, 'rollback.db'));
    db.exec('CREATE TABLE inside (id TEXT PRIMARY KEY);');
    db.exec('CREATE TABLE outside (id TEXT PRIMARY KEY);');
    const connection = queued(db);

    let outsideWrite: Promise<unknown> | null = null;
    await connection
      .withTransactionAsync(async (tx) => {
        await tx.runAsync("INSERT INTO inside (id) VALUES ('in');", []);
        // Issued on the queued connection while the transaction is open, and
        // not awaited: it is waiting for the transaction, not joining it.
        outsideWrite = connection.runAsync(
          "INSERT INTO outside (id) VALUES ('out');",
          [],
        );
        throw new Error('the transaction rolls back');
      })
      .catch(() => undefined);
    await outsideWrite;

    expect(
      db.prepare('SELECT count(*) AS n FROM inside').get(),
      'the rolled-back write survived',
    ).toMatchObject({ n: 0 });
    expect(
      db.prepare('SELECT count(*) AS n FROM outside').get(),
      'the write issued during the transaction was lost with it',
    ).toMatchObject({ n: 1 });
    db.close();
  });

  // The store's transaction bodies run their statements on the handle the
  // transaction hands them. A body that reached for the queued connection
  // instead would wait for the queue the transaction is holding - a deadlock on
  // device that no assertion would see, only a hang. This test hangs, and
  // times out, if that ever comes back.
  it('runs the template store\'s transactions without deadlocking the queue', async () => {
    const db = new DatabaseSync(join(dir, 'store.db'));
    for (const migration of LOCAL_MIGRATIONS) db.exec(migration.sql);
    const insert = db.prepare(
      `INSERT INTO exercises (id, name, equipment, primary_muscle, secondary_muscles, exercise_type, asset_url, is_custom, owner_user_id, created_at, updated_at, deleted_at, catalog_version)
       VALUES (?, ?, 'barbell', 'chest', '[]', 'weight-reps', NULL, 0, NULL, ?, ?, NULL, 1)`,
    );
    for (const exercise of CATALOG_SEED) {
      insert.run(exercise.id, exercise.name, exercise.createdAt, exercise.updatedAt);
    }

    const repository = createSqliteWorkoutTemplateRepository(queued(db));
    expect(await repository.ensureExamplesSeeded(NOW)).toBeGreaterThan(0);
    expect(await repository.ensureExamplesSeeded(NOW)).toBe(0);
    expect(await repository.list(null)).not.toHaveLength(0);
    db.close();
  }, 10000);

  it('runs the exercise store\'s transactions without deadlocking the queue', async () => {
    const db = new DatabaseSync(join(dir, 'catalog.db'));
    for (const migration of LOCAL_MIGRATIONS) db.exec(migration.sql);
    const repository = createSqliteExerciseRepository(queued(db));

    expect(await repository.ensureCatalogSeeded(NOW)).toBe(CATALOG_SEED.length);
    expect(await repository.ensureCatalogSeeded(NOW)).toBe(0);
    expect(await repository.catalogVersion()).toBeGreaterThan(0);
    db.close();
  }, 10000);
});
