// Reviewer assignment automation (issue #273, Lane D of #269).
//
// On PR open / reopen / ready-for-review, .github/workflows/
// reviewer-assignment.yml runs this script. It picks a reviewer and a
// fallback from .github/reviewer-roster.json by deterministic rotation on
// the PR number, never assigns the author their own PR, posts the
// assignment on the PR, and attempts a real GitHub reviewer request so
// the assignment is a measurable event rather than only a comment.
//
// The fleet's mechanism notes say requested_reviewers returns 201 and
// sets nothing for bot reviewers in this repo. This script does not
// assume either way: it makes the request, reads requested_reviewers
// back, and the PR comment states plainly whether the request took.
// If it did not take, the comment (with its timestamp) is the assignment
// record and the comment says so - criterion 3 of #273 is then named
// unmet on the PR, not silently claimed.
//
// Usage (in Actions): GH_TOKEN, REPO and PR_NUMBER in the environment.
// --dry-run prints the selection and the comment body without writing.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const MARKER = "<!-- reviewer-assignment #273 -->";

export function selectReviewers(roster, author, prNumber) {
  const eligible = roster.filter((login) => login !== author);
  if (eligible.length === 0) return { reviewer: null, fallback: null };
  const start = ((prNumber % eligible.length) + eligible.length) % eligible.length;
  const reviewer = eligible[start];
  const fallback = eligible.length > 1 ? eligible[(start + 1) % eligible.length] : null;
  return { reviewer, fallback };
}

export function assignmentComment({ author, reviewer, fallback, prNumber, requestTook }) {
  const lines = [MARKER, "**Reviewer assignment (automatic, #273).**", ""];
  if (!reviewer) {
    lines.push(
      `No available reviewer: the roster in \`.github/reviewer-roster.json\` has nobody eligible for a PR by \`${author}\` (the author is never assigned their own PR). Nobody has been assigned. Coordinator: please name a reviewer, or add one to the roster.`,
    );
    return lines.join("\n");
  }
  lines.push(
    `- **Reviewer:** \`${reviewer}\``,
    `- **Fallback:** ${fallback ? `\`${fallback}\`` : "none - the roster has only one eligible reviewer for this PR"}`,
    `- **Why:** deterministic rotation over \`.github/reviewer-roster.json\` by PR number (#${prNumber}); author \`${author}\` excluded. The reviewer approves at the exact head and presses; if the reviewer is unavailable, the fallback takes it and says so here.`,
  );
  if (requestTook === true) {
    lines.push(
      "- **Reviewer request:** a real GitHub reviewer request was made and read back in `requested_reviewers`, so PR-ready to reviewer-assigned is measurable from that event.",
    );
  } else if (requestTook === false) {
    lines.push(
      "- **Reviewer request:** a real GitHub reviewer request was attempted and read back, and `requested_reviewers` does not contain the reviewer - the request did not take for a bot reviewer. This comment, with its timestamp, is the assignment record; #273 criterion 3 (a real, measurable reviewer request) is **not** met by this and is named as such, not claimed.",
    );
  }
  return lines.join("\n");
}

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.GH_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* keep null */ }
  return { status: res.status, json, text };
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const repo = process.env.REPO;
  const prNumber = Number(process.env.PR_NUMBER);
  if (!repo || !prNumber) throw new Error("REPO and PR_NUMBER are required");

  const roster = JSON.parse(
    readFileSync(new URL("../.github/reviewer-roster.json", import.meta.url), "utf8"),
  ).reviewers;

  const pr = await api(`/repos/${repo}/pulls/${prNumber}`);
  if (pr.status !== 200) throw new Error(`GET PR failed: ${pr.status} ${pr.text}`);
  const author = pr.json.user.login;
  const { reviewer, fallback } = selectReviewers(roster, author, prNumber);

  if (dryRun) {
    console.log(JSON.stringify({ author, reviewer, fallback }, null, 2));
    console.log(assignmentComment({ author, reviewer, fallback, prNumber, requestTook: null }));
    return;
  }

  // Idempotent: one assignment comment per PR. A ready_for_review event
  // after opened must not assign a second reviewer.
  const comments = await api(`/repos/${repo}/issues/${prNumber}/comments?per_page=100`);
  if (comments.status === 200 && comments.json.some((c) => c.body?.includes(MARKER))) {
    console.log("assignment comment already present; not assigning again");
    return;
  }

  let requestTook = null;
  if (reviewer) {
    const req = await api(`/repos/${repo}/pulls/${prNumber}/requested_reviewers`, {
      method: "POST",
      body: { reviewers: [reviewer] },
    });
    console.log(`requested_reviewers POST -> ${req.status}`);
    const back = await api(`/repos/${repo}/pulls/${prNumber}/requested_reviewers`);
    const users = back.json?.users?.map((u) => u.login) ?? [];
    requestTook = users.includes(reviewer);
    console.log(`requested_reviewers read back: ${JSON.stringify(users)}`);
  }

  const body = assignmentComment({ author, reviewer, fallback, prNumber, requestTook });
  const posted = await api(`/repos/${repo}/issues/${prNumber}/comments`, {
    method: "POST",
    body: { body },
  });
  if (posted.status !== 201) throw new Error(`comment POST failed: ${posted.status} ${posted.text}`);
  console.log(`assignment comment posted: ${posted.json.html_url}`);
  if (!reviewer) console.log("::warning::no available reviewer; the PR comment says so plainly");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
