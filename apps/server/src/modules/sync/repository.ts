import type {
  SyncOperation,
  SyncPayload,
  SyncTable,
} from '@avuny/workout-contracts';

/**
 * Sync persistence port (Slice 8 server slice, #16; shape confirmed
 * on sync issue #18 in 7747999264): one winning row per
 * (user, table, record id) carrying the payload snapshot, the
 * server timestamp that decided last-write-wins, a tombstone flag
 * via `operation`, and a monotonic per-user sequence that pull
 * cursors name. Idempotency keys are persisted per user so a
 * retried push dedupes instead of duplicating.
 *
 * `transact` is the atomic unit the over-limit guard needs: the
 * count a create is charged against and the insert itself happen
 * inside one call, so two concurrent creates cannot both pass a
 * `cap - 1` check (agent-011's binding note, #18 7747780613). The
 * in-memory implementation serializes transactions; a Drizzle
 * implementation (schema in `packages/db`, migration `0008`) must
 * provide the same guarantee with a single-statement/batch write,
 * since interactive transactions are unavailable over the Neon
 * HTTP driver — that binding lands with the production persistence
 * slice, and no live durability is claimed until then.
 */
export interface SyncRecordRow {
  userId: string;
  table: SyncTable;
  recordId: string;
  operation: SyncOperation;
  payload: SyncPayload;
  /** Idempotency key of the winning write, echoed back on pull. */
  idempotencyKey: string;
  clientUpdatedAt: string;
  /** Server acceptance time of the winning write (LWW authority). */
  serverUpdatedAt: string;
  /** Monotonic per-user position; pull cursors name this. */
  seq: number;
}

/** Store view inside one {@link SyncRepository.transact} unit. */
export interface SyncStore {
  hasSeenKey(userId: string, idempotencyKey: string): Promise<boolean>;
  getRecord(
    userId: string,
    table: SyncTable,
    recordId: string,
  ): Promise<SyncRecordRow | null>;
  /**
   * Live (non-tombstone) rows for the user in `table`, optionally
   * only those whose payload column equals `payloadEquals.value`
   * (exercises-per-workout counts within one workout).
   */
  countLive(
    userId: string,
    table: SyncTable,
    payloadEquals?: { column: string; value: unknown },
  ): Promise<number>;
  /** Insert or replace the winning row; assigns the next `seq`. */
  putRecord(row: Omit<SyncRecordRow, 'seq'>): Promise<SyncRecordRow>;
  markKeySeen(userId: string, idempotencyKey: string): Promise<void>;
  /** Highest assigned seq for the user (0 when nothing stored). */
  currentSeq(userId: string): Promise<number>;
}

export interface SyncRepository {
  transact<T>(
    userId: string,
    fn: (store: SyncStore) => Promise<T>,
  ): Promise<T>;
  /** Rows with seq after `afterSeq`, oldest first, tombstones included. */
  listSince(userId: string, afterSeq: number): Promise<SyncRecordRow[]>;
  currentSeq(userId: string): Promise<number>;
}

const cloneRow = (row: SyncRecordRow): SyncRecordRow => ({
  ...row,
  payload: { ...row.payload },
});

const isLive = (row: SyncRecordRow): boolean =>
  row.operation !== 'delete' && row.payload.deleted_at == null;

/**
 * Dev/test implementation, in-memory-first per the confirmed scope
 * (#18 7747999264). Loses data on restart; bound in the composition
 * root with that limitation named, like slides/catalog. A new
 * service over the same instance is a "store reopen": services
 * hold no state of their own.
 */
export class InMemorySyncRepository implements SyncRepository {
  private readonly records = new Map<string, SyncRecordRow>();
  private readonly seenKeys = new Set<string>();
  private readonly seqByUser = new Map<string, number>();
  /** Promise chain serializing transactions (count+insert atomicity). */
  private queue: Promise<unknown> = Promise.resolve();

  private recordKey(userId: string, table: SyncTable, recordId: string): string {
    return `${userId}\n${table}\n${recordId}`;
  }

  private store(): SyncStore {
    return {
      hasSeenKey: async (userId, idempotencyKey) =>
        this.seenKeys.has(`${userId}\n${idempotencyKey}`),
      getRecord: async (userId, table, recordId) => {
        const row = this.records.get(this.recordKey(userId, table, recordId));
        return row ? cloneRow(row) : null;
      },
      countLive: async (userId, table, payloadEquals) => {
        let count = 0;
        for (const row of this.records.values()) {
          if (row.userId !== userId || row.table !== table || !isLive(row)) {
            continue;
          }
          if (
            payloadEquals &&
            row.payload[payloadEquals.column] !== payloadEquals.value
          ) {
            continue;
          }
          count++;
        }
        return count;
      },
      putRecord: async (row) => {
        const seq = (this.seqByUser.get(row.userId) ?? 0) + 1;
        this.seqByUser.set(row.userId, seq);
        const stored: SyncRecordRow = { ...row, payload: { ...row.payload }, seq };
        this.records.set(
          this.recordKey(row.userId, row.table, row.recordId),
          stored,
        );
        return cloneRow(stored);
      },
      markKeySeen: async (userId, idempotencyKey) => {
        this.seenKeys.add(`${userId}\n${idempotencyKey}`);
      },
      currentSeq: async (userId) => this.seqByUser.get(userId) ?? 0,
    };
  }

  transact<T>(
    _userId: string,
    fn: (store: SyncStore) => Promise<T>,
  ): Promise<T> {
    const run = this.queue.then(() => fn(this.store()));
    // Keep the chain alive after a failed transaction; the caller
    // still sees the rejection through `run`.
    this.queue = run.catch(() => undefined);
    return run;
  }

  async listSince(userId: string, afterSeq: number): Promise<SyncRecordRow[]> {
    return [...this.records.values()]
      .filter((row) => row.userId === userId && row.seq > afterSeq)
      .sort((a, b) => a.seq - b.seq)
      .map(cloneRow);
  }

  async currentSeq(userId: string): Promise<number> {
    return this.seqByUser.get(userId) ?? 0;
  }
}
