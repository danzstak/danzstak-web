"use strict";
// Owner 2026-12-06: https://danzstak.com/ops.html/ opened a broken page (the catch-all served index.html for it, and its
// relative assets/ paths pointed under /ops.html/). Every page reached with a slash after ".html" is sent back to the page
// itself with a 301, before the catch-all. A new page without its rule fails here.
const assert = require("node:assert/strict");
const fs = require("node:fs");

const rules = JSON.parse(fs.readFileSync("infrastructure/amplify-custom-rules.json", "utf8"));
const pages = fs.readdirSync(".").filter(name => name.endsWith(".html")).sort();
const catchAll = rules.findIndex(rule => rule.source === "/<*>");
assert.ok(catchAll > 0, "the catch-all stays");
assert.equal(catchAll, rules.length - 1, "the catch-all stays last");
for (const page of pages) {
  const at = rules.findIndex(rule => rule.source === `/${page}/`);
  assert.ok(at >= 0, `/${page}/ has a rule (add { source: "/page.html/", target: "/page.html", status: "301" } before the catch-all)`);
  assert.deepEqual(rules[at], { source: `/${page}/`, target: `/${page}`, status: "301" }, `/${page}/ goes to /${page}`);
  assert.ok(at < catchAll, `/${page}/ comes before the catch-all`);
}
for (const rule of rules.filter(rule => /\.html\/$/.test(rule.source))) assert.ok(pages.includes(rule.source.slice(1, -1)), `${rule.source} names a page that exists`);
// The link-preview rules are untouched by this.
for (const prefix of ["/u/", "/e/", "/p/"]) assert.equal(rules.filter(rule => rule.source.startsWith(prefix)).length, 3, `${prefix} preview rules kept`);
// Rampify spec 2fd041bc (owner 19 Dec): The Signal has one address, /signal (its canonical and sitemap form).
// /signal/ used to answer 200 with the same page; it now 301s to /signal, before the catch-all.
const signalSlash = rules.findIndex(rule => rule.source === "/signal/");
assert.deepEqual(rules[signalSlash], { source: "/signal/", target: "/signal", status: "301" }, "/signal/ goes to /signal");
assert.ok(signalSlash < catchAll, "/signal/ comes before the catch-all");
assert.deepEqual(rules.find(rule => rule.source === "/signal"), { source: "/signal", target: "/signal.html", status: "200" }, "/signal still serves the page");
assert.match(fs.readFileSync("signal.html", "utf8"), /<link rel="canonical" href="https:\/\/danzstak\.com\/signal">/, "signal.html's canonical is /signal");
assert.match(fs.readFileSync("sitemap.xml", "utf8"), /<loc>https:\/\/danzstak\.com\/signal<\/loc>/, "the sitemap lists /signal");
console.log(`PASS test-html-trailing-slash (${pages.length} pages)`);
