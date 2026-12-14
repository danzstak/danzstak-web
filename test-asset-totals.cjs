"use strict";
// Our assets (spec 49 Part 6; owner 2026-12-09: "the dbase is the knowledge of the business", "finders need to save all
// they find"): running totals per kind, a 14-day line, amber after 7 flat days, the club splits from one count, the
// owner-only list, and every finder saving what it shows with its kind. No scan when the summary loads.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const A = await import("./infrastructure/auth-api/asset-totals.mjs");
  const C = await import("./infrastructure/auth-api/club-directory.mjs");
  const O = await import("./infrastructure/auth-api/ops.mjs");

  // Kinds: a finder names its kind; clubs and promoters keep theirs; anything unknown is a club, never a new kind.
  assert.equal(A.kindOfPlace({ kind: "promoter" }, ""), "promoter");
  assert.equal(A.kindOfPlace({}, "record_shop"), "record_shop");
  assert.equal(A.kindOfPlace({ kind: "promoter" }, "lodging"), "lodging");
  assert.equal(A.kindOfPlace({ kind: "venue" }, "bogus"), "club");
  const place = { venueKey: "osm-node-1", name: "Amoeba Music", position: [-122.45, 37.77], locality: "San Francisco", address: "1855 Haight St", website: "https://www.amoeba.com" };
  for (const kind of ["record_shop", "radio", "outlet", "promoter"]) assert.equal(C.clubFromPlace({ ...place, kind }).kind, kind, `the directory keeps ${kind}`);
  // Lodging is not an asset (owner 2026-12-12: "we got apps for that"): no kind, never saved, never counted.
  assert.ok(!A.ASSET_KINDS.includes("lodging"), "no lodging kind");
  for (const kind of ["lodging", "room"]) assert.equal(C.clubFromPlace({ ...place, kind }), null, `the directory never keeps ${kind}`);
  assert.equal(A.assetKind("lodging"), "", "lodging is not a listable kind");
  assert.equal(C.clubFromPlace({ ...place, kind: "anything" }).kind, "club");
  const upsert = C.clubUpsert("T", C.clubFromPlace({ ...place, kind: "record_shop" }), "2026-12-09T20:00:00.000Z");
  assert.equal(upsert.ReturnValues, "UPDATED_OLD", "the save says whether the place was new (then its total goes up)");
  assert.match(upsert.UpdateExpression, /#kind = if_not_exists\(#kind, :kind\)/, "a place keeps the kind it was first saved as");
  assert.equal(upsert.ExpressionAttributeValues[":kind"].S, "record_shop");

  // The one count: kinds, rejected rows left out, clubs split (pay-to-play kept apart), meta rows ignored.
  const row = (key, fields) => ({ venueKey: { S: key }, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "number" ? { N: String(v) } : { S: v }])) });
  const counted = A.countDirectory([
    row("a", { kind: "club", tier: "verified", email: "booking@a.test" }), row("b", {}), row("c", { website: "https://c.test" }),
    row("d", { kind: "club", payToPlayFee: 1, email: "x@d.test" }), row("e", { kind: "promoter" }), row("f", { kind: "record_shop" }),
    row("g", { kind: "lodging" }), row("h", { kind: "club", status: "rejected" }), row("meta-club-stats", {}), row("i", { kind: "club", status: "approved" })
  ]);
  assert.deepEqual(counted.totals, { club: 5, promoter: 1, record_shop: 1, radio: 0, outlet: 0 }, "an old lodging row is not counted, not even as a club");
  assert.deepEqual(counted.clubs, { verified: 2, withEmail: 1, websiteOnly: 1, payToPlay: 1 });

  // The 14-day line: carried over days without a change, unknown before the first total, amber after 7 flat days.
  const days = O.lastDays(Date.parse("2026-12-09T12:00:00Z"));
  const records = { [days[2]]: { total_club: 1000 }, [days[10]]: { total_club: 1100, add_club: 100 }, [days[13]]: { total_club: 1102, add_club: 2, del_club: 1, total_record_shop: 40, add_record_shop: 40 } };
  let assets = A.assetsOf(days, records, { total_club: 1102, total_record_shop: 40 });
  assert.equal(assets.club.total, 1102);
  assert.equal(assets.club.today, 2);
  assert.equal(assets.club.week, 102);
  assert.equal(assets.club.removedWeek, 1);
  assert.deepEqual(assets.club.series.slice(0, 3), [null, null, 1000], "before the first total: unknown, never 0");
  assert.equal(assets.club.series[9], 1000, "a day without a change keeps the last total");
  assert.equal(assets.club.flat, false, "grew this week");
  assert.equal(assets.record_shop.flat, false, "no total 7 days ago yet: not amber");
  assert.equal(assets.radio.total, null, "nothing counted: unknown");
  assets = A.assetsOf(days, { [days[2]]: { total_promoter: 80 } }, { total_promoter: 80 });
  assert.equal(assets.promoter.flat, true, "the same total as 7 days ago: amber");

  // The summary and the routes, owner only, with no scan on load.
  const listCalls = [], countCalls = [];
  const make = owner => O.createOps({
    authenticate: async () => ({ userId: owner ? "owner" : "member" }), ownerSubs: async () => ["owner"],
    corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]), sha256: text => crypto.createHash("sha256").update(text).digest("hex"),
    clock: () => Date.parse("2026-12-09T12:00:00Z"), getDay: async () => null, addToDay: async () => {}, markActive: async () => {},
    places: async () => ({ taken: 31, cap: 250 }), waitlist: async () => 4, epksPublished: async () => 9, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    readAssetTotals: async () => ({ total_club: 1102, clubs: { verified: 3, withEmail: 200, websiteOnly: 700, payToPlay: 2 }, business: { shops: 5, fans: 40, tribes: 7 }, countedAt: "2026-12-09T10:00:00.000Z" }),
    business: async () => ({ epksVerified: 2, shopItems: 30 }),
    listAssets: async kind => { listCalls.push(kind); return [{ kind, name: "Amoeba Music", locality: "San Francisco", firstSeenAt: "2026-12-01" }, { kind, name: "Rasputin", locality: "Berkeley", firstSeenAt: "2026-12-05" }]; },
    recountAssets: async () => { countCalls.push(1); return { totals: { club: 1 } }; },
    listTaskAssets: async task => { listCalls.push(`task:${task}`); return [{ kind: "club", name: "Tresor", locality: "Berlin", firstSeenAt: "2026-12-13" }, { kind: "radio", name: "Radio Nova", locality: "Paris", firstSeenAt: "2026-12-14" }]; }
  });
  const call = async (ops, method, path, query) => ops.handle({ headers: { origin: "https://danzstak.com" }, queryStringParameters: query }, method, path);
  const ops = make(true);
  const data = JSON.parse((await call(ops, "GET", "/ops/summary")).body);
  assert.equal(data.assets.kinds.club.total, 1102);
  assert.deepEqual(data.assets.clubs, { verified: 3, withEmail: 200, websiteOnly: 700, payToPlay: 2 });
  assert.deepEqual(data.assets.business, { members: 31, waitlist: 4, epksPublished: 9, epksVerified: 2, shopItems: 30, shops: 5, fans: 40, tribes: 7 });
  assert.equal(listCalls.length + countCalls.length, 0, "the summary reads no list and counts nothing");
  let answer = await call(ops, "GET", "/ops/assets", { kind: "record_shop", q: "berk" });
  assert.equal(answer.statusCode, 200);
  assert.deepEqual(JSON.parse(answer.body).rows.map(r => r.name), ["Rasputin"], "search by name or town");
  assert.equal((await call(ops, "GET", "/ops/assets", { kind: "people" })).statusCode, 400, "only directory kinds");
  assert.equal((await call(ops, "POST", "/ops/assets")).statusCode, 200);
  assert.equal(countCalls.length, 1);
  const member = make(false);
  for (const [method, query] of [["GET", { kind: "club" }], ["POST", undefined]]) assert.equal((await call(member, method, "/ops/assets", query)).statusCode, 403, "a member who isn't the owner gets Not found");
  assert.equal((await call(ops, "PUT", "/ops/assets")).statusCode, 405);
  // What Sigmund saved for one Admin task ("See what he found"): every kind, newest first, a 12-hex task id only.
  listCalls.length = 0;
  answer = await call(ops, "GET", "/ops/assets", { task: "aaaaaaaaaaa2" });
  assert.equal(answer.statusCode, 200);
  assert.deepEqual(JSON.parse(answer.body).rows.map(r => `${r.kind}:${r.name}`), ["radio:Radio Nova", "club:Tresor"], "every kind, newest first");
  assert.deepEqual(listCalls, ["task:aaaaaaaaaaa2"], "read by the task, not by a kind");
  assert.deepEqual(JSON.parse((await call(ops, "GET", "/ops/assets", { task: "aaaaaaaaaaa2", q: "paris" })).body).rows.map(r => r.name), ["Radio Nova"], "search works on a task's list too");
  listCalls.length = 0;
  for (const bad of ["", "AAAAAAAAAAA2", "aaaaaaaaaaa", "aaaaaaaaaaa2x", "../x", "aaaaaaaaaaa2 OR 1"]) assert.equal((await call(ops, "GET", "/ops/assets", { task: bad })).statusCode, 400, `task "${bad}" is refused`);
  assert.equal(listCalls.length, 0, "a refused task id reads nothing");
  assert.equal((await call(member, "GET", "/ops/assets", { task: "aaaaaaaaaaa2" })).statusCode, 403, "only the owner sees a task's finds");

  // Every finder saves what it shows, with its kind (owner 2026-12-09).
  const source = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const record = source.slice(source.indexOf("async function searchRecordStores"), source.indexOf("const recordStoreWorkspaceId"));
  assert.match(record, /saveFoundPlaces\(discovery\.stores, "record_shop"\)/, "the record shop finder saves every shop it found, not only the page shown");
  assert.match(source, /saveFoundPlaces\(recordDiscovery\.stores \|\| \[\], "record_shop"\)/, "the tour plan saves its record shops");
  assert.ok(!/saveFoundPlaces\(rooms|"lodging"\)/.test(source.replace(/\/\/.*$/gm, "")), "the tour plan saves no places to sleep");
  assert.match(source, /saveFoundClubs\(\[\.\.\.venuePool, \.\.\.webPromoters\]\)/, "clubs and promoters are still saved");
  assert.match(source, /if \(!saved\.Attributes\?\.firstSeenAt\) await assetChange\(club\.kind, 1\)/, "a place new to the directory raises its total");
  const save = source.slice(source.indexOf("async function saveFoundPlaces"), source.indexOf("const saveFoundClubs"));
  assert.ok(!/ScanCommand|scanAll/.test(save), "saving never scans");
  const summaryCode = fs.readFileSync("infrastructure/auth-api/ops.mjs", "utf8");
  assert.ok(!/scanAll|ScanCommand/.test(summaryCode), "ops.mjs never scans");
  // Sigmund's club answers still only show clubs and promoters, whatever else the directory now holds.
  const S = await import("./infrastructure/auth-api/sigmund-data.mjs");
  const ranked = S.rankClubs([{ kind: "record_shop", name: "Amoeba Music", locality: "San Francisco", tier: "found" }, { kind: "club", name: "The Independent", locality: "San Francisco", tier: "found" }], { kind: "clubs", query: "", place: "San Francisco" });
  assert.deepEqual(ranked.map(r => r.name), ["The Independent"], "a record shop is never offered as a club");

  console.log("Our assets: totals per kind with a 14-day line and amber after 7 flat days, club splits from one count, owner-only lists and Count again, and every finder (clubs, promoters, record shops) saves what it shows with its kind; lodging is never kept or counted; no scan on load.");
})().catch(error => { console.error(error); process.exit(1); });
