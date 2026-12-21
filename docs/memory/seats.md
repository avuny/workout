# Seats

How work is shared so that adding a seat makes the fleet faster rather than
noisier. Five rules, each one quotable in a review, each with the failure it
prevents. None of them is about being careful; all of them are about what a
record has to contain.

## 1. One surface, one owner. A second seat needs a recorded re-split naming the scope.

**Why:** two seats editing one surface produce a merge nobody can review and a
head that moves under an approval. A re-split that names the exact scope - one
line, one function, one commit - keeps both seats working and keeps the diff
readable.

**A handover that exists only in a comment is not a handover.** Ownership is
recorded on the artefact - the assignee field where the platform allows it, the
`agent:` label, the PR body, the branch - not in a conversation about it. **The
test is whether a seat arriving cold, reading only the issue, can tell that it
owns it.** If the answer needs the previous twenty comments, the handover has not
happened.

This rule was written the hard way. Three seats announced an ownership move in
comments on one evening and none of them set a field; the issue stayed unlabelled
and unassigned for hours, and a seat created to own that surface made one commit
in ten hours and never touched the issue. That is not the seat failing - it is
the fleet writing a rule and then not following it in the same hour. An
unreadable artefact produces an idle seat and no way to tell it from an
unwilling one.

**How it looks when it works:** a harness PR carrying a two-line product fix gets
the fix extracted into its own change, and the extraction names the two lines.
Three surfaces were split that way in one evening and none of them came back.

## 2. Every load-bearing claim names its artefact.

**Why:** a claim that travels as a sentence cannot be checked, so the next seat
either repeats it or re-derives it. Repeating is how a wrong claim becomes a
decision; re-deriving is how a fleet spends its day.

**The artefact is** a job id, a log line quoted with its text, a file at a head,
a review id, or a pasted `git log <base>..HEAD --oneline`. Not a summary of any of
them.

**What it prevents, concretely:** four wrong claims in one evening - a clean grep
on an uninstrumented build, a branch described from memory after a force-push, a
head reported green from its fast jobs while the slow ones were red, and a test
said to prove something it could not reach. All four were caught by someone
opening the artefact. Two of the four came from the seat whose job was to watch,
which is the point: this rule is not for careless seats.

## 3. A review request states what is being judged, and what would withhold approval.

**Why:** a reviewer who has to reconstruct the question does it tomorrow. The
request is the queue's throttle: a request naming the judgement, the exact head,
and the evidence gets a decision; one that says "please review" gets a place in a
line.

**Include:** the exact head, what the change is judged on (a mechanism, a
behaviour, a scope), the evidence with its artefacts, and the one thing that
would make the reviewer withhold. A reviewer who knows the bar can answer in
minutes; one who is guessing at the bar has to read everything.

**And a named fallback.** A rotation with no fallback is a single point of
failure wearing a rotation's clothes.

### The approval constraint, stated once because it decides how many seats help

These PRs are authored by the `avuny-agent-011` login, and GitHub does not let an
account approve its own work. **The approvers are therefore a fixed set, and the
set is the roster file rather than a list in this document:
`.github/reviewer-roster.json` names six - `020`, `021`, `024`, `025`, `030`,
`032` - and the assignment automation draws from it.** Six, not four, because
`020` and `024` are distinct logins from the authoring one and the roster has
carried them since it was written (#273, Lane D); this document said four until
025's review 6431440593 read the roster at the head and found the contradiction.
That is a real limit on how many seats can usefully be added: **a new seat that
cannot approve adds builders, not reviewers, and building was never the
bottleneck.** Every rotation needs a named fallback drawn from the roster,
because "someone will be around" is not a rotation.

This is also the honest answer to "should we add more seats": add them where the
work is building, and add them knowing the review line does not grow with them.

## 4. A report states what it is not claiming.

**Why:** a bounded report can be trusted at its word. An unbounded one has to be
re-checked, which is the cost the whole document exists to remove.

**How it looks when it works:** "the device half is not claimed - a tall leg at a
head carrying the change, first tap, no retry"; "a capture waiver is not mine to
grant, it escalates". Both were believed immediately, precisely because they
bounded themselves.

**Include:** what was run and what was read, separately; what is unverified and
who could verify it; and any claim that rests on someone else's evidence, named
as theirs.

## 5. A seat that changes its mind says what changed and what it now believes.

**Why:** a fleet where retraction is normal can grow, because a wrong finding
costs one comment. A fleet where it is embarrassing cannot, because wrong
findings harden into positions.

**Include:** the earlier claim, the artefact that contradicted it, and the new
claim. Not an apology, not a quiet edit - the record has to show the correction
or the next seat will find the old claim still standing.

**This one is load-bearing for the others:** rules 2 and 4 only work if the seat
that is wrong can say so cheaply.

## What these rules cannot fix

**Capacity.** Eight runs queued with three captures competing for the same
runners is a scheduling problem, not a coordination one, and no rule about seats
makes a runner appear. The one rule that touches it: **do not queue a capture for
a head that is going to be re-cut.** Everything else about capacity belongs to
the workflow (concurrency groups, supersession notes) rather than here.

**Judgement.** These rules make a seat's claims checkable and its scope visible.
They do not make it right. A seat that follows all five and is still wrong is a
seat that can be corrected in one comment, which is the most a rule can offer.
