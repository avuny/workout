import { describe, expect, it } from 'vitest';
import { createGuestClaimService, GuestClaimError, InMemoryGuestClaimRepository } from './claim';

const USER = 'user-a';
const OTHER = 'user-b';
const CLIENT = '11111111-1111-4111-8111-111111111111';
const LATER = '2026-12-14T10:00:00.000Z';
const EARLIER = '2026-12-14T09:00:00.000Z';

function service() {
  return createGuestClaimService({ repository: new InMemoryGuestClaimRepository(), now: () => new Date(LATER) });
}

describe('guest-to-account claim (#7)', () => {
  it('claims a guest row by its client UUID and keeps the id', async () => {
    const result = await service().claim(USER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: EARLIER }] });
    expect(result.results).toEqual([{ type: 'workout', clientId: CLIENT, status: 'claimed' }]);
  });

  it('is idempotent: the same claim twice reports already-claimed and changes nothing', async () => {
    const claim = service();
    const input = { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: EARLIER }] };
    await claim.claim(USER, input);
    const second = await claim.claim(USER, input);
    expect(second.results[0]?.status).toBe('already-claimed');
  });

  it('lets a newer local edit take the row and keeps an older one as history', async () => {
    const claim = service();
    await claim.claim(USER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: EARLIER }] });
    const newer = await claim.claim(USER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: LATER }] });
    expect(newer.results[0]?.status).toBe('claimed');
    const older = await claim.claim(USER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: '2026-12-14T08:00:00.000Z' }] });
    expect(older.results[0]?.status).toBe('kept-remote');
  });

  it('retries cleanly after a failed call: a claim that never landed can be repeated with no loss', async () => {
    const repository = new InMemoryGuestClaimRepository();
    let fail = true;
    const flaky = {
      find: (type: string, clientId: string) => repository.find(type, clientId),
      save: async (claim: Parameters<typeof repository.save>[0]) => {
        if (fail) throw new Error('network down');
        return repository.save(claim);
      },
    };
    const claim = createGuestClaimService({ repository: flaky, now: () => new Date(LATER) });
    const input = { entities: [{ type: 'exercise', clientId: CLIENT, updatedAt: EARLIER }] };
    await expect(claim.claim(USER, input)).rejects.toThrow('network down');
    expect(await repository.find('exercise', CLIENT)).toBeNull();
    fail = false;
    const retried = await claim.claim(USER, input);
    expect(retried.results[0]?.status).toBe('claimed');
    expect(await repository.find('exercise', CLIENT)).not.toBeNull();
  });

  it('reports a row another account owns as a conflict and still claims the rest of the batch', async () => {
    const repository = new InMemoryGuestClaimRepository();
    const claim = createGuestClaimService({ repository, now: () => new Date(LATER) });
    const theirs = '22222222-2222-4222-8222-222222222222';
    const third = '33333333-3333-4333-8333-333333333333';
    await claim.claim(USER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: EARLIER }] });

    const mixed = await claim.claim(OTHER, {
      entities: [
        { type: 'workout', clientId: theirs, updatedAt: EARLIER },
        { type: 'workout', clientId: CLIENT, updatedAt: LATER },
        { type: 'workout', clientId: third, updatedAt: EARLIER },
      ],
    });

    expect(mixed.results).toEqual([
      { type: 'workout', clientId: theirs, status: 'claimed' },
      { type: 'workout', clientId: CLIENT, status: 'conflict' },
      { type: 'workout', clientId: third, status: 'claimed' },
    ]);
    // No half-saved batch: rows before and after the conflict both landed.
    expect(await repository.find('workout', theirs)).toMatchObject({ userId: OTHER });
    expect(await repository.find('workout', third)).toMatchObject({ userId: OTHER });
    // The other account's row is still theirs.
    expect(await repository.find('workout', CLIENT)).toMatchObject({ userId: USER });
  });

  it('writes nothing when one entry in the batch is malformed', async () => {
    const repository = new InMemoryGuestClaimRepository();
    const claim = createGuestClaimService({ repository, now: () => new Date(LATER) });
    await expect(claim.claim(USER, {
      entities: [
        { type: 'workout', clientId: CLIENT, updatedAt: EARLIER },
        { type: 'nope', clientId: '22222222-2222-4222-8222-222222222222', updatedAt: EARLIER },
      ],
    })).rejects.toBeInstanceOf(GuestClaimError);
    expect(await repository.find('workout', CLIENT)).toBeNull();
  });

  it('rejects an empty or malformed payload', async () => {
    const claim = service();
    await expect(claim.claim(USER, { entities: [] })).rejects.toBeInstanceOf(GuestClaimError);
    await expect(claim.claim(USER, { entities: [{ type: 'nope', clientId: CLIENT, updatedAt: EARLIER }] }))
      .rejects.toBeInstanceOf(GuestClaimError);
  });
});
