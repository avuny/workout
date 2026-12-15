import { describe, expect, it } from 'vitest';
import {
  syncPullResponseSchema,
  syncPushRequestSchema,
  syncPushResponseSchema,
} from './sync';

const change = {
  table: 'workouts',
  recordId: '11111111-1111-4111-8111-111111111111',
  operation: 'upsert',
  payload: {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Leg day',
    updated_at: '2026-12-15T12:00:00.000Z',
    deleted_at: null,
  },
  idempotencyKey: '22222222-2222-4222-8222-222222222222',
  clientUpdatedAt: '2026-12-15T12:00:00.000Z',
};

describe('sync contract (#16, confirmed 7745894637)', () => {
  it('accepts a push batch of changes with idempotency keys', () => {
    expect(syncPushRequestSchema.safeParse({ changes: [change] }).success).toBe(true);
  });

  it('accepts outbox-minted idempotency keys (UUID-shaped, random nibbles)', () => {
    // The v8 outbox triggers mint hex keys without RFC version/
    // variant nibbles; the key is an opaque dedupe token.
    const outboxKey = 'a1b2c3d4-e5f6-0718-293a-4b5c6d7e8f90';
    expect(
      syncPushRequestSchema.safeParse({
        changes: [{ ...change, idempotencyKey: outboxKey }],
      }).success,
    ).toBe(true);
  });

  it('rejects an empty batch, unknown tables and non-UUID ids', () => {
    expect(syncPushRequestSchema.safeParse({ changes: [] }).success).toBe(false);
    expect(
      syncPushRequestSchema.safeParse({
        changes: [{ ...change, table: 'users' }],
      }).success,
    ).toBe(false);
    expect(
      syncPushRequestSchema.safeParse({
        changes: [{ ...change, recordId: 'w-1' }],
      }).success,
    ).toBe(false);
    expect(
      syncPushRequestSchema.safeParse({
        changes: [{ ...change, operation: 'hard-delete' }],
      }).success,
    ).toBe(false);
  });

  it('push response carries accepted keys, server time and cursor', () => {
    const ok = syncPushResponseSchema.safeParse({
      acceptedKeys: [change.idempotencyKey],
      serverTime: '2026-12-15T12:01:00.000Z',
      cursor: 'cursor-1',
    });
    expect(ok.success).toBe(true);
    expect(
      syncPushResponseSchema.safeParse({
        acceptedKeys: [],
        serverTime: '2026-12-15T12:01:00.000Z',
        cursor: '',
      }).success,
    ).toBe(false);
  });

  it('push response names per-change rejections with typed reasons', () => {
    const ok = syncPushResponseSchema.safeParse({
      acceptedKeys: [],
      rejected: [
        {
          idempotencyKey: change.idempotencyKey,
          code: 'LIMIT_EXCEEDED',
          message: 'Limit exceeded: max-templates allows 3, already at 3.',
          limit: 'max-templates',
          cap: 3,
          count: 3,
        },
      ],
      serverTime: '2026-12-15T12:01:00.000Z',
      cursor: 'cursor-1',
    });
    expect(ok.success).toBe(true);
    // An untyped rejection reason is not representable.
    expect(
      syncPushResponseSchema.safeParse({
        acceptedKeys: [],
        rejected: [
          {
            idempotencyKey: change.idempotencyKey,
            code: 'NOPE',
            message: 'no',
          },
        ],
        serverTime: '2026-12-15T12:01:00.000Z',
        cursor: 'cursor-1',
      }).success,
    ).toBe(false);
    // Responses without `rejected` (pre-server-slice fakes) still parse.
    const legacy = syncPushResponseSchema.parse({
      acceptedKeys: [change.idempotencyKey],
      serverTime: '2026-12-15T12:01:00.000Z',
      cursor: 'cursor-1',
    });
    expect(legacy.rejected).toEqual([]);
  });

  it('pull response carries tombstones with server time ordering', () => {
    const tombstone = {
      ...change,
      operation: 'delete',
      payload: { ...change.payload, deleted_at: '2026-12-15T12:02:00.000Z' },
      serverUpdatedAt: '2026-12-15T12:02:01.000Z',
    };
    const ok = syncPullResponseSchema.safeParse({
      changes: [tombstone],
      serverTime: '2026-12-15T12:03:00.000Z',
      nextCursor: 'cursor-2',
    });
    expect(ok.success).toBe(true);
    // A pulled change without the authoritative server time is invalid.
    const { serverUpdatedAt: _dropped, ...withoutServerTime } = tombstone;
    expect(
      syncPullResponseSchema.safeParse({
        changes: [withoutServerTime],
        serverTime: '2026-12-15T12:03:00.000Z',
        nextCursor: 'cursor-2',
      }).success,
    ).toBe(false);
  });
});
