import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in), same pattern as the template store test.
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { LOCAL_MIGRATIONS } from '../../../db/migrations';
import { CATALOG_SEED } from '../../exercises/lib/catalog-seed';
import { EXAMPLE_TEMPLATES } from './example-seed';
import {
  createSqliteWorkoutTemplateRepository,
  type WorkoutTemplateDb,
} from './sqlite-repository';

const NOW = '2026-12-17T09:00:00.000Z';

const dir = mkdtempSync(join(tmpdir(), 'workout-example-templates-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function adapter(db: InstanceType<typeof DatabaseSync>): WorkoutTemplateDb {
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params) {
      return db.prepare(sql).run(...(params as never[]));
    },
    async getAllAsync<T>(sql: string, params: readonly unknown[]) {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    async getFirstAsync<T>(sql: string, params: readonly unknown[]) {
      return (db.prepare(sql).get(...(params as never[])) as T) ?? null;
    },
    async withTransactionAsync(task) {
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

/** A migrated local database with the bundled catalog already seeded. */
function freshDb(): InstanceType<typeof DatabaseSync> {
  const db = new DatabaseSync(join(dir, `${Math.random().toString(36).slice(2)}.db`));
  for (const migration of LOCAL_MIGRATIONS) db.exec(migration.sql);
  const insert = db.prepare(
    `INSERT INTO exercises (id, name, equipment, primary_muscle, secondary_muscles, exercise_type, asset_url, is_custom, owner_user_id, created_at, updated_at, deleted_at, catalog_version)
     VALUES (?, ?, 'barbell', 'chest', '[]', 'weight-reps', NULL, 0, NULL, ?, ?, NULL, 1)`,
  );
  for (const exercise of CATALOG_SEED) {
    insert.run(exercise.id, exercise.name, exercise.createdAt, exercise.updatedAt);
  }
  return db;
}

describe('the shipped example templates (#158)', () => {
  // The whole point of the issue: the section the spec asks for had copy and
  // no content. A seed that is empty would put the empty state back.
  it('ships at least one example, and it is the spec\'s one', () => {
    expect(EXAMPLE_TEMPLATES.length).toBeGreaterThan(0);
    const [fullBody] = EXAMPLE_TEMPLATES;
    expect(fullBody.title).toBe('Full Body Foundations');
    expect(fullBody.exercises).toHaveLength(6);
  });

  it('marks every shipped template as an example nobody owns, so it is read-only and uncounted', () => {
    for (const template of EXAMPLE_TEMPLATES) {
      expect(template.isExample).toBe(true);
      expect(template.ownerUserId).toBeNull();
      expect(template.deletedAt).toBeNull();
    }
  });

  // A dangling exercise id would seed a template that renders but cannot be
  // started, which is worse than an empty section.
  it('references only exercises the bundled catalog carries', () => {
    const catalogIds = new Set(CATALOG_SEED.map((exercise) => exercise.id));
    for (const template of EXAMPLE_TEMPLATES) {
      for (const exercise of template.exercises) {
        expect(catalogIds.has(exercise.exerciseId)).toBe(true);
      }
    }
  });

  it('uses unique ids across templates, exercises and sets', () => {
    const ids = EXAMPLE_TEMPLATES.flatMap((template) => [
      template.id,
      ...template.exercises.map((exercise) => exercise.id),
      ...template.exercises.flatMap((exercise) => exercise.sets.map((set) => set.id)),
    ]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('seeds once, idempotently, and leaves the user\'s own template count alone', async () => {
    const db = freshDb();
    const repository = createSqliteWorkoutTemplateRepository(adapter(db));

    expect(await repository.ensureExamplesSeeded(NOW)).toBe(EXAMPLE_TEMPLATES.length);
    // Second launch writes nothing.
    expect(await repository.ensureExamplesSeeded(NOW)).toBe(0);

    const listed = await repository.list(null);
    expect(listed).toHaveLength(EXAMPLE_TEMPLATES.length);
    const [example] = listed;
    expect(example.isExample).toBe(true);
    expect(example.ownerUserId).toBeNull();
    expect(example.exercises).toHaveLength(6);
    expect(example.exercises[0].sets.length).toBeGreaterThan(0);
    // Examples never count against max-templates.
    expect(await repository.count(null)).toBe(0);
    db.close();
  });

  it('cannot be removed by a user, and re-seeding never resurrects or duplicates one', async () => {
    const db = freshDb();
    const repository = createSqliteWorkoutTemplateRepository(adapter(db));
    await repository.ensureExamplesSeeded(NOW);
    const [example] = EXAMPLE_TEMPLATES;

    // Examples are read-only: remove() refuses to touch an is_example row.
    await repository.remove(null, example.id, NOW);
    expect(await repository.get(null, example.id)).not.toBeNull();

    // A tombstoned row with the seed id is left exactly as it is: the seed
    // writes only when no row with that id exists at all.
    db.prepare('UPDATE workout_templates SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      NOW,
      NOW,
      example.id,
    );
    expect(await repository.ensureExamplesSeeded(NOW)).toBe(0);
    expect(await repository.get(null, example.id)).toBeNull();
    const rows = db
      .prepare('SELECT COUNT(*) AS n FROM workout_templates WHERE id = ?')
      .get(example.id) as { n: number };
    expect(rows.n).toBe(1);
    db.close();
  });
});
