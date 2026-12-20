# Silent failures

Traps that fail without saying so, and what enforces each. The stories are in
`docs/memory/traps.md`; this file is the part that can be checked.

## Rules

- **One connection to `workout.db`.** Opened in `apps/mobile/src/db/sqlite.ts`
  only. Enforced by `apps/mobile/src/db/single-connection.test.ts`, which fails
  on a second `openDatabaseAsync` call site by name.
- **A transaction body uses the handle the transaction hands it.** Enforced by
  `apps/mobile/src/db/connection-queue.test.ts`, whose template-store and
  exercise-store cases hang and time out if a body reaches for the outer handle.
- **A statement from any module waits for an open transaction.** Enforced by the
  entitlement-write and carousel-cache cases in the same suite: each fails with
  `null` if the queue is removed.
- **A mock forwards the props the code under test is found by.** A screen test
  that asserts a press must find the control by id first; a mock that drops
  `testID` fails at the lookup instead of passing.
- **A guard states what it does not cover.** Any guard that enumerates files,
  routes or cases compares that enumeration against a literal list, and its
  message names the blind spot.
- **Evidence order for a write path:** a line proving the path ran, then the
  absence of the error on that path, then the stored row read back. A grep for an
  error is satisfied by silence and is not a criterion on its own.
- **State which heads can produce a verdict.** Before reading a matrix, name the
  branch that carries the instrumentation. An unmeasurable head is not a red one.

## In review

- A PR that changes transaction, connection or queue code names the guard that
  would catch its own regression, and shows that guard failing without the fix.
- A failing check reports what it observed, in the same message, before it names
  a cause.
