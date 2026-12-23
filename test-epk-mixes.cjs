"use strict";
// Mixcloud mixes for the EPK (owner 2026-12-01: "it still not pulling up any mixcloud mixes"). Fake Mixcloud API, DynamoDB
// and model; nothing here reaches the web.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

class Command { constructor(input) { this.input = input; } }
class GetItemCommand extends Command {}
class PutItemCommand extends Command {}
class QueryCommand extends Command {}
class UpdateItemCommand extends Command {}
class TransactWriteItemsCommand extends Command {}
const commands = { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand };

// A tiny DynamoDB: Get, Put, Update (SET/ADD) and transactions with the condition forms the code uses.
function fakeDb() {
  const records = new Map(), keyOf = key => `${key.userId.S}|${key.tourId.S}`;
  const value = (attr) => attr == null ? undefined : "N" in attr ? Number(attr.N) : "S" in attr ? attr.S : "BOOL" in attr ? attr.BOOL : attr;
  function holds(item, input) {
    const expr = input.ConditionExpression; if (!expr) return true;
    const names = input.ExpressionAttributeNames || {}, vals = input.ExpressionAttributeValues || {};
    return expr.split(/\s+AND\s+/).every(part => {
      part = part.trim();
      let m = part.match(/^attribute_not_exists\((\w+)\)$/); if (m) return !item || item[m[1]] === undefined;
      m = part.match(/^(#?\w+)\s*(>=|<>|=)\s*(:\w+)$/);
      if (!m) throw new Error(`fake db: unsupported condition ${part}`);
      const field = names[m[1]] || m[1], left = value(item?.[field]), right = value(vals[m[3]]);
      if (m[2] === ">=") return Number(left || 0) >= right;
      if (m[2] === "<>") return left !== right;
      return left === right;
    });
  }
  function update(item, input) {
    const next = structuredClone(item || { ...input.Key }), names = input.ExpressionAttributeNames || {}, vals = input.ExpressionAttributeValues || {};
    const expr = input.UpdateExpression;
    const add = expr.match(/ADD (.+?)(?= SET |$)/), set = expr.match(/SET (.+?)(?= ADD |$)/);
    for (const pair of add ? add[1].split(",") : []) { const [f, v] = pair.trim().split(/\s+/); next[names[f] || f] = { N: String(Number(next[names[f] || f]?.N || 0) + Number(vals[v].N)) }; }
    for (const pair of set ? set[1].split(",") : []) { const [f, v] = pair.split("=").map(x => x.trim()); next[names[f] || f] = vals[v]; }
    return next;
  }
  const fail = () => Object.assign(new Error("condition failed"), { name: "ConditionalCheckFailedException" });
  return { records, keyOf, async send(command) {
    const input = command.input;
    if (command instanceof GetItemCommand) return { Item: structuredClone(records.get(keyOf(input.Key))) };
    if (command instanceof PutItemCommand) { if (!holds(records.get(keyOf(input.Item)), input)) throw fail(); records.set(keyOf(input.Item), structuredClone(input.Item)); return {}; }
    if (command instanceof UpdateItemCommand) { const k = keyOf(input.Key); if (!holds(records.get(k), input)) throw fail(); records.set(k, update(records.get(k), input)); return {}; }
    if (command instanceof TransactWriteItemsCommand) {
      for (const op of input.TransactItems) { const inner = op.Put || op.Update; const k = keyOf(op.Put ? inner.Item : inner.Key); if (!holds(records.get(k), inner)) throw Object.assign(new Error("tx"), { name: "TransactionCanceledException" }); }
      for (const op of input.TransactItems) { if (op.Put) records.set(keyOf(op.Put.Item), structuredClone(op.Put.Item)); else records.set(keyOf(op.Update.Key), update(records.get(keyOf(op.Update.Key)), op.Update)); }
      return {};
    }
    if (command instanceof QueryCommand) return { Items: [] };
    throw new Error(`fake db: ${command.constructor.name}`);
  } };
}


(async () => {
  const m = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/epk-mixes.mjs")).href);
  const ai = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/ai-epk.mjs")).href);
  const origin = "https://danzstak.com", corsHeaders = o => o === origin ? { "access-control-allow-origin": o } : {};
  const event = (method, p, body, o = origin) => ({ requestContext: { http: { method } }, rawPath: p, headers: { origin: o }, body: body === undefined ? "" : JSON.stringify(body) });
  const parse = res => JSON.parse(res.body);

  // Addresses.
  assert.equal(m.mixcloudAccount("https://www.mixcloud.com/eroticon/"), "eroticon");
  assert.equal(m.mixcloudAccount("https://www.mixcloud.com/eroticon/live-at-x/"), "eroticon");
  for (const bad of ["https://www.mixcloud.com/discover/techno/", "http://www.mixcloud.com/eroticon/", "https://mixcloud.com.evil.com/eroticon/", "https://www.mixcloud.com/"]) assert.equal(m.mixcloudAccount(bad), "", bad);
  assert.equal(m.mixcloudShow("https://www.mixcloud.com/eroticon/live-at-x/"), true);
  assert.equal(m.mixcloudShow("https://www.mixcloud.com/eroticon/uploads/"), false);

  // Mixcloud's own API answers (shape of api.mixcloud.com): the act's account by its exact name, never a near miss.
  const users = { data: [{ username: "eroticon", name: "Eroticon", pictures: { large: "https://thumbnailer.mixcloud.com/u/a.jpg" } }, { username: "eroticonfanclub", name: "Eroticon Fan Club" }, { username: "djeroticon", name: "DJ Eroticon" }] };
  assert.deepEqual(m.accountsFrom(users, "Eroticon").map(a => a.username), ["eroticon", "djeroticon"], "exact name or DJ name only");
  const shows = { data: [
    { url: "https://www.mixcloud.com/eroticon/live-at-panorama-bar/", name: "Live at Panorama Bar", created_time: "2019-05-01T00:00:00Z", audio_length: 3600, pictures: { extra_large: "https://thumbnailer.mixcloud.com/s/1.jpg" } },
    { url: "https://www.mixcloud.com/someoneelse/guest-mix/", name: "Not his", pictures: {} },
    { url: "javascript:alert(1)", name: "Bad" },
    { url: "https://www.mixcloud.com/eroticon/boiler-room/", name: "Boiler Room", pictures: { large: "http://insecure/x.jpg" } }
  ] };
  const own = m.showsFrom(shows, "eroticon");
  assert.deepEqual(own.map(s => s.title), ["Live at Panorama Bar", "Boiler Room"], "only the account's own shows, safe addresses");
  assert.equal(own[0].picture, "https://thumbnailer.mixcloud.com/s/1.jpg"); assert.equal(own[1].picture, "", "no insecure picture");

  // findMixes: a Mixcloud link already listed wins; else the act's name; nothing for a near miss.
  const asked = [];
  const fetchJson = async p => { asked.push(p); if (p.startsWith("/search/")) return /Nobody/.test(decodeURIComponent(p)) ? { data: [] } : users; if (p.startsWith("/eroticon/cloudcasts/")) return shows; if (p.startsWith("/djeroticon/cloudcasts/")) return { data: [{ url: "https://www.mixcloud.com/djeroticon/warehouse-1996/", name: "Warehouse 1996" }] }; return null; };
  let found = await m.findMixes(fetchJson, { links: ["https://www.mixcloud.com/eroticon/"], name: "Eroticon" });
  assert.deepEqual(found.mixes.map(x => x.title), ["Live at Panorama Bar", "Boiler Room"]);
  assert.ok(!asked.some(p => p.startsWith("/search/")), "a listed account is used without searching");
  asked.length = 0;
  found = await m.findMixes(fetchJson, { links: ["https://eroticon.bandcamp.com/"], name: "Eroticon" });
  assert.deepEqual(found.mixes.map(x => x.title), ["Live at Panorama Bar", "Boiler Room", "Warehouse 1996"], "by name: Eroticon and DJ Eroticon");
  assert.deepEqual((await m.findMixes(fetchJson, { name: "Nobody" })).mixes, []);

  // The route: signed in, our origin, POST.
  let signedIn = true;
  const svc = m.createEpkMixes({ fetchJson, authenticate: async () => signedIn ? "u" : "", corsHeaders });
  const ok = await svc(event("POST", "/epk/mixes", { links: [], name: "Eroticon" }));
  assert.equal(ok.statusCode, 200); assert.equal(parse(ok).mixes.length, 3);
  assert.match(parse(await svc(event("POST", "/epk/mixes", { name: "Nobody" }))).note, /Add your links under Listen/);
  assert.equal((await svc(event("POST", "/epk/mixes", {}, "https://evil.example"))).statusCode, 403);
  assert.equal((await svc(event("GET", "/epk/mixes"))).statusCode, 405);
  signedIn = false; assert.equal((await svc(event("POST", "/epk/mixes", {}))).statusCode, 401); signedIn = true;
  const down = m.createEpkMixes({ fetchJson: async () => { throw new Error("down"); }, authenticate: async () => "u", corsHeaders });
  assert.equal((await down(event("POST", "/epk/mixes", { name: "Eroticon" }))).statusCode, 502);

  // The JSON reader only ever reads api.mixcloud.com.
  const seen = [];
  const reader = m.safeFetchMixcloud({ fetcher: async url => { seen.push(url); return { ok: true, headers: { get: () => "application/json" }, text: async () => "{\"data\":[]}" }; }, resolver: async () => [{ address: "151.101.1.1" }] });
  assert.deepEqual(await reader("/search/?q=x&type=user"), { data: [] });
  assert.equal(await reader("https://evil.example/x"), null);
  assert.equal(await m.safeFetchMixcloud({ fetcher: async () => { throw new Error("never"); }, resolver: async () => [{ address: "10.0.0.1" }] })("/x/"), null, "a private address is refused");
  assert.deepEqual(seen, ["https://api.mixcloud.com/search/?q=x&type=user"]);

  // The AI build: "Is this you?" offers the act's Mixcloud account; a ticked account's mixes join Listen by name, with artwork.
  const userId = "user_12345678", db = fakeDb(), streamingAsked = [];
  db.records.set(`${userId}|${ai.AI_EPK_KEYS.credits}`, { userId: { S: userId }, tourId: { S: ai.AI_EPK_KEYS.credits }, builds: { N: "1" } });
  const llm = { name: "fake", async complete(request) {
    if (request.purpose === "extract") return { model: "claude-haiku-4-5", usage: { input: 1, output: 1 }, json: { facts: ["First Record", "Second Record"].map(title => ({ kind: "release", title, sourceUrl: (request.user.match(/<page url="([^"]+)"/) || [])[1] || "" })) } };
    return { model: "claude-sonnet-5-5", usage: { input: 1, output: 1 }, json: { shortPitch: "Techno since 1988", shortBio: "Techno out of Seattle since 1988.", bio: "Vinyl first came in 1996.", bookingPitch: "p", checklist: [], look: "techno", factIds: [] } };
  } };
  const aiSvc = ai.createAiEpk({ db, commands, authenticate: async () => userId, corsHeaders, tableName: "Tours", llm, search: null, fetchPage: async url => ({ ok: true, url, title: "x", text: "Eroticon techno.", pictures: [] }), fetchPicture: async () => null, fetchMixcloud: fetchJson, findStreaming: async options => { streamingAsked.push(options); return { releases: [{ site: "Deezer", kind: "release", title: "Latch-On", url: "https://www.deezer.com/album/1", picture: "https://e-cdns-images.dzcdn.net/images/cover/a/1000x1000.jpg" }] }; }, log: () => {} });
  const draft = parse(await aiSvc(event("POST", "/epk/ai/identify", { input: { artistName: "Eroticon", city: "San Francisco", links: ["https://eroticon.bandcamp.com/"] } }))).draft;
  const offered = draft.candidates.filter(item => /mixcloud\.com/.test(item.url));
  assert.deepEqual(offered.map(item => item.url).sort(), ["https://www.mixcloud.com/djeroticon", "https://www.mixcloud.com/eroticon"], `Mixcloud accounts offered: ${JSON.stringify(offered)}`);
  assert.ok(offered.every(item => item.own === false), "offered, not ticked for the artist");
  await aiSvc(event("POST", "/epk/ai/confirm", { urls: ["https://eroticon.bandcamp.com", "https://www.mixcloud.com/eroticon"] }));
  let job = parse(await aiSvc(event("POST", "/epk/ai/build", {}))).job;
  for (let n = 0; n < 20 && !["draft_ready", "failed"].includes(job.status); n++) job = parse(await aiSvc(event("POST", "/epk/ai/step", {}))).job;
  assert.equal(job.status, "draft_ready", JSON.stringify(job.error || ""));
  const music = job.draft.kit.musicLinks;
  assert.ok(music.some(item => item.label === "Live at Panorama Bar" && /mixcloud\.com\/eroticon\/live-at-panorama-bar/.test(item.url)), `mix in Listen by name: ${JSON.stringify(music)}`);
  assert.ok(!music.some(item => /djeroticon/.test(item.url)), "an account not ticked adds nothing");
  assert.ok(job.pictures.some(p => p.kind === "artwork" && p.title === "Live at Panorama Bar"), "the mix's artwork joins the pictures");
  assert.ok(music.some(item => item.label === "Latch-On" && item.url === "https://www.deezer.com/album/1"), "a release on a ticked streaming page joins Listen by name");
  assert.ok(job.pictures.some(p => p.kind === "jacket" && p.title === "Latch-On"), "its cover joins the record jackets");
  assert.ok(streamingAsked.length === 1 && !streamingAsked[0].byName && streamingAsked[0].links.includes("https://www.mixcloud.com/eroticon"), "the AI build follows ticked pages only, never a search by name");

  // Wired.
  const index = fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/index.mjs"), "utf8");
  assert.match(index, /path === "\/epk\/mixes"\) \{ const mixes = await epkMixesService\(\)\(event\)/);
  assert.match(index, /fetchMixcloud: safeFetchMixcloud\(\)/);
  assert.match(fs.readFileSync(path.join(__dirname, "aws-deploy-auth-api.ps1"), "utf8"), /"POST \/epk\/mixes", "GET \/epk\/mixes"/);
  assert.match(fs.readFileSync(path.join(__dirname, "scripts/deploy-smoke.cjs"), "utf8"), /\["EPK mixes", "\/epk\/mixes"\]/);
  assert.match(fs.readFileSync(path.join(__dirname, "epk.html"), "utf8"), /assets\/epk-mixes\.js\?v=\d+/);
  assert.match(fs.readFileSync(path.join(__dirname, "epk.html"), "utf8"), /frame-src[^;]*https:\/\/player-widget\.mixcloud\.com/);
  console.log("EPK mixes: the act's Mixcloud (a listed link, else its exact name) gives its own shows from Mixcloud's API, never a near miss or another account's; signed in, our origin, api.mixcloud.com only; the AI build offers the account and a ticked one's mixes join Listen by name with their artwork; wired into the API, deploy list, smoke check and the builder.");
})().catch(error => { console.error(error); process.exit(1); });
