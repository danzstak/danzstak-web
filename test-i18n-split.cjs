"use strict";
// Speed (owner 29 Dec 2026): pages load i18n-core.js plus one language's words file instead of all of i18n.js.
// This checks the made files are up to date, and that for every page and every language the words and patterns a
// reader ends up with are exactly what the whole i18n.js gave them.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");

const root = __dirname;
// A Windows checkout turns every \n into \r\n; read every file as the site serves it.
const read = file => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`); };

check("made files match assets/i18n.js (node scripts/make-i18n-split.cjs)", () => {
  execFileSync(process.execPath, [path.join(root, "scripts/make-i18n-split.cjs"), "--check"], { stdio: "pipe" });
});

function page(lang = "en", saved = "") {
  const written = [];
  const window = { console, queueMicrotask, setTimeout, clearTimeout, location: { href: "https://danzstak.com/feed.html" } };
  window.window = window; window.self = window; window.globalThis = window;
  window.document = { readyState: "loading", addEventListener() {}, documentElement: { lang: "en" }, querySelectorAll: () => [], currentScript: { src: "https://danzstak.com/assets/i18n-pick.js?v=1" }, write: html => written.push(html) };
  window.addEventListener = () => {};
  window.navigator = { language: lang, languages: [lang] };
  window.localStorage = { getItem: () => saved || null, setItem() {} };
  window.URL = URL;
  const context = vm.createContext(window);
  return { window, written, load: file => vm.runInContext(read(file), context, { filename: file }) };
}

const pages = [];
const walk = dir => { for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
  const rel = dir === "." ? entry.name : `${dir}/${entry.name}`;
  if (entry.isDirectory()) { if (!/^(node_modules|\.git|docs|browser-checks|infrastructure|apps|tools|scripts|assets)$/.test(entry.name)) walk(rel); }
  else if (rel.endsWith(".html")) pages.push(rel);
} };
walk(".");

check("no page loads the whole i18n.js; every page with the translator picks its words first", () => {
  let count = 0;
  for (const file of pages) {
    const html = read(file);
    assert.doesNotMatch(html, /assets\/i18n\.js\?v=/, `${file} still loads all of i18n.js`);
    if (!/assets\/i18n-core\.js/.test(html)) continue;
    count++;
    assert.match(html, /<script src="assets\/i18n-pick\.js\?v=\d+"><\/script>\s*<script src="assets\/i18n-core\.js\?v=\d+" defer><\/script>/, `${file}: i18n-pick.js (not deferred) must sit right before i18n-core.js`);
  }
  assert.ok(count >= 20, `only ${count} pages load the translator`);
});

const words = fs.readdirSync(path.join(root, "assets")).filter(name => /^i18n-words\..+\.js$/.test(name)).map(name => name.slice(11, -3));

check("an English reader loads no words file; others load only their own", () => {
  const en = page("en-US"); en.load("assets/i18n-pick.js"); assert.deepEqual(en.written, []);
  for (const code of words) {
    const reader = page(code); reader.load("assets/i18n-pick.js");
    assert.equal(reader.written.length, 1, code);
    assert.match(reader.written[0], new RegExp(`^<script src="https://danzstak\\.com/assets/i18n-words\\.${code.replace("-", "\\-")}\\.js\\?v=\\d+" defer></script>$`));
  }
  const saved = page("en-US", "it"); saved.load("assets/i18n-pick.js"); assert.match(saved.written[0] || "", /i18n-words\.it\.js/, "a saved language wins over the browser's");
  const regional = page("fr-CA"); regional.load("assets/i18n-pick.js"); assert.match(regional.written[0] || "", /i18n-words\.fr\.js/);
  const taiwan = page("zh-TW"); taiwan.load("assets/i18n-pick.js"); assert.match(taiwan.written[0] || "", /i18n-words\.zh-Hant\.js/);
});

check("every page, every language: the same words and patterns as the whole i18n.js", () => {
  const orders = new Set();
  for (const file of pages) {
    const html = read(file);
    if (!/assets\/i18n-core\.js/.test(html)) continue;
    const before = [...html.slice(0, html.indexOf("assets/i18n-pick.js")).matchAll(/src="assets\/((?:languages|brand-language-aliases|i18n-[a-z]+(?:-pick)?)\.js)\?v=/g)].map(m => `assets/${m[1]}`).filter(name => !/i18n-(pick|core)\.js$/.test(name));
    orders.add(before.join(","));
  }
  assert.ok(orders.size >= 5);
  // A word group's picker stands for its whole file (before the split) or the reader's one file (now).
  const whole = file => file.replace(/-pick\.js$/, ".js");
  const loadNow = (reader, file, code) => {
    if (!/-pick\.js$/.test(file)) return reader.load(file);
    const one = file.replace(/-pick\.js$/, `.${code}.js`);
    if (code !== "en" && fs.existsSync(path.join(root, one))) reader.load(one);
  };
  for (const order of orders) {
    const earlier = order.split(",");
    const old = page(); for (const file of earlier) old.load(whole(file)); old.load("assets/i18n.js");
    for (const code of words) {
      const now = page(code); for (const file of earlier) loadNow(now, file, code); now.load(`assets/i18n-words.${code}.js`); now.load("assets/i18n-core.js");
      assert.deepEqual(JSON.parse(JSON.stringify(now.window.danzstakTranslations[code] || {})), JSON.parse(JSON.stringify(old.window.danzstakTranslations[code] || {})), `${code} words differ after ${order}`);
      assert.deepEqual(JSON.parse(JSON.stringify(now.window.danzstakPatterns[code] || [])), JSON.parse(JSON.stringify(old.window.danzstakPatterns[code] || [])), `${code} patterns differ after ${order}`);
    }
    // The translator gives the same answer, word lists, templates and patterns alike.
    const samples = ["Last active today · Expires tomorrow", "Sign out Chrome", "Open Liana's profile", "Reply to Liana…", "Replying to Liana", "Cancel reply to Liana", "View post from Liana", "Post audience: Friends", "Show more posts. 3 remaining.", "Photo shared by Liana", "Video shared by Liana", "Video in The Roll from Liana", "4 matching members.", "1 view", "12 views", "Friends (3)", "You've used this 3 times in 24 hours. The next one opens in 2 h 5 min.", "  Friends  ", "Totally new words"];
    const oldTranslate = old.window.danzstakTranslate;
    for (const code of ["en", ...words]) {
      const keys = [...Object.keys(old.window.danzstakTranslations[code] || {}).slice(0, 4000), ...samples];
      let fresh;
      if (code === "en") { fresh = page(); for (const file of earlier) loadNow(fresh, file, code); fresh.load("assets/i18n-core.js"); }
      else { fresh = page(code); for (const file of earlier) loadNow(fresh, file, code); fresh.load(`assets/i18n-words.${code}.js`); fresh.load("assets/i18n-core.js"); }
      old.window.document.documentElement.lang = code; fresh.window.document.documentElement.lang = code;
      for (const key of keys) assert.equal(fresh.window.danzstakTranslate(key), oldTranslate(key), `${code}: "${key}" after ${order}`);
    }
    const en = page(); for (const file of earlier) loadNow(en, file, "en"); en.load("assets/i18n-core.js");
    assert.deepEqual(JSON.parse(JSON.stringify(en.window.danzstakTranslations.en)), JSON.parse(JSON.stringify(old.window.danzstakTranslations.en)), `English words differ after ${order}`);
    assert.equal(typeof en.window.danzstakTranslate, "function");
    assert.equal(typeof en.window.danzstakSetLanguage, "function");
    assert.equal(typeof en.window.danzstakAiWait, "function");
  }
});

check("word groups (music, people, SYNC): no page loads a whole file; one file per reader, none for English", () => {
  const { GROUPS } = require("./scripts/make-i18n-split.cjs");
  let pagesWithGroups = 0;
  for (const file of pages) {
    const html = read(file);
    for (const group of GROUPS) assert.doesNotMatch(html, new RegExp(`assets/i18n-${group}\\.js\\?v=`), `${file} still loads all of i18n-${group}.js`);
    if (/i18n-(?:music|people|sync)-pick\.js/.test(html)) { pagesWithGroups++; assert.match(html, /<script src="assets\/i18n-(?:music|people|sync)-pick\.js\?v=\d+"><\/script>/, `${file}: a group picker must not be deferred`); }
  }
  assert.ok(pagesWithGroups >= 15, `only ${pagesWithGroups} pages load word groups`);
  for (const group of GROUPS) {
    const picker = `assets/i18n-${group}-pick.js`;
    const en = page("en-US"); en.load(picker); assert.deepEqual(en.written, [], `${group}: English loads nothing`);
    assert.ok(en.window.danzstakWordGroups[group].files, `${group}: the translator can find the group's files`);
    const codes = Object.keys(en.window.danzstakWordGroups[group].files);
    assert.ok(codes.includes("it") && codes.includes("fr") && codes.includes("es"), `${group}: it, fr, es`);
    for (const code of codes) {
      const reader = page(code); reader.load(picker);
      assert.equal(reader.written.length, 1, `${group} ${code}`);
      assert.match(reader.written[0], new RegExp(`^<script src="https://danzstak\\.com/assets/i18n-${group}\\.${code}\\.js\\?v=\\d+" defer></script>$`));
    }
    const korean = page("ko"); korean.load(picker); assert.deepEqual(korean.written, [], `${group}: a language without a file loads nothing`);
    const worker = read("service-worker.js");
    for (const item of [`/assets/i18n-${group}-pick.js`, ...codes.map(code => `/assets/i18n-${group}.${code}.js`)]) assert.ok(worker.includes(`"${item}"`), `${item} is not in the offline list`);
    assert.ok(!worker.includes(`"/assets/i18n-${group}.js"`), `the whole i18n-${group}.js should leave the offline list`);
  }
});

check("the translator holds no language's words, and the offline list has every new file", () => {
  const core = read("assets/i18n-core.js");
  assert.ok(core.length < 40000, `i18n-core.js is ${core.length} bytes`);
  assert.doesNotMatch(core, /Chi può pubblicare sul tuo profilo/);
  const worker = read("service-worker.js");
  for (const file of ["/assets/i18n-pick.js", "/assets/i18n-core.js", ...words.map(code => `/assets/i18n-words.${code}.js`)]) assert.ok(worker.includes(`"${file}"`), `${file} is not in the offline list`);
  assert.ok(!worker.includes('"/assets/i18n.js"'), "the whole i18n.js should leave the offline list");
});

console.log(`\n${passed} passed`);
