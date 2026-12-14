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
  db.exec(LOCAL_MIGRATIONS.find((m) => m.version === 4)!.sql);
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

function seed(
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

const GUEST = '11111111-1111-4111-8111-111111111111';
const OTHER_ACCOUNT = '22222222-2222-4222-8222-222222222222';
const CATALOG = '33333333-3333-4333-8333-333333333333';
const TOMBSTONE = '44444444-4444-4444-8444-444444444444';

describe('guest-owned rows (#7)', () => {
  it('loads only custom rows with no owner: never a previous account\'s rows or the catalog', async () => {
    const db = freshDb();
    seed(db, { id: GUEST, isCustom: true, ownerUserId: null });
    seed(db, { id: OTHER_ACCOUNT, isCustom: true, ownerUserId: 'user-a' });
    seed(db, { id: CATALOG, isCustom: false, ownerUserId: null });
    seed(db, { id: TOMBSTONE, isCustom: true, ownerUserId: null, deletedAt: '2026-12-14T09:30:00.000Z' });

    const rows = await loadGuestOwnedRows(adapter(db));
    expect(rows).toEqual([{ id: GUEST, updatedAt: '2026-12-14T09:00:00.000Z' }]);
  });

  it('gives claimed rows the new account as owner and leaves other rows alone', async () => {
    const db = freshDb();
    seed(db, { id: GUEST, isCustom: true, ownerUserId: null });
    seed(db, { id: OTHER_ACCOUNT, isCustom: true, ownerUserId: 'user-a' });
    seed(db, { id: CATALOG, isCustom: false, ownerUserId: null });

    await ownClaimedRows('user-b', [GUEST, OTHER_ACCOUNT, CATALOG], adapter(db));

    const owners = db.prepare('SELECT id, owner_user_id AS owner, updated_at AS updatedAt FROM exercises ORDER BY id').all() as Array<{ id: string; owner: string | null; updatedAt: string }>;
    expect(owners).toEqual([
      // The guest's own row now belongs to the account that signed up.
      { id: GUEST, owner: 'user-b', updatedAt: '2026-12-14T09:00:00.000Z' },
      // Another account's row is untouched, even when the caller lists it.
      { id: OTHER_ACCOUNT, owner: 'user-a', updatedAt: '2026-12-14T09:00:00.000Z' },
      { id: CATALOG, owner: null, updatedAt: '2026-12-14T09:00:00.000Z' },
    ]);
    // Nothing left to claim, so a retry is a no-op.
    expect(await loadGuestOwnedRows(adapter(db))).toEqual([]);
  });

  it('keeps the local write time, so the row does not look like a newer edit than it is', async () => {
    const db = freshDb();
    seed(db, { id: GUEST, isCustom: true, ownerUserId: null, updatedAt: '2026-12-14T07:15:00.000Z' });
    await ownClaimedRows('user-b', [GUEST], adapter(db));
    const row = db.prepare('SELECT updated_at AS updatedAt FROM exercises WHERE id = ?').get(GUEST) as { updatedAt: string };
    expect(row.updatedAt).toBe('2026-12-14T07:15:00.000Z');
  });
});
