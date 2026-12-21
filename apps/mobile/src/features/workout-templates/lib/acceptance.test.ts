import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in), same pattern as db migrations test.
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { applyLocalMigrations } from '../../../db/migrations';
import type { WorkoutShape } from '../types';
import { saveWorkoutTemplateDraft } from './editor';
import { saveWorkoutAsTemplate } from './save-as-template';
import type { WorkoutTemplateDb } from './sqlite-repository';
import { createSqliteWorkoutTemplateRepository } from './sqlite-repository';
import {
  draftToWorkoutTemplate,
  workoutTemplateToDraft,
  workoutTemplateToStartedWorkout,
} from './template';
import {
  resolveUpdateWorkoutTemplatePrompt,
  shouldPromptUpdateWorkoutTemplate,
} from './update-prompt';

/**
 * Spec §10 acceptance scenario, end to end on a real file SQLite DB
 * through `applyLocalMigrations` (versions [1, 2, 3, 4, 6] on this
 * branch; v4 landed on dev in PR #31, v5 still merges ahead of v6).
 * The squat row is seeded into agent-019's real v4 `exercises` table.
 * Close/reopen is a kill
 * proxy, labelled persistence evidence, not a device capture
 * (captures waived to the dev→main gate, #18 comment 7680445543).
 * Re-run owed on the exact merged head; Slice 5 owns persisting the
 * started workout itself, so the workout leg uses the confirmed
 * Slice 5 shape in memory while every template leg reads/writes the
 * local DB, which is the source of truth.
 */
const SQUAT = '11111111-1111-4111-8111-111111111111';
const OWNER = 'user-a';
const T0 = '2026-12-13T21:00:00.000Z';
const T1 = '2026-12-13T22:00:00.000Z';
const T2 = '2026-12-13T23:00:00.000Z';

const dir = mkdtempSync(join(tmpdir(), 'workout-templates-acceptance-'));
const file = join(dir, 'workout.db');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let nextId = 0;
const newId = () =>
  `00000000-0000-4000-8000-${String(++nextId).padStart(12, '0')}`;

