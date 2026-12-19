"use strict";
// Ad spaces (spec 59; owner 9 Dec 2026: "build a place for adverising in the zine and the stores", "i dont want it
// like fb ads"). Server rules, the reader's box, the advertise page's prices and the deploy wiring:
// - GET /ads returns only ads that are switched on and inside their dates, for that place (and section), taking turns by
//   day; it never reads a member and never sets a cookie;
// - POST /ads/seen counts only live ads, ignores bots and unknown ids, never reads a member;
// - GET /ads/go/<id> goes only to that ad's own link (a crafted address is ignored), unknown ids get our 404;
// - /ops/ads: signed out 401, a non-owner 403, a stale sign-in must sign in again, a save writes the ad and an admin-log
//   line in one transaction, a bad form gets plain words;
// - the advertise page's prices are made from the knowledge base and add up with the buyer fee;
// - the ad box sends nothing about the reader (credentials omitted, no cookie, no third-party host).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { spawnSync } = require("node:child_process");

(async () => {
  const A = await import("./infrastructure/auth-api/ads.mjs");
  const ORIGIN = "https://danzstak.com", OWNER = "11111111-1111-4111-8111-111111111111", MEMBER = "22222222-2222-4222-8222-222222222222";
  const NOW = Date.parse("2026-12-10T12:00:00Z");

  // An in-memory DANZSTAK-Tours partition, enough for Query, UpdateItem (ADD/SET) and TransactWriteItems.
  const table = new Map(), sent = [];
  const key = item => `${item.userId.S}|${item.tourId.S}`;
  class QueryCommand { constructor(input) { this.input = input; this.kind = "query"; } }
  class UpdateItemCommand { constructor(input) { this.input = input; this.kind = "update"; } }
  class TransactWriteItemsCommand { constructor(input) { this.input = input; this.kind = "transact"; } }
  let failNext = null;
  const db = {
    async send(command) {
      sent.push(command);
      if (failNext) { const error = failNext; failNext = null; throw error; }
      if (command.kind === "query") {
        const partition = command.input.ExpressionAttributeValues[":p"].S;
        return { Items: [...table.values()].filter(item => item.userId.S === partition) };
      }
      if (command.kind === "update") {
        const id = `${command.input.Key.userId.S}|${command.input.Key.tourId.S}`, item = table.get(id) || { ...command.input.Key };
        const field = command.input.ExpressionAttributeNames["#f"];
        if (field) {
          item[field] = { N: String(Number(item[field]?.N || 0) + Number(command.input.ExpressionAttributeValues[":n"].N)) };
          item.adId = command.input.ExpressionAttributeValues[":id"]; item.day = command.input.ExpressionAttributeValues[":day"];
        } else { item.on = command.input.ExpressionAttributeValues[":on"]; item.updatedAt = command.input.ExpressionAttributeValues[":at"]; }
        table.set(id, item);
        return {};
      }
      if (command.kind === "transact") {
        for (const entry of command.input.TransactItems) {
          if (entry.Put) {
            const exists = table.has(key(entry.Put.Item));
            if (entry.Put.ConditionExpression === "attribute_not_exists(tourId)" && exists) { const error = new Error("cond"); error.name = "TransactionCanceledException"; throw error; }
          }
        }
        for (const entry of command.input.TransactItems) {
          if (entry.Put) table.set(key(entry.Put.Item), entry.Put.Item);
          if (entry.Update) { const id = `${entry.Update.Key.userId.S}|${entry.Update.Key.tourId.S}`, item = table.get(id); item.on = entry.Update.ExpressionAttributeValues[":on"]; }
        }
        return {};
      }
      throw new Error("unexpected command");
    }
  };
  let authCalls = 0, session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  let clock = NOW, n = 0;
  const ads = A.createAds({
    db, commands: { QueryCommand, UpdateItemCommand, TransactWriteItemsCommand }, tableName: "DANZSTAK-Tours",
    authenticate: async () => { authCalls += 1; return session; }, isOwner: async userId => userId === OWNER,
    corsHeaders: origin => ({ "content-type": "application/json", "cache-control": "no-store", ...(origin === ORIGIN ? { "access-control-allow-origin": origin } : {}) }),
    allowedOrigins: new Set([ORIGIN]), mediaPrefix: async () => "abcdefabcdefabcdefabcdef", signedUrl: k => `https://cdn.example/${k}`,
    randomId: () => (++n).toString(16).padStart(12, "0"), clock: () => clock
  });
  const event = (method, path, { query, body, ua = "Mozilla/5.0 (iPhone) Safari", origin = ORIGIN } = {}) => ({ requestContext: { http: { method } }, rawPath: path, headers: { origin, "user-agent": ua }, queryStringParameters: query, body: body === undefined ? undefined : JSON.stringify(body) });
  const call = (method, path, options) => ads.handle(event(method, path, options), method, path);
  const json = response => JSON.parse(response.body || "{}");
  const noCookie = response => assert.ok(!Object.keys(response.headers || {}).some(name => name.toLowerCase() === "set-cookie"), "no ad route sets a cookie");
  const good = { advertiser: "Wax Hut", headline: "Records, cheap", line: "Two floors of vinyl.", button: "Visit", link: "https://waxhut.example/shop", places: ["bazaar-banner", "bazaar-tile"], section: "", startDay: "2026-12-01", endDay: "2026-12-31", on: true, imageKey: "" };

  // --- /ops/ads: signed out, non-owner, stale sign-in, bad forms.
  session = null;
  assert.equal((await call("GET", "/ops/ads")).statusCode, 401, "signed out: 401");
  session = { userId: MEMBER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  assert.equal((await call("GET", "/ops/ads")).statusCode, 403, "a non-owner gets 403 on GET /ops/ads");
  let refused = await call("POST", "/ops/ads", { body: { action: "save", requestId: "req-aaaaaaaa", ad: good } });
  assert.equal(refused.statusCode, 403, "a non-owner gets 403 on POST /ops/ads");
  assert.equal(table.size, 0, "a non-owner saves nothing");
  session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  assert.equal((await call("GET", "/ops/ads", { origin: "https://evil.example" })).statusCode, 403, "another site's page gets 403");
  session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 20 * 60 };
  refused = await call("POST", "/ops/ads", { body: { action: "save", requestId: "x", ad: good } });
  assert.notEqual(json(refused).reauthenticationRequired, true, "Owner 18 Dec 2026: Admin works until he signs out: an older sign-in (still signed in) is never asked to sign in again"); assert.equal(refused.statusCode, 400, "a bad request id still stops it");
  session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  const bad = async (patch, words) => { const response = await call("POST", "/ops/ads", { body: { action: "save", requestId: `req-${Math.random().toString(36).slice(2, 12)}`, ad: { ...good, ...patch } } }); assert.equal(response.statusCode, 400, words); assert.match(json(response).error, /\w/); };
  await bad({ link: "http://waxhut.example" }, "an http link is refused");
  await bad({ link: "javascript:alert(1)" }, "a script link is refused");
  await bad({ link: "https://user:pass@waxhut.example" }, "a link with a password is refused");
  await bad({ headline: "x".repeat(41) }, "a headline over 40 characters is refused");
  await bad({ line: "x".repeat(121) }, "a line over 120 characters is refused");
  await bad({ button: "x".repeat(21) }, "button words over 20 characters are refused");
  await bad({ places: ["mix-feed"] }, "a place outside The Signal and the Bazaar is refused");
  await bad({ places: [] }, "an ad must show somewhere");
  await bad({ section: "profiles" }, "an unknown section is refused");
  await bad({ endDay: "2026-11-01" }, "an end before the start is refused");
  await bad({ imageKey: "epk/ffffffffffffffffffffffff/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg" }, "someone else's picture is refused");
  assert.equal(table.size, 0, "nothing bad was saved");

  // --- Saves: the ad and its admin-log line in one transaction.
  const make = async (ad, requestId) => { const response = await call("POST", "/ops/ads", { body: { action: "save", requestId, ad } }); assert.equal(response.statusCode, 200, JSON.stringify(json(response))); return json(response).saved.id; };
  const live = await make({ ...good, imageKey: "epk/abcdefabcdefabcdefabcdef/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg" }, "req-live0001");
  const transact = sent.filter(command => command.kind === "transact").at(-1);
  assert.equal(transact.input.TransactItems.length, 2, "one transaction: the ad and the log line");
  assert.equal(transact.input.TransactItems[1].Put.Item.userId.S, "ops-log"); assert.equal(transact.input.TransactItems[1].Put.Item.action.S, "ad_make");
  const off = await make({ ...good, headline: "Switched off", on: false }, "req-off00001");
  const future = await make({ ...good, headline: "Next year", startDay: "2027-01-01", endDay: "2027-01-31" }, "req-future01");
  const past = await make({ ...good, headline: "Last month", startDay: "2026-11-01", endDay: "2026-11-30" }, "req-past0001");
  const vinyl = await make({ ...good, headline: "Vinyl only", section: "vinyl", places: ["bazaar-tile"] }, "req-vinyl001");
  const signal = await make({ ...good, headline: "In The Signal", places: ["signal-front"] }, "req-signal01");
  const again = await call("POST", "/ops/ads", { body: { action: "save", requestId: "req-live0001", ad: good } });
  assert.equal(again.statusCode, 409, "the same request id never saves twice");

  // --- GET /ads: public, live only, per place and section, never reads a member.
  authCalls = 0;
  const shown = async (place, section) => { const response = await call("GET", "/ads", { query: { place, ...(section ? { section } : {}) } }); assert.equal(response.statusCode, 200); noCookie(response); return json(response).ads; };
  const banner = await shown("bazaar-banner");
  assert.deepEqual(banner.map(ad => ad.id), [live], "only the ad that is on and inside its dates is returned");
  for (const id of [off, future, past]) assert.ok(!banner.some(ad => ad.id === id), "an ad switched off or outside its dates is never returned");
  assert.deepEqual(Object.keys(banner[0]).sort(), ["advertiser", "button", "headline", "house", "href", "id", "imageUrl", "line"].sort(), "the public answer carries words, picture and tap link only");
  assert.equal(banner[0].href, `https://api.danzstak.com/ads/go/${live}`, "the tap goes through /ads/go");
  assert.ok(!JSON.stringify(banner).includes("waxhut.example/shop"), "the advertiser's link is not handed to the page");
  assert.deepEqual((await shown("bazaar-tile")).map(ad => ad.id).sort(), [live].sort(), "a crate ad stays out of the everywhere tiles");
  assert.deepEqual((await shown("bazaar-tile", "vinyl")).map(ad => ad.id).sort(), [live, vinyl].sort(), "the Vinyl crate gets its own ad and the everywhere ads");
  assert.deepEqual((await shown("signal-front")).map(ad => ad.id), [signal]);
  assert.deepEqual(await shown("signal-article"), [], "a place with no ad gets an empty list (the page shows a house ad)");
  assert.equal((await call("GET", "/ads", { query: { place: "feed" } })).statusCode, 400, "a place outside The Signal and the Bazaar is refused");
  assert.equal(authCalls, 0, "GET /ads never reads a member");

  // Turns by day: two ads in one place take the first spot in turn.
  const firsts = new Set();
  for (let d = 0; d < 4; d += 1) { clock = NOW + d * 86400000; firsts.add((await shown("bazaar-tile", "vinyl"))[0].id); }
  clock = NOW;
  assert.equal(firsts.size, 2, "fitting ads take turns by day");
  assert.deepEqual(A.adsFor([], "bazaar-banner", "", NOW), []);

  // --- POST /ads/seen: anonymous, batched, live ads only, bots ignored.
  authCalls = 0;
  let seen = await call("POST", "/ads/seen", { body: { shown: [live, live, off, "ad-zzzz", "x".repeat(400)] } });
  assert.equal(seen.statusCode, 204); noCookie(seen);
  const count = id => Number(table.get(`ads-count|${id}#2026-12-10`)?.shown?.N || 0);
  assert.equal(count(live), 1, "a live ad shown once counts once");
  assert.equal(count(off), 0, "an ad switched off isn't counted");
  await call("POST", "/ads/seen", { body: { shown: [live] }, ua: "facebookexternalhit/1.1" });
  await call("POST", "/ads/seen", { body: { shown: [live] }, ua: "Mozilla/5.0 HeadlessChrome/120" });
  await call("POST", "/ads/seen", { body: { shown: [live] }, ua: "" });
  assert.equal(count(live), 1, "bots and headless browsers are never counted");
  assert.equal((await call("POST", "/ads/seen", { body: { shown: [live] }, origin: "https://evil.example" })).statusCode, 403, "another site can't add counts");
  assert.equal((await call("POST", "/ads/seen", { body: { nope: 1 } })).statusCode, 400);
  assert.equal(authCalls, 0, "POST /ads/seen never reads a member");

  // --- GET /ads/go/<id>: only to the ad's own link.
  authCalls = 0;
  const go = await ads.handle({ ...event("GET", `/ads/go/${live}`, { query: { url: "https://evil.example/" } }), headers: { "user-agent": "Mozilla/5.0" } }, "GET", `/ads/go/${live}`);
  assert.equal(go.statusCode, 302); noCookie(go);
  assert.equal(go.headers.location, "https://waxhut.example/shop", "the redirect goes only to the ad's own link, never to a link in the address");
  assert.equal(go.headers["referrer-policy"], "no-referrer");
  assert.equal(Number(table.get(`ads-count|${live}#2026-12-10`).tapped.N), 1, "a tap counts once");
  const unknown = await call("GET", "/ads/go/ad-ffffffffffff");
  assert.equal(unknown.statusCode, 404); assert.equal(json(unknown).error, "That ad isn't running.");
  assert.equal((await call("GET", "/ads/go/https:%2F%2Fevil.example")).statusCode, 404, "a crafted address is our 404");
  const offTap = await call("GET", `/ads/go/${off}`);
  assert.equal(offTap.headers.location, "https://waxhut.example/shop"); assert.equal(table.get(`ads-count|${off}#2026-12-10`)?.tapped, undefined, "a tap on an ad that isn't live is not counted");
  assert.equal(authCalls, 0, "a tap never reads a member");
  // A redirect to a link that isn't https can't happen even if a row was written by hand.
  table.get(`ads|${past}`).link = { S: "javascript:alert(1)" };
  await call("POST", "/ops/ads", { body: { action: "switch", id: past, on: true, requestId: "req-sw000001" } });
  assert.equal((await call("GET", `/ads/go/${past}`)).statusCode, 404, "a stored link that isn't https is never followed");

  // --- Owner list with counts, and switching.
  const list = json(await call("GET", "/ops/ads"));
  const row = list.ads.find(ad => ad.id === live);
  assert.equal(row.shown, 1); assert.equal(row.tapped, 1); assert.deepEqual(row.days, [{ day: "2026-12-10", shown: 1, tapped: 1 }], "daily totals only");
  const switched = await call("POST", "/ops/ads", { body: { action: "switch", id: live, on: false, requestId: "req-sw000002" } });
  assert.equal(json(switched).on, false);
  assert.deepEqual((await shown("bazaar-banner")).map(ad => ad.id), [], "switched off: gone from the page at once");
  assert.equal(table.get("ops-log|ads#req-sw000002").action.S, "ad_off", "switching writes an admin-log line");

  // A database that can't be read gives an empty list, never an error box on the page.
  failNext = Object.assign(new Error("down"), { name: "ProvisionedThroughputExceededException" });
  const fresh = A.createAds({ db, commands: { QueryCommand, UpdateItemCommand, TransactWriteItemsCommand }, tableName: "T", authenticate: async () => null, isOwner: async () => false, corsHeaders: () => ({}), allowedOrigins: new Set(), mediaPrefix: async () => "", signedUrl: k => k, randomId: () => "0", clock: () => NOW });
  const down = await fresh.handle(event("GET", "/ads", { query: { place: "bazaar-banner" } }), "GET", "/ads");
  assert.equal(down.statusCode, 200); assert.deepEqual(json(down).ads, []);
  assert.equal(await fresh.handle(event("GET", "/feed"), "GET", "/feed"), null, "other routes are not ours");

  // --- The advertise page's prices come from the knowledge base and add up with the buyer fee (6% + $1 under $30).
  const check = spawnSync(process.execPath, ["scripts/make-ad-prices.cjs", "--check"], { encoding: "utf8" });
  assert.equal(check.status, 0, `assets/ad-prices.js matches docs/KNOWLEDGE-BASE.md: ${check.stderr}`);
  const { rates } = require("./scripts/make-ad-prices.cjs");
  assert.deepEqual(rates.map(rate => rate.key), ["signal-front", "signal-article", "signal-email", "bazaar-banner", "bazaar-tile", "member-tile"]);
  for (const rate of rates) {
    const fee = Math.round(rate.baseCents * 6 / 100) + (rate.baseCents < 3000 ? 100 : 0);
    assert.equal(rate.allInCents, rate.baseCents + fee, `${rate.key}: the all-in price is the base plus the buyer fee`);
  }
  const page = fs.readFileSync("advertise.html", "utf8");
  assert.ok(!/\$\s?\d|€\s?\d|\d\s?€/.test(page.replace(/<!--[\s\S]*?-->/g, "")), "advertise.html types no price by hand");
  for (const rate of rates) assert.ok(page.includes(`data-price="${rate.key}"`), `advertise.html shows ${rate.key}`);
  assert.match(page, /mailto:support@danzstak\.com/, "Write to us");
  assert.match(page, /default-src 'self'/); assert.ok(!/<script[^>]+src="https?:/.test(page.replace(/<script defer src="https:\/\/www\.rampify\.dev\/tracker\.js" data-site-id="[0-9a-f-]+"><\/script>/, "")), "no third-party script (only the Rampify tracker, owner 19 Dec)");
  const advertise = fs.readFileSync("assets/advertise.js", "utf8");
  for (const code of ["it", "fr", "es", "de"]) assert.ok(new RegExp(`\\b${code}: \\{ stamp:`).test(advertise), `advertise page reads in ${code}`);
  // No member count in print (owner 2026-12-15): the page shows no number of members and asks the server for none.
  assert.ok(!/advReach|signup\/status|\breach:|members so far|membri finora|membres pour|miembros por|Mitglieder/.test(advertise + page), "advertise page shows no member count");
  assert.ok(!/fetch\(/.test(advertise) && /connect-src 'self' https:\/\/www\.rampify\.dev;/.test(page), "advertise page fetches nothing (only the Rampify tracker beacon)");
  const keys = [...page.matchAll(/data-t="(\w+)"/g)].map(match => match[1]);
  for (const code of ["it", "fr", "es", "de"]) {
    const block = advertise.slice(advertise.indexOf(`${code}: { stamp:`));
    for (const word of new Set(keys)) assert.ok(new RegExp(`\\b${word}: "`).test(block.slice(0, block.indexOf("allIn:") + 120)), `advertise.html "${word}" is translated in ${code}`);
  }

  // --- The reader's box: nothing about the reader leaves the page; every word translated.
  const box = fs.readFileSync("assets/ad-box.js", "utf8");
  assert.ok(!/document\.cookie|localStorage\.setItem|sessionStorage|navigator\.sendBeacon/.test(box), "the ad box keeps and sends nothing about the reader");
  assert.ok(!/credentials:\s*"include"/.test(box) && (box.match(/credentials:\s*"omit"/g) || []).length >= 2, "ad requests go without the member's sign-in");
  const hosts = new Set([...box.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map(match => match[1]));
  assert.deepEqual([...hosts], ["api.danzstak.com"], "the ad box talks only to DanzStak");
  const english = [...box.matchAll(/(?:headline|line|button): "([^"]+)"/g)].map(match => match[1]).concat(["Advertisement", "Sponsored"]);
  for (const code of ["it", "fr", "es", "de"]) {
    const start = box.indexOf(`${code}: {`), block = box.slice(start, box.indexOf("}", box.indexOf("\"Open my shop\"", start)));
    for (const text of english) assert.ok(block.includes(`"${text}":`), `house ad words "${text}" in ${code}`);
  }
  assert.match(fs.readFileSync("assets/ad-box.css", "utf8"), /height:250px/, "a 300×250 block on a phone");
  // Owner 19 Dec 2026: "Always have the logo when mentioning products". Every house ad carries the logo of the product it
  // names: The Signal's mast for The Signal, the arch from the owner's Bazaar logo; drawn whole, never cropped.
  const houses = [...box.matchAll(/\{ (logo: "([a-z]+)", )?headline: "([^"]+)"/g)];
  assert.ok(houses.length >= 7);
  for (const [, , logo, headline] of houses) {
    assert.ok(logo, `the house ad "${headline}" has a logo`);
    assert.equal(logo, /Signal/.test(headline) || /^(Your band here|Record shops)/.test(headline) ? "signal" : "bazaar", headline);
  }
  for (const file of ["assets/signal/the-signal-mark.png", "assets/bazaar/the-bazaar-mark.png"]) assert.ok(box.includes(`"/${file}"`) && fs.existsSync(file), file);
  const css = fs.readFileSync("assets/ad-box.css", "utf8");
  assert.match(css, /\.ad-box \.ad-box__pic--logo \.ad-box__logo\{object-fit:contain\}/, "a logo is never cropped");
  assert.match(css, /\.ad-box \.ad-box__pic--signal\{background:#e10600\}/, "the mast sits on Signal red");

  // --- Deploy wiring: every route is created and the smoke check reaches it signed out.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), smoke = fs.readFileSync("scripts/deploy-smoke.cjs", "utf8");
  for (const route of ["GET /ads", "POST /ads/seen", "GET /ads/go/{adId}", "GET /ops/ads", "POST /ops/ads"]) assert.ok(deploy.includes(`"${route}"`), `deploy creates ${route}`);
  assert.ok(smoke.includes('"/ads"') && smoke.includes('"/ops/ads"') && smoke.includes("/ads/go/ad-00000000000f"), "the smoke check reaches the ad routes");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /path === "\/ads" \|\| path\?\.startsWith\("\/ads\/"\) \|\| path === "\/ops\/ads"/, "the router sends ad paths to the ads module");
  assert.ok(index.indexOf("ads.handle(event, method, path)") < index.indexOf("ops.handle(event, method, path)"), "/ops/ads is answered before the other admin routes");
  console.log("Ad spaces: live-only answers, taps to the ad's own link, owner-only admin with a log, prices from the knowledge base.");
})().catch(error => { console.error(error); process.exit(1); });
