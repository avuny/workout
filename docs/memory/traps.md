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
- **Inside a transaction body, use the handle the transaction hands you.** The
  connection is one queue (`apps/mobile/src/db/connection-queue.ts`), and a
  transaction holds that queue for its whole body. A statement issued on the
  outer handle from inside the body waits for the queue the transaction is
  holding: not slow, not racy, a permanent hang. `withTransactionAsync(async
  (tx) => ...)` passes the direct handle; use `tx` for every statement and pass
  it to any helper the body calls.

## Traps that fail silently

Each of these was invisible until somebody opened the artefact. The rule comes
first so it can be quoted in a review; the story underneath says what it looked
like and why nothing caught it. They are properties of the stack, not of whoever
met them.

### One connection. A second one is not expressible.

**Rule:** one connection to `workout.db`, opened in one module and nowhere else; a
write transaction is exclusive per file, so a second connection's `BEGIN` is
rejected while the first holds one and the rollback that follows has nothing to
roll back. That module is `apps/mobile/src/db/sqlite.ts`, and the guard
`db/single-connection.test.ts` fails on a second call site by name. Both came in
with #266 and are on `dev`.

**Looks like:** `NativeDatabase.prepareAsync` rejected, "cannot use shared object
that was already released", on the first write after a keystroke.

**Why it is silent:** it surfaced as a tap that did nothing, not as a failed
write. The screen had already rendered the keystroke, so the field looked right.

### One queue at the connection; a transaction holds it for its whole body.

**Rule:** every statement goes through one queue at the connection, and a
transaction takes that queue for its body. `db/connection-queue.ts` and its guard
`db/connection-queue.test.ts` are on `dev`; they came in with #292/#293.

**The three guarantees, which are not each other.** The workouts store has its
own write queue at the store boundary, and it orders **calls**: a keystroke's
write does not start until the previous one has finished, which is what stopped
"cannot start a transaction within a transaction" on a device. The connection
queue orders **statements**: any statement from any module takes a slot,
whichever store issued it. The order between them is the third guarantee, and it
is fixed: a store call takes the store queue, the statements inside it then take
the connection queue, and a transaction holds the connection queue for its whole
body. Two queues that do not know about each other are worse than one, because
neither guarantee implies the others - ordering calls says nothing about a
statement from a module with no store queue, and ordering statements says
nothing about two calls racing at the store boundary.

**Looks like:** nothing. A write succeeded, and was later undone by another
module's catch.

**Why it is silent:** the statement joined the open transaction instead of
waiting for it, so its failure was reported to whoever owned the transaction, not
to whoever issued the statement. On a disposable cache that costs a refetch; on
entitlements it silently downgrades a paying user to guest limits.

### Inside a transaction body, use the handle the transaction hands you.

**Rule:** `withTransactionAsync(async (tx) => ...)`; use `tx` for every statement
and pass it to any helper the body calls. A statement on the outer handle from
inside the body is a permanent deadlock.

**Looks like:** a hang. No error, no timeout, no log line.

**Why it is silent:** the statement is waiting for the queue the transaction is
holding, and the transaction is waiting for the statement. Nothing observes it.

### A mock preserves the props the code under test is found by.

**Rule:** a mock forwards the props the component is selected by (`testID`,
`accessibilityLabel`), and a screen test that asserts a press must find the
control first.

**Looks like:** a green screen test.

**Why it is silent:** the mocked primitive dropped `testID`, so every pressable
control was unreachable by id, the queries returned nothing, and a test that
pressed nothing passed.

### A guard states what it does not cover.

**Rule:** every guard that enumerates files, routes or cases says in its own
message what it does not look at, and the enumeration is compared against a
literal list rather than trusted.

**Looks like:** a green guard, over a defect that was live.

**Why it is silent:** the guard scans a set of files or a list of exceptions, and
the file that carried the defect was never in the set. It is green *correctly* by
its own rule.

### A check reports what it observed; a cause it prints names its evidence.

**Rule:** a failing check prints what it actually found, in the same message and
before any conclusion: counts before and after, a measured state, whether the
control was in the dump. If it prints a cause, it names the line that supports
it. Where a measurement failed, it says `unknown` rather than implying the
negative. A conclusion written before the evidence is collected is the one the
evidence can never change.

**Looks like:** a named cause in a log that the log itself contradicts three
lines above - "the control is missing", followed by the control's id in the same
dump. And, on every leg of the `240` matrix, a harness line naming a cause -
"the keyboard is eating taps" - that was wrong on all four, with the app's own
contradicting line three lines up in the same buffer.