function adapter(db: InstanceType<typeof DatabaseSync>) {
  return {
    async execAsync(sql: string) {
      db.exec(sql);
    },
    async runAsync(sql: string, params: readonly unknown[]) {
      return db.prepare(sql).run(...(params as never[]));
    },
    async getAllAsync<T>(sql: string, params: readonly unknown[] = []) {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    async getFirstAsync<T>(sql: string, params?: readonly unknown[]) {
      return (db.prepare(sql).get(...((params ?? []) as never[])) as T) ?? null;
    },
    async withTransactionAsync(task: (tx: WorkoutTemplateDb) => Promise<void>) {
      db.exec('BEGIN');
      try {
        await task(adapter(db));
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

async function openDb() {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  const version = await applyLocalMigrations(adapter(db));
  // v4 (agent-019, PR #31 on dev) creates the real exercises table.
  db.prepare(
    `INSERT OR IGNORE INTO exercises
       (id, name, equipment, primary_muscle, exercise_type, created_at, updated_at)
     VALUES (?, 'Squat', 'barbell', 'quads', 'strength', ?, ?)`,
  ).run(SQUAT, T0, T0);
  return {
    db,
    version,
    repo: createSqliteWorkoutTemplateRepository(adapter(db)),
  };
}

function performed(workout: WorkoutShape, weightKg: number): WorkoutShape {
  return {
    ...workout,
    status: 'finished',
    finishedAt: T1,
    exercises: workout.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({
        ...set,
        weightKg,
        completedAt: T1,
      })),
    })),
  };
}

describe('Slice 6 acceptance scenario (spec §10)', () => {
  it('create → Quick start → start → edit → decline → accept → example', async () => {
    const { db, version, repo } = await openDb();
    expect(version).toBe(9);

    // Create template (R1) through the editor save path, local DB only.
    const created = await saveWorkoutTemplateDraft({
      draft: {
        title: 'Leg day',
        notes: 'Heavy',
        exercises: [
          {
            exerciseId: SQUAT,
            restSeconds: 180,
            notes: null,
            sets: [
              {
                weightKg: 100,
                reps: 5,
                durationSeconds: null,
                distanceMeters: null,
              },
            ],
          },
        ],
      },
      repository: repo,
      ownerUserId: OWNER,
      exerciseTypesById: { [SQUAT]: 'weight-reps' },
      newId,
      now: T0,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error('create failed');

    // Quick start lists it under My Templates for its owner only.
    expect((await repo.list(OWNER)).map((t) => t.title)).toEqual(['Leg day']);
    expect(await repo.list('user-b')).toEqual([]);

    // Start from template copies it (R3); editing the workout to
    // 110 kg never mutates the stored template.
    const started = workoutTemplateToStartedWorkout(created.template, {
      newId,
      now: T0,
      ownerUserId: OWNER,
    });
    expect(started.sourceTemplateId).toBe(created.template.id);
    const finished = performed(started, 110);
    const stored = await repo.get(OWNER, created.template.id);
    expect(
      workoutTemplateToDraft(stored!).exercises[0]?.sets[0]?.weightKg,
    ).toBe(100);

    // Finish → prompt offered; decline (the default) writes nothing.
    expect(shouldPromptUpdateWorkoutTemplate(stored!, finished)).toBe(true);
    const declined = await resolveUpdateWorkoutTemplatePrompt({
      template: stored!,
      workout: finished,
      repository: repo,
      ownerUserId: OWNER,
      newId,
      now: T1,
    });
    expect(declined.outcome).toBe('declined');
    expect(
      workoutTemplateToDraft((await repo.get(OWNER, created.template.id))!)
        .exercises[0]?.sets[0]?.weightKg,
    ).toBe(100);

    // Accept on a later finish: template reflects the performed values.
    const accepted = await resolveUpdateWorkoutTemplatePrompt({
      template: (await repo.get(OWNER, created.template.id))!,
      workout: finished,
      accept: true,
      repository: repo,
      ownerUserId: OWNER,
      newId,
      now: T2,
    });
    expect(accepted.outcome).toBe('updated');
    expect(
      workoutTemplateToDraft((await repo.get(OWNER, created.template.id))!)
        .exercises[0]?.sets[0]?.weightKg,
    ).toBe(110);

    // Example template: starts for anyone, read-only, uncounted;
    // saving its finished workout creates a new My Template (R4).
    const example = {
      ...draftToWorkoutTemplate(
        {
          title: 'Example push',
          notes: null,
          exercises: [
            {
              exerciseId: SQUAT,
              restSeconds: 90,
              notes: null,
              sets: [
                {
                  weightKg: 60,
                  reps: 8,
                  durationSeconds: null,
                  distanceMeters: null,
                },
              ],
            },
          ],
        },
        { newId, now: T0, ownerUserId: null },
      ),
      isExample: true,
    };
    // Examples are seeded, never saved through the repository (R4
    // read-only is enforced at save); seed the rows directly.
    const ex = example.exercises[0]!;
    const set = ex.sets[0]!;
    db.prepare(
      'INSERT INTO workout_templates (id, owner_user_id, is_example, title, notes, created_at, updated_at, deleted_at) VALUES (?, NULL, 1, ?, NULL, ?, ?, NULL)',
    ).run(example.id, example.title, T0, T0);
    db.prepare(
      'INSERT INTO workout_template_exercises (id, template_id, exercise_id, position, rest_seconds, notes, created_at, updated_at, deleted_at) VALUES (?, ?, ?, 0, ?, NULL, ?, ?, NULL)',
    ).run(ex.id, example.id, SQUAT, ex.restSeconds, T0, T0);
    db.prepare(
      'INSERT INTO workout_template_sets (id, template_exercise_id, position, weight_kg, reps, duration_seconds, distance_meters, created_at, updated_at, deleted_at) VALUES (?, ?, 0, ?, ?, NULL, NULL, ?, ?, NULL)',
    ).run(set.id, ex.id, set.weightKg, set.reps, T0, T0);
    expect(await repo.count(OWNER)).toBe(1);
    const exampleWorkout = performed(
      workoutTemplateToStartedWorkout(example, {
        newId,
        now: T1,
        ownerUserId: OWNER,
      }),
      65,
    );
    expect(shouldPromptUpdateWorkoutTemplate(example, exampleWorkout)).toBe(
      false,
    );
    const saved = await saveWorkoutAsTemplate({
      workout: exampleWorkout,
      repository: repo,
      ownerUserId: OWNER,
      defaultTitle: 'Workout template',
      newId,
      now: T2,
    });
    expect(saved.ok).toBe(true);
    expect(await repo.count(OWNER)).toBe(2);
    expect(
      workoutTemplateToDraft((await repo.get(OWNER, example.id))!).exercises[0]
        ?.sets[0]?.weightKg,
    ).toBe(60);
    db.close();

    // Kill proxy: reopen the same file; templates survive relaunch.
    const reopened = await openDb();
    expect(
      (await reopened.repo.list(OWNER)).map((t) => t.title).sort(),
    ).toEqual(['Example push', 'Example push', 'Leg day']);
    expect(await reopened.repo.count(OWNER)).toBe(2);
    reopened.db.close();
  });
});
