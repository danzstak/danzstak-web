process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// SIGMUND-WATCH part 5: mentions across the whole web (docs/sigmund-training/finder.md Part 13 point 4: "Mentions on
// sites DanzStak never touched need web search: once the Brave key is in Secrets Manager, a weekly search of the watch
// terms. A site found that way joins the touched list as 'mentioned us'").
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const W = await import("./infrastructure/auth-api/sigmund-watch.mjs");
  const F = await import("./infrastructure/auth-api/sigmund-finder.mjs");
  const DAY = 86400000;
  const NOW = Date.parse("2026-12-17T10:00:00Z");

  // --- The week's searches: DanzStak first, then the owner's own names, quoted, no repeats, at most 9 (owner 16 Dec:
  // "Raise it to 9").
  assert.equal(W.WEB_CAPS.searches, 9, "the owner's number: 9 searches a week");
  assert.deepEqual(W.webQueries([]), ['"DanzStak"'], "until the owner gives his names, only DanzStak");
  assert.deepEqual(W.webQueries(["Sleeping Dragon Records", "danzstak", 'Say "Hi"', "Zi", ""]), ['"DanzStak"', '"Sleeping Dragon Records"', '"Say Hi"']);
  assert.equal(W.webQueries(Array.from({ length: 20 }, (_, i) => `Name ${i}`)).length, W.WEB_CAPS.searches);
  assert.ok(!W.webQueries([]).some(query => /Pivot|Tribes|Bazaar/.test(query)), "product names that are common words aren't searched alone");

  // --- Every morning (owner 24 Dec): never searched, or last searched on an earlier UTC day.
  assert.equal(W.WEB_EVERY_DAYS, 1);
  assert.equal(W.webDue("", NOW), true);
  const dayStart = Math.floor(NOW / DAY) * DAY;
  assert.equal(W.webDue(new Date(dayStart + 10 * 3600000).toISOString(), dayStart + 13 * 3600000), false, "the 5 a.m. run finds the 2 a.m. search done");
  assert.equal(W.webDue(new Date(dayStart - DAY + 10 * 3600000 + 60000).toISOString(), dayStart + 10 * 3600000), true, "yesterday's run ended a minute later: today's 2 a.m. run still searches");
  assert.equal(W.webDue(new Date(NOW - 6 * DAY).toISOString(), NOW), true);

  // --- A result is only a pointer to the site's own https page: not DanzStak's own, not a platform, not DACH, once each.
  const seen = new Set();
  const pointers = W.webPointers([
    { url: "https://far.example/news/danzstak-launch#top", snippet: "DanzStak" },
    { url: "https://far.example/news/danzstak-launch" },
    { url: "http://plain.example/a" },
    { url: "https://danzstak.com/press" },
    { url: "https://www.facebook.com/danzstak" },
    { url: "https://magazin.example.de/artikel" },
    { url: "https://rest.example/a" },
    { url: "https://github.com/danzstak/danzstak-web/issues/30" },
    { url: "https://www.github.com/someone/notes" },
    { url: "https://gist.github.com/someone/1" },
    { url: "https://raw.githubusercontent.com/danzstak/danzstak-web/main/README.md" },
    { url: "https://danzstak.github.io/" },
    { url: "not a link" }
  ], { seen, resting: host => host === "rest.example" });
  assert.deepEqual(pointers, [{ host: "far.example", url: "https://far.example/news/danzstak-launch" }]);
  // GitHub is never a mention source (owner 17 Dec: only broken code or intrusion from GitHub, and those come from the
  // sweep): its pages are never read, it never joins the mentioned sites, and the watch never reads it.
  for (const host of ["github.com", "gist.github.com", "danzstak.github.io", "raw.githubusercontent.com"]) assert.equal(W.skipReason(host), "github", host);
  assert.equal(W.skipReason("githubfan.example"), "", "only GitHub's own hosts");
  assert.deepEqual(W.mergeMentioned([{ host: "github.com", at: "2026-12-17T10:02:25Z" }], [{ host: "far.example", at: "2026-12-17T10:02:25Z" }]), [{ host: "far.example", at: "2026-12-17T10:02:25.000Z" }], "a stored GitHub row is dropped on the next merge");
  assert.equal(W.touchedSites({ mentioned: ["github.com", "far.example"] }).skipped.github, 1);

  // --- The "mentioned us" sites: one row a host with its first day, newest first, bare hosts only, capped.
  assert.deepEqual(W.mergeMentioned([{ host: "a.example", at: "2026-12-01T00:00:00Z" }], [{ host: "a.example", at: "2026-12-10T00:00:00Z" }, { host: "b.example", at: "2026-12-09T00:00:00Z", email: "x@b.example" }, { host: "x@c.example", at: "2026-12-09T00:00:00Z" }, { host: "youtube.com", at: "2026-12-09T00:00:00Z" }]),
    [{ host: "b.example", at: "2026-12-09T00:00:00.000Z" }, { host: "a.example", at: "2026-12-01T00:00:00.000Z" }]);
  assert.equal(W.mergeMentioned([], Array.from({ length: 600 }, (_, i) => ({ host: `s${i}.example`, at: "2026-12-09T00:00:00Z" }))).length, W.MENTIONED_KEPT);
  // And they join the touched list like any other touch.
  assert.ok(W.touchedSites({ mentioned: [{ host: "b.example", at: "2026-12-09T00:00:00Z" }] }).sites.get("b.example").kinds.includes("mentioned"));

  // --- The step. A fake search, page reader and store.
  const page = (url, body) => ({ ok: true, url, body });
  const pages = {
    "https://far.example/news/danzstak-launch": page("https://far.example/news/danzstak-launch", "<title>DanzStak opens its doors</title><p>DanzStak, the platform for artists, opens on 24 Dec.</p>"),
    "https://near.example/blog/post": page("https://near.example/blog/post", "<title>Gig guide</title><p>Nothing about us here.</p>"),
    "https://shut.example/p": { ok: false, reason: "refused", status: 403 },
    "https://shut.example/q": page("https://shut.example/q", "<p>DanzStak</p>"),
    "https://gone.example/p": page("https://elsewhere.example/p", "<p>DanzStak</p>")
  };
  const results = {
    '"DanzStak"': [{ url: "https://far.example/news/danzstak-launch", snippet: "DanzStak" }, { url: "https://near.example/blog/post", snippet: "DanzStak is great" }, { url: "https://shut.example/p" }, { url: "https://shut.example/q" }, { url: "https://gone.example/p" }],
    '"The Example Band"': [{ url: "https://far.example/news/danzstak-launch" }]
  };
  const makeStore = (over = {}) => {
    const kept = [], answered = [], saved = [];
    return {
      kept, answered, saved,
      webSearchedAt: async () => "",
      ownerNames: async () => ["The Example Band"],
      siteReads: async () => new Map(),
      keepMention: async row => { kept.push(row); return "new"; },
      siteAnswered: async (host, outcome) => { answered.push([host, outcome]); },
      saveWebMentions: async summary => { saved.push(summary); },
      ...over
    };
  };
  const makeSearch = () => { const asked = []; return { asked, search: async (query, count) => { asked.push([query, count]); return results[query] || []; } }; };
  const fetchLog = [];
  const fetchPage = async url => { fetchLog.push(url); return pages[url] || { ok: false, reason: "down" }; };

  // A live run: two searches, each page read on its own site, kept only when its own text names a term.
  const store = makeStore(), search = makeSearch();
  const taken = { brave: 0, fetches: 0 };
  const step = W.createWebMentionStep({ fetchPage, store, clock: () => NOW });
  const report = await step({ search, take: kind => { taken[kind] += 1; return true; }, dryRun: false });
  assert.deepEqual(search.asked, [['"DanzStak"', 20], ['"The Example Band"', 20]]);
  assert.equal(report.stopped, "DONE");
  assert.equal(report.searches, 2);
  assert.equal(taken.brave, 2, "every search comes out of the run's budget");
  assert.equal(taken.fetches, report.pages, "and every page read");
  assert.deepEqual(fetchLog, ["https://far.example/news/danzstak-launch", "https://near.example/blog/post", "https://shut.example/p", "https://gone.example/p"], "the same page once; a site that refused is not read again this run");
  assert.deepEqual(store.kept.map(row => row.page), ["https://far.example/news/danzstak-launch"], "a snippet never counts: only the page's own text; a page that ends on another site is dropped");
  assert.deepEqual(store.answered, [["shut.example", "refused"]], "a refusal rests the site; nothing is tried past it");
  assert.equal(report.blocked, 1);
  assert.equal(report.newMentions, 1);
  assert.equal(report.sites, 1);
  assert.equal(store.saved.length, 1);
  assert.equal(store.saved[0].at, new Date(NOW).toISOString());
  assert.deepEqual(store.saved[0].mentioned, [{ host: "far.example", at: new Date(NOW).toISOString() }], "the site joins the touched list");
  assert.ok(!JSON.stringify(report).includes("far.example"), "counts only: no host, page or query in the report");
  assert.ok(Object.keys(store.kept[0]).every(key => ["host", "path", "page", "title", "term", "foundAt", "pickup"].includes(key)), "a mention row: no quote from the page");

  // Not due: already searched today, so nothing is searched or read.
  const quiet = makeStore({ webSearchedAt: async () => new Date(Math.floor(NOW / DAY) * DAY).toISOString() }), quietSearch = makeSearch();
  assert.equal((await W.createWebMentionStep({ fetchPage, store: quiet, clock: () => NOW })({ search: quietSearch, dryRun: false })).stopped, "NOT_DUE");
  assert.equal(quietSearch.asked.length, 0);
  // No search key: nothing at all.
  assert.equal((await W.createWebMentionStep({ fetchPage, store: makeStore(), clock: () => NOW })({ search: null, dryRun: false })).stopped, "NO_SEARCH");
  // The budget says no: the step stops there and searches nothing more.
  const capped = makeStore(), cappedSearch = makeSearch();
  const capReport = await W.createWebMentionStep({ fetchPage, store: capped, clock: () => NOW })({ search: cappedSearch, take: kind => kind !== "brave", dryRun: false });
  assert.equal(capReport.stopped, "CAP");
  assert.equal(cappedSearch.asked.length, 0);
  // A dry run searches and reads, and keeps nothing, not even the day.
  const dry = makeStore();
  const dryReport = await W.createWebMentionStep({ fetchPage, store: dry, clock: () => NOW })({ search: makeSearch(), dryRun: true });
  assert.equal(dryReport.mentions, 1);
  assert.deepEqual([dry.kept.length, dry.answered.length, dry.saved.length], [0, 0, 0]);
  // A resting site isn't read.
  const rested = makeStore({ siteReads: async () => new Map([["far.example", { restUntil: new Date(NOW + DAY).toISOString() }]]) });
  fetchLog.length = 0;
  await W.createWebMentionStep({ fetchPage, store: rested, clock: () => NOW })({ search: makeSearch(), dryRun: false });
  assert.ok(!fetchLog.some(url => url.startsWith("https://far.example/")), "a site resting after a refusal waits out its rest");

  // --- The finder runs it from its own budget, once the budget is made, only with a search key and the switches on.
  const finderSrc = fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/sigmund-finder.mjs"), "utf8");
  assert.match(finderSrc, /if \(off\.has\("watch"\) \|\| off\.has\("web"\) \|\| off\.has\("web-search"\)\) webMentions = null;/);
  assert.match(finderSrc, /webMentions\(\{ search, take: kind => budget\.take\(kind\)/, "searches and pages come out of the run's budget");
  assert.ok(finderSrc.indexOf("webMentions({ search") > finderSrc.indexOf("const budget = createBudget("), "after the budget is made");
  const lambdaSrc = fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/sigmund-finder-lambda.mjs"), "utf8");
  assert.match(lambdaSrc, /const webMentions = watch && on\("web-search"\) \? createWebMentionStep\(\{ fetchPage: built\.watchPage/, "built only with the watch and web search on, with the watch's own reader");
  assert.equal(typeof F.createSigmundFinder, "function");

  console.log("test-sigmund-watch-web-mentions: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
