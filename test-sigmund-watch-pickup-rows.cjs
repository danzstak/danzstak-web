"use strict";
// SIGMUND-WATCH part 3b: Sigmund's pickups written into the release's press rows (docs/sigmund-training/finder.md Part 13
// point 2; owner 16 Dec 2026, "Match the headline": a mention counts for the release whose headline, or a translation of
// it, is in the article, within 30 days of that release going out; a site the release wasn't sent to counts; no match
// stays a mention). Offline: a mention carries its pickup while the page's text is read, the watch step queues the kept
// ones on his settings record (ops#sigmund `watch` → `pickups`), and the Auth API's hourly pass writes each one not yet
// published as the release's published row, found by "sigmund-watch". Only the site, the page, its own title, the release
// and two dates travel: never page text, a person or an address.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const W = await import("./infrastructure/auth-api/sigmund-watch.mjs");
  const P = await import("./infrastructure/auth-api/press-pickup.mjs");
  const R = await import("./infrastructure/auth-api/press-results.mjs");
  const launch = R.pressRelease("2026-12-24");
  const headline = launch.pressTitle;
  const NOW = Date.parse("2026-12-20T10:00:00Z");
  const nowIso = new Date(NOW).toISOString();

  // --- A mention whose page carries a release's headline gets its pickup while the text is read; others don't.
  const rows = W.findMentions([
    { title: headline, link: "https://zine.example/news/launch/", at: "2026-12-18T09:00:00Z", text: "DanzStak opens its doors" },
    { title: "DanzStak at the fair", link: "https://zine.example/fair/", at: "2026-12-18T09:00:00Z", text: "DanzStak was there" }
  ], "zine.example", { now: NOW });
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0].pickup, { release: "2026-12-24", publishedAt: "2026-12-18T09:00:00.000Z" });
  assert.equal("pickup" in rows[1], false, "a mention that matches no release stays a mention");
  const inBody = W.findMentions([{ title: "Weekend round-up", link: "https://zine.example/weekend/", at: "2026-12-19T00:00:00Z", text: `Our picks. ${headline.toUpperCase()}! More soon.` }], "zine.example", { now: NOW });
  assert.equal(inBody[0].pickup?.release, "2026-12-24", "the headline in the article's text counts too");
  assert.deepEqual(Object.keys(inBody[0]).sort(), ["foundAt", "host", "page", "path", "pickup", "term", "title"], "the text is read and dropped");
  const late = W.findMentions([{ title: headline, link: "https://zine.example/late/", at: "2027-01-20T00:00:00Z", text: "" }], "zine.example", { now: NOW });
  assert.equal("pickup" in late[0], false, "after the 30 days it is a mention, not a pickup");
  const own = W.findMentions([{ title: "Sigmund Helps Bands Book Their Own Tours", link: "https://zine.example/t/", at: "2027-02-02T00:00:00Z", text: "DanzStak" }], "zine.example", { now: NOW, releases: [{ id: "test-t", distributedOn: "2027-02-01", pressTitle: "Sigmund Helps Bands Book Their Own Tours" }] });
  assert.equal(own[0].pickup?.release, "test-t", "the releases can be passed in");

  // --- The queued row: the mention's site, page and title, the release and its two dates; nothing else.
  assert.deepEqual(W.pickupQueueRow(rows[0]), { host: "zine.example", page: "https://zine.example/news/launch/", title: headline.slice(0, 120), release: "2026-12-24", publishedAt: "2026-12-18T09:00:00.000Z", foundAt: nowIso });
  assert.equal(W.pickupQueueRow(rows[1]), null, "no pickup, nothing queued");
  assert.equal(W.pickupQueueRow(null), null);
  assert.equal(W.pickupQueueRow({ ...rows[0], pickup: { release: "2026-12-24", publishedAt: "soon" } }), null, "a bad date is never queued");
  assert.equal(W.pickupQueueRow({ ...rows[0], host: "not a host" }), null);

  // --- The record's list: this run's first, newest first, one a site for each release, at most 50.
  const mk = (host, foundAt, release = "2026-12-24") => ({ host, page: `https://${host}/p/`, title: "t", release, publishedAt: "2026-12-18T00:00:00.000Z", foundAt });
  const merged = W.queuePickups([mk("a.example", "2026-12-17T00:00:00Z"), mk("b.example", "2026-12-16T00:00:00Z")], [mk("a.example", "2026-12-19T00:00:00Z"), mk("c.example", "2026-12-18T00:00:00Z")]);
  assert.deepEqual(merged.map(row => `${row.host} ${row.foundAt.slice(0, 10)}`), ["a.example 2026-12-19", "c.example 2026-12-18", "b.example 2026-12-16"]);
  assert.equal(P.WATCH_QUEUE, 50);
  assert.equal(W.queuePickups([], Array.from({ length: 80 }, (_, n) => mk(`s${n}.example`, `2026-12-18T00:${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}Z`))).length, 50);
  assert.equal(W.queuePickups([], [mk("a.example", "2026-12-19T00:00:00Z"), mk("a.example", "2026-12-18T00:00:00Z", "2027-02-01")]).length, 2, "the same site for two releases is two pickups");
  assert.deepEqual(W.queuePickups(null, [{ host: "x.example" }]), [], "a row without its release or page is dropped");
  const front = { ...mk("d.example", "2026-12-19T00:00:00Z"), page: "https://d.example/" }, article = { ...mk("d.example", "2026-12-18T00:00:00Z"), page: "https://d.example/news/launch/" };
  assert.deepEqual(W.queuePickups([article], [front]).map(row => row.page), ["https://d.example/news/launch/"], "the article wins over the front page that lists its headline, even found earlier");
  assert.deepEqual(W.queuePickups([], [front, article]).map(row => row.page), ["https://d.example/news/launch/"]);
  assert.deepEqual(W.queuePickups([front], []).map(row => row.page), ["https://d.example/"], "a front page alone still counts");

  // --- The watch step hands the kept pickups, new and known, to the summary; a refused mention and a dry run hand none.
  const feed = `<rss><channel><generator>https://wordpress.org/?v=6</generator>${[
    [headline, "https://zine.example/news/launch/", "DanzStak opens on Christmas Eve"],
    ["DanzStak at the fair", "https://zine.example/fair/", "DanzStak"],
    [headline, "https://zine.example/news/again/", "DanzStak"]
  ].map(([title, link, text]) => `<item><title>${title}</title><link>${link}</link><pubDate>Fri, 18 Dec 2026 09:00:00 GMT</pubDate><description>${text}</description></item>`).join("")}</channel></rss>`;
  const pages = new Map([
    ["https://zine.example/", { ok: true, url: "https://zine.example/", body: `<html><head><title>Zine</title><link rel="alternate" type="application/rss+xml" href="https://zine.example/news/feed/"></head><body>Welcome. Latest: ${headline}</body></html>` }],
    ["https://zine.example/news/feed/", { ok: true, url: "https://zine.example/news/feed/", body: feed }]
  ]);
  const fetchPage = async url => pages.get(url) || { ok: false, reason: "not-found", status: 404 };
  const makeStore = kept => {
    const calls = [];
    return {
      calls,
      touchedList: async () => ({ sent: ["zine.example"] }),
      ownerNames: async () => [],
      siteReads: async () => new Map(),
      keepMention: async row => kept[row.page] ?? "new",
      saveWatchedSite: async () => {},
      siteAnswered: async () => {},
      saveWatchSummary: async (summary, fresh, picks) => { calls.push({ summary, fresh: fresh.map(row => row.page), picks }); }
    };
  };
  let store = makeStore({ "https://zine.example/news/again/": "known" });
  let report = await W.createWatchStep({ fetchPage, store, clock: () => NOW })({ dryRun: false });
  assert.equal(report.pickups, 3, "the front page listing the headline and two of the three feed items carry it");
  assert.equal(store.calls.length, 1);
  assert.equal(store.calls[0].summary.pickups, 3, "Admin's summary counts them");
  assert.deepEqual(store.calls[0].picks.map(row => row.page).sort(), ["https://zine.example/", "https://zine.example/news/again/", "https://zine.example/news/launch/"], "a known mention's pickup is queued again: the press row is written once");
  assert.notEqual(W.queuePickups([], store.calls[0].picks)[0].page, "https://zine.example/", "on the record the site's article stands, not its front page");
  assert.ok(store.calls[0].picks.every(row => row.release === "2026-12-24" && row.foundAt === nowIso && row.publishedAt === (row.page === "https://zine.example/" ? nowIso : "2026-12-18T09:00:00.000Z")), "a dated page keeps its own date; the undated front page is dated by the day found");
  assert.ok(!JSON.stringify(store.calls[0].picks).includes("Christmas Eve"), "no page text travels");
  store = makeStore({ "https://zine.example/": "", "https://zine.example/news/launch/": "", "https://zine.example/news/again/": "" });
  report = await W.createWatchStep({ fetchPage, store, clock: () => NOW })({ dryRun: false });
  assert.deepEqual(store.calls[0].picks, [], "a mention his memory refused is no pickup");
  store = makeStore({});
  report = await W.createWatchStep({ fetchPage, store, clock: () => NOW })({ dryRun: true });
  assert.equal(report.pickups, 3, "a practice run counts them");
  assert.deepEqual(store.calls, [], "and writes nothing");

  // --- Reading the record back (the Auth API): the site's own https page, a known release, real dates; the rest dropped.
  const text = JSON.stringify({ read: 3, recent: [], pickups: [
    { host: "zine.example", page: "https://zine.example/news/launch/", title: "DanzStak <b>opens</b>\u0007", release: "2026-12-24", publishedAt: "2026-12-18T09:00:00Z", foundAt: "2026-12-20T10:00:00Z", quote: "never", email: "desk@zine.example" },
    { host: "zine.example", page: "https://zine.example/news/again/", title: "Again", release: "2026-12-24", publishedAt: "2026-12-18T09:00:00Z", foundAt: "2026-12-19T10:00:00Z" },
    { host: "www.blog.example", page: "https://www.blog.example/p", title: "Blog", release: "2026-12-24", publishedAt: "2026-12-19T00:00:00Z", foundAt: "2026-12-19T10:00:00Z" },
    { host: "zine.example", page: "https://evil.example/a", title: "Off site", release: "2026-12-24", publishedAt: "2026-12-18T09:00:00Z", foundAt: "2026-12-20T10:00:00Z" },
    { host: "plain.example", page: "http://plain.example/a", title: "Not https", release: "2026-12-24", publishedAt: "2026-12-18T09:00:00Z", foundAt: "2026-12-20T10:00:00Z" },
    { host: "other.example", page: "https://other.example/a", title: "Unknown release", release: "2099-01-01", publishedAt: "2026-12-18T09:00:00Z", foundAt: "2026-12-20T10:00:00Z" },
    { host: "dated.example", page: "https://dated.example/a", title: "No date", release: "2026-12-24", publishedAt: "", foundAt: "2026-12-20T10:00:00Z" },
    { host: "desk@zine.example", page: "https://zine.example/b", title: "Address", release: "2026-12-24", publishedAt: "2026-12-18T09:00:00Z", foundAt: "2026-12-20T10:00:00Z" }
  ] });
  const read = P.watchPickups(text);
  assert.deepEqual(read, [
    { release: "2026-12-24", host: "zine.example", url: "https://zine.example/news/launch/", title: "DanzStak b opens /b", publishedAt: "2026-12-18T09:00:00.000Z", foundAt: "2026-12-20T10:00:00.000Z" },
    { release: "2026-12-24", host: "blog.example", url: "https://www.blog.example/p", title: "Blog", publishedAt: "2026-12-19T00:00:00.000Z", foundAt: "2026-12-19T10:00:00.000Z" }
  ], "one a site for each release, on its own https page, a known release, real dates; no markup, no other field");
  assert.deepEqual(P.watchPickups(""), []);
  assert.deepEqual(P.watchPickups("{not json"), []);
  assert.deepEqual(P.watchPickups(JSON.stringify({ pickups: "x" })), []);
  assert.equal(P.watchPickups(JSON.stringify({ pickups: Array.from({ length: 70 }, (_, n) => ({ host: `s${n}.example`, page: `https://s${n}.example/`, release: "2026-12-24", publishedAt: "2026-12-18T00:00:00Z", foundAt: "2026-12-19T00:00:00Z" })) })).length, 50, "at most 50 read");

  // --- The hourly pass writes them first: a site the release wasn't sent to counts, one already published is left,
  // the grade only lands on an outlet in the directory (the store's condition), and the release's numbers are written.
  const S = value => ({ S: value });
  const release = { id: "2026-12-24", releaseDate: "2026-12-24" };
  const writes = { published: {}, grades: {}, checked: [], summary: null };
  const order = [];
  const base = {
    sends: async () => [{ tourId: S("sent.example"), sentAt: S("2026-12-11T18:00:00Z"), format: S("immediate") }, { tourId: S("zine.example"), sentAt: S("2026-12-11T18:00:00Z"), format: S("immediate") }],
    progress: async () => new Map([["sent.example", { check1At: "2026-12-14T15:00:00Z", check2At: "2026-12-18T15:00:00Z" }]]),
    publishedHosts: async () => new Set(["blog.example"]),
    outlet: async () => null,
    saveOutlet: async () => {},
    writePublished: async (id, host, row) => { order.push(`write ${host}`); writes.published[host] = { id, ...row }; },
    setGrade: async (host, grade, why) => { writes.grades[host] = { grade, why }; },
    markChecked: async (id, host, check) => writes.checked.push(`${host}:${check}`),
    writeSummary: async (id, fields) => { writes.summary = fields; }
  };
  let result = await P.createPressPickup({ store: { ...base, watchPickups: async () => read }, readFeed: async url => { order.push(`read ${url}`); return { reason: "not-found" }; }, releases: [release], clock: () => Date.parse("2026-12-20T15:00:00Z") }).run({ deadline: Date.parse("2026-12-20T15:00:30Z") });
  assert.deepEqual(writes.published, { "zine.example": { id: "2026-12-24", url: "https://zine.example/news/launch/", title: "DanzStak b opens /b", publishedAt: "2026-12-18T09:00:00.000Z", foundAt: "2026-12-20T10:00:00.000Z", foundBy: "sigmund-watch" } }, "the site already published is left as it is");
  assert.equal(P.WATCH_FOUND_BY, "sigmund-watch");
  assert.deepEqual(writes.grades["zine.example"], { grade: "publisher", why: "Published 2026-12-18" });
  assert.equal(result.watch, 1);
  assert.equal(result.checked, 0, "a site Sigmund found published needs no feed check; the other's checks are done");
  assert.ok(!order.some(step => step.startsWith("read ")), "no page is read for it");
  assert.deepEqual(writes.summary && { published: writes.summary.published, pickupChecked: writes.summary.pickupChecked }, { published: 2, pickupChecked: 0 }, "the release's numbers are written even with no outlet due");

  // A store without the list (or one that fails) is the pass as before: nothing from Sigmund, no error.
  Object.assign(writes, { published: {}, grades: {}, checked: [], summary: null });
  result = await P.createPressPickup({ store: base, readFeed: async () => ({ reason: "not-found" }), releases: [release], clock: () => Date.parse("2026-12-20T15:00:00Z") }).run({ deadline: Date.parse("2026-12-20T15:00:30Z") });
  assert.equal(result.watch, 0);
  const logged = [];
  result = await P.createPressPickup({ store: { ...base, watchPickups: async () => { throw new Error("boom"); } }, readFeed: async () => ({ reason: "not-found" }), releases: [release], clock: () => Date.parse("2026-12-20T15:00:00Z"), log: (message, name) => logged.push(`${message} ${name}`) }).run({ deadline: Date.parse("2026-12-20T15:00:30Z") });
  assert.equal(result.watch, 0);
  assert.deepEqual(logged, ["Sigmund's pickups not read Error"], "the error's name only");
  // A write that fails is logged and the pass goes on.
  logged.length = 0;
  result = await P.createPressPickup({ store: { ...base, watchPickups: async () => read, writePublished: async () => { throw Object.assign(new Error("x"), { name: "ProvisionedThroughputExceededException" }); } }, readFeed: async () => ({ reason: "not-found" }), releases: [release], clock: () => Date.parse("2026-12-20T15:00:00Z"), log: (message, name) => logged.push(`${message} ${name}`) }).run({ deadline: Date.parse("2026-12-20T15:00:30Z") });
  assert.equal(result.watch, 0);
  assert.deepEqual(logged, ["Sigmund's pickup not written ProvisionedThroughputExceededException"]);

  // --- Wiring: the finder keeps the list on ops#sigmund with the week's watch; the Auth API reads it in the hourly pass.
  const lambda = fs.readFileSync("infrastructure/auth-api/sigmund-finder-lambda.mjs", "utf8");
  assert.match(lambda, /async saveWatchSummary\(summary, fresh = \[\], pickups = \[\][,)]/);
  assert.match(lambda, /pickups: queuePickups\(queued, pickups\)/, "the finder merges this run's pickups into the record's list");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /async watchPickups\(\) \{ return watchPickups\(\(await db\.send\(new GetItemCommand\(\{ TableName: tableName, Key: \{ sessionId: \{ S: "ops#sigmund" \} \}, ProjectionExpression: "watch" \}\)\)\)\.Item\?\.watch\?\.S\); \}/, "the hourly pass reads only the watch field of Sigmund's settings record");
  assert.match(fs.readFileSync("infrastructure/auth-api/sigmund-tasks.mjs", "utf8"), /"newMentions", "pickups", "readThisWeek"/, "Admin's last run shows the count");

  console.log("Sigmund watch pickup rows: matched mentions queued on his record, written hourly as the release's published rows");
})().catch(error => { console.error(error); process.exit(1); });
