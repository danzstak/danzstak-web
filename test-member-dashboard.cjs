"use strict";
// Your dashboard (spec 60, MEMBER-DASH part a): the signed-in member's own counts only, summed from one record a day,
// compared with the days before only when those days were counted, never a scan, never who. Counted where things happen:
// your posts, reactions and comments others give your posts, views of your posts, and new followers.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const D = await import("./infrastructure/auth-api/member-dashboard.mjs");
  const ME = "11111111-2222-3333-4444-555555555555", OTHER = "99999999-2222-3333-4444-555555555555";
  const now = Date.parse("2026-12-12T15:00:00Z");
  const store = new Map(), since = new Map();
  const reads = [], layouts = new Map();
  const dash = D.createMemberDashboard({
    readLayout: async member => layouts.get(member) || null,
    writeLayout: async (member, layout) => { layouts.set(member, layout); },
    deleteLayout: async member => { layouts.delete(member); },
    async readDays(member, from) { reads.push([member, from]); const days = store.get(member) || new Map(); return { since: since.get(member) || "", days: [...days].filter(([day]) => day >= from).map(([day, counts]) => ({ day, counts })) }; },
    async addToDay(member, day, counts) { const days = store.get(member) || new Map(); const row = days.get(day) || {}; for (const [k, v] of Object.entries(counts)) row[k] = (row[k] || 0) + v; days.set(day, row); store.set(member, days); if (!since.has(member)) since.set(member, day); },
    followCounts: async member => member === ME ? { followers: 12, following: 7 } : null,
    signalCampaigns: async member => member === ME ? [{ id: "2026-12-24", title: "DanzStak launch", distributedOn: "2026-12-11", releaseDate: "2026-12-24", sent: 396, yes: 4, published: 0, bounced: 2, wire: { sent: 396 }, outletsSecret: "x@y.z", waves: [{ wave: 1, sent: 108, format: "held", firstCheck: "2026-12-27", secondCheck: "2026-12-31", firstSentAt: "2026-12-11T23:00:00Z" }], campaigns: [{ kind: "press", title: "Press", sent: 621, yes: 0, published: 0, bounced: 14, firstSentAt: "2026-12-12T15:00:00Z", secret: "x@y.z", waves: [{ wave: 2, sent: 288, format: "immediate", firstCheck: "2026-12-15", secondCheck: "2026-12-19", firstSentAt: "2026-12-12T15:00:00Z" }] }] }] : [],
    clock: () => now
  });

  // Counting: only known counters, whole numbers, never for a missing member.
  await dash.bump(ME, { posts: 1, photos: 2, bogus: 5, videos: 0 });
  await dash.bump(ME, { reactions: 1 });
  await dash.bump("", { posts: 1 });
  await dash.bump("not-a-member", { posts: 1 });
  assert.deepEqual(store.get(ME).get("2026-12-12"), { posts: 1, photos: 2, reactions: 1 });
  assert.equal(store.size, 1, "nothing is counted for a missing member");

  // Counting began 1 Oct; a day 40 days back and one 5 days back: the 30-day view compares with the 30 days before.
  since.set(ME, "2026-10-01");
  store.get(ME).set("2026-11-02", { posts: 2, reactions: 4 });
  store.get(ME).set("2026-12-07", { posts: 1, comments: 3 });
  let [status, data] = await dash.handle({ method: "GET", path: "/me/dashboard", member: ME, query: { days: "30" } });
  assert.equal(status, 200);
  assert.equal(data.days, 30);
  assert.equal(data.presence.posts.value, 2);
  assert.equal(data.presence.posts.prev, 2, "the 30 days before, counted since 2 Nov");
  assert.equal(data.presence.reactions.value, 1);
  assert.equal(data.presence.comments.value, 3);
  assert.deepEqual(data.totals, { followers: 12, following: 7 });
  assert.deepEqual(data.notCounted, ["profileViews", "linkTaps"], "what isn't kept says so");
  assert.equal(data.countingSince, "2026-10-01");
  assert.equal(reads.length, 1, "one read for the period, the one before and when counting began");
  assert.deepEqual(reads[0], [ME, "2026-10-14"]);

  // Counting began after the 90 days before started → prev null, never 0.
  since.set(ME, "2026-11-01");
  [, data] = await dash.handle({ method: "GET", path: "/me/dashboard", member: ME, query: { days: "90" } });
  assert.equal(data.presence.posts.value, 4);
  assert.equal(data.presence.posts.prev, null, "a period before counting began is unknown, not 0");
  // An odd period falls back to 30.
  [, data] = await dash.handle({ method: "GET", path: "/me/dashboard", member: ME, query: { days: "365" } });
  assert.equal(data.days, 30);

  // Only your own: signed out 401, only GET; the member is always the signed-in one (no ?member).
  assert.equal((await dash.handle({ method: "GET", path: "/me/dashboard", member: "", query: {} }))[0], 401);
  assert.equal((await dash.handle({ method: "DELETE", path: "/me/dashboard", member: ME, query: {} }))[0], 405);
  assert.equal((await dash.handle({ method: "POST", path: "/me/campaigns", member: ME, query: {} }))[0], 405);

  // Your Control Panel layout (CP part f): the member's own, saved on the account. Unknown names are dropped, "manage"
  // can move but never be hidden, a pinned panel must be shown, reset goes back to the suggested order.
  assert.equal((await dash.handle({ method: "GET", path: "/me/dashboard", member: ME, query: {} }))[1].layout, null, "no layout until the member arranges one");
  assert.equal((await dash.handle({ method: "POST", path: "/me/dashboard", member: "", query: {}, body: { layout: {} } }))[0], 401);
  assert.equal((await dash.handle({ method: "POST", path: "/me/dashboard", member: ME, query: {}, body: {} }))[0], 400);
  assert.equal((await dash.handle({ method: "POST", path: "/me/dashboard", member: ME, query: {}, body: { layout: [] } }))[0], 400);
  let saved;
  [status, saved] = await dash.handle({ method: "POST", path: "/me/dashboard", member: ME, query: {}, body: { layout: { order: ["campaigns", "bogus", "campaigns", "presence"], hidden: ["manage", "presence", "limits"], pinned: ["campaigns", "presence", "x"], seen: ["presence", "evil"] } } });
  assert.equal(status, 200);
  assert.deepEqual(saved.layout, { order: ["campaigns", "manage"], hidden: ["presence"], pinned: ["campaigns"], seen: ["presence", "campaigns", "manage"] });
  assert.deepEqual(D.cleanLayout(layouts.get(ME)), saved.layout, "kept as cleaned");
  assert.ok(layouts.get(ME).updatedAt, "dated");
  assert.deepEqual((await dash.handle({ method: "GET", path: "/me/dashboard", member: ME, query: {} }))[1].layout, saved.layout, "comes back with the numbers, on every device");
  assert.equal((await dash.handle({ method: "GET", path: "/me/dashboard", member: OTHER, query: {} }))[1].layout, null, "never anyone else's");
  [, saved] = await dash.handle({ method: "POST", path: "/me/dashboard", member: ME, query: {}, body: { reset: true } });
  assert.equal(saved.layout, null);
  assert.equal(layouts.has(ME), false, "reset clears the saved layout");
  assert.ok(!Object.keys(D.cleanLayout({ order: ["presence"], limit: 9999, dailyCap: 5 })).some(key => /limit|cap/i.test(key)), "a layout carries no limit");
  // Your Signal stories, EPKs and newsletters are known panels (owner 12 Dec: "should have th published epk as well").
  assert.deepEqual(D.cleanLayout({ order: ["news", "epks", "stories", "made-up"], hidden: ["stories"], pinned: ["epks"], seen: ["news", "epks", "stories"] }), { order: ["news", "epks", "manage"], hidden: ["stories"], pinned: ["epks"], seen: ["news", "epks", "stories", "manage"] }, "the three new panels are kept, an unknown one dropped");
  // The layout record sorts after "since", so the days Query (BETWEEN a day AND "since") never reads it.
  assert.ok(D.CP_KEY > D.SINCE_KEY);
  reads.length = 0;
  [, data] = await dash.handle({ method: "GET", path: "/me/dashboard", member: ME, query: { member: OTHER } });
  assert.deepEqual(reads.map(read => read[0]), [ME], "a ?member asks for nothing but your own");
  assert.equal(await dash.handle({ method: "GET", path: "/me/other", member: ME, query: {} }), null);
  // Never who: no names, emails or ids of other people in an answer.
  const body = JSON.stringify(data);
  assert.ok(!/@|memberId|email|name/i.test(body.replace(/"notCounted"|"countingSince"/g, "")), "counts only, never who");

  // Your campaigns: your own Signal sends, counts and check dates only (never the outlets or the wire's extra fields).
  let campaigns;
  [status, campaigns] = await dash.handle({ method: "GET", path: "/me/campaigns", member: ME, query: {} });
  assert.equal(status, 200);
  assert.deepEqual(campaigns.signal, [{ id: "2026-12-24", title: "DanzStak launch", distributedOn: "2026-12-11", releaseDate: "2026-12-24", sent: 396, yes: 4, published: 0, bounced: 2, waves: [{ wave: 1, sent: 108, format: "held", firstCheck: "2026-12-27", secondCheck: "2026-12-31" }], campaigns: [{ kind: "press", title: "Press", sent: 621, yes: 0, published: 0, bounced: 14, firstSentAt: "2026-12-12T15:00:00Z", waves: [{ wave: 2, sent: 288, format: "immediate", firstCheck: "2026-12-15", secondCheck: "2026-12-19" }] }] }], "the press release campaign comes through with counts and dates only");
  assert.deepEqual((await dash.handle({ method: "GET", path: "/me/campaigns", member: OTHER, query: {} }))[1], { signal: [] }, "someone without sends gets none, never anyone else's");
  assert.equal((await dash.handle({ method: "GET", path: "/me/campaigns", member: "", query: {} }))[0], 401);
  assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /signalCampaigns: async member => \(await ops\.isOwner\(member\)\) \? \(await pressResults\.list\(\)\)\.releases : \[\]/, "DanzStak's own releases belong to the owner group only");
  assert.ok(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8").includes('"GET /me/campaigns"'));

  // Empty member: zeros, countingSince empty.
  [, data] = await dash.handle({ method: "GET", path: "/me/dashboard", member: OTHER, query: {} });
  assert.equal(data.presence.posts.value, 0);
  assert.equal(data.countingSince, "");
  assert.deepEqual(data.totals, { followers: null, following: null });

  // Wiring: counted where things happen, read with one Query, never a scan; route, smoke check, eraser.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /memberDash\.bump\(userId, \{ posts: 1, photos:/, "your posts");
  assert.match(index, /if \(!previous\.Attributes && access\.post\.userId\?\.S !== userId\) await memberDash\.bump\(access\.post\.userId\?\.S, \{ reactions: 1 \}\)/, "a new reaction from someone else, once");
  assert.match(index, /access\.post\.userId\?\.S !== userId\) await memberDash\.bump\(access\.post\.userId\?\.S, \{ comments: 1 \}\)/, "a comment from someone else");
  assert.match(index, /if \(recorded\) await memberDash\.bump\(access\.post\.userId\?\.S, \{ postViews: 1 \}\)/, "a counted view of your post");
  assert.match(index, /onFollowed: memberId => memberDash\.bump\(memberId, \{ followers: 1 \}\)/, "a new follower");
  const wiring = index.slice(index.indexOf("const memberDash = createMemberDashboard"), index.indexOf("const ops = createOps"));
  assert.ok(!/ScanCommand|scanAll/.test(wiring), "never a scan");
  assert.match(wiring, /tourId BETWEEN :a AND :b/);
  const follows = fs.readFileSync("infrastructure/auth-api/follows.mjs", "utf8");
  assert.match(follows, /await onFollowed\(memberId\)\.catch/, "only a new follow counts (inside the not-yet-following branch)");
  assert.ok(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8").includes('"GET /me/dashboard"'));
  assert.ok(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8").includes('"POST /me/dashboard"'), "saving the layout is a route");
  assert.match(wiring, /tourId: \{ S: CP_KEY \}/, "layout in the member's own partition");
  assert.ok(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8").includes('["Your dashboard", "/me/dashboard"]'));
  assert.ok(fs.readFileSync("infrastructure/auth-api/account-eraser.mjs", "utf8").includes("`medash#${m.userId}`"), "Delete my account erases the counts");
  // The page and its words.
  const page = fs.readFileSync("assets/dashboard.js", "utf8");
  for (const code of ["it", "fr", "es"]) assert.match(page, new RegExp(`${code}: \\{[^\\n]*"Control Panel"`), `${code} words`);
  assert.ok(fs.readFileSync("service-worker.js", "utf8").includes('"/dashboard.html"'));
  assert.ok(fs.readFileSync("feed.html", "utf8").includes('href="dashboard.html" id="menuDashboardLink"'), "Menu → Control Panel");
  console.log("Your dashboard: own counts only, one read, previous days compared only when counted, counted where things happen, never a scan, never who.");
})().catch(error => { console.error(error); process.exit(1); });
