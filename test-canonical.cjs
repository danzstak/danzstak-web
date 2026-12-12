"use strict";
// Google keeps danzstak.com (owner 2026-12-12: "can you get google to stop picking up the github repo in the crawl"). Every
// page the site serves names exactly one canonical address on https://danzstak.com: a fixed tag in the page, or, for the
// public pages chosen by their query (EPK, event, product, shop), assets/canonical.js, which writes the tag with that
// page's own query so each EPK stays its own page. Run against a copy served elsewhere (a GitHub Pages address), the script
// still names danzstak.com. No address of the copy is ever named in the site.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const vm = require("node:vm");

const DYNAMIC = new Set(["epk.html", "event.html", "product.html", "store.html"]);
const pages = execFileSync("git", ["ls-files", "*.html"], { encoding: "utf8" }).split("\n").filter(file => file && !/^(docs|infrastructure|scripts)\//.test(file));
assert.ok(pages.length >= 40, `found the site's pages (${pages.length})`);
for (const file of pages) {
  const html = fs.readFileSync(file, "utf8");
  const head = html.slice(0, html.indexOf("</head>"));
  const tags = [...html.matchAll(/<link\b[^>]*rel="canonical"[^>]*>/g)].map(match => match[0]);
  const script = /<script src="\/?assets\/canonical\.js\?v=\d+"><\/script>/.test(head);
  assert.ok(script, `${file}: loads assets/canonical.js in the head (a copy elsewhere is sent to danzstak.com), not deferred`);
  if (DYNAMIC.has(file)) {
    assert.equal(tags.length, 0, `${file}: no fixed canonical (it would fold every one into one page)`);
    assert.ok(script, `${file}: assets/canonical.js in the head, not deferred`);
    continue;
  }
  assert.equal(tags.length, 1, `${file}: exactly one canonical tag (${tags.length})`);
  assert.ok(head.includes(tags[0]), `${file}: in the head`);
  const href = tags[0].match(/href="([^"]+)"/)?.[1] || "";
  assert.match(href, /^https:\/\/danzstak\.com\//, `${file}: canonical on https://danzstak.com (${href})`);
  const path = new URL(href).pathname;
  const expected = file === "index.html" ? ["/"] : file === "signal.html" ? ["/signal"] : file === "sync/index.html" ? ["/sync/"] : [`/${file}`];
  assert.ok(expected.includes(path), `${file}: names itself (${path})`);
  const ogUrl = html.match(/<meta property="og:url" content="([^"]+)"/)?.[1];
  if (ogUrl) assert.equal(new URL(ogUrl).origin + new URL(ogUrl).pathname, new URL(href).origin + new URL(href).pathname, `${file}: og:url and canonical agree`);
}
for (const file of pages) assert.doesNotMatch(fs.readFileSync(file, "utf8"), /github\.io/, `${file}: never names a copy's address`);

// The script, run as a copy served on GitHub Pages and as the real site.
const source = fs.readFileSync("assets/canonical.js", "utf8");
function run(href, existing = false, moves = []) {
  const url = new URL(href), appended = [];
  const document = {
    querySelector: selector => existing && selector === 'link[rel="canonical"]' ? {} : null,
    createElement: () => ({}),
    head: { append: node => appended.push(node) }
  };
  const location = { hostname: url.hostname, pathname: url.pathname, search: url.search, hash: url.hash, replace: to => moves.push(to) };
  vm.runInNewContext(source, { location, document, URL, URLSearchParams });
  return appended.map(node => node.rel ? [node.rel, node.href] : [node.name, node.content]);
}
// On GitHub Pages: noindex there, and everyone sent to the same page and query on danzstak.com.
for (const [from, to] of [
  ["https://danzstak.github.io/danzstak-web/epk.html?id=eroticon&src=share", "https://danzstak.com/epk.html?id=eroticon&src=share"],
  ["https://danzstak.github.io/danzstak-web/", "https://danzstak.com/"],
  ["https://danzstak.github.io/danzstak-web/sync/#chats", "https://danzstak.com/sync/#chats"],
  ["https://danzstak.github.io/danzstak-web/help-it.html#products", "https://danzstak.com/help-it.html#products"]
]) {
  const moves = [];
  assert.deepEqual(run(from, false, moves), [["robots", "noindex"]], `${from}: noindex on the copy`);
  assert.deepEqual(moves, [to], `${from}: sent to danzstak.com`);
}
{ const moves = []; run("https://danzstak.com/terms.html", true, moves); assert.deepEqual(moves, [], "never moves anyone on danzstak.com"); }
{ const moves = []; run("https://notgithub.io.example.com/epk.html?id=a", false, moves); assert.deepEqual(moves, [], "only github.io itself"); }
assert.deepEqual(run("https://danzstak.com/epk.html?id=eroticon&src=share&utm_source=fb"), [["canonical", "https://danzstak.com/epk.html?id=eroticon"]], "keeps the id, drops tracking");
assert.deepEqual(run("https://danzstak.com/event.html?id=abc123"), [["canonical", "https://danzstak.com/event.html?id=abc123"]]);
assert.deepEqual(run("https://danzstak.com/product.html"), [["canonical", "https://danzstak.com/product.html"]]);
assert.deepEqual(run("https://danzstak.com/store.html?member=x", true), [], "never a second tag");
assert.deepEqual(run("https://danzstak.com/"), [], "only for a named page");
assert.ok(fs.readFileSync("service-worker.js", "utf8").includes('"/assets/canonical.js"'), "works offline too");
// index.html also answers short links (/p/<id>, /u/<name>): a relative path would load /p/assets/… and get the page back.
assert.match(fs.readFileSync("index.html", "utf8"), /<script src="\/assets\/canonical\.js\?v=\d+"><\/script>/, "index.html loads canonical.js from the site root");
console.log(`Canonical: ${pages.length} pages name one address on https://danzstak.com (4 by their query), a GitHub Pages copy is noindexed and sent to danzstak.com.`);
