"use strict";
// AI EPK "Find more" (owner 2026-12-01: "need a get more links in the ai because their are a lot more links than what is
// displayed"; "search mixcloud for artists in your ai epk builder"). Fake DynamoDB, search and model.
//   - Find more asks other places by name in two rounds (Spotify, Apple Music, Tidal, Deezer, Mixcloud mixes, …), with
//     the music words, and adds new pages under the ones shown (no repeats, no adult pages); a third ask does nothing;
//   - every ticked page goes into the EPK's links with its own title (a Mixcloud mix by its mix name), while the AI still
//     reads at most budget.maxPages pages.
const assert = require("node:assert/strict");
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
  const ai = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/ai-epk.mjs")).href);
  const userId = "user_12345678", origin = "https://danzstak.com";
  const corsHeaders = o => o === origin ? { "access-control-allow-origin": o } : {};
  const event = (method, p, body) => ({ requestContext: { http: { method } }, rawPath: p, headers: { origin }, body: body === undefined ? "" : JSON.stringify(body) });
  const parse = res => JSON.parse(res.body);
  const asked = [];
  const search = { name: "fake", async search(query) {
    asked.push(query);
    const site = (query.match(/site:(\S+)/) || [])[1] || "";
    if (site === "mixcloud.com" && / mix site:/.test(query)) return [{ url: "https://www.mixcloud.com/eroticon/boiler-room-berlin/", title: "Boiler Room Berlin DJ set | Mixcloud", snippet: "Techno DJ mix", site }, { url: "https://www.mixcloud.com/eroticon/live-at-panorama-bar/", title: "Live at Panorama Bar | Mixcloud", snippet: "again", site }];
    if (site === "mixcloud.com") return [{ url: "https://www.mixcloud.com/eroticon/live-at-panorama-bar/", title: "Live at Panorama Bar | Mixcloud", snippet: "Techno DJ mix", site }];
    if (site === "open.spotify.com") return [{ url: "https://open.spotify.com/artist/abc", title: "Eroticon | Spotify", snippet: "Artist · techno", site }, { url: "https://eroticon.bandcamp.com/", title: "Eroticon", snippet: "repeat", site: "bandcamp.com" }];
    if (site === "tidal.com") return [{ url: "https://tidal.com/browse/artist/9", title: "Eroticon on TIDAL", snippet: "Electronic music", site }, { url: "https://tidal.com/browse/artist/xxx", title: "Eroticon xxx nsfw", snippet: "", site }];
    if (site === "songkick.com") return [{ url: "https://www.songkick.com/artists/1-eroticon", title: "Eroticon Concert Dates", snippet: "Live music gigs", site }];
    if (site === "bandcamp.com") return [{ url: "https://eroticon.bandcamp.com/", title: "Eroticon", snippet: "Techno records", site }];
    return [];
  } };
  const fetchPage = async url => ({ ok: true, url, title: "x", text: "Eroticon techno since 1988.", pictures: [] });
  const llm = { name: "fake", async complete(request) {
    if (request.purpose === "extract") return { model: "claude-haiku-4-5", usage: { input: 1, output: 1 }, json: { facts: ["First Record", "Second Record"].map(title => ({ kind: "release", title, year: "", label: "", text: "", sourceUrl: (request.user.match(/<page url="([^"]+)"/) || [])[1] || "" })) } };
    return { model: "claude-sonnet-5-5", usage: { input: 1, output: 1 }, json: { shortPitch: "Techno since 1988", shortBio: "Techno out of Seattle since 1988.", bio: "Vinyl first came in 1996 on Sleeping Dragon Records, cut in Berlin, and the sets moved from Seattle warehouses to clubs across Europe.", bookingPitch: "p", checklist: [], look: "techno", factIds: [] } };
  } };
  const db = fakeDb();
  db.records.set(`${userId}|${ai.AI_EPK_KEYS.credits}`, { userId: { S: userId }, tourId: { S: ai.AI_EPK_KEYS.credits }, builds: { N: "1" } });
  const read = [];
  const svc = ai.createAiEpk({ db, commands, authenticate: async () => userId, corsHeaders, tableName: "Tours", llm, search, fetchPage: async url => { read.push(url); return fetchPage(url); }, log: () => {} });

  // Find more before "Tell us who you are" has nothing to add to.
  assert.equal((await svc(event("POST", "/epk/ai/identify/more", {}))).statusCode, 409);
  const first = parse(await svc(event("POST", "/epk/ai/identify", { input: { artistName: "Eroticon", city: "San Francisco", links: [] } }))).draft;
  const firstCount = first.candidates.length;
  // A search result ending in "/" (most Bandcamp pages) is kept by its cleaned address, so ticking it keeps it.
  assert.ok(first.candidates.some(item => item.url === "https://eroticon.bandcamp.com"), "stored without the trailing slash");
  assert.deepEqual(parse(await svc(event("POST", "/epk/ai/confirm", { urls: ["https://eroticon.bandcamp.com/"] }))).draft.confirmed, ["https://eroticon.bandcamp.com"], "a ticked result is kept");

  const one = parse(await svc(event("POST", "/epk/ai/identify/more", {})));
  for (const q of ai.moreQueries({ artistName: "Eroticon" }, 0)) assert.ok(asked.includes(q), `asked: ${q}`);
  assert.ok(asked.some(q => /"Eroticon" music \(band OR DJ OR artist\) mix site:mixcloud\.com/.test(q)), "Mixcloud asked for mixes by name");
  for (const q of asked) assert.ok(/\bmusic\b/.test(q) && /band OR DJ OR artist/.test(q), `music words in "${q}"`);
  const added = one.draft.candidates.slice(firstCount);
  assert.deepEqual(added.map(item => item.url).sort(), ["https://open.spotify.com/artist/abc", "https://tidal.com/browse/artist/9", "https://www.mixcloud.com/eroticon/boiler-room-berlin"].sort(), "new pages only: no repeat (the first search's mix and Bandcamp page), no adult page");
  assert.ok(added.every(item => item.more === 1 && item.own === false));
  assert.equal(one.done, false);
  const two = parse(await svc(event("POST", "/epk/ai/identify/more", {})));
  assert.ok(two.draft.candidates.some(item => item.url === "https://www.songkick.com/artists/1-eroticon" && item.more === 2), "round two asks other places");
  assert.equal(two.done, true);
  const three = parse(await svc(event("POST", "/epk/ai/identify/more", {})));
  assert.equal(three.added, 0); assert.equal(three.done, true);

  // Tick 20 pages: all are kept for the EPK's links, the AI reads the first budget.maxPages.
  const extra = Array.from({ length: 14 }, (_, n) => `https://page${n}.example.com/eroticon`);
  const ticked = parse(await svc(event("POST", "/epk/ai/confirm", { urls: two.draft.candidates.map(item => item.url), add: extra.slice(0, 6) }))).draft.confirmed;
  assert.ok(ticked.length > ai.DEFAULT_BUDGET.maxConfirmed, `more than ${ai.DEFAULT_BUDGET.maxConfirmed} pages can be ticked (${ticked.length} of ${two.draft.candidates.length} + 6)`);
  read.length = 0; // identify opened pages to decide which are the act; count only what the build reads
  let job = parse(await svc(event("POST", "/epk/ai/build", {}))).job;
  for (let n = 0; n < 20 && !["draft_ready", "failed"].includes(job.status); n++) job = parse(await svc(event("POST", "/epk/ai/step", {}))).job;
  assert.equal(job.status, "draft_ready", JSON.stringify(job.error || ""));
  assert.ok(read.length <= ai.DEFAULT_BUDGET.maxPages, `the AI read ${read.length} pages`);
  const music = job.draft.kit.musicLinks;
  assert.ok(music.some(item => item.url === "https://www.mixcloud.com/eroticon/live-at-panorama-bar" && item.label === "Live at Panorama Bar"), `the Mixcloud mix by its own name: ${JSON.stringify(music)}`);
  assert.ok(music.some(item => item.url === "https://www.mixcloud.com/eroticon/boiler-room-berlin" && item.label === "Boiler Room Berlin DJ set"), "the mix Find more found, by its own name");
  assert.ok(music.some(item => /tidal\.com/.test(item.url)) && music.some(item => /open\.spotify\.com/.test(item.url)), "Spotify and Tidal pages listed");

  // Link names.
  assert.equal(ai.linkTitle("Eroticon | Spotify", "https://open.spotify.com/artist/abc"), "Eroticon");
  assert.equal(ai.linkTitle("Spotify", "https://open.spotify.com/artist/abc"), "Spotify");
  assert.equal(ai.linkTitle("", "https://www.mixcloud.com/x/"), "Mixcloud");
  console.log("AI EPK Find more: two rounds of other places asked by name with the music words (Mixcloud mixes, Spotify, Tidal, …), new pages only and no adult pages, a third ask does nothing; every ticked page is listed with its own title while the AI still reads at most the page budget.");
})().catch(error => { console.error(error); process.exit(1); });
