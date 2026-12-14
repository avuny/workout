import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in), same pattern as the local migration test.
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { LOCAL_MIGRATIONS } from '../../../db/migrations';
import { loadGuestOwnedRows, ownClaimedRows, type GuestRowsDb } from './guest-rows';

const dir = mkdtempSync(join(tmpdir(), 'workout-guest-rows-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let seq = 0;
function freshDb(): InstanceType<typeof DatabaseSync> {
  const db = new DatabaseSync(join(dir, `guest-${seq++}.db`));
  for (const version of [4, 5, 6]) {
    db.exec(LOCAL_MIGRATIONS.find((m) => m.version === version)!.sql);
  }
  return db;
}

function adapter(db: InstanceType<typeof DatabaseSync>): GuestRowsDb {
  return {
    async getAllAsync<T>(sql: string, ...params: Array<string | number>) {
      return db.prepare(sql).all(...params) as T[];
    },
    async runAsync(sql: string, ...params: Array<string | number>) {
      db.prepare(sql).run(...params);
    },
  };
}

function seedExercise(
  db: InstanceType<typeof DatabaseSync>,
  row: { id: string; isCustom: boolean; ownerUserId: string | null; deletedAt?: string | null; updatedAt?: string },
) {
  db.prepare(`INSERT INTO exercises
    (id, name, equipment, primary_muscle, secondary_muscles, exercise_type, asset_url,
     is_custom, owner_user_id, created_at, updated_at, deleted_at, catalog_version)
    VALUES (?, ?, 'barbell', 'chest', '[]', 'strength', NULL, ?, ?, ?, ?, ?, 0)`)
    .run(
      row.id, `row ${row.id}`, row.isCustom ? 1 : 0, row.ownerUserId,
      '2026-12-14T08:00:00.000Z', row.updatedAt ?? '2026-12-14T09:00:00.000Z', row.deletedAt ?? null,
    );
}

function seedWorkout(
  db: InstanceType<typeof DatabaseSync>,
  row: { id: string; status: 'active' | 'finished'; ownerUserId: string | null; deletedAt?: string | null; updatedAt?: string },
) {
  db.prepare(`INSERT INTO workouts
    (id, created_at, updated_at, deleted_at, owner_user_id, source_template_id, title, notes,
     status, started_at, finished_at, rest_ends_at, rest_duration_seconds)
    VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, ?, ?, ?, NULL, NULL)`)
    .run(
      row.id, '2026-12-14T08:00:00.000Z', row.updatedAt ?? '2026-12-14T09:00:00.000Z', row.deletedAt ?? null,
      row.ownerUserId, `workout ${row.id}`, row.status, '2026-12-14T08:00:00.000Z',
      row.status === 'finished' ? '2026-12-14T08:45:00.000Z' : null,
    );
}

function seedTemplate(
  db: InstanceType<typeof DatabaseSync>,
  row: { id: string; isExample: boolean; ownerUserId: string | null; deletedAt?: string | null },
) {
  db.prepare(`INSERT INTO workout_templates
    (id, owner_user_id, is_example, title, notes, created_at, updated_at, deleted_at)
    VALUES (?, ?, ?, ?, NULL, ?, ?, ?)`)
    .run(
      row.id, row.ownerUserId, row.isExample ? 1 : 0, `template ${row.id}`,
      '2026-12-14T08:00:00.000Z', '2026-12-14T09:00:00.000Z', row.deletedAt ?? null,
    );
}

function ownerOf(db: InstanceType<typeof DatabaseSync>, table: string, id: string) {
  const row = db.prepare(`SELECT owner_user_id AS owner, updated_at AS updatedAt FROM ${table} WHERE id = ?`).get(id) as
    | { owner: string | null; updatedAt: string }
    | undefined;
  return row;
}

const GUEST_EXERCISE = '11111111-1111-4111-8111-111111111111';
const OTHER_EXERCISE = '22222222-2222-4222-8222-222222222222';
const CATALOG_EXERCISE = '33333333-3333-4333-8333-333333333333';
const TOMBSTONE_EXERCISE = '44444444-4444-4444-8444-444444444444';
const GUEST_FINISHED = '55555555-5555-4555-8555-555555555555';
const GUEST_ACTIVE = '66666666-6666-4666-8666-666666666666';
const OTHER_WORKOUT = '77777777-7777-4777-8777-777777777777';
const GUEST_TEMPLATE = '99999999-9999-4999-8999-999999999999';
const EXAMPLE_TEMPLATE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_TEMPLATE = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('guest-owned rows (#7)', () => {
  it('loads only custom, unowned rows across every guest table: no other account, no catalog, no tombstone', async () => {
    const db = freshDb();
    seedExercise(db, { id: GUEST_EXERCISE, isCustom: true, ownerUserId: null });
    seedExercise(db, { id: OTHER_EXERCISE, isCustom: true, ownerUserId: 'user-a' });
    seedExercise(db, { id: CATALOG_EXERCISE, isCustom: false, ownerUserId: null });
    seedExercise(db, { id: TOMBSTONE_EXERCISE, isCustom: true, ownerUserId: null, deletedAt: '2026-12-14T09:30:00.000Z' });
    seedWorkout(db, { id: GUEST_FINISHED, status: 'finished', ownerUserId: null, updatedAt: '2026-12-14T08:45:00.000Z' });
    seedWorkout(db, { id: GUEST_ACTIVE, status: 'active', ownerUserId: null, updatedAt: '2026-12-14T09:30:00.000Z' });
    seedWorkout(db, { id: OTHER_WORKOUT, status: 'finished', ownerUserId: 'user-a' });

    const rows = await loadGuestOwnedRows(adapter(db));
    expect(rows).toEqual([
      { type: 'exercise', id: GUEST_EXERCISE, updatedAt: '2026-12-14T09:00:00.000Z' },
      { type: 'workout', id: GUEST_FINISHED, updatedAt: '2026-12-14T08:45:00.000Z' },
      { type: 'workout', id: GUEST_ACTIVE, updatedAt: '2026-12-14T09:30:00.000Z' },
    ]);
  });

  it('gives the claimed exercises and workouts to the new account and leaves other rows alone', async () => {
    const db = freshDb();
    seedExercise(db, { id: GUEST_EXERCISE, isCustom: true, ownerUserId: null });
    seedExercise(db, { id: OTHER_EXERCISE, isCustom: true, ownerUserId: 'user-a' });
    seedExercise(db, { id: CATALOG_EXERCISE, isCustom: false, ownerUserId: null });
    seedWorkout(db, { id: GUEST_FINISHED, status: 'finished', ownerUserId: null });
    seedWorkout(db, { id: OTHER_WORKOUT, status: 'finished', ownerUserId: 'user-a' });

    await ownClaimedRows('user-b', [
      { type: 'exercise', clientId: GUEST_EXERCISE },
      { type: 'exercise', clientId: OTHER_EXERCISE },
      { type: 'exercise', clientId: CATALOG_EXERCISE },
      { type: 'workout', clientId: GUEST_FINISHED },
      { type: 'workout', clientId: OTHER_WORKOUT },
    ], adapter(db));

    // The guest's own rows now belong to the account that signed up, so the
    // workout/history queries scoped to that owner see them.
    expect(ownerOf(db, 'exercises', GUEST_EXERCISE)?.owner).toBe('user-b');
    expect(ownerOf(db, 'workouts', GUEST_FINISHED)?.owner).toBe('user-b');
    // Another account's rows and the catalog are untouched, even when listed.
    expect(ownerOf(db, 'exercises', OTHER_EXERCISE)?.owner).toBe('user-a');
    expect(ownerOf(db, 'exercises', CATALOG_EXERCISE)?.owner).toBeNull();
    expect(ownerOf(db, 'workouts', OTHER_WORKOUT)?.owner).toBe('user-a');
    // Nothing left to claim, so a retry is a no-op.
    expect(await loadGuestOwnedRows(adapter(db))).toEqual([]);
  });

  it('keeps the local write time, so a row does not look like a newer edit than it is', async () => {
    const db = freshDb();
    seedExercise(db, { id: GUEST_EXERCISE, isCustom: true, ownerUserId: null, updatedAt: '2026-12-14T07:15:00.000Z' });
    seedWorkout(db, { id: GUEST_FINISHED, status: 'finished', ownerUserId: null, updatedAt: '2026-12-14T07:20:00.000Z' });
    await ownClaimedRows('user-b', [
      { type: 'exercise', clientId: GUEST_EXERCISE },
      { type: 'workout', clientId: GUEST_FINISHED },
    ], adapter(db));
    expect(ownerOf(db, 'exercises', GUEST_EXERCISE)?.updatedAt).toBe('2026-12-14T07:15:00.000Z');
    expect(ownerOf(db, 'workouts', GUEST_FINISHED)?.updatedAt).toBe('2026-12-14T07:20:00.000Z');
  });

  it('does not take a guest workout active when the account already has one, but takes its finished ones', async () => {
    const db = freshDb();
    seedWorkout(db, { id: GUEST_ACTIVE, status: 'active', ownerUserId: null });
    seedWorkout(db, { id: GUEST_FINISHED, status: 'finished', ownerUserId: null });
    seedWorkout(db, { id: '88888888-8888-4888-8888-888888888888', status: 'active', ownerUserId: 'user-b' });

    await ownClaimedRows('user-b', [
      { type: 'workout', clientId: GUEST_ACTIVE },
      { type: 'workout', clientId: GUEST_FINISHED },
    ], adapter(db));

    // One active workout per account: the account keeps its own, and the guest's
    // active row is not silently finished or dropped.
    expect(ownerOf(db, 'workouts', GUEST_ACTIVE)?.owner).toBeNull();
    expect(ownerOf(db, 'workouts', GUEST_FINISHED)?.owner).toBe('user-b');
  });

  it('claims a guest template but never a shipped example template (#7 follow-up)', async () => {
    const db = freshDb();
    seedTemplate(db, { id: GUEST_TEMPLATE, isExample: false, ownerUserId: null });
    seedTemplate(db, { id: EXAMPLE_TEMPLATE, isExample: true, ownerUserId: null });
    seedTemplate(db, { id: OTHER_TEMPLATE, isExample: false, ownerUserId: 'user-a' });

    const rows = await loadGuestOwnedRows(adapter(db));
    expect(rows).toEqual([
      { type: 'workout_template', id: GUEST_TEMPLATE, updatedAt: '2026-12-14T09:00:00.000Z' },
    ]);

    await ownClaimedRows('user-b', [
      { type: 'workout_template', clientId: GUEST_TEMPLATE },
      { type: 'workout_template', clientId: EXAMPLE_TEMPLATE },
      { type: 'workout_template', clientId: OTHER_TEMPLATE },
    ], adapter(db));

    // The guest's own template moves to the account; the shipped example stays
    // owner-null for everyone, and another account's template is untouched.
    expect(ownerOf(db, 'workout_templates', GUEST_TEMPLATE)?.owner).toBe('user-b');
    expect(ownerOf(db, 'workout_templates', EXAMPLE_TEMPLATE)?.owner).toBeNull();
    expect(ownerOf(db, 'workout_templates', OTHER_TEMPLATE)?.owner).toBe('user-a');
    expect(await loadGuestOwnedRows(adapter(db))).toEqual([]);
  });

  it('skips a guest table the local schema does not have yet', async () => {
    const db = new DatabaseSync(join(dir, `guest-${seq++}.db`));
    db.exec(LOCAL_MIGRATIONS.find((m) => m.version === 4)!.sql); // exercises only, no workouts table
    seedExercise(db, { id: GUEST_EXERCISE, isCustom: true, ownerUserId: null });
    const rows = await loadGuestOwnedRows(adapter(db));
    expect(rows.map((row) => row.type)).toEqual(['exercise']);
    await ownClaimedRows('user-b', [{ type: 'workout', clientId: GUEST_FINISHED }], adapter(db));
  });
});
