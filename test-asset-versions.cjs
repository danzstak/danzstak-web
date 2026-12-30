"use strict";
// Speed step 1 (owner 29 Dec 2026): browsers keep /assets/ code and style for a year. That is safe only while every link
// to them carries a ?v= that changes with the file. scripts/asset-versions.cjs checks the links against
// scripts/asset-versions.json (each file's ?v= and a fingerprint of its contents).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { check, scan } = require("./scripts/asset-versions.cjs");

const root = __dirname;
const read = file => fs.readFileSync(path.join(root, file), "utf8");
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`); };

test("every linked code and style file has a ?v=, the same on every link, raised when the file changed", () => {
  const problems = check(root);
  assert.deepEqual(problems, [], `\n${problems.join("\n")}\n`);
  assert.ok(scan(root).refs.size > 400, "the scan found too few links; is it still reading the pages?");
});

test("the checker catches a changed file whose ?v= did not move, and a link without ?v=", () => {
  const tmp = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "asset-versions-"));
  try {
    fs.mkdirSync(path.join(tmp, "assets")); fs.mkdirSync(path.join(tmp, "scripts"));
    fs.writeFileSync(path.join(tmp, "assets", "a.js"), "one");
    fs.writeFileSync(path.join(tmp, "assets", "b.js"), "two");
    fs.writeFileSync(path.join(tmp, "page.html"), '<script src="assets/a.js?v=1"></script><script src="assets/b.js?v=4"></script>');
    const { write } = require("./scripts/asset-versions.cjs");
    assert.deepEqual(write(tmp), []);
    assert.deepEqual(check(tmp), []);
    fs.writeFileSync(path.join(tmp, "assets", "a.js"), "one, changed");
    assert.match(check(tmp).join("\n"), /assets\/a\.js changed but its links still say \?v=1/);
    assert.match(write(tmp).join("\n"), /assets\/a\.js changed/, "--write must refuse to record it");
    fs.writeFileSync(path.join(tmp, "page.html"), '<script src="assets/a.js?v=2"></script><script src="assets/b.js?v=4"></script><script src="/assets/b.js"></script>');
    assert.match(check(tmp).join("\n"), /page\.html links \/assets\/b\.js without a \?v=/);
    fs.writeFileSync(path.join(tmp, "page.html"), '<script src="assets/a.js?v=2"></script><script src="assets/b.js?v=4"></script><link href="assets/b.js?v=3">');
    assert.match(check(tmp).join("\n"), /assets\/b\.js is linked with different \?v= values/);
    fs.writeFileSync(path.join(tmp, "page.html"), '<script src="assets/a.js?v=2"></script><script src="assets/b.js?v=4"></script><script src="assets/c.js?v=1"></script>');
    fs.writeFileSync(path.join(tmp, "assets", "c.js"), "line one\nline two\n"); write(tmp);
    fs.writeFileSync(path.join(tmp, "assets", "c.js"), "line one\r\nline two\r\n");
    assert.deepEqual(check(tmp).filter(line => line.includes("c.js")), [], "a Windows checkout's line endings are not a change");
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("only /assets/ code and style are kept a year; pages stay at 5 minutes; security headers stay on everything", () => {
  const yml = read("customHttp.yml");
  const blocks = yml.split(/\n  - pattern: /).slice(1).map(block => ({ pattern: block.match(/^'([^']*)'/)[1], body: block }));
  const year = blocks.filter(block => /max-age=31536000, immutable/.test(block.body)).map(block => block.pattern).sort();
  assert.deepEqual(year, ["/assets/**/*.css", "/assets/**/*.js", "/assets/*.css", "/assets/*.js"]);
  const all = blocks.find(block => block.pattern === "**");
  for (const header of ["Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy"]) assert.ok(all.body.includes(header), `${header} must stay on every file`);
  assert.match(all.body, /public, max-age=300, must-revalidate/);
  assert.ok(blocks.indexOf(all) < blocks.findIndex(block => block.pattern === "/assets/*.js"), "the year rule must come after ** so it replaces Cache-Control there");
  for (const block of blocks.filter(block => year.includes(block.pattern))) assert.doesNotMatch(block.body, /Strict-Transport|X-Frame|Content-Security/, "the year rules only set Cache-Control");
});

test("the offline copy asks the server for each file when it installs, not the browser's year-old copy", () => {
  const worker = read("service-worker.js");
  assert.match(worker, /cache\.addAll\(\[\.\.\.new Set\(SHELL\)\]\.map\(url => new Request\(url, \{ cache: "no-cache" \}\)\)\)/);
});

console.log(`\n${passed} passed`);