**Why it is silent:** the conclusion is written as though it were an
observation, so the next reader quotes it as one and the real cause stays
unlooked-for. An inferred cause outlives the evidence that produced it: it is
what everyone repeats afterwards, in reviews and in issues, long after the line
that would have corrected it.

### Prove the path ran, then prove it did not error, then prove the row.

**Rule:** in that order - a line proving the path ran, the absence of the error
on that path, and the stored row read back. A grep alone is not a criterion.

**Looks like:** a clean acceptance - `prepareAsync` absent, `already released`
absent - on a build that never reached the code those errors come from.

**Why it is silent:** a grep for an error is satisfied by silence. Absence of a
log line is evidence of nothing until something shows the path executed.

### State which head can produce a verdict at all.

**Rule:** before reading a matrix, say which branch carries the instrumentation
and which heads are therefore measurable. An unmeasurable head is not a red one.

**Looks like:** a red leg that was neither failing nor passing.

**Why it is silent:** the instrumentation the harness greps for lived on a
different branch from the code it measured, so the head under test could not
report success or failure - only silence, which reads as failure.

### A retry is only valid on an action that is idempotent. On a toggle it is a second action.

**Rule:** a retry needs an action where repeating is harmless. Where the control
toggles, tap once, settle, read - and tap again only when the state is still
wrong, which makes the second tap a new action rather than a repeat. A check that
retries must also say whether its action is idempotent.

**Looks like:** a check that reads the wrong state after a control that worked -
`Complete set` logged `completeSet` and then `uncompleteSet`, and the strip
correctly read `sets=0/1`.

**Why it is silent:** the retry was judged on a line that lags the tap, so the
harness tapped a control that had already done its job and undid it. Then it
reported the state it had just caused, which looks like a product defect and is
not.

### A dump cannot tell "gone" from "covered". Say which window you read.

**Rule:** a check that reads the screen says which window it read, and asserts the
app holds the foreground before it treats an absence as the app's. Where a system
prompt can be raised, settle it before the flow rather than answering it when it
appears.

**Looks like:** every control of a screen reported absent, from a check that had
just seen them - and a screen that is in fact intact behind something else.

**Why it is silent:** a UI dump returns the window in the foreground. If a system
dialog, a permission prompt or another app is on top, the app's controls are
absent from the dump for a reason that has nothing to do with the app, and every
absence after that is a statement about the dialog rather than about the screen.

**The worked example is a picture, not a log:** a leg reported four controls
absent - `workout-finish`, `workout-set-0-0-weightKg`, `workout-start-empty` and
the set's Complete control - while the frame shot seconds later shows the session
intact with `Sets 1/1, Volume 960 kg` behind an "Allow Android Keyboard to access
your contacts?" dialog. The log, the code and the picture each said something
different, and only the picture was right.

### A cadence faster than the measurement produces no measurement.

**Rule:** a branch under measurement is frozen until its matrix settles. No push
to it - not a fix, not a doc, not a rebase - until the run reports. A red run
for an instrument reason is the next head, and that head gets its own full
matrix before the one after it.

**Looks like:** eight capture runs on one integration branch, seven of them
completed and four of those cancelled, each cancellation landing 33 to 37
minutes after it started - 33m23s, 32m55s, 34m56s, 36m50s - which is when the
tall legs finish. One head was re-cut twice before either matrix reported.

**Why it is silent:** a cancelled run reports as nothing. It is not red and not
green, so it does not appear in a count of failures, and the push that caused it
looks like progress. Four of seven completed runs cancelled is a process defect
that reads as activity: each new head was cut to fix something real, and each
cut destroyed the only verdict that would have said whether the last one worked.
A branch re-cut faster than its matrix settles can never produce a verdict at
all.

### A check must tell "I could not read it" from "it is not there".

**Rule:** a check that reads a file, a database or a screen reports three states
and not two: it read the thing and the value is there, it read the thing and the
value is absent, or it could not read the thing. A read that failed is never
reported as an absence, and the message says which state it is in.

**Looks like:** a harness pulled the app's database with `adb exec-out run-as`,
which a release build refuses; the pull left a file that was never a database;
sqlite3's error on the first query was swallowed by `|| true`; the second query
returned empty; and the harness printed "the store holds no completed set row
after a completed 80x12 set". Three failures stacked into one confident sentence
about the product.

**Why it is silent:** each step is reasonable on its own - a diagnostic query
that must not abort the leg, an empty result read as a negative, a conclusion
drawn from a file nobody opened. The stack hides itself, because the message is
specific and grammatical and it accuses the app of a defect the instrument
invented. **It was found inside the harness written the same evening to catch
this class**, which is the argument for the rule rather than against the tool:
the instrument is written by the same hands and needs the same scepticism as the
thing it measures.

