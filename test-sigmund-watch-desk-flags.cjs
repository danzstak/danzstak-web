"use strict";
// SIGMUND-WATCH part 4: desk-change flags (docs/sigmund-training/finder.md Part 13 point 3: "a site that closed, moved or
// changed its desk (flagged for the four-part test, never rewritten by him)"). Offline: what counts as moved, closed or a
// changed desk (Claude's reading, on the report for the owner), that the desk page is one more request inside the site's
// four and never past a refusal, that a read which can't tell keeps the flag it had, that the flag lives on his site note
// with the day first seen, and that only a bare host, a known word and a date travel to Admin: never an address.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const W = await import("./infrastructure/auth-api/sigmund-watch.mjs");
  const M = await import("./infrastructure/auth-api/sigmund-memory-table.mjs");
  const NOW = Date.parse("2026-12-20T10:00:00Z");
  const nowIso = new Date(NOW).toISOString();
  const host = "zine.example";

  // --- deskCheck: what the page the desk was read on says now. Only a yes-or-no word ever comes back.
  const page = (body, url = "https://zine.example/contact/") => ({ ok: true, url, body });
  assert.equal(W.deskCheck(page('Write to <a href="mailto:press@zine.example">the desk</a>'), host), "", "an address at the site's own domain is still there");
  assert.equal(W.deskCheck(page("news@mail.zine.example for tips"), host), "", "a subdomain of the site counts as its own");
  assert.equal(W.deskCheck(page("Use the form below. Photos: someone@gmail.example"), host), "no-address", "only another domain's address: the desk is gone from the page");
  assert.equal(W.deskCheck(page("<p>Contact us through the form.</p>"), host), "no-address");
  assert.equal(W.deskCheck(page('<a href="/cdn-cgi/l/email-protection#abc" data-cfemail="abc">[email protected]</a>'), host), null, "an address the page hides can't be told");
  assert.equal(W.deskCheck(page("press [at] zine dot example"), host), null, "nor a spelled-out one");
  assert.equal(W.deskCheck({ ok: false, reason: "unreachable", status: 404 }, host), "gone");
  assert.equal(W.deskCheck({ ok: false, reason: "unreachable", status: 410 }, host), "gone");
  assert.equal(W.deskCheck(page("press@other.example", "https://other.example/contact"), host), "moved", "the desk page ends on another site");
  assert.equal(W.deskCheck({ ok: false, reason: "refused", status: 403 }, host), null, "a refusal tells nothing and is never passed");
  assert.equal(W.deskCheck({ ok: false, reason: "unreachable", status: 0 }, host), null, "no answer tells nothing");
  assert.equal(W.deskCheck(null, host), null);
  for (const body of ["press@zine.example", "nothing", "a@b.example"]) assert.ok(["", "no-address", null].includes(W.deskCheck(page(body), host)), "never an address");

  // --- ownDeskPage: only the site's own https page is read.
  assert.equal(W.ownDeskPage("https://www.zine.example/contact/", host), "https://www.zine.example/contact/");
  assert.equal(W.ownDeskPage("https://news.zine.example/about", host), "https://news.zine.example/about");
  assert.equal(W.ownDeskPage("http://zine.example/contact", host), "", "https only");
  assert.equal(W.ownDeskPage("https://evil.example/zine.example", host), "", "another site's page is never read for this one");
  assert.equal(W.ownDeskPage("not a page", host), "");
  assert.equal(W.ownDeskPage("", host), "");

  // --- siteChange: this read's flag from the result and the site's note before it.
  const none = { change: "", why: "" };
  assert.deepEqual(W.siteChange({ state: "moved" }, {}), { change: "moved", why: "home" });
  assert.deepEqual(W.siteChange({ state: "down" }, { state: "down" }), { change: "closed", why: "down-twice" }, "down on two reads in a row");
  assert.deepEqual(W.siteChange({ state: "down" }, { state: "read" }), none, "down once is only counted");
  assert.deepEqual(W.siteChange({ state: "down" }, { state: "read", change: "desk", changeWhy: "gone" }), { change: "desk", why: "gone" }, "a read that can't tell keeps the flag it had");
  assert.deepEqual(W.siteChange({ state: "blocked" }, { change: "moved", changeWhy: "home" }), { change: "moved", why: "home" }, "turned away: kept");
  assert.deepEqual(W.siteChange({ state: "blocked" }, {}), none);
  assert.deepEqual(W.siteChange({ state: "read", parked: true }, {}), { change: "closed", why: "parked" }, "a parked or for-sale home page");
  assert.deepEqual(W.siteChange({ state: "read", desk: "gone" }, {}), { change: "desk", why: "gone" });
  assert.deepEqual(W.siteChange({ state: "read", desk: "no-address" }, {}), { change: "desk", why: "no-address" });
  assert.deepEqual(W.siteChange({ state: "read", desk: null }, { change: "desk", changeWhy: "no-address" }), { change: "desk", why: "no-address" }, "the desk page not read this time: kept");
  assert.deepEqual(W.siteChange({ state: "read", desk: null }, { change: "closed", changeWhy: "parked" }), none, "the home page answered: closed is over");
  assert.deepEqual(W.siteChange({ state: "read", desk: "" }, { change: "desk", changeWhy: "gone" }), none, "the desk is back: cleared");
  assert.deepEqual(W.siteChange({ state: "read" }, { change: "moved", changeWhy: "home" }), none, "home again: cleared");
  assert.deepEqual(W.siteChange({ state: "blocked" }, { change: "hacked", changeWhy: "x" }), none, "an unknown flag is never carried");

  // --- readSite: the desk page is the fourth request, after the search, and never past a refusal.
  const home = '<html><head><title>Zine</title><meta name="generator" content="WordPress 6"><link rel="alternate" type="application/rss+xml" href="https://zine.example/feed/"></head><body>Music news 2026-12-18</body></html>';
  const site = (extra = {}) => new Map(Object.entries({
    "https://zine.example/": { ok: true, url: "https://zine.example/", body: home },
    "https://zine.example/feed/": { ok: true, url: "https://zine.example/feed/", body: "<rss><channel><generator>https://wordpress.org/?v=6</generator></channel></rss>" },
    "https://zine.example/?s=DanzStak&feed=rss2": { ok: true, url: "https://zine.example/?s=DanzStak&feed=rss2", body: "<rss><channel></channel></rss>" },
    ...extra
  }));
  const reader = pages => { const asked = []; return { asked, fetchPage: async url => { asked.push(url); return pages.get(url) || { ok: false, reason: "unreachable", status: 404 }; } }; };
  let r = reader(site({ "https://zine.example/contact/": page("press@zine.example") }));
  let result = await W.readSite(host, { fetchPage: r.fetchPage, now: NOW, deskPage: "https://zine.example/contact/" });
  assert.equal(result.state, "read");
  assert.equal(result.desk, "", "the desk is still on its page");
  assert.equal(result.parked, false);
  assert.equal(r.asked.at(-1), "https://zine.example/contact/", "read last");
  assert.ok(result.requests <= W.MAX_REQUESTS_PER_SITE, "inside the site's four requests");
  r = reader(site());
  result = await W.readSite(host, { fetchPage: r.fetchPage, now: NOW, deskPage: "https://zine.example/contact/" });
  assert.equal(result.desk, "gone", "the desk page answers 404");
  r = reader(site());
  result = await W.readSite(host, { fetchPage: r.fetchPage, now: NOW });
  assert.equal(result.desk, undefined, "no verified desk: nothing to check");
  assert.ok(!r.asked.some(url => url.includes("contact")), "and no extra request");
  r = reader(site({ "https://zine.example/": { ok: true, url: "https://zine.example/", body: home.replace("Music news", "Write to desk@zine.example. Music news") } }));
  result = await W.readSite(host, { fetchPage: r.fetchPage, now: NOW, deskPage: "https://www.zine.example/" });
  assert.equal(result.desk, "", "a desk read on the home page is checked on the home page's own answer");
  assert.equal(r.asked.filter(url => url === "https://zine.example/").length, 1, "no second read of the home page");
  r = reader(site({ "https://zine.example/contact/": { ok: false, reason: "refused", status: 403 } }));
  result = await W.readSite(host, { fetchPage: r.fetchPage, now: NOW, deskPage: "https://zine.example/contact/" });
  assert.equal(result.state, "blocked", "a refusal on the desk page ends the read and rests the site, like the feed's");
  r = reader(site({ "https://zine.example/contact/": page("press@zine.example") }));
  let budget = 3;
  result = await W.readSite(host, { fetchPage: r.fetchPage, now: NOW, deskPage: "https://zine.example/contact/", take: () => budget-- > 0 });
  assert.equal(result.desk, null, "the run's budget ran out before the desk page: can't tell");
  assert.ok(!r.asked.includes("https://zine.example/contact/"));
  r = reader(site({ "https://zine.example/contact/": page("press@zine.example") }));
  result = await W.readSite(host, { fetchPage: r.fetchPage, now: NOW, deskPage: "https://evil.example/contact/" });
  assert.equal(result.desk, undefined, "a desk page on another site is never read");
  assert.ok(!r.asked.some(url => url.startsWith("https://evil.example")));
  r = reader(site({ "https://zine.example/": { ok: true, url: "https://zine.example/", body: "<html><title>zine.example</title>This domain may be for sale. Buy this domain.</html>" } }));
  result = await W.readSite(host, { fetchPage: r.fetchPage, now: NOW });
  assert.equal(result.parked, true, "a parked home page");

  // --- The watch step: the flag goes on his site note with the day first seen, the summary gets the flagged and the
  // cleared sites, and the run counts them. A practice run counts and keeps nothing.
  const pages = site({ "https://zine.example/contact/": { ok: false, reason: "unreachable", status: 404 } });
  // 54 other sites read yesterday, so a run's share (a week's reads over 28 runs) is three: the three below.
  const others = Array.from({ length: 54 }, (_, n) => `f${n}.example`);
  const makeStore = before => {
    const saved = [], summaries = [];
    return {
      saved, summaries,
      touchedList: async () => ({ sent: ["zine.example", "gone.example", "fine.example", ...others] }),
      ownerNames: async () => [],
      siteReads: async () => new Map([...others.map(other => [other, { lastReadAt: "2026-12-19T10:00:00.000Z", state: "read" }]), ...Object.entries(before)]),
      keepMention: async () => "new",
      saveWatchedSite: async row => { saved.push(row); },
      siteAnswered: async () => {},
      saveWatchSummary: async (summary, fresh, picks, changes) => { summaries.push({ summary, changes }); }
    };
  };
  const stepPages = new Map([...pages, ["https://fine.example/", { ok: true, url: "https://fine.example/", body: "<html><title>Fine</title>2026-12-18</html>" }]]);
  const fetchPage = async url => stepPages.get(url) || { ok: false, reason: "unreachable", status: 0 };
  let store = makeStore({
    "zine.example": { lastReadAt: "2026-12-01T00:00:00.000Z", state: "read", deskPage: "https://zine.example/contact/" },
    "gone.example": { lastReadAt: "2026-12-02T00:00:00.000Z", state: "down", change: "", changeWhy: "" },
    "fine.example": { lastReadAt: "2026-12-03T00:00:00.000Z", state: "read", change: "moved", changeWhy: "home", changedAt: "2026-12-03T00:00:00.000Z" }
  });
  let report = await W.createWatchStep({ fetchPage, store, clock: () => NOW })({ dryRun: false });
  assert.equal(report.changed, 2, "the desk page gone and the site down twice");
  assert.equal(report.newChanges, 2);
  const note = Object.fromEntries(store.saved.map(row => [row.host, row]));
  assert.deepEqual([note["zine.example"].change, note["zine.example"].changeWhy, note["zine.example"].changedAt], ["desk", "gone", nowIso]);
  assert.deepEqual([note["gone.example"].change, note["gone.example"].changeWhy], ["closed", "down-twice"]);
  assert.deepEqual([note["fine.example"].change, note["fine.example"].changeWhy, note["fine.example"].changedAt], ["", "", ""], "home again: the old flag is cleared");
  assert.equal(store.summaries.length, 1);
  assert.equal(store.summaries[0].summary.changed, 2);
  assert.deepEqual(store.summaries[0].changes.changes.map(row => row.host).sort(), ["gone.example", "zine.example"]);
  assert.deepEqual(store.summaries[0].changes.cleared, ["fine.example"]);
  for (const row of store.saved) assert.doesNotThrow(() => M.guardItem(M.siteNowItem(row)), "every site note passes his memory's guard");

  store = makeStore({
    "zine.example": { lastReadAt: "2026-12-01T00:00:00.000Z", state: "read", change: "desk", changeWhy: "gone", changedAt: "2026-12-05T00:00:00.000Z", deskPage: "https://zine.example/contact/" }
  });
  report = await W.createWatchStep({ fetchPage, store, clock: () => NOW })({ dryRun: false });
  assert.equal(report.newChanges, 0, "the same flag again isn't new");
  assert.equal(store.saved.find(row => row.host === "zine.example").changedAt, "2026-12-05T00:00:00.000Z", "it keeps the day it was first seen");

  store = makeStore({ "gone.example": { lastReadAt: "2026-12-02T00:00:00.000Z", state: "down" } });
  report = await W.createWatchStep({ fetchPage, store, clock: () => NOW })({ dryRun: true });
  assert.equal(report.changed, 1, "a practice run counts the flags");
  assert.deepEqual([store.saved, store.summaries], [[], []], "and keeps nothing");

  // --- mergeChanges: this run first, one a site, cleared ones dropped, bad rows dropped, newest first, at most 20.
  const merged = W.mergeChanges(
    [{ host: "old.example", change: "closed", why: "parked", at: "2026-12-01T00:00:00Z" }, { host: "zine.example", change: "desk", why: "no-address", at: "2026-12-02T00:00:00Z" }, { host: "back.example", change: "moved", why: "home", at: "2026-12-03T00:00:00Z" }],
    [{ host: "www.Zine.example", change: "desk", why: "gone", at: nowIso, email: "press@zine.example", page: "https://zine.example/contact/" }, { host: "desk@zine.example", change: "desk", why: "gone", at: nowIso }, { host: "x.example", change: "hacked", why: "gone", at: nowIso }, { host: "y.example", change: "desk", why: "parked", at: nowIso }, { host: "z.example", change: "moved", why: "home", at: "not a date" }],
    ["back.example"]);
  assert.deepEqual(merged, [{ host: "zine.example", change: "desk", why: "gone", at: nowIso }, { host: "old.example", change: "closed", why: "parked", at: "2026-12-01T00:00:00.000Z" }], "a bare host, a known word, a date: nothing else");
  assert.equal(W.mergeChanges([], Array.from({ length: 30 }, (_, n) => ({ host: `s${n}.example`, change: "moved", why: "home", at: new Date(NOW - n * 60000).toISOString() }))).length, W.CHANGES_SHOWN);
  assert.equal(W.CHANGES_SHOWN, 20);
  assert.deepEqual(W.mergeChanges("x", null, 3), []);

  // --- His memory: the site note holds the flag, a known reason for it and the day first seen; nothing else.
  const flaggedNote = M.siteNowItem({ host, kinds: ["sent"], lastReadAt: NOW, state: "read", change: "desk", changeWhy: "no-address", changedAt: "2026-12-05T00:00:00Z" });
  assert.deepEqual([flaggedNote.change, flaggedNote.changeWhy, flaggedNote.changedAt], ["desk", "no-address", "2026-12-05T00:00:00.000Z"]);
  assert.equal(M.siteNowItem({ host, lastReadAt: NOW, state: "moved", change: "moved", changeWhy: "home" }).changedAt, nowIso, "the day first seen defaults to this read");
  assert.equal(M.siteNowItem({ host, lastReadAt: NOW, state: "read", changeWhy: "gone", changedAt: NOW }).changedAt, "", "no flag, no reason or day");
  for (const bad of [{ change: "hacked", changeWhy: "gone" }, { change: "desk", changeWhy: "parked" }, { change: "desk", changeWhy: "" }, { change: "toString", changeWhy: "" }]) {
    assert.throws(() => M.siteNowItem({ host, lastReadAt: NOW, state: "read", ...bad }), M.MemoryRefused, `refused: ${JSON.stringify(bad)}`);
  }

  // --- Wiring: the finder reads each verified desk's own page from his place# note; Admin shows the count in its four
  // languages; the run log and Admin's last run carry the counts only.
  const lambda = fs.readFileSync("infrastructure/auth-api/sigmund-finder-lambda.mjs", "utf8");
  assert.match(lambda, /memoryKeys\.placeNow\(host\)/, "the desk page comes from place#<host> / now");
  assert.match(lambda, /item\.contactVerdict === "verified" \? String\(item\.readOn \|\| ""\) : ""/, "only a verified desk is checked");
  assert.match(lambda, /changes: mergeChanges\(flagged, changes, cleared\)/);
  assert.match(lambda, /status: Number\(page\?\.status\) \|\| 0/, "the page reader keeps a failed page's status, so a 404 is told from a refusal");
  assert.match(fs.readFileSync("infrastructure/auth-api/sigmund-tasks.mjs", "utf8"), /"readThisWeek", "changed", "newChanges"\]/);
  assert.match(fs.readFileSync("infrastructure/auth-api/sigmund-finder.mjs", "utf8"), /changed: watched\.changed \|\| 0, newChanges: watched\.newChanges \|\| 0/);
  const admin = fs.readFileSync("assets/ops-sigmund.js", "utf8");
  const line = "{changed} changed (moved, closed or a different desk) and wait for a fresh check.";
  assert.equal(admin.split(`"${line}": "`).length - 1, 3, "Italian, French and Spanish words for the Admin line");
  assert.match(admin, /watch\.changed \? t\(/, "shown only when a site is flagged");
  assert.ok(!/@/.test(line), "no address on Admin");

  console.log("Sigmund watch desk flags: moved, closed and changed desks flagged on his site notes, never rewritten, no address kept");
})().catch(error => { console.error(error); process.exit(1); });
