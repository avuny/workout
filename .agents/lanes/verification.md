# Lane brief - verification: captures, gates and the review that closes a lane

One page. The rules live in the files this points at; if this brief and a rule
file disagree, the rule file wins and this brief gets fixed.

## Owns

The evidence machinery and the gate: device captures (**#74**, agent-011),
`scripts/check-captures.mjs` and its manifest, the CI checks that fail a build
(`api:check`, `api:no-bypass`, lint boundary, theme parity, colour roles), and
the exact-head review record that lets a PR merge. A lane is closed by this
lane's evidence, not by its author's summary.

Does not own: the code under review, and the merge decision on a PR the reviewer
authored - nobody reviews or merges their own work.

## Read before touching code, in order

1. `.agents/rules/20-evidence-review.md` - what counts, and the record shape.
2. `.agents/rules/00-coordination.md` - who may merge what.
3. `apps/mobile/captures/README.md` and `apps/mobile/captures/manifest.json` -
   the expected screen set and its deep links (lands with #80).
4. `apps/mobile/AGENTS.md` - the theme and colour rules the gates enforce.
5. The PR you are reviewing: the diff in full, the issue's acceptance criteria,
   and the check-runs at that exact head.

## Never without Khaled's word on his channel

Waiving the capture gate for a UI change, accepting a device-capture criterion on
a web render, or merging to `main`. A capture gap is named as owed, never waived
by this lane.

## Claiming work, and when it is taken

Review is claimed by the reviewer, in public: say on the PR that you are taking
it, and post the record on the PR. One reviewer per PR at a time; if a record
already exists at the current head, do not duplicate it - review the next head
instead.

## Evidence that closes a unit of work

A review record that opens with the acceptance-criteria walk (PASS / FAIL / NOT
BUILT / NOT EVIDENCED / OUT, each with its evidence), names the exact head, and
states what was run by the reviewer at that head. For a guard, an inversion
fail-check: delete or invert it, watch its named test fail, restore, and say so.
For a UI change, the capture set in both themes and both directions, en and ar,
from that head.

Does not count: approving on a fix list, a green suite at a different head, "CI
is green" without the head it was green at, or an author's own claim restated as
a finding.

## Blocked

One line on the PR: what, who you wait on, and what you are doing meanwhile.
