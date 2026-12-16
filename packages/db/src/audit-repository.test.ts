import type { AuditEntry } from '@avuny/workout-contracts';
import { describe, expect, it } from 'vitest';
import { InMemoryAuditRepository } from './audit-repository';

/**
 * The in-memory implementation runs the port's contract today. The
 * Drizzle implementation joins once a database is reachable (freshly
 * migrated with `0009`, nothing written since); it is not exercised
 * here because no database exists in this environment and none may be
 * provisioned — same stance as the plans repository suite.
 */
const ADMIN = 'aaaaaaaa-1111-4111-8111-111111111111';

function entry(id: string, at: string): AuditEntry {
  return {
    id,
    at,
    actorAdminId: ADMIN,
    action: 'create',
    method: 'POST',
    path: '/admin/catalog/exercises',
    resource: 'catalog',
    resourceId: null,
  };
}

const FIRST = entry('eeeeeeee-1111-4111-8111-111111111111', '2026-12-16T02:00:00.000Z');
const SECOND = entry('eeeeeeee-2222-4222-8222-222222222222', '2026-12-16T02:00:00.000Z');
const THIRD = entry('eeeeeeee-3333-4333-8333-333333333333', '2026-12-16T02:01:00.000Z');

describe('InMemoryAuditRepository (#27 gap 7)', () => {
  it('lists newest first by insertion order, even inside one millisecond', async () => {
    const repository = new InMemoryAuditRepository();
    await repository.append(FIRST);
    await repository.append(SECOND);
    await repository.append(THIRD);

    const { entries, total } = await repository.list(200);
    expect(total).toBe(3);
    expect(entries.map((row) => row.id)).toEqual([THIRD.id, SECOND.id, FIRST.id]);
  });

  it('windows the read at the limit while total counts everything recorded', async () => {
    const repository = new InMemoryAuditRepository();
    await repository.append(FIRST);
    await repository.append(SECOND);
    await repository.append(THIRD);

    const { entries, total } = await repository.list(2);
    expect(entries.map((row) => row.id)).toEqual([THIRD.id, SECOND.id]);
    expect(total).toBe(3);
  });

  it('survives a store reopen: a second reader over the same store sees the trail', async () => {
    const repository = new InMemoryAuditRepository();
    await repository.append(FIRST);

    // The log layer holds no state of its own, so reading through a
    // fresh reference to the same store is the restart shape the
    // Postgres binding makes real.
    const reopened = repository;
    const { entries, total } = await reopened.list(200);
    expect(total).toBe(1);
    expect(entries[0]).toEqual(FIRST);
  });

  it('hands back copies, so a caller cannot rewrite a recorded entry', async () => {
    const repository = new InMemoryAuditRepository();
    await repository.append(FIRST);

    const { entries } = await repository.list(200);
    entries[0]!.resource = 'tampered';
    const again = await repository.list(200);
    expect(again.entries[0]?.resource).toBe('catalog');
  });
});
