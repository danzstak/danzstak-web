// PRESS-PICKUP: who really published the press release (owner 12 Dec: "monitor the outlets and see who really publish").
const assert = require("assert");
const fs = require("fs");

(async () => {
  const { createPressPickup, feedItems, findHit, dueCheck, checkDays, searchUrl, NAME_TEST } = await import("./infrastructure/auth-api/press-pickup.mjs");
  const S = v => ({ S: v });
  const release = { id: "2026-12-24", releaseDate: "2026-12-24" };
  const sentAt = "2026-12-11T18:00:00Z";
  const send = (host, extra = {}) => ({ tourId: S(host), sentAt: S(sentAt), format: S("immediate"), ...extra });

  // Check days: immediate from the sent day, held from the release date; 14:00 UTC.
  assert.deepEqual(checkDays(send("a.com"), release.releaseDate), ["2026-12-14", "2026-12-18"]);
  assert.deepEqual(checkDays(send("a.com", { format: S("held") }), release.releaseDate), ["2026-12-27", "2026-12-31"]);
  assert.equal(dueCheck(send("a.com"), release.releaseDate, null, Date.parse("2026-12-14T13:59:00Z")), 0, "not before 14:00 on the +3 day");
  assert.equal(dueCheck(send("a.com"), release.releaseDate, null, Date.parse("2026-12-14T14:00:00Z")), 1);
  assert.equal(dueCheck(send("a.com"), release.releaseDate, { check1At: "x" }, Date.parse("2026-12-16T14:00:00Z")), 0, "first check done, second not yet");
  assert.equal(dueCheck(send("a.com"), release.releaseDate, { check1At: "x" }, Date.parse("2026-12-18T15:00:00Z")), 2);
  assert.equal(dueCheck(send("a.com"), release.releaseDate, { check2At: "x" }, Date.parse("2026-12-20T15:00:00Z")), 0);

  // The name test is on the item's own text.
  assert.ok(NAME_TEST.test("Danz Stak opens doors") && NAME_TEST.test("DANZSTAK") && !NAME_TEST.test("dance stack"));
  assert.equal(searchUrl("wordpress", "zine.it"), "https://zine.it/?s=DanzStak&feed=rss2");
  assert.equal(searchUrl("blogger", "b.com"), "https://b.com/feeds/posts/default?q=DanzStak&alt=rss");
  assert.equal(searchUrl("", "b.com"), "");

  const rss = (generator, items) => `<?xml version="1.0"?><rss><channel><generator>${generator}</generator>${items.map(i => `<item><title>${i.title}</title><link>${i.link}</link><pubDate>${i.date}</pubDate><description><![CDATA[<p>${i.body || ""}</p>]]></description></item>`).join("")}</channel></rss>`;
  const atom = `<feed><entry><title>Gig news</title><link rel="alternate" href="https://atom.org/p/1"/><updated>2026-12-13T10:00:00Z</updated><summary>DanzStak opens on Christmas Eve</summary></entry></feed>`;
  assert.equal(findHit(feedItems(atom).items, "atom.org", sentAt)?.link, "https://atom.org/p/1", "Atom entries are read");

  const pages = {
    // A WordPress outlet whose feed has no story, but whose site search finds one.
    "https://wp.it/feed": rss("https://wordpress.org/?v=6.7", [{ title: "Techno nights", link: "https://wp.it/techno", date: "Sat, 12 Dec 2026 09:00:00 GMT", body: "Club news" }]),
    "https://wp.it/?s=DanzStak&feed=rss2": rss("https://wordpress.org/?v=6.7", [{ title: "A new home for artists", link: "https://wp.it/danz", date: "Sun, 13 Dec 2026 09:00:00 GMT", body: "Danz Stak opens its doors" }]),
    // A WordPress outlet whose search ignores the term: it answers with the newest posts, none naming DanzStak.
    "https://ignores.com/feed": rss("WordPress", [{ title: "Album review", link: "https://ignores.com/r1", date: "Mon, 14 Dec 2026 09:00:00 GMT" }]),
    "https://ignores.com/?s=DanzStak&feed=rss2": rss("WordPress", [{ title: "Album review", link: "https://ignores.com/r1", date: "Mon, 14 Dec 2026 09:00:00 GMT" }, { title: "Festival lineup", link: "https://ignores.com/r2", date: "Mon, 14 Dec 2026 08:00:00 GMT" }]),
    // An item naming DanzStak from before the send is old news, and one on another site doesn't count.
    "https://old.net/feed": rss("", [{ title: "DanzStak beta", link: "https://old.net/beta", date: "Mon, 01 Dec 2026 09:00:00 GMT" }, { title: "DanzStak", link: "https://elsewhere.com/x", date: "Mon, 14 Dec 2026 09:00:00 GMT" }]),
    // A quiet outlet: nothing new since before the send.
    "https://quiet.org/rss.xml": rss("", [{ title: "Summer", link: "https://quiet.org/s", date: "Mon, 01 Sep 2026 09:00:00 GMT" }]),
  };
  const asked = [];
  const readFeed = async url => {
    asked.push(url);
    if (url.startsWith("https://blocked.fm/")) return { reason: "robots" };
    return pages[url] ? { xml: pages[url] } : { reason: "not-found" };
  };
  const writes = { published: {}, grades: {}, checked: [], outlets: {}, summary: null };
  const store = {
    sends: async () => ["wp.it", "ignores.com", "old.net", "quiet.org", "blocked.fm", "done.com"].map(h => send(h)),
    progress: async () => new Map(),
    publishedHosts: async () => new Set(["done.com"]),
    outlet: async () => null,
    saveOutlet: async (host, fields) => { writes.outlets[host] = fields; },
    writePublished: async (id, host, row) => { writes.published[host] = row; },
    setGrade: async (host, grade, why) => { writes.grades[host] = { grade, why }; },
    markChecked: async (id, host, check) => writes.checked.push(`${host}:${check}`),
    writeSummary: async (id, fields) => { writes.summary = fields; },
  };

  // First check (+3 day).
  let now = Date.parse("2026-12-14T15:00:00Z");
  const pickup = createPressPickup({ store, readFeed, releases: [release], clock: () => now });
  let result = await pickup.run({ deadline: now + 20000 });
  assert.deepEqual(Object.keys(writes.published), ["wp.it"], "only the outlet whose own item names DanzStak counts");
  assert.equal(writes.published["wp.it"].url, "https://wp.it/danz");
  assert.equal(writes.published["wp.it"].foundBy, "wordpress-search");
  assert.equal(writes.grades["wp.it"].grade, "publisher");
  assert.ok(!writes.published["ignores.com"], "a search that ignores the term never gives a hit");
  assert.ok(!writes.published["old.net"], "an item before the send, or on another site, is no hit");
  assert.ok(!asked.some(u => u.includes("done.com")), "an outlet already found published is not read again");
  assert.ok(!asked.some(u => u.startsWith("https://blocked.fm/") && !/\/(feed|rss\.xml|feed\.xml)$/.test(u)), "robots refusal: nothing else tried");
  assert.equal(Object.keys(writes.grades).length, 1, "no grade but publisher on the first check");
  assert.equal(result.checked, 5); assert.equal(result.found, 1); assert.equal(result.left, 0);
  assert.equal(writes.summary.pickupChecked, 5); assert.equal(writes.summary.published, 2);
  assert.ok(asked.every(u => !/@/.test(u)), "no address in any request");
  assert.ok(Object.values(writes.outlets).every(o => !JSON.stringify(o).includes("@")), "nothing but feed, platform and dates kept");
  assert.ok(asked.filter(u => u.startsWith("https://wp.it")).length <= 4);

  // Second check (+7 day): silent vs ignored.
  for (const k of Object.keys(writes.grades)) delete writes.grades[k];
  store.publishedHosts = async () => new Set(["done.com", "wp.it"]);
  now = Date.parse("2026-12-18T15:00:00Z");
  result = await pickup.run({ deadline: now + 20000 });
  assert.equal(writes.grades["ignores.com"].grade, "ignored", "posted other stories after the send");
  assert.equal(writes.grades["quiet.org"].grade, "silent", "no new posts: silent, not ignored");
  assert.equal(writes.grades["blocked.fm"].grade, "silent");
  assert.ok(!writes.grades["wp.it"]);

  // The deadline: an unfinished pass reports what's left.
  let tick = Date.parse("2026-12-18T15:00:00Z");
  const slow = createPressPickup({ store: { ...store, progress: async () => new Map(), publishedHosts: async () => new Set() }, readFeed, releases: [release], clock: () => (tick += 400) });
  result = await slow.run({ deadline: tick + 3000 });
  assert.ok(result.left > 0 && result.checked < 6, "the pass stops before the deadline and says how many are left");

  // Wiring: the hourly schedule runs the eraser first, then pickup; the bot names itself.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /await pressPickup\(\)\.run\(\{ deadline: start \+ 27000 \}\)/);
  assert.match(index, /agent: BOT_AGENT/);
  assert.ok(fs.existsSync("signal-bot.html"), "the bot's page explains what it reads");
  console.log("Press pickup: ok");
})().catch(error => { console.error(error); process.exit(1); });