**Where the fix landed:** `read_back_set_row` reads the row from the app's own
logged read-back (#266) instead of pulling the file, and separates the three
states. #296 (`888bd53`), on `dev`.

### A state that arrives after the check is not a state that is not there.

**Rule:** a check that looks for something which can appear late waits for it,
to a deadline, and reports which of the two happened. "Had not appeared within
the window" is a fact about the window that was watched; it is not the claim
that the thing does not exist. Where the thing's arrival is asynchronous - a
prompt mounted from an effect, a row written after a tap, a line logged a moment
after the action - one look is not a measurement.

**Looks like:** the save-as-template prompt after Finish, which is state set in
an effect once the session, the entitlements and the repository have resolved. A
leg looked for it four seconds after Finish, found nothing, and recorded "the
prompt is not in the tree; nothing to dismiss". The frame shot thirteen seconds
after Finish showed the prompt painted across the hub. So it was neither
dismissed nor recorded deliberately, and an unstyled prompt (#257) entered the
visual record by arriving late rather than by being captured.

**Why it is silent:** the single look produces a true statement about the
instant it was taken, and a false one about the state. It reads like a
measurement, and the two outcomes - "it never appeared" and "it had not appeared
yet" - are indistinguishable in the message. The cost is not the missed
dismissal; it is that the artefact then shows something nobody chose to capture,
and the next reader has to work out whether it was the app or the harness that
put it there.

### A fix based on `dev` cannot prove a fix that depends on what `dev` does not carry.

**Rule:** when a change needs instrumentation to be measurable - a log line, a
store read, a probe the harness greps for - its evidence has to come from a head
that carries both the change and the instrumentation. Read that head's matrix,
and name it when you cite the evidence. A red on the change's own branch, based
on `dev`, says nothing about the change if the code never ran there.

**Looks like:** `#296` rewrote the row read-back to read the app's own
`[workout] store:` lines. Its base was `dev`, which carries neither the writer
(#266, the app-side read-back) nor #268's instrumentation, so every leg died
early - `chip-equipment-none did not take the press`, `Add exercise did not open
the picker`, **7 frames shot of 12 promised**, and not one `read_back_set_row`
line in the log. The rewritten reader was never called, and the branch went red
on all four tall legs for a reason that had nothing to do with it. Its evidence
lives on `ci/integration-240`, where `888bd53` is an ancestor of `4d9becc` -
verified, not assumed: `888bd53...4d9becc` is ahead_by 48, behind_by 0, merge
base `888bd53`.

**Why it is silent:** a red leg looks the same whichever way it got there. The
check ran, the leg failed, the report is a failure - and the failure is about
the tree, not about the change. It also cuts the other way: a green leg on such
a branch proves nothing either, because the code path may not have executed. The
branch is unmeasurable in both directions, and only the ancestry and the frame
count tell you so.

### A first-page read is a window, not a list, and an empty field is not an empty world.

**Rule:** when you ask what is newest, or whether something exists, sort or walk
to the last page and say which page you read - a default page is a window, not
the list. And before reading a field's absence as the absence of the thing,
check whether the mechanism can express it at all: an empty
`requested_reviewers`, an empty search result and a zero count are three
different claims.

**Looks like:** `GET /issues/{n}/comments` returns oldest-first, thirty to a
page. A watch seat asking for "the newest comment on #241" read the first page,
found `2026-12-19`, and reported that a live review ask - sitting on page three
- had never been posted. The ask was there the whole time; the read was a
window. In the same hour, `requested_reviewers` on that PR read empty, which
looked like the same fact confirmed - except that a formal review request cannot
name a bot on this repository: `POST /pulls/241/requested_reviewers` with
`avuny-agent-032[bot]` returns `requested_reviewers: []`, and the same with the
plain login. The mechanism is the assignment comment, so the empty field was
never evidence about who had been asked.

**And the assignee field is the same trap a third time.** `POST
/issues/{n}/assignees` and `gh issue edit --add-assignee` both refuse with
*"Assigning agents is not supported with GitHub App installation tokens"* on
this repository, so **assignees read empty for every issue an agent owns**,
whether or not anyone owns it. **The routing field here is the `agent:` label**;
the assignee list is a field that cannot hold the thing. A seat that reads an
empty assignee list as "unowned" will take work it should not have, or leave
work nobody believes it owns - and the board will look correct either way.

**Why it is silent:** both answers are well-formed. A page of comments is a
list, and an empty array is empty - nothing in either response says "this is a
window" or "this field cannot hold what you are looking for". The false negative
then travels as a fact: a reviewer declared unasked, a seat told its blocker was
someone else's silence, and a correction needed hours later.
