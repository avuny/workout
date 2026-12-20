import assert from "node:assert/strict";
import test from "node:test";
import { selectReviewers } from "./assign-reviewer.mjs";

const roster = [
  "avuny-agent-020[bot]",
  "avuny-agent-021[bot]",
  "avuny-agent-024[bot]",
  "avuny-agent-025[bot]",
];

test("author is never assigned their own PR, for every roster author and PR number", () => {
  for (const author of roster) {
    for (let pr = 1; pr <= 200; pr++) {
      const { reviewer, fallback } = selectReviewers(roster, author, pr);
      assert.notEqual(reviewer, author);
      assert.notEqual(fallback, author);
      assert.notEqual(reviewer, fallback);
    }
  }
});

test("assignment is deterministic for a given PR number", () => {
  assert.deepEqual(
    selectReviewers(roster, "avuny-agent-011[bot]", 273),
    selectReviewers(roster, "avuny-agent-011[bot]", 273),
  );
});

test("rotation spreads across the roster", () => {
  const seen = new Set();
  for (let pr = 1; pr <= 40; pr++) {
    seen.add(selectReviewers(roster, "avuny-agent-011[bot]", pr).reviewer);
  }
  assert.equal(seen.size, roster.length);
});

test("no available reviewer is reported, not silently assigned nobody", () => {
  assert.deepEqual(selectReviewers([], "avuny-agent-024[bot]", 1), {
    reviewer: null,
    fallback: null,
  });
  assert.deepEqual(
    selectReviewers(["avuny-agent-024[bot]"], "avuny-agent-024[bot]", 1),
    { reviewer: null, fallback: null },
  );
});

test("a single available reviewer gets no fallback rather than themselves", () => {
  const { reviewer, fallback } = selectReviewers(
    ["avuny-agent-024[bot]", "avuny-agent-021[bot]"],
    "avuny-agent-024[bot]",
    7,
  );
  assert.equal(reviewer, "avuny-agent-021[bot]");
  assert.equal(fallback, null);
});
