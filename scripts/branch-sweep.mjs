// Clears finished branches from this repository. It runs only in the "Branch sweep" workflow
// (.github/workflows/branch-sweep.yml), which the owner starts by hand: Claude Code's sessions can't delete branches
// (owner's cleanup, 18 Dec 2026: "clear it all", "make it clean").
//
// A branch goes when:
//   - its tip is already on main ("on-main"), or
//   - a closed or merged pull request had exactly this tip as its head ("pr-done"), or
//   - it never had a pull request and nothing was committed to it for 14 days ("abandoned").
// A branch stays when it is main, has an open pull request, was committed to in the last 6 hours,
// or moved on after its pull request closed.
//
// Nothing is lost. Before anything is deleted, the workflow keeps every deleted branch's name and tip in
// branch-sweep.tsv, and the commits that are not on main in branch-sweep.bundle, in the run's artifact for 90 days.
// To bring a branch back, from a checkout of this repository:
//   git fetch branch-sweep.bundle "refs/remotes/origin/NAME:refs/heads/NAME" && git push origin NAME
// A branch whose tip was on main: git push origin TIP:refs/heads/NAME (TIP from branch-sweep.tsv).
//
//   node scripts/branch-sweep.mjs plan [--bundle]   writes branch-sweep.tsv (and the bundle) and the run summary
//   node scripts/branch-sweep.mjs delete            deletes the branches in branch-sweep.tsv, each only if its tip
//                                                   hasn't moved since the plan

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

export const KEEP_HOURS = 6;
export const ABANDONED_DAYS = 14;

// branches: [{ name, sha, committedAt (ms) }]; prs: [{ ref, sha, state }] from this repository (not forks);
// isOnMain(branch): whether the branch's tip is on main.
export function sweepPlan({ branches, prs, isOnMain, now = Date.now(), defaultBranch = "main" }) {
  const byRef = new Map();
  for (const pr of prs) {
    if (!byRef.has(pr.ref)) byRef.set(pr.ref, []);
    byRef.get(pr.ref).push(pr);
  }
  const remove = [];
  const keep = [];
  for (const branch of branches) {
    const own = byRef.get(branch.name) || [];
    const hours = (now - branch.committedAt) / 3_600_000;
    let why = "";
    if (branch.name === defaultBranch) why = "main";
    else if (own.some(pr => pr.state === "open")) why = "open pull request";
    else if (hours < KEEP_HOURS) why = `committed to in the last ${KEEP_HOURS} hours`;
    if (why) {
      keep.push({ ...branch, why });
      continue;
    }
    if (isOnMain(branch)) remove.push({ ...branch, why: "on-main" });
    else if (own.some(pr => pr.sha === branch.sha)) remove.push({ ...branch, why: "pr-done" });
    else if (!own.length && hours >= ABANDONED_DAYS * 24) remove.push({ ...branch, why: "abandoned" });
    else keep.push({ ...branch, why: own.length ? "moved on after its pull request closed" : `no pull request, under ${ABANDONED_DAYS} days old` });
  }
  return { remove, keep };
}

const TSV = "branch-sweep.tsv";
const BUNDLE = "branch-sweep.bundle";

function git(args, input) {
  return execFileSync("git", args, { encoding: "utf8", input, maxBuffer: 64 << 20, stdio: ["pipe", "pipe", "pipe"] });
}

function onMain(sha) {
  try {
    git(["merge-base", "--is-ancestor", sha, "refs/remotes/origin/main"]);
    return true;
  } catch {
    return false;
  }
}

async function pullRequests(repo, token) {
  const all = [];
  for (let page = 1; ; page += 1) {
    const response = await fetch(`https://api.github.com/repos/${repo}/pulls?state=all&per_page=100&page=${page}`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "danzstak-branch-sweep" },
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for the pull request list`);
    const list = await response.json();
    for (const pr of list) if (pr.head?.repo?.full_name === repo) all.push({ ref: pr.head.ref, sha: pr.head.sha, state: pr.state });
    if (list.length < 100) return all;
  }
}

function summary(lines) {
  const text = lines.join("\n") + "\n";
  process.stdout.write(text);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
}

async function plan(bundle) {
  const repo = process.env.GITHUB_REPOSITORY;
  const token = process.env.GITHUB_TOKEN;
  if (!repo || !token) throw new Error("Run this from the Branch sweep workflow: it needs GITHUB_REPOSITORY and GITHUB_TOKEN.");
  const branches = git(["for-each-ref", "--format=%(refname:lstrip=3)\t%(objectname)\t%(committerdate:unix)", "refs/remotes/origin"])
    .split("\n")
    .filter(Boolean)
    .map(line => {
      const [name, sha, seconds] = line.split("\t");
      return { name, sha, committedAt: Number(seconds) * 1000 };
    })
    .filter(branch => branch.name !== "HEAD");
  if (!branches.some(branch => branch.name === "main")) throw new Error("origin/main is missing: the checkout needs fetch-depth: 0.");
  const result = sweepPlan({ branches, prs: await pullRequests(repo, token), isOnMain: branch => onMain(branch.sha) });
  fs.writeFileSync(TSV, result.remove.map(branch => `${branch.name}\t${branch.sha}\t${branch.why}`).join("\n") + (result.remove.length ? "\n" : ""));
  const offMain = result.remove.filter(branch => branch.why !== "on-main");
  if (bundle && offMain.length) {
    git(["bundle", "create", BUNDLE, "--stdin"], offMain.map(branch => `refs/remotes/origin/${branch.name}`).concat("^refs/remotes/origin/main").join("\n") + "\n");
  }
  const count = why => result.remove.filter(branch => branch.why === why).length;
  summary([
    `## Branch sweep: ${result.remove.length} of ${branches.length} branches to delete`,
    "",
    `- already on main: ${count("on-main")}`,
    `- pull request closed or merged, nothing pushed since: ${count("pr-done")}`,
    `- no pull request, nothing committed for ${ABANDONED_DAYS} days: ${count("abandoned")}`,
    "",
    `### Staying (${result.keep.length})`,
    ...result.keep.map(branch => `- \`${branch.name}\`: ${branch.why}`),
    "",
    "### To delete",
    ...result.remove.map(branch => `- \`${branch.name}\` (${branch.why})`),
  ]);
}

function remove() {
  const rows = fs.readFileSync(TSV, "utf8").split("\n").filter(Boolean).map(line => line.split("\t"));
  let deleted = 0;
  const failed = [];
  for (let start = 0; start < rows.length; start += 100) {
    const batch = rows.slice(start, start + 100);
    // Each branch goes only if its tip is still the one the plan saw (and saved in the artifact).
    const leases = batch.map(([name, sha]) => `--force-with-lease=refs/heads/${name}:${sha}`);
    const refs = batch.map(([name]) => `:refs/heads/${name}`);
    try {
      git(["push", "--porcelain", ...leases, "origin", ...refs]);
      deleted += batch.length;
    } catch (error) {
      const out = String(error.stdout || "");
      for (const [name] of batch) {
        if (out.includes(`\t:refs/heads/${name}\t[deleted]`)) deleted += 1;
        else failed.push(name);
      }
    }
  }
  summary([`## Deleted ${deleted} of ${rows.length} branches`, ...failed.map(name => `- not deleted (moved since the plan or refused): \`${name}\``)]);
  if (failed.length) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const [mode, flag] = process.argv.slice(2);
  const run = mode === "plan" ? plan(flag === "--bundle") : mode === "delete" ? Promise.resolve(remove()) : Promise.reject(new Error("Use: plan [--bundle] | delete"));
  run.catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}
