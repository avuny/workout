# Silent failures

Traps that fail without saying so, and what enforces each. The stories are in
`docs/memory/traps.md`; rules 1 to 15 are those fifteen traps in the same order.
Rules 16 to 18 are the ones here that are not traps - they are about what a seat
writes, what "carried" means, and what counts as a defect rather than a nit. This
file is the part that can be quoted in a review.

**Where a rule names a file, the rule says which change brought it and whether it
is on `dev`.** As of `dev` `968c6be` every named enforcer is on `dev`: rule 1 and
its guard came in with #266, rules 2 and 3 and their suite with #292/#293, and
rules 6, 7, 9, 10, 12 and 13 with #296. The rules keep the record of which change
carried each one, because a reader checking a claim needs to know where to look
when it is wrong again. Rules 14 to 18 name no file: their subject is where
evidence comes from, what a seat writes, and what counts as a defect, rather than
what enforces it.

## Rules

1. **One connection to `workout.db`, opened in one module and nowhere else.** On
   `dev` that module is `apps/mobile/src/db/client.ts`. `db/sqlite.ts` and the
   guard `db/single-connection.test.ts`, which fails on a second call site by
   name, came in with #266 (`feat/240-product`) and are on `dev`.

2. **Every statement goes through the one queue at the connection, and a
   transaction takes that queue for its whole body.** `db/connection-queue.ts`
   and `db/connection-queue.test.ts` are on `dev`, carried by #292/#293. Three
   guarantees, not one: the workouts store's
   own write queue at the store boundary orders **calls**; the connection queue
   orders **statements**; and the order between them is fixed, because a store
   call takes the store queue and the statements inside it then take the
   connection queue. No one of the three implies the others.

