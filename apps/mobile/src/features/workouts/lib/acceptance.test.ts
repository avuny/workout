import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { applyLocalMigrations } from '../../../db/migrations';
import { historyEntries } from './workout-logic';
import { elapsedSeconds, restRemainingSeconds } from './timing';
import {
  createSqliteWorkoutRepository,
  type WorkoutsSqliteDb,
} from './sqlite-repository';

/**
 * Slice 5 acceptance scenario (spec §10, issue #13), run end to end
 * against a real file SQLite database through the app's own
 * migration runner: start workout → add 2 exercises from the picker
 * → log sets, rest timer runs → kill → relaunch, workout restored
 * with correct elapsed → finish → appears in History; discard path
 * covered at the end (the confirm step itself is container UI,
 * single-flight guarded in the screens).
 *
 * Honest limits: "kill" is DB close/reopen with a fresh repository
 * instance — persistence evidence, not a device kill/relaunch
 * capture. Device captures were waived to the dev→main release gate
 * by Khaled via avuny on sync #18 (7680445543); they do not block a
 * dev merge and are not claimed here. The `exercises` table is
 * seeded with agent-019's allocated v4 shape because v4 lands via
 * PR #31; v3 (cache_entries) is on dev via PR #33, so on this
 * branch LOCAL_MIGRATIONS is [1, 2, 3, 5]. Re-run this scenario on the exact merged head once
 * v3 → v4 → v5 are on dev in order.
 */
function adapter(db: InstanceType<typeof DatabaseSync>): WorkoutsSqliteDb {
  return {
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
      return (
        (db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null
      );
    },
    async withTransactionAsync(task) {
      db.exec('BEGIN;');
      try {
        await task();
        db.exec('COMMIT;');
      } catch (error) {
        db.exec('ROLLBACK;');
        throw error;
      }
    },
  };
}

const T0 = '2026-12-13T07:00:00.000Z';
const benchId = '11111111-1111-4111-8111-111111111111';
const plankId = '22222222-2222-4222-8222-222222222222';

function seedCatalog(db: InstanceType<typeof DatabaseSync>) {
  db.exec(
    `CREATE TABLE IF NOT EXISTS exercises (
       id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL,
       equipment TEXT NOT NULL, primary_muscle TEXT NOT NULL,
       secondary_muscles TEXT NOT NULL DEFAULT '[]',
       exercise_type TEXT NOT NULL, asset_url TEXT,
       is_custom INTEGER NOT NULL DEFAULT 0, owner_user_id TEXT,
       created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
       deleted_at TEXT, catalog_version INTEGER NOT NULL DEFAULT 0
     );`,
  );
  const insert = db.prepare(
    'INSERT INTO exercises VALUES (?, ?, ?, ?, ?, ?, NULL, 0, NULL, ?, ?, NULL, 0);',
  );
  insert.run(
    benchId,
    'Bench Press',
    'barbell',
    'chest',
    '["triceps"]',
    'weight-reps',
    T0,
    T0,
  );
  insert.run(plankId, 'Plank', 'none', 'abdominals', '[]', 'duration', T0, T0);
}

function harness(db: InstanceType<typeof DatabaseSync>, idOffset = 0) {
  let tick = 0;
  let id = idOffset;
  const base = Date.parse(T0);
  return createSqliteWorkoutRepository(adapter(db), {
    now: () => new Date(base + tick++ * 60_000),
    newId: () => `44444444-4444-4444-8444-${String(++id).padStart(12, '0')}`,
  });
}

describe('Slice 5 acceptance scenario (spec §10)', () => {
  it('logs, survives kill/relaunch, finishes into History; discard leaves nothing', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'workout-acceptance-'));
    const file = join(dir, 'workout.db');
    try {
      // First launch: real migration runner, catalog seeded as v4.
      let db = new DatabaseSync(file);
      db.exec('PRAGMA foreign_keys = ON;');
      seedCatalog(db);
      expect(await applyLocalMigrations(adapter(db))).toBe(5);
      let repo = harness(db);

      // Picker offers both catalog exercises; start and add both.
      const picker = await repo.listPickerExercises(null);
      expect(picker.map((exercise) => exercise.name)).toEqual([
        'Bench Press',
        'Plank',
      ]);
      const started = await repo.startWorkout(null);
      await repo.addExercise(started.workout.id, benchId);
      let detail = await repo.addExercise(started.workout.id, plankId);
      const [benchEntry, plankEntry] = detail.exercises;
      await repo.addSet(started.workout.id, benchEntry.workoutExercise.id, {
        weightKg: 60,
        reps: 8,
      });
      detail = await repo.addSet(
        started.workout.id,
        plankEntry.workoutExercise.id,
        { durationSeconds: 45 },
      );
      const benchSet = detail.exercises[0].sets[0];
      detail = await repo.completeSet(started.workout.id, benchSet.id);
      // Rest timer running: default 120s from completion.
      expect(detail.workout.restDurationSeconds).toBe(120);
      expect(detail.workout.restEndsAt).not.toBeNull();
      const restEndsAt = detail.workout.restEndsAt;

      // Kill: close the file; nothing is kept in memory.
      db.close();

      // Relaunch: fresh instance, migrations are a no-op, the active
      // workout is restored from the persisted rows alone.
      db = new DatabaseSync(file);
      db.exec('PRAGMA foreign_keys = ON;');
      expect(await applyLocalMigrations(adapter(db))).toBe(5);
      repo = harness(db, 100);
      const restored = await repo.getActiveWorkout(null);
      expect(restored?.workout.id).toBe(started.workout.id);
      expect(restored?.exercises).toHaveLength(2);
      expect(restored?.exercises[0].sets[0].completedAt).not.toBeNull();
      expect(restored?.workout.restEndsAt).toBe(restEndsAt);
      // Elapsed derives from started_at (07:00), rest from
      // rest_ends_at: 30s before it ends, 30s remain.
      expect(
        elapsedSeconds(restored!.workout, new Date('2026-12-13T08:30:00.000Z')),
      ).toBe(5400);
      const thirtyBeforeRestEnd = new Date(Date.parse(restEndsAt!) - 30_000);
      expect(restRemainingSeconds(restored!.workout, thirtyBeforeRestEnd)).toBe(
        30,
      );

      // Finish → appears in History with derived summary; previous
      // values hint the next workout.
      const finished = await repo.finishWorkout(started.workout.id, 'Push day');
      expect(finished.workout.status).toBe('finished');
      expect(await repo.getActiveWorkout(null)).toBeNull();
      const entries = historyEntries(
        await repo.listHistory(null),
        new Date('2026-12-13T09:00:00.000Z'),
      );
      expect(entries).toHaveLength(1);
      expect(entries[0].title).toBe('Push day');
      expect(entries[0].summary.exerciseCount).toBe(2);
      expect(entries[0].summary.volumeKg).toBe(480);

      // Discard path: a started workout discarded after the confirm
      // leaves no active workout and no History entry.
      const discarded = await repo.startWorkout(null);
      await repo.addExercise(discarded.workout.id, benchId);
      expect(
        await repo.previousHints(null, benchId, discarded.workout.id),
      ).toEqual([
        {
          weightKg: 60,
          reps: 8,
          durationSeconds: null,
          distanceMeters: null,
        },
      ]);
      await repo.discardWorkout(discarded.workout.id);
      expect(await repo.getActiveWorkout(null)).toBeNull();
      expect(await repo.listHistory(null)).toHaveLength(1);
      db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
