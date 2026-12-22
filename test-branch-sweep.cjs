// The branch sweep deletes only finished branches and keeps a copy first (owner's cleanup, 18 Dec 2026).
const assert = require("node:assert");
const fs = require("node:fs");

(async () => {
  const { sweepPlan } = await import("./scripts/branch-sweep.mjs");
  const now = Date.UTC(2026, 11, 18, 12);
  const hoursAgo = hours => now - hours * 3_600_000;
  const branches = [
    { name: "main", sha: "m1", committedAt: hoursAgo(1) },
    { name: "open-work", sha: "o2", committedAt: hoursAgo(500) },
    { name: "just-merged", sha: "j1", committedAt: hoursAgo(2) },
    { name: "merged", sha: "a1", committedAt: hoursAgo(100) },
    { name: "landed", sha: "l1", committedAt: hoursAgo(100) },
    { name: "closed", sha: "c1", committedAt: hoursAgo(100) },
    { name: "moved-on", sha: "v2", committedAt: hoursAgo(100) },
    { name: "old-no-pr", sha: "n1", committedAt: hoursAgo(24 * 20) },
    { name: "new-no-pr", sha: "n2", committedAt: hoursAgo(24 * 3) },
  ];
  const prs = [
    { ref: "open-work", sha: "o1", state: "open" },
    { ref: "open-work", sha: "o0", state: "closed" },
    { ref: "just-merged", sha: "j1", state: "closed" },
    { ref: "merged", sha: "a1", state: "closed" },
    { ref: "closed", sha: "c1", state: "closed" },
    { ref: "moved-on", sha: "v1", state: "closed" },
  ];
  const onMain = new Set(["m1", "l1"]);
  const plan = sweepPlan({ branches, prs, isOnMain: branch => onMain.has(branch.sha), now });
  const gone = Object.fromEntries(plan.remove.map(branch => [branch.name, branch.why]));
  const kept = Object.fromEntries(plan.keep.map(branch => [branch.name, branch.why]));

  assert.deepStrictEqual(gone, { merged: "pr-done", landed: "on-main", closed: "pr-done", "old-no-pr": "abandoned" });
  assert.strictEqual(kept.main, "main", "main never goes");
  assert.strictEqual(kept["open-work"], "open pull request", "a branch with an open pull request stays");
  assert.match(kept["just-merged"], /last 6 hours/, "a branch someone pushed to in the last 6 hours stays");
  assert.match(kept["moved-on"], /moved on/, "work pushed after the pull request closed stays");
  assert.match(kept["new-no-pr"], /under 14 days/, "new work without a pull request stays");

  const workflow = fs.readFileSync(".github/workflows/branch-sweep.yml", "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF
  assert.match(workflow, /^on:\n  workflow_dispatch:/m, "only the owner starts it, by hand");
  assert.doesNotMatch(workflow, /^\s+(push|schedule|pull_request):/m, "nothing starts it on its own");
  assert.match(workflow, /default: list/, "the default run deletes nothing");
  assert.match(workflow, /fetch-depth: 0/, "the sweep sees every branch");
  const copy = workflow.indexOf("upload-artifact");
  const del = workflow.indexOf("branch-sweep.mjs delete");
  assert.ok(copy > 0 && del > copy, "the copy is kept before anything is deleted");
  assert.match(workflow, /retention-days: 90/);

  const script = fs.readFileSync("scripts/branch-sweep.mjs", "utf8");
  assert.match(script, /--force-with-lease=refs\/heads\/\$\{name\}:\$\{sha\}/, "a branch that moved since the plan is not deleted");
  console.log("Branch sweep: finished branches only, a copy first, the owner's button.");
})().catch(error => {
  console.error(error);
  process.exit(1);
});
