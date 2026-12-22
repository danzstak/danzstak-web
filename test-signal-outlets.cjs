"use strict";
// The Signal part 1 (spec 53): outlet records on the owner's desk. The server reads only the outlet's own site (home page
// plus one submit or contact page), keeps robots.txt, never reads a private address or another site, and works out how
// the outlet takes news. Owner only; nothing here emails anyone.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const S = await import("./infrastructure/auth-api/signal-outlets.mjs");
  const O = await import("./infrastructure/auth-api/ops.mjs");

  // Fixture sites, served by a fake fetch. Every host resolves to a public address except "private.example".
  const sites = {
    "https://noisemag.example/": { html: `<html><head><meta property="og:site_name" content="Noise Mag"><title>Noise Mag | Underground news</title></head><body><a href="/contact">Contact us</a> <a href="mailto:jobs@noisemag.example">Work with us</a></body></html>` },
    "https://noisemag.example/contact": { html: `<p>Send music to <a href="mailto:music@noisemag.example">music@noisemag.example</a>. Privacy: privacy@noisemag.example. Ads: ads@noisemag.example</p>` },
    "https://formonly.example/": { html: `<title>Form Only Blog</title><a href="https://formonly.example/submit">Submit your music</a>` },
    "https://formonly.example/submit": { html: `<form action="/send"><input type="email" name="email"><textarea name="pitch"></textarea></form>` },
    "https://paidonly.example/": { html: `<title>Paid Only</title><p>We take submissions through <a href="https://www.submithub.com/blog/paidonly">SubmitHub</a>. General: info@paidonly.example</p>` },
    "https://moved.example/": { redirect: "https://elsewhere.example/" },
    "https://elsewhere.example/": { html: `<title>Elsewhere</title> editor@elsewhere.example` },
    "https://blocked.example/robots.txt": { text: "User-agent: *\nDisallow: /" },
    "https://blocked.example/": { html: `<title>Blocked</title> music@blocked.example` },
    "https://atsign.example/": { html: `<title>At Sign Zine</title><p>Tips: news [at] atsign.example</p>` }
  };
  const fetched = [];
  const fetcher = async url => {
    fetched.push(url);
    const site = sites[url];
    if (!site) return { ok: false, status: 404, headers: new Map(), text: async () => "" };
    if (site.redirect) return { ok: false, status: 302, headers: new Map([["location", site.redirect]]) };
    if (site.text !== undefined) return { ok: true, status: 200, headers: new Map([["content-type", "text/plain"]]), text: async () => site.text };
    return { ok: true, status: 200, headers: new Map([["content-type", "text/html"]]), text: async () => site.html };
  };
  const resolver = async host => host === "private.example" ? [{ address: "10.0.0.7", family: 4 }] : [{ address: "93.184.216.34", family: 4 }];
  const read = S.createOutletReader({ fetcher, resolver });

  let found = await read("noisemag.example");
  assert.equal(found.readable, true);
  assert.equal(found.name, "Noise Mag", "the site's own name");
  assert.equal(found.contactEmail, "music@noisemag.example", "music@ from /contact, never jobs@, privacy@ or ads@");
  assert.equal(found.channel, "email");
  assert.equal(found.sourceUrl, "https://noisemag.example/contact");

  found = await read("https://formonly.example");
  assert.deepEqual([found.channel, found.contactEmail, found.submissionUrl], ["form_only", "", "https://formonly.example/submit"], "a form and no address: form only");

  found = await read("paidonly.example");
  assert.equal(found.channel, "paid_platform", "a SubmitHub link over a general info@");
  assert.equal(found.submissionUrl, "https://www.submithub.com/blog/paidonly");

  found = await read("atsign.example");
  assert.deepEqual([found.contactEmail, found.channel], ["news@atsign.example", "email"], "an address written as [at]");

  fetched.length = 0;
  found = await read("private.example");
  assert.equal(found.readable, false);
  assert.equal(fetched.length, 0, "a private address is never fetched");

  found = await read("moved.example");
  assert.deepEqual([found.readable, found.reason], [false, "other_site"], "a redirect to another site is not read");
  assert.ok(!fetched.includes("https://elsewhere.example/robots.txt"));

  fetched.length = 0;
  found = await read("blocked.example");
  assert.deepEqual([found.readable, found.reason], [false, "robots"]);
  assert.ok(!fetched.includes("https://blocked.example/"), "robots.txt keeps the page closed");

  assert.equal((await read("not a site")).readable, false);

  // A headline is never the submit or contact page (lrt.lt, 17 Dec: a story's slug held "contacts" and was saved as the
  // submission link). A story link counts only when its own short words name the page; a short page name still counts.
  const stories = `<a href="/en/news-in-english/19/3147125/lithuania-must-maintain-diplomatic-contacts-with-belarus-foreign-minister-says">Lithuania must maintain diplomatic contacts with Belarus, foreign minister says</a>`
    + `<a href="/2026/12/17/tips-for-sending-music-to-blogs">Five tips for sending music to blogs this winter</a>`;
  assert.deepEqual(S.outletLinks(stories, "https://news.example/"), { submit: "", contact: "", paid: "" }, "a story is not the desk");
  assert.equal(S.outletLinks(stories + `<a href="/en/contacts">Contacts</a>`, "https://news.example/").contact, "https://news.example/en/contacts");
  assert.equal(S.outletLinks(`<a href="/info/2026/12/17/page">Contact</a>`, "https://news.example/").contact, "https://news.example/info/2026/12/17/page", "a story-shaped link whose own words name the page still counts");
  assert.equal(S.outletLinks(`<a href="/submit-your-music">Submit</a>`, "https://news.example/").submit, "https://news.example/submit-your-music");

  // The links never leave the site: a contact page on another host is not followed.
  assert.equal(S.outletLinks(`<a href="https://other.example/contact">Contact</a>`, "https://mine.example/").contact, "");

  // What the owner may save.
  const clean = S.cleanOutlet({ website: "https://www.NoiseMag.example/news", name: " Noise   Mag ", outletKind: "blog", contactEmail: "Music@NoiseMag.example", channel: "email", genres: "Techno, punk, techno", regions: ["Bay Area"], languages: "en, it, english", submissionUrl: "http://insecure.example" });
  assert.deepEqual([clean.venueKey, clean.website, clean.name, clean.outletKind, clean.contactEmail, clean.submissionUrl], ["outlet:noisemag.example", "https://noisemag.example/", "Noise Mag", "blog", "music@noisemag.example", ""]);
  assert.deepEqual(clean.genres, ["techno", "punk"]);
  assert.deepEqual(clean.languages, ["en", "it"]);
  assert.equal(S.cleanOutlet({ website: "https://x.example/", contactEmail: "jobs@x.example" }).contactEmail, "", "never a jobs address");
  assert.equal(S.cleanOutlet({ website: "" }), null);
  assert.equal(S.cleanOutlet({ website: "https://x.example", outletKind: "tabloid" }).outletKind, "magazine");

  const upsert = S.outletUpsert("Dir", clean, "2026-12-09T10:00:00.000Z", "owner-id");
  assert.match(upsert.UpdateExpression, /outletStatus = if_not_exists\(outletStatus, :candidate\)/, "a new outlet is a candidate; a saved one keeps its status");
  assert.equal(upsert.ReturnValues, "UPDATED_OLD");
  assert.match(upsert.ConditionExpression, /#kind = :kind/, "never overwrites a club or shop on the same key");
  const view = S.outletView({ venueKey: { S: "outlet:noisemag.example" }, name: { S: "Noise Mag" }, genres: { S: "techno · punk" }, checkedAt: { S: "2026-09-01T00:00:00.000Z" } }, Date.parse("2026-12-09"));
  assert.deepEqual([view.status, view.genres, view.recheckDue], ["candidate", ["techno", "punk"], true], "a site read over 60 days ago is due a re-check");
  assert.match(S.outletUnreadable("Dir", "outlet:x", "t").ConditionExpression, /outletStatus IN \(:candidate, :paused, :closed\)/, "a joined outlet is never marked closed by a re-check");

  // The route: owner only, and a read saves nothing.
  const origin = "https://danzstak.com", owner = "11111111-1111-4111-8111-111111111111", member = "22222222-2222-4222-8222-222222222222";
  const saved = [], unreadable = [];
  let reads = 0;
  const ops = O.createOps({
    authenticate: async event => event.who ? { userId: event.who, authenticatedAt: Math.floor(Date.now() / 1000) - 60 } : null, ownerSubs: async () => [owner],
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), sha256: x => x,
    getDay: async () => null, addToDay: async () => {}, markActive: async () => {}, places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    readOutlet: async website => { reads += 1; return website.includes("gone") ? { readable: false, reason: "unreachable" } : { readable: true, name: "Noise Mag", contactEmail: "music@noisemag.example", channel: "email", submissionUrl: "", sourceUrl: "https://noisemag.example/contact" }; },
    listOutlets: async () => [{ key: "outlet:b.example", firstSeenAt: "2026-12-01" }, { key: "outlet:a.example", firstSeenAt: "2026-12-08" }],
    saveOutlet: async (outlet, by) => { saved.push({ outlet, by }); return { key: outlet.venueKey, name: outlet.name, kind: outlet.outletKind, channel: outlet.channel }; },
    outletUnreadable: async key => { unreadable.push(key); }
  });
  const call = (method, who, body) => ops.handle({ who, headers: { origin }, body: body === undefined ? undefined : JSON.stringify(body), queryStringParameters: {} }, method, "/ops/outlets");
  const json = response => JSON.parse(response.body);
  for (const method of ["GET", "POST"]) {
    assert.equal((await call(method, null, { action: "read", website: "noisemag.example" })).statusCode, 401);
    assert.equal((await call(method, member, { action: "read", website: "noisemag.example" })).statusCode, 403, "a member gets 403");
  }
  assert.equal(reads + saved.length, 0, "nothing read or saved for a non-owner");
  assert.equal((await call("DELETE", owner)).statusCode, 405);
  const list = json(await call("GET", owner));
  assert.deepEqual(list.outlets.map(row => row.key), ["outlet:a.example", "outlet:b.example"], "newest first");
  assert.deepEqual(list.kinds, [...S.OUTLET_KINDS]);
  assert.equal(json(await call("POST", owner, { action: "read", website: "noisemag.example" })).found.contactEmail, "music@noisemag.example");
  assert.equal(saved.length, 0, "a read saves nothing");
  assert.equal((await call("POST", owner, { action: "read", website: "" })).statusCode, 400);
  assert.equal((await call("POST", owner, { action: "invite", website: "noisemag.example" })).statusCode, 400, "no invite action in part 1");
  const save = json(await call("POST", owner, { action: "save", outlet: { website: "noisemag.example", name: "Noise Mag", outletKind: "blog", channel: "email", contactEmail: "music@noisemag.example", genres: "techno" } }));
  assert.equal(save.outlet.key, "outlet:noisemag.example");
  assert.equal(saved[0].by, owner);
  await call("POST", owner, { action: "recheck", outlet: { website: "gone.example", outletKind: "radio_station" } });
  assert.deepEqual(unreadable, ["outlet:gone.example"], "a site that can't be read is marked for a look");
  const recheck = json(await call("POST", owner, { action: "recheck", outlet: { website: "noisemag.example", outletKind: "regional", genres: "punk" } }));
  assert.equal(saved.at(-1).outlet.outletKind, "regional", "a re-check keeps the owner's kind and genres");
  assert.equal(saved.at(-1).outlet.contactEmail, "music@noisemag.example", "and takes the site's address");
  assert.equal(recheck.found.readable, true);


  // Part 1c: names pasted by the owner. Only what the outlet's own site says is kept; the pasted name never is.
  const now = Date.parse("2026-12-09T12:00:00Z");
  const SITES = {
    "https://rivettomag.example/": { readable: true, website: "https://rivettomag.example/", name: "RIVETTO — Techno Magazine", channel: "email", contactEmail: "music@rivettomag.example", submissionUrl: "", sourceUrl: "https://rivettomag.example/contatti", activeAt: Date.parse("2026-11-28"), music: true, refuses: false, words: "rivetto techno reviews and news" },
    "https://closedzine.example/": { readable: true, website: "https://closedzine.example/", name: "Closed Zine", channel: "email", contactEmail: "info@closedzine.example", activeAt: Date.parse("2026-12-01"), music: true, refuses: true, words: "" },
    "https://sleepyblog.example/": { readable: true, website: "https://sleepyblog.example/", name: "Sleepy Blog", channel: "email", contactEmail: "music@sleepyblog.example", activeAt: Date.parse("2025-01-10"), music: true, refuses: false, words: "" },
    "https://cookingnews.example/": { readable: true, website: "https://cookingnews.example/", name: "Cooking News", channel: "email", contactEmail: "tips@cookingnews.example", activeAt: Date.parse("2026-12-01"), music: false, refuses: false, words: "" }
  };
  const searches = { "rivetto": [{ url: "https://www.instagram.com/rivetto", title: "Rivetto" }, { url: "https://rivettomag.example/", title: "Rivetto | Techno" }], "closed zine": [{ url: "https://closedzine.example/", title: "Closed Zine" }], "sleepy blog": [{ url: "https://sleepyblog.example/", title: "Sleepy Blog" }], "cooking news": [{ url: "https://cookingnews.example/", title: "Cooking News" }], "nowhere fm": [{ url: "https://en.wikipedia.org/wiki/Nowhere_FM", title: "Nowhere FM" }] };
  const search = async query => searches[Object.keys(searches).find(key => query.toLowerCase().includes(`"${key}`)) || ""] || [];
  const readSite = async url => SITES[url] || { readable: false, reason: "unreachable" };
  const check = name => S.checkOutletName(name, { genre: "techno", kind: "magazine" }, { search, read: readSite, now });
  let checked = await check("Rivetto");
  assert.equal(checked.status, "kept", "an active music site that takes news is kept");
  assert.deepEqual([checked.outlet.name, checked.outlet.website, checked.outlet.contactEmail, checked.outlet.genres], ["RIVETTO — Techno Magazine", "https://rivettomag.example/", "music@rivettomag.example", ["techno"]], "the site's own name, never a social profile");
  assert.ok(!Object.values(checked.outlet).some(value => value === "Rivetto"), "no stored field is the pasted text");
  assert.equal((await check("Closed Zine")).status, "no_submissions", "\"no unsolicited submissions\" is skipped");
  assert.equal((await check("Sleepy Blog")).status, "inactive", "nothing posted in 6 months");
  // Every outlet is kept, music or not (owner 18 Dec: "keep all outlets the signal is not just a music news outlet but a
  // new outlet"; 17 Dec, of news: "they are news it can be any type of news"); the other tests still hold.
  const cooking = await check("Cooking News");
  assert.deepEqual([cooking.status, cooking.outlet.outletKind], ["kept", "magazine"], "an outlet with no music on its site is kept");
  const news = await S.checkOutletName("Cooking News", { genre: "", kind: "news" }, { search, read: readSite, now });
  assert.deepEqual([news.status, news.outlet.outletKind, news.outlet.genres], ["kept", "news", []], "a news outlet of any beat is kept");
  assert.equal((await S.checkOutletName("Closed Zine", { kind: "news" }, { search, read: readSite, now })).status, "no_submissions", "news still has to take submissions");
  assert.equal((await S.checkOutletName("Sleepy Blog", { kind: "news" }, { search, read: readSite, now })).status, "inactive", "and still be active");
  assert.equal((await check("Nowhere FM")).status, "not_found", "an encyclopaedia page is never the outlet's site");
  assert.equal((await check("Unknown Thing")).status, "not_found");
  assert.equal((await S.checkOutletName("Rivetto", { genre: "jazz", kind: "blog" }, { search, read: readSite, now })).outlet.genres.length, 0, "a genre the site never names isn't kept");
  assert.equal(S.newestDate(`<time datetime="2026-11-30">x</time> Posted 3 dicembre 2026`, now), Date.UTC(2026, 11, 3));
  assert.equal(S.siteSignals([`<p>Sorry, we do not accept unsolicited submissions.</p>`]).refuses, true);

  // The route: owner only; 20 pastes a day; 1,000 names a day; nothing logged.
  const quota = { pastes: 0, names: 0 }, logged = [];
  const desk = O.createOps({
    authenticate: async event => event.who ? { userId: event.who, authenticatedAt: Math.floor(Date.now() / 1000) - 60 } : null, ownerSubs: async () => [owner],
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), sha256: x => x, clock: () => now, log: (...line) => logged.push(JSON.stringify(line)),
    getDay: async () => null, addToDay: async () => {}, markActive: async () => {}, places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    readOutlet: readSite, searchWeb: search,
    saveOutlet: async (outlet, by, source) => { saved.push({ outlet, by, source }); return { key: outlet.venueKey, name: outlet.name }; },
    outletQuota: async (field, add, max) => { if (quota[field] + add > max) return { ok: false }; quota[field] += add; return { ok: true, used: quota[field] }; }
  });
  const post = (who, body) => desk.handle({ who, headers: { origin }, body: JSON.stringify(body), queryStringParameters: {} }, "POST", "/ops/outlets");
  assert.equal((await post(member, { action: "paste", genre: "techno", kind: "magazine", count: 3 })).statusCode, 403);
  assert.equal((await post(member, { action: "names", genre: "techno", kind: "magazine", names: ["Rivetto"] })).statusCode, 403);
  assert.equal((await post(owner, { action: "paste", genre: "techno", kind: "podcast", count: 3 })).statusCode, 400, "the four kinds only");
  assert.equal((await post(owner, { action: "paste", genre: "techno", kind: "magazine", count: 501 })).statusCode, 400, "500 names at most");
  assert.equal((await post(owner, { action: "paste", genre: "", kind: "news", count: 5 })).statusCode, 200, "a genre is optional; news is a kind");
  assert.equal((await post(owner, { action: "paste", genre: "x", kind: "news", count: 5 })).statusCode, 400, "a one-letter genre is a typo");
  for (let paste = 2; paste <= 20; paste += 1) assert.equal((await post(owner, { action: "paste", genre: "techno", kind: "magazine", count: 5 })).statusCode, 200);
  assert.equal((await post(owner, { action: "paste", genre: "techno", kind: "magazine", count: 5 })).statusCode, 429, "a 21st paste in a day is refused");
  const before = saved.length;
  const names = json(await post(owner, { action: "names", genre: "techno", kind: "magazine", names: ["Rivetto", "Closed Zine", "Nowhere FM", "x", "a", "b", "c", "d", "e", "f", "g", "h"] }));
  assert.equal(names.results.length, 10, "10 names a call");
  assert.deepEqual(names.results.slice(0, 3).map(result => result.status), ["kept", "no_submissions", "not_found"]);
  assert.equal(saved.length - before, 1);
  assert.equal(saved.at(-1).source, "Sigmund, outlet's website");
  quota.names = 995;
  assert.equal((await post(owner, { action: "names", genre: "techno", kind: "magazine", names: Array(10).fill("Rivetto") })).statusCode, 429, "1,000 names a day; the rest wait");
  assert.ok(!logged.some(line => /Rivetto|Closed Zine|Nowhere/.test(line)), "no pasted name reaches a log line");
  const opsSource = fs.readFileSync("infrastructure/auth-api/ops.mjs", "utf8");
  assert.ok(!/log\([^)]*(names|input)\b/.test(opsSource), "the request body is never logged");

  // Deploy list and smoke check carry the route; the directory's other readers never treat an outlet as a club.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), smoke = fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(deploy.includes('"GET /ops/outlets", "POST /ops/outlets"'));
  assert.ok(smoke.includes('["Signal outlets", "/ops/outlets"]'));
  assert.match(index, /saveOutlet[\s\S]{0,300}assetChange\("outlet", 1\)/, "a new outlet raises the News outlets total");
  const sigmund = fs.readFileSync("infrastructure/auth-api/sigmund-data.mjs", "utf8");
  assert.match(sigmund, /\(record\.kind \|\| "club"\) !== wanted/, "Sigmund's club cards skip outlets");
  console.log("Signal outlets: own site only, robots kept, channel worked out, owner only.");
})().catch(error => { console.error(error); process.exit(1); });
