/**
 * @vitest-environment jsdom
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { CATALOG_SEED } from '../../exercises/lib/catalog-seed';
import { LOCAL_MIGRATIONS } from '../../../db/migrations';
import { createSqliteWorkoutTemplateRepository } from '../lib/sqlite-repository';
import type { WorkoutTemplateDb } from '../lib/sqlite-repository';
import type { WorkoutDetail } from '../../workouts';

/**
 * Step 6 of the logging flow on a real database (#266): the save-as-template
 * prompt after a finish actually writes a template, and the store reads it back.
 *
 * #266's body admits this was "proven by frame only". A frame shows the prompt
 * rendered; it does not show that pressing Save produced a template. So the
 * assertion is on the repository, not on a handler having been called - a
 * handler assertion is exactly the shape that hid the missing `testID` in the
 * screen test.
 */
vi.mock('react-native', () => ({
  View: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
  ScrollView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Pressable: (props: {
    children?: React.ReactNode;
    disabled?: boolean;
    onPress?: () => void;
    testID?: string;
  }) => (
    <button data-testid={props.testID} disabled={props.disabled} onClick={props.onPress}>
      {props.children}
    </button>
  ),
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('../../auth', () => ({ loadLocalSession: vi.fn(async () => null) }));
vi.mock('../lib/local-repository', () => ({
  getLocalWorkoutTemplateRepository: vi.fn(),
}));
vi.mock('../../../entitlements/local', () => ({
  getLocalEntitlementStore: vi.fn(),
  loadEffectiveEntitlements: vi.fn(),
  refreshEntitlementsOnLaunch: vi.fn(),
}));

const { default: FinishFlowScreen } = await import('./finish-flow-screen');

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as {
  DatabaseSync: new (path: string) => InstanceType<typeof import('node:sqlite').DatabaseSync>;
};

const BENCH_ID = '11111111-1111-4111-8111-111111111111';
// Contract ids are UUIDs; a fixture with made-up ids would not be the shape the
// store writes.
const WORKOUT_ID = '01900000-0000-4000-8000-000000000001';
const ENTRY_ID = '01900000-0000-4000-8000-000000000002';
const SET_1 = '01900000-0000-4000-8000-000000000003';
const SET_2 = '01900000-0000-4000-8000-000000000004';
const T0 = '2026-12-20T09:00:00.000Z';
const T1 = '2026-12-20T09:30:00.000Z';
const dir = mkdtempSync(join(tmpdir(), 'finish-flow-sqlite-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function adapter(db: InstanceType<typeof DatabaseSync>): WorkoutTemplateDb {
  const direct: WorkoutTemplateDb = {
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
      db.exec('BEGIN;');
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

function database(): InstanceType<typeof DatabaseSync> {
  const db = new DatabaseSync(join(dir, `finish-${Math.random().toString(36).slice(2)}.db`));
  db.exec('PRAGMA foreign_keys = ON;');
  for (const migration of LOCAL_MIGRATIONS) db.exec(migration.sql);
  const insert = db.prepare(
    `INSERT INTO exercises (id, name, equipment, primary_muscle, secondary_muscles, exercise_type, asset_url, is_custom, owner_user_id, created_at, updated_at, deleted_at, catalog_version)
     VALUES (?, ?, 'barbell', 'chest', '[]', 'weight-reps', NULL, 0, NULL, ?, ?, NULL, 1);`,
  );
  for (const exercise of CATALOG_SEED) {
    insert.run(exercise.id, exercise.name, exercise.createdAt, exercise.updatedAt);
  }
  // The workout's own exercise: the template row references `exercises` by id,
  // and a dangling id fails the foreign key - which is the constraint working,
  // not a save that silently wrote a template that cannot be started.
  insert.run(BENCH_ID, 'Bench Press', T0, T0);
  return db;
}

/** The workout a person has just finished: one exercise, two sets. */
function finishedWorkout(): WorkoutDetail {
  return {
    workout: {
      id: WORKOUT_ID,
      ownerUserId: null,
      sourceTemplateId: null,
      title: null,
      notes: null,
      status: 'finished',
      startedAt: T0,
      finishedAt: T1,
      createdAt: T0,
      updatedAt: T1,
      deletedAt: null,
      restEndsAt: null,
      restDurationSeconds: null,
    },
    exercises: [
      {
        workoutExercise: {
          id: ENTRY_ID,
          workoutId: WORKOUT_ID,
          exerciseId: BENCH_ID,
          position: 0,
          restSeconds: 90,
          notes: null,
          createdAt: T0,
          updatedAt: T1,
          deletedAt: null,
        },
        exercise: {
          id: BENCH_ID,
          name: 'Bench Press',
          equipment: 'barbell',
          primaryMuscle: 'chest',
          secondaryMuscles: [],
          exerciseType: 'weight-reps',
          assetUrl: null,
          isCustom: false,
          ownerUserId: null,
          createdAt: T0,
          updatedAt: T0,
          deletedAt: null,
        },
        sets: [
          {
            id: SET_1,
            workoutExerciseId: ENTRY_ID,
            position: 0,
            weightKg: 80,
            reps: 12,
            durationSeconds: null,
            distanceMeters: null,
            completedAt: T1,
            createdAt: T0,
            updatedAt: T1,
            deletedAt: null,
          },
          {
            id: SET_2,
            workoutExerciseId: ENTRY_ID,
            position: 1,
            weightKg: 82.5,
            reps: 10,
            durationSeconds: null,
            distanceMeters: null,
            completedAt: T1,
            createdAt: T0,
            updatedAt: T1,
            deletedAt: null,
          },
        ],
      },
    ],
  };
}

afterEach(cleanup);

describe('the save-as-template prompt after a finish, on a real database', () => {
  it('writes a template the store reads back with the workout\'s exercises and sets', async () => {
    const db = database();
    const repository = createSqliteWorkoutTemplateRepository(adapter(db));
    const onDone = vi.fn();

    render(
      <FinishFlowScreen
        detail={finishedWorkout()}
        repository={repository}
        ownerUserId={null}
        limits={{ 'max-templates': null }}
        locale="en"
        onDone={onDone}
      />,
    );

    fireEvent.click(await screen.findByTestId('save-workout-as-template-save'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    // The store, not the handler: the prompt firing proves nothing about a row.
    const saved = await repository.list(null);
    expect(saved).toHaveLength(1);
    const [template] = saved;
    expect(template.ownerUserId).toBeNull();
    expect(template.isExample).toBe(false);
    expect(template.exercises).toHaveLength(1);
    expect(template.exercises[0].exerciseId).toBe(BENCH_ID);
    expect(template.exercises[0].sets.map((set) => set.weightKg)).toEqual([80, 82.5]);
    expect(template.exercises[0].sets.map((set) => set.reps)).toEqual([12, 10]);

    db.close();
  });
});
