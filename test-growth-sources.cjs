"use strict";
// GROWTH part 3 (owner 2026-12-06): where people come from, counted. ?src=<tag> (letters, digits, dash, ≤24; unknown
// tags as "other", none as "direct") goes with Sign Up and the waitlist; the server adds 1 to that tag's count for the
// day (counts only, nothing tied to a person); the ops summary gives sign-ups and waitlist joins by source, 7 and 30 days.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const read = file => fs.readFileSync(file, "utf8");

(async () => {
  const O = await import("./infrastructure/auth-api/ops.mjs");
  // Tags.
  for (const tag of ["card", "shop", "press", "bsky", "masto", "flyer", "epk", "pitch", "invite", "share", "tiktok", "instagram", "xmas-card", "uk", "eu", "prlog"]) assert.equal(O.sourceTag(tag), tag);
  assert.equal(O.sourceTag("SHOP"), "shop", "case is ignored");
  assert.equal(O.sourceTag(" Shop "), "shop");
  assert.equal(O.sourceTag("newsletter"), "other", "an unknown tag counts as other");
  assert.equal(O.sourceTag("a".repeat(25)), "other", "too long");
  assert.equal(O.sourceTag("a b"), "other"); assert.equal(O.sourceTag("<x>"), "other"); assert.equal(O.sourceTag("shop_1"), "other");
  assert.equal(O.sourceTag(""), "direct"); assert.equal(O.sourceTag(undefined), "direct"); assert.equal(O.sourceTag(null), "direct");

  // Counting and the summary.
  let clock = Date.parse("2026-12-07T12:00:00Z");
  const days = new Map(), writes = [];
  const ops = O.createOps({
    authenticate: async () => ({ userId: "owner" }), ownerSubs: async () => ["owner"],
    corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]), sha256: text => crypto.createHash("sha256").update(text).digest("hex"), clock: () => clock,
    getDay: async id => days.get(id) ? { ...days.get(id), activeCount: 0 } : null,
    addToDay: async (id, counts) => { writes.push({ id, counts }); const day = days.get(id) || {}; for (const [k, v] of Object.entries(counts)) day[k] = (day[k] || 0) + v; days.set(id, day); },
    markActive: async () => {}, places: async () => ({ taken: 31, cap: 250 }), waitlist: async () => 4, epksPublished: async () => 9,
    lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null
  });
  clock -= 20 * 86400000; // 20 days ago: in the 30 days, not in the 7
  await ops.source("signup", "shop"); await ops.source("waitlist", "tiktok");
  clock += 20 * 86400000;
  await ops.source("signup", "shop"); await ops.source("signup", "Shop"); await ops.source("signup", "zine-x"); await ops.source("signup", "");
  await ops.source("waitlist", "card"); await ops.source("bogus", "shop");
  clock -= 40 * 86400000; await ops.source("signup", "press"); clock += 40 * 86400000; // older than 30 days
  assert.ok(writes.every(write => Object.keys(write.counts).length === 1 && /^src_(signup|waitlist)_[a-z0-9-]{1,24}$/.test(Object.keys(write.counts)[0]) && Object.values(write.counts)[0] === 1), "one count of 1 under a clean name, nothing else");
  assert.ok(!writes.some(write => /bogus/.test(Object.keys(write.counts)[0])), "only sign-up and waitlist are counted");
  const data = JSON.parse((await ops.handle({ headers: { origin: "https://danzstak.com" } }, "GET", "/ops/summary")).body);
  assert.deepEqual(data.sources.signup.week, { shop: 2, other: 1, direct: 1 });
  assert.deepEqual(data.sources.signup.month, { shop: 3, other: 1, direct: 1 }, "30 days, and nothing older");
  assert.deepEqual(data.sources.waitlist.week, { card: 1 });
  assert.deepEqual(data.sources.waitlist.month, { tiktok: 1, card: 1 });
  assert.equal(data.days.length, 14, "the 14-day counters are unchanged");
  assert.ok(!JSON.stringify(data.sources).includes("@"), "counts only");
  // A count that can't be written never fails the sign-up or the waitlist.
  const failing = O.createOps({ authenticate: async () => null, ownerSubs: async () => [], corsHeaders: () => ({}), allowedOrigins: new Set(), sha256: x => x, clock: () => clock, getDay: async () => null, addToDay: async () => { throw new Error("down"); }, markActive: async () => {}, log: () => {} });
  await failing.source("signup", "shop");

  // Wiring: the landing page keeps the tag for the visit and sends it; the server counts a new account and a new waitlist name once.
  const home = read("assets/home.js"), index = read("infrastructure/auth-api/index.mjs");
  assert.match(home, /params\.get\("src"\) \|\| params\.get\("from"\)/, "?src=, or ?from= on older links");
  assert.match(home, /sessionStorage\.setItem\("danzstak_src", tag\)/, "kept for the visit only");
  assert.ok(!/localStorage\.setItem\("danzstak_src"|document\.cookie/.test(home), "no cookie, nothing kept past the visit");
  assert.match(home, /window\.location\.assign\(withInvite\(withSource\(signupBtn\.dataset\.signupUrl\)\)\)/);
  assert.doesNotMatch(home, /homeFetch\("\/waitlist"|id="waitlist"/, "no waitlist on the landing page (owner 29 Dec 2026)");
  assert.match(index, /if \(mode === "signup"\) pendingItem\.source = \{ S: sourceTag\(source\) \};/);
  assert.match(index, /startLogin\("signup", acceptanceId, event\.queryStringParameters\?\.next, requestLanguage\(event\), passed \? passCode : "", event\.queryStringParameters\?\.src, event\.queryStringParameters\?\.ref\)/);
  // A friend who came with an invite code counts under "ref" (REFERRAL); every other new account keeps its own src tag.
  assert.match(index, /if \(seat\.existing === false\) \{ await ops\.bump\(\{ signups: 1 \}\); if \(brought === "attached"\) await ops\.source\("signup", REF_SOURCE\); else if \(pending\.source\?\.S\) await ops\.source\("signup", pending\.source\.S\); \}/, "only a new account counts");
  const join = index.slice(index.indexOf("async function joinWaitlist"), index.indexOf("async function joinWaitlist") + 2600);
  assert.ok(join.indexOf('await ops.source("waitlist", data.source)') > join.indexOf("The waitlist is full for now"), "counted only after the name is on the list");
  const ui = read("assets/ops.js");
  for (const words of ["Where people come from", "Da dove arrivano", "D'où viennent les gens", "De dónde viene la gente"]) assert.ok(ui.includes(words), words);
  console.log("Where people come from: tags cleaned, counts only, 7 and 30 days by source on the ops page, sent from the landing page.");
})().catch(error => { console.error(error); process.exit(1); });
