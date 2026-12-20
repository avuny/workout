# Traps

Known pitfalls. Add one whenever a defect teaches something reusable.

- **pnpm ignored builds fail install.** pnpm 11 exits with
  `ERR_PNPM_IGNORED_BUILDS` unless `allowBuilds` in `pnpm-workspace.yaml`
  approves esbuild (true) and workerd (false). It also auto-writes placeholder
  `allowBuilds` entries on failure — replace them, never duplicate the key.
- **Do not gate on plan names.** Free/Pro checks rot when admin edits plans;
  evaluate features/limits through entitlements, client and server.
- **Catalog deltas must never overwrite custom exercises.** Seeded catalog
  and user-owned rows are different ownership; sync/catalog code that treats
  them alike destroys user data.
- **Elapsed workout time derives from `started_at`.** A running counter
  breaks on backgrounding, kill and restart; timestamps do not.
- **Green capture job with captures skipped is not evidence.** Check the
  artifact actually contains the screens, from the approved commit.
- **Expired session must not block offline use.** Auth state gates sync and
  account features, never local data access.
- **Last sign-in method cannot be unlinked.** Provider linking that removes
  the final credential locks the user out of their own data.
- **Downgrade keeps data.** Expiry blocks new creation beyond limits and
  stops sync; it never deletes or locks existing workouts/routines.
- **Admin and user auth never mix.** Separate tokens, checks and audit;
  admin endpoints must not accept user sessions or vice versa.

## Traps that fail silently

Each of these was invisible until somebody opened the artefact. The rule comes
first so it can be quoted in a review; the story underneath says what it looked
like and why nothing caught it. They are properties of the stack, not of whoever
met them.

### One connection. A second one is not expressible.

**Looks like:** `NativeDatabase.prepareAsync` rejected, "cannot use shared object
that was already released", on the first write after a keystroke.
**Why it is silent:** it surfaced as a tap that did nothing, not as a failed
write. The screen had already rendered the keystroke, so the field looked right.
**Rule:** one connection to `workout.db`, opened in `db/sqlite.ts` only; a write
transaction is exclusive per file, so a second connection's `BEGIN` is rejected
while the first holds one and the rollback that follows has nothing to roll back.
`single-connection.test.ts` fails on a second call site by name.

### One queue at the connection; a transaction holds it for its whole body.

**Looks like:** nothing. A write succeeded, and was later undone by another
module's catch.
**Why it is silent:** the statement joined the open transaction instead of
waiting for it, so its failure was reported to whoever owned the transaction, not
to whoever issued the statement. On a disposable cache that costs a refetch; on
entitlements it silently downgrades a paying user to guest limits.
**Rule:** every statement goes through `db/connection-queue.ts`, and a
transaction takes that queue for its body. Two queues that do not know about each
other are worse than one - but see the note below, because ordering *calls* and
ordering *statements* are different guarantees.

### Inside a transaction body, use the handle the transaction hands you.

**Looks like:** a hang. No error, no timeout, no log line.
**Why it is silent:** the statement is waiting for the queue the transaction is
holding, and the transaction is waiting for the statement. Nothing observes it.
**Rule:** `withTransactionAsync(async (tx) => ...)`; use `tx` for every statement
and pass it to any helper the body calls. A statement on the outer handle from
inside the body is a permanent deadlock.

### A mock preserves the props the code under test is found by.

**Looks like:** a green screen test.
**Why it is silent:** the mocked primitive dropped `testID`, so every pressable
control was unreachable by id, the queries returned nothing, and a test that
pressed nothing passed.
**Rule:** a mock forwards the props the component is selected by (`testID`,
`accessibilityLabel`), and a screen test that asserts a press must find the
control first.

### A guard states what it does not cover.

**Looks like:** a green guard, over a defect that was live.
**Why it is silent:** the guard scans a set of files or a list of exceptions, and
the file that carried the defect was never in the set. It is green *correctly* by
its own rule.
**Rule:** every guard that enumerates files, routes or cases says in its own
message what it does not look at, and the enumeration is compared against a
literal list rather than trusted.

### A check reports its observation, not its expectation.

**Looks like:** a named cause in a log that the log itself contradicts three
lines above - "the control is missing", followed by the control's id in the same
dump.
**Why it is silent:** the conclusion was written before the evidence was
collected, so the evidence never had a chance to change it.
**Rule:** a failing lookup reports what it actually found, in the same message,
and the conclusion comes after the evidence.

### Prove the path ran, then prove it did not error, then prove the row.

**Looks like:** a clean acceptance - `prepareAsync` absent, `already released`
absent - on a build that never reached the code those errors come from.
**Why it is silent:** a grep for an error is satisfied by silence. Absence of a
log line is evidence of nothing until something shows the path executed.
**Rule:** in that order - a line proving the path ran, the absence of the error
on that path, and the stored row read back. A grep alone is not a criterion.

### State which head can produce a verdict at all.

**Looks like:** a red leg that was neither failing nor passing.
**Why it is silent:** the instrumentation the harness greps for lived on a
different branch from the code it measured, so the head under test could not
report success or failure - only silence, which reads as failure.
**Rule:** before reading a matrix, say which branch carries the instrumentation
and which heads are therefore measurable. An unmeasurable head is not a red one.

### A check prints what it observed; a cause it prints names its evidence.

**Looks like:** a harness line naming a cause - "the keyboard is eating taps" -
that was wrong on every leg it fired on, with the app's own contradicting line
three lines up in the same buffer.
**Why it is silent:** the cause is written as though it were an observation, so
the next reader quotes it as one, and the real cause stays unlooked-for. An
inferred cause outlives the evidence that produced it.
**Rule:** a check prints what it saw - counts before and after, a measured state,
whether the control was in the dump - and if it prints a cause, it names the line
that supports it. Where a measurement failed, it says `unknown` rather than
implying the negative.

### A retry is only valid on an action that is idempotent. On a toggle it is a second action.

**Looks like:** a check that reads the wrong state after a control that worked -
`Complete set` logged `completeSet` and then `uncompleteSet`, and the strip
correctly read `sets=0/1`.
**Why it is silent:** the retry was judged on a line that lags the tap, so the
harness tapped a control that had already done its job and undid it. Then it
reported the state it had just caused, which looks like a product defect and is
not.
**Rule:** a retry needs an action where repeating is harmless. Where the control
toggles, tap once, settle, read - and tap again only when the state is still
wrong, which makes the second tap a new action rather than a repeat. A check that
retries must also say whether its action is idempotent.

### A dump cannot tell "gone" from "covered". Say which window you read.

**Looks like:** every control of a screen reported absent, from a check that had
just seen them - and a screen that is in fact intact behind something else.
**Why it is silent:** a UI dump returns the window in the foreground. If a system
dialog, a permission prompt or another app is on top, the app's controls are
absent from the dump for a reason that has nothing to do with the app, and every
absence after that is a statement about the dialog rather than about the screen.
**Rule:** a check that reads the screen says which window it read, and asserts the
app holds the foreground before it treats an absence as the app's. Where a system
prompt can be raised, settle it before the flow rather than answering it when it
appears.

**The worked example is a picture, not a log:** a leg reported `workout-finish`,
`workout-set-0-0-weightKg`, `workout-start-empty` and `workout-exercise-0-add-set`
all absent; the frame shot seconds later shows the session intact with
`Sets 1/1, Volume 960 kg` behind an "Allow Android Keyboard to access your
contacts?" dialog. The log, the code and the picture each said something
different, and only the picture was right.