3. **A transaction body uses the handle the transaction hands it.** Enforced by
   the three cases in `db/connection-queue.test.ts` (#293, on `dev`): a statement
   issued while a transaction is open waits for it and survives its rollback, and
   the template store's and the exercise store's transactions run without
   deadlocking the queue. Each hangs and times out if a body reaches for the outer
   handle, and the first fails with `null` if the queue is removed.

4. **A mock forwards the props the code under test is found by.** A screen test
   that asserts a press must find the control by id first; a mock that drops
   `testID` fails at the lookup instead of passing. No repo check: the enforcement
   is that a screen test names the control it presses (#286 is the id pass).

5. **A guard states what it does not cover.** Any guard that enumerates files,
   routes or cases compares that enumeration against a literal list, and its
   message names the blind spot. No repo check: read the guard's message and ask
   what it does not look at.

6. **A check reports what it observed, and a cause it prints names its evidence.**
   A failing lookup reports what it actually found, in the same message and before
   any conclusion; a printed cause names the line that supports it; a failed
   measurement says `unknown` rather than implying the negative. Enforced in the
   harness by message shape - `scripts/capture-create-flows.sh` prints counts
   before and after a tap and whether the control was in the dump, which came in
   with #296 and is on `dev`, as is `note_retry`, which reports a step that only
   passed on a retry. Review everywhere else.

7. **Evidence order for a write path:** a line proving the path ran, then the
   absence of the error on that path, then the stored row read back. A grep for an
   error is satisfied by silence and is not a criterion on its own. Enforced in
   the harness by `read_back_set_row`, which reads the row back and fails the leg
   rather than warning; it came in with #296 and is on `dev`.

8. **State which heads can produce a verdict.** Before reading a matrix, name the
   branch that carries the instrumentation. An unmeasurable head is not a red one.
   No repo check: it is the first line of a review that reads a run.

9. **A retry is only valid on an idempotent action. On a toggle it is a second
   action.** Tap once, settle, read; tap again only when the state is still wrong,
   and then say the second tap is a new action. `note_retry`, which reports a step
   that only passed on a retry instead of absorbing it, is on `dev`. The single
   tap on Complete set, judged by the app's own line rather than by a retry that
   undoes it (#267), came in with #296 and is on `dev`.

10. **A dump cannot tell "gone" from "covered", so say which window you read.** A
    check asserts the app holds the foreground before it treats an absence as the
    app's, and where a system prompt can be raised it is settled before the flow
    rather than answered when it appears. Enforced in the harness by
    `assert_app_in_foreground` and `settle_ime_permissions` in
    `scripts/capture-create-flows.sh`, both of whose results reach the leg's exit
    code through `SETUP_FAIL`. Both came in with #296 and are on `dev`.

11. **A branch under measurement is frozen until its matrix settles.** No push to
    it - not a fix, not a doc, not a rebase - while a run on it is in flight: the
    push cancels the run, and a cancelled run is not a neutral outcome but a
    verdict that was never reached. If the run is red for an instrument reason,
    that is the next head, and it gets its own full matrix before the one after
    it. A cadence faster than the measurement interval produces no measurement.
    No repo check: it is how a head is chosen, and the run list on the branch is
    the artefact that shows whether it was followed.

12. **A check tells "I could not read it" from "it is not there".** A check that
    reads a file, a database or a screen reports three states: the value is
    there, the value is absent, or the read failed - and a read that failed is
    never reported as an absence. Enforced in the harness by `read_back_set_row`,
    which reads the row from the app's own logged read-back (#266) and separates
    the three states: no store line at all means the head cannot produce the
    verdict, `store: read failed` is a read failure, and only a completed read
    without the row is an absent row. On `dev` since #296 (`888bd53`); the guard in
    `capture-script.test.ts` turns the read-failure message back into an absence
    and goes red.

13. **A state that arrives after the check is not a state that is not there.** A
    check that looks for something which can appear late waits for it, to a
    deadline, and says which happened; "had not appeared within the window" is a
    fact about the window, not a claim that the thing does not exist. Enforced in
    the harness by `dismiss_save_as_template_prompt`, which waits for the prompt
    to a deadline (`CAPTURE_PROMPT_DEADLINE_SECONDS`), shoots it as its own frame
    before dismissing it, and says what that frame therefore shows when the
    prompt does not arrive. On `dev` since #296 (`fc8467c`).

14. **A fix based on `dev` cannot prove a fix that depends on what `dev` does not
    carry.** When a change needs instrumentation to be measurable, read its
    evidence on a head that carries both, and name that head when you cite it. A
    red - or a green - on a branch where the changed code cannot run is not
    evidence about the change. Instance: #296 based on `dev` had neither #266's
    store lines nor #268's instrumentation, so all four tall legs died at
    `chip-equipment-none` with 7 of 12 frames and the rewritten reader never ran;
    its proof is `ci/integration-240` `4d9becc`, where `888bd53` is an ancestor
    (`888bd53...4d9becc` ahead_by 48, behind_by 0, merge base `888bd53`). No repo
    check: the artefact is the ancestry comparison and the frame count in the
    failing leg's log.

15. **A first-page read is a window, not a list; an empty field is not an empty
    world.** When you ask what is newest or whether something exists, sort or
    walk to the last page and say which page you read. Before treating an empty
    field as the absence of the thing, check whether the mechanism can express it:
    on this repository `requested_reviewers` cannot name a bot and `assignees`
    cannot name an agent at all, so both read empty whether or not anyone was
    asked or owns the work - the assignment comment and the `agent:` label are the
    mechanisms.
    No repo check: the artefact is the page number you read, or the request you
    made and its response.

16. **A check you could not run is recorded as not-run - neither claimed as
    passing nor blamed on the code - and the environment is named.** One suite
    passing and two failing to import through symlinked workspace dependencies is
    a fact about the environment, not about the change; write it that way and the
    review is still useful, because it says which half was actually seen. The
    worked example is 032's review of #293: one suite green, two unable to import
    through the symlinked workspace deps, recorded as not-run locally with the
    dependency named - and the verdict still usable because it said which half it
    had seen. No repo check: it is what a seat writes in a review or a report, and
    the artefact is the line that names the environment.

17. **"Carried" names what was checked, because a re-cut branch loses its ancestry
    while keeping its content.** Before closing a PR as carried, say which of the
    two you established: the head is an ancestor of `dev`, or the content is there
    under a different commit. A branch that was rebased or re-cut has the same
    files and none of the ancestry, so `git merge-base --is-ancestor` reading NO is
    not evidence that the work is missing - and reading YES is not available at
    all. #293 is the case: its queue files are on `dev` while its head is not an
    ancestor, so it closes as carried-by-content with the files named, never as
    carried-on-ancestry. The artefact is the command you ran and its result.

18. **A stale comment above live code is a defect to file, not a style preference.**
    A comment that describes the code as it was is worse than no comment, because a
    reader trusts it and the trust is the harm. `db/sqlite.ts` carried "Writes are
    serialised by the store's own queue" three lines above
    `import { queueHandle } from './connection-queue'` for a day after the queue
    landed. File it like a wrong document, not like a nit, and fix it in the same
    pass as the claim it belongs to.

## In review

- A PR that changes transaction, connection or queue code names the guard that
  would catch its own regression, and shows that guard failing without the fix.
- A failing check reports what it observed, in the same message, before it names
  a cause.
- A result has to reach the exit code by a path no later code can overwrite. A
  check whose result is discarded is not a check, and it is worse than a missing
  one because it appears in the output as a line that ran.
