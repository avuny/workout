/**
 * One queue for the one connection (#292).
 *
 * Ten modules take the same `workout.db` handle and only the workouts store
 * serialised itself, so a write from any other module - the entitlement cache,
 * the locale store, the sync path - that arrived while a store transaction was
 * open JOINED it and died with its rollback. On `cache_entries` that costs one
 * network fetch. On `entitlement_cache` it decides what the user is allowed to
 * do: a rolled-back workout write could downgrade a paying user to guest limits
 * with no action of theirs.
 *
 * So the queue lives on the connection, which is the only thing every writer
 * passes through. A statement takes a slot. A transaction takes the slot for its
 * whole body and hands that body a direct handle, so the statements inside it run
 * in order instead of deadlocking behind the transaction that owns them - and a
 * write from another module, issued while the transaction is open, waits for it
 * rather than joining it.
 */
export type ConnectionQueue = <T>(task: () => Promise<T>) => Promise<T>;

export function createConnectionQueue(): ConnectionQueue {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const result = tail.then(task, task);
    tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
}

/**
 * Wraps a handle so every statement it carries goes through one queue, and a
 * transaction holds the queue for its whole body while handing that body a
 * direct handle. The app wraps the expo handle this way in `sqlite.ts`; tests
 * wrap a `node:sqlite` adapter the same way, so the invariant is exercised
 * against the real engine rather than a stand-in for it.
 */
export function queueHandle<T>(
  handle: T,
  methods: readonly string[],
): T {
  const run = createConnectionQueue();
  const source = handle as unknown as Record<string, unknown>;
  const wrapped: Record<string, unknown> = { ...source };
  for (const method of methods) {
    const original = source[method] as unknown as (
      ...args: unknown[]
    ) => Promise<unknown>;
    wrapped[method] = (...args: unknown[]) => run(() => original.apply(source, args));
  }
  const transaction = source.withTransactionAsync as unknown as (
    task: (tx: unknown) => Promise<void>,
  ) => Promise<void>;
  // expo's `withTransactionAsync` runs its callback on THIS connection and
  // passes it nothing, so the direct handle the body receives is `source`
  // itself: the same connection, without the queue in front of it.
  wrapped.withTransactionAsync = (task: (tx: unknown) => Promise<void>) =>
    run(() => transaction.call(source, () => task(source)));
  return wrapped as T;
}
