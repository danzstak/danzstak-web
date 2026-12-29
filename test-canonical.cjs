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

const DYNAMIC = new Set(["epk.html", "event.html", "product.html"]);
// A page that moved keeps its old address only to send people on; it names the new one (owner 28 Dec 2026: "never facebook").
const MOVED = { "facebook-page.html": "/social-pages.html" };
// store.html has a fixed self-canonical too (Rampify spec b12e72ef, 19 Dec), marked data-keep-query so a member's shop keeps its own query.
// apps/ holds the windows of apps people install (Sigmund Server), as extensions/ does for the browser.
// closet/ holds a holiday's pages kept whole, unlinked, for next year (finder.md Part 14 point 7); they aren't the site's pages.
const pages = execFileSync("git", ["ls-files", "*.html"], { encoding: "utf8" }).split("\n").filter(file => file && !/^(docs|infrastructure|scripts|extensions|apps|closet)\//.test(file));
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
  if (file === "store.html") assert.match(tags[0], /\bdata-keep-query\b/, "store.html: its fixed tag lets a member's shop keep its query");
  else assert.doesNotMatch(tags[0], /data-keep-query/, `${file}: a fixed tag stays as written`);
  assert.ok(head.includes(tags[0]), `${file}: in the head`);
  const href = tags[0].match(/href="([^"]+)"/)?.[1] || "";
  assert.match(href, /^https:\/\/danzstak\.com\//, `${file}: canonical on https://danzstak.com (${href})`);
  const path = new URL(href).pathname;
  const expected = file === "index.html" ? ["/"] : file === "signal.html" ? ["/signal"] : file === "sync/index.html" ? ["/sync/"] : MOVED[file] ? [MOVED[file]] : [`/${file}`];
  assert.ok(expected.includes(path), `${file}: names itself (${path})`);
  const ogUrl = html.match(/<meta property="og:url" content="([^"]+)"/)?.[1];
  if (ogUrl) assert.equal(new URL(ogUrl).origin + new URL(ogUrl).pathname, new URL(href).origin + new URL(href).pathname, `${file}: og:url and canonical agree`);
}
for (const file of pages) assert.doesNotMatch(fs.readFileSync(file, "utf8"), /github\.io/, `${file}: never names a copy's address`);

// The script, run as a copy served on GitHub Pages and as the real site.
const fixedTag = keep => ({ href: "https://danzstak.com/store.html", hasAttribute: name => keep && name === "data-keep-query" });
const source = fs.readFileSync("assets/canonical.js", "utf8");
function run(href, existing = false, moves = []) {
  const url = new URL(href), appended = [];
  const document = {
    querySelector: selector => existing && selector === 'link[rel="canonical"]' ? existing : null,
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
{ const moves = []; run("https://danzstak.com/terms.html", fixedTag(false), moves); assert.deepEqual(moves, [], "never moves anyone on danzstak.com"); }
// Sigmund's own app: its front door opens him, he stays there, and every other page is danzstak.com's.
for (const [from, to] of [["https://sigmund.danzstak.com/", ["/sigmund-server.html?app=1"]], ["https://sigmund.danzstak.com/sigmund-server.html?app=1", []], ["https://sigmund.danzstak.com/epk.html?id=a#x", ["https://danzstak.com/epk.html?id=a#x"]], ["https://danzstak.com/", []]]) { const moves = []; run(from, fixedTag(false), moves); assert.deepEqual(moves, to, from); }
{ const moves = []; run("https://notgithub.io.example.com/epk.html?id=a", false, moves); assert.deepEqual(moves, [], "only github.io itself"); }
assert.deepEqual(run("https://danzstak.com/epk.html?id=eroticon&src=share&utm_source=fb"), [["canonical", "https://danzstak.com/epk.html?id=eroticon"]], "keeps the id, drops tracking");
assert.deepEqual(run("https://danzstak.com/event.html?id=abc123"), [["canonical", "https://danzstak.com/event.html?id=abc123"]]);
assert.deepEqual(run("https://danzstak.com/product.html"), [["canonical", "https://danzstak.com/product.html"]]);
// A fixed tag: never a second one. A plain one stays as written; store.html's (data-keep-query) takes the shop's query.
{ const tag = fixedTag(false); assert.deepEqual(run("https://danzstak.com/store.html?member=x", tag), [], "never a second tag"); assert.equal(tag.href, "https://danzstak.com/store.html", "a plain fixed tag is left alone"); }
{ const tag = fixedTag(true); assert.deepEqual(run("https://danzstak.com/store.html?member=x&utm_source=ig", tag), [], "never a second tag"); assert.equal(tag.href, "https://danzstak.com/store.html?member=x", "a member's shop keeps its own address, tracking dropped"); }
{ const tag = fixedTag(true); run("https://danzstak.com/store.html?utm_source=ig", tag); assert.equal(tag.href, "https://danzstak.com/store.html", "the bare store keeps its fixed tag"); }
assert.deepEqual(run("https://danzstak.com/"), [], "only for a named page");
assert.ok(fs.readFileSync("service-worker.js", "utf8").includes('"/assets/canonical.js"'), "works offline too");
// index.html also answers short links (/p/<id>, /u/<name>): a relative path would load /p/assets/… and get the page back.
assert.match(fs.readFileSync("index.html", "utf8"), /<script src="\/assets\/canonical\.js\?v=\d+"><\/script>/, "index.html loads canonical.js from the site root");
console.log(`Canonical: ${pages.length} pages name one address on https://danzstak.com (3 by their query, store.html's fixed tag takes a shop's query), a GitHub Pages copy is noindexed and sent to danzstak.com.`);
