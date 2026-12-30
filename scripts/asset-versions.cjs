#!/usr/bin/env node
"use strict";
// Speed step 1 (owner 29 Dec 2026): browsers now keep DanzStak's code and style files (/assets/**/*.js and *.css) for a
// year (customHttp.yml). That is only safe while every link to one of those files carries a ?v= that changes whenever the
// file does: the ?v= is what makes the browser fetch the new copy. This script holds that promise.
//
// scripts/asset-versions.json records, for every linked file, the ?v= its links use and a fingerprint of its contents.
//
//   node scripts/asset-versions.cjs          check (test-asset-versions.cjs runs this)
//   node scripts/asset-versions.cjs --write  record the files as they are now; refused for a changed file whose ?v=
//                                            did not change (bump it first: node scripts/bump-versions.cjs --asset name:N)
//
// What it checks:
// - every link to an assets .js/.css file has a ?v= (files with their own version in the name, like vendor/fflate-0.8.3.js,
//   are exempt), and every link to the same file uses the same ?v=;
// - a file whose contents changed since it was recorded has a new ?v=.
// service-worker.js is exempt: its offline list names files without ?v= and fetches them with "no-cache".
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const SKIP_DIRS = /^(node_modules|\.git|docs|browser-checks|tools|apps|infrastructure|scripts|\.github)$/;
const VERSIONED_NAME = /-\d+\.\d+\.\d+(?:\.min)?\.(?:js|css)$/;

function walk(root, dir, out) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) { if (!SKIP_DIRS.test(entry.name)) walk(root, rel, out); }
    else out.push(rel);
  }
  return out;
}

function scan(root) {
  const all = walk(root, "", []);
  const assets = new Set(all.filter(file => /^assets\/.+\.(?:js|css)$/.test(file)));
  const sources = all.filter(file => /\.(?:html|js|css|webmanifest)$/.test(file) && file !== "service-worker.js" && !/^test-/.test(file));
  const refs = new Map(), problems = [];
  // Resolves a link as written in `from` to an assets file, or null.
  const resolve = (from, link) => {
    const clean = link.replace(/^https:\/\/danzstak\.com/, "");
    const candidates = [];
    if (clean.startsWith("/")) candidates.push(clean.slice(1));
    else { candidates.push(path.posix.normalize(path.posix.join(path.posix.dirname(from), clean))); candidates.push(path.posix.normalize(clean)); }
    return candidates.find(candidate => assets.has(candidate)) || null;
  };
  for (const file of sources) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    // Versioned links: name.js?v=N / name.css?v=N
    for (const match of text.matchAll(/((?:https:\/\/danzstak\.com)?[\w./-]*?[\w-][\w.-]*\.(?:js|css))\?v=(\w+)/g)) {
      const target = resolve(file, match[1]);
      if (!target) continue;
      const seen = refs.get(target) || refs.set(target, new Map()).get(target);
      (seen.get(match[2]) || seen.set(match[2], []).get(match[2])).push(file);
    }
    // Links with no ?v=: in quotes (code), in src=/href= (pages) and in url(...) (styles).
    for (const match of text.matchAll(/(?:["'`]|(?:src|href)=["']?|url\(["']?)((?:https:\/\/danzstak\.com)?[\w./-]*[\w-][\w.-]*\.(?:js|css))(?=["'`)\s>])/g)) {
      const before = text.slice(Math.max(0, match.index - 10), match.index + 1);
      if (/require\(["'`]$|\*=["']$/.test(before)) continue; // a Node require() for tests, or a "is it already on the page" selector
      const target = resolve(file, match[1]);
      if (!target || VERSIONED_NAME.test(target)) continue;
      problems.push(`${file} links ${match[1]} without a ?v= (browsers keep it a year: add ?v=N)`);
    }
  }
  for (const [target, versions] of refs) {
    if (versions.size > 1) problems.push(`${target} is linked with different ?v= values: ${[...versions].map(([v, files]) => `v=${v} in ${[...new Set(files)].join(", ")}`).join("; ")}`);
  }
  return { refs, problems };
}

// Line endings do not count: a Windows checkout turns every \n into \r\n, and the site is served from the \n copy.
const fingerprint = (root, file) => crypto.createHash("sha256").update(fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n")).digest("hex").slice(0, 16);
const manifestPath = root => path.join(root, "scripts", "asset-versions.json");
const readManifest = root => fs.existsSync(manifestPath(root)) ? JSON.parse(fs.readFileSync(manifestPath(root), "utf8")) : {};

function check(root) {
  const { refs, problems } = scan(root), manifest = readManifest(root);
  for (const [target, versions] of refs) {
    if (versions.size !== 1) continue;
    const [v] = versions.keys(), now = fingerprint(root, target), recorded = manifest[target];
    if (!recorded) { problems.push(`${target} is not recorded yet: run node scripts/asset-versions.cjs --write`); continue; }
    const [oldV, oldPrint] = recorded.split(" ");
    if (now !== oldPrint && v === oldV) problems.push(`${target} changed but its links still say ?v=${v}: raise it (node scripts/bump-versions.cjs --asset ${path.posix.basename(target)}:${/^\d+$/.test(v) ? Number(v) + 1 : "N"}), then node scripts/asset-versions.cjs --write`);
    else if (now !== oldPrint || v !== oldV) problems.push(`${target} has a new ?v=${v}: record it with node scripts/asset-versions.cjs --write`);
  }
  for (const target of Object.keys(manifest)) if (!refs.has(target)) problems.push(`${target} is recorded but nothing links it any more: run node scripts/asset-versions.cjs --write`);
  return problems;
}

function write(root) {
  const { refs, problems } = scan(root), manifest = readManifest(root), next = {}, refused = [...problems];
  for (const [target, versions] of [...refs].sort(([a], [b]) => a.localeCompare(b))) {
    if (versions.size !== 1) continue;
    const [v] = versions.keys(), now = fingerprint(root, target), [oldV, oldPrint] = (manifest[target] || "").split(" ");
    if (oldPrint && now !== oldPrint && v === oldV) { refused.push(`${target} changed but its links still say ?v=${v}: raise it first`); next[target] = manifest[target]; continue; }
    next[target] = `${v} ${now}`;
  }
  fs.writeFileSync(manifestPath(root), `${JSON.stringify(next, null, 0).replace(/^\{/, "{\n").replace(/","/g, "\",\n\"").replace(/\}$/, "\n}")}\n`);
  return refused;
}

if (require.main === module) {
  const root = path.resolve(__dirname, "..");
  const problems = process.argv.includes("--write") ? write(root) : check(root);
  if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
  console.log(process.argv.includes("--write") ? "Recorded." : "Every linked code and style file has a current ?v=.");
}
module.exports = { scan, check, write };
