"use strict";
// AI EPK videos (owner 2026-11-20: "So you haven't check YouTube", "There is also some live stuff there. These are things
// all artist are going to expect from ai"; 30 Nov: "also need to search youtube for videos and such"). Fake DynamoDB,
// fake search, fake model; nothing here calls YouTube, Brave or Anthropic.
//   - "Is this you?" asks YouTube and Vimeo by name (with the music words, so no adult results), and lists the act's live
//     sets, videos and channel after the pages, marked as videos; adult and non-video results never join that list;
//   - ticked videos don't use up the pages the AI reads, and are never fetched;
//   - the draft's Video section lists them by their own titles, live sets first, then videos, then the channel.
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

  // Kinds and queries.
  assert.equal(ai.videoKind("https://www.youtube.com/@eroticon"), "channel");
  assert.equal(ai.videoKind("https://www.youtube.com/channel/UC123/videos"), "channel");
  assert.equal(ai.videoKind("https://www.youtube.com/watch?v=a1", "Eroticon live at Tresor 1998"), "live");
  assert.equal(ai.videoKind("https://www.youtube.com/watch?v=a2", "Eroticon - Signal (official video)"), "video");
  assert.equal(ai.videoKind("https://vimeo.com/1234", "Boiler Room set"), "live");
  const queries = ai.videoQueries({ artistName: "Eroticon" });
  assert.ok(queries.some(q => q.includes("site:youtube.com")) && queries.some(q => q.includes("site:vimeo.com")), "YouTube and Vimeo are both asked");
  for (const q of queries) assert.ok(/"Eroticon"/.test(q) && /\bmusic\b/.test(q) && /band OR DJ OR artist/.test(q), `music words in "${q}"`);
  assert.ok(ai.videoQueries({ artistName: "Eroticon", genre: "techno" }).every(q => /"Eroticon" techno/.test(q)), "the genre replaces 'music'");

  // Identify: pages first, then videos; adult and non-video results never become videos.
  const YT = id => `https://www.youtube.com/watch?v=${id}`;
  const asked = [];
  const search = { name: "fake", async search(query) {
    asked.push(query);
    if (/site:youtube\.com/.test(query) && / live /.test(query)) return [
      { url: YT("live1"), title: "Eroticon live at Tresor, Berlin 1998", snippet: "Full techno set", site: "youtube.com" },
      { url: YT("xxx"), title: "Eroticon xxx nsfw video", snippet: "", site: "youtube.com" },
      { url: "https://www.youtube.com/@eroticon", title: "Eroticon - YouTube", snippet: "Techno since 1988", site: "youtube.com" }];
    if (/site:youtube\.com/.test(query)) return [{ url: YT("vid1"), title: "Eroticon - Signal (official video)", snippet: "Music video", site: "youtube.com" }, { url: YT("live1"), title: "Eroticon live at Tresor, Berlin 1998", snippet: "", site: "youtube.com" }];
    if (/site:vimeo\.com/.test(query)) return [{ url: "https://vimeo.com/555", title: "Eroticon Boiler Room set", snippet: "DJ set", site: "vimeo.com" }];
    if (/site:bandcamp\.com/.test(query)) return [{ url: "https://eroticon.bandcamp.com/", title: "Eroticon", snippet: "Techno records", site: "bandcamp.com" }];
    return [{ url: "https://news.example.com/eroticon", title: "Eroticon in Berlin", snippet: "A techno record on vinyl", site: "news.example.com" }];
  } };
  const fetched = [];
  const fetchPage = async url => { fetched.push(url); return /bandcamp/.test(url) ? { ok: true, url, title: "Eroticon", text: "Eroticon, techno since 1988." } : { ok: false, reason: "unreachable" }; };
  const writes = [];
  const llm = { name: "fake", async complete(request) {
    if (request.purpose === "extract") return { model: "claude-haiku-4-5", usage: { input: 10, output: 10 }, json: { facts: ["First Record", "Second Record"].map(title => ({ kind: "release", title, year: "", label: "", text: "", sourceUrl: (request.user.match(/<page url="([^"]+)"/) || [])[1] || "" })) } };
    writes.push(request);
    return { model: "claude-sonnet-5-5", usage: { input: 10, output: 10 }, json: { shortPitch: "Techno since 1988", shortBio: "Techno out of Seattle since 1988.", bio: "Vinyl first came in 1996 on Sleeping Dragon Records, cut in Berlin, and the sets moved from Seattle warehouses to clubs across Europe.", bookingPitch: "p", checklist: [], look: "techno", factIds: [] } };
  } };
  const db = fakeDb();
  db.records.set(`${userId}|${ai.AI_EPK_KEYS.credits}`, { userId: { S: userId }, tourId: { S: ai.AI_EPK_KEYS.credits }, builds: { N: "1" } });
  const svc = ai.createAiEpk({ db, commands, authenticate: async () => userId, corsHeaders, tableName: "Tours", llm, search, fetchPage, log: () => {} });
  const found = parse(await svc(event("POST", "/epk/ai/identify", { input: { artistName: "Eroticon", city: "San Francisco", links: [] } }))).draft.candidates;
  for (const q of ai.videoQueries({ artistName: "Eroticon" })) assert.ok(asked.includes(q), `asked: ${q}`);
  const videos = found.filter(item => item.video), pagesFound = found.filter(item => !item.video);
  assert.ok(pagesFound.length >= 1 && found.indexOf(videos[0]) > found.indexOf(pagesFound.at(-1)), "pages first, then videos");
  assert.deepEqual(videos.map(item => [item.url, item.video]).sort(), [
    [YT("live1"), "live"], ["https://www.youtube.com/@eroticon", "channel"], [YT("vid1"), "video"], ["https://vimeo.com/555", "live"]].sort(), "each video once, marked by kind");
  assert.ok(!found.some(item => /xxx/.test(item.url)), "no adult video");
  assert.ok(videos.length <= ai.AI_EPK_MAX_VIDEOS);

  // Confirm: twelve pages plus four videos. Pages keep their cap; videos are kept on top.
  const extraPages = Array.from({ length: 12 }, (_, n) => `https://page${n}.example.com/eroticon`);
  const confirmed = parse(await svc(event("POST", "/epk/ai/confirm", { urls: [...pagesFound.map(item => item.url), ...videos.map(item => item.url)], add: extraPages.slice(0, 6) }))).draft.confirmed;
  assert.equal(confirmed.filter(url => ai.isVideoLink(url)).length, 4, "all four ticked videos are kept");
  assert.ok(confirmed.filter(url => !ai.isVideoLink(url)).length <= ai.DEFAULT_BUDGET.maxConfirmed, "pages keep their own cap");

  // Build: videos are never fetched, and fill the Video section by title, live sets first, channel last.
  let job = parse(await svc(event("POST", "/epk/ai/build", {}))).job;
  for (let n = 0; n < 14 && !["draft_ready", "failed"].includes(job.status); n++) job = parse(await svc(event("POST", "/epk/ai/step", {}))).job;
  assert.equal(job.status, "draft_ready", JSON.stringify(job.error || job.progress));
  assert.ok(!fetched.some(url => ai.isVideoLink(url)), "no video page is read");
  assert.deepEqual(job.draft.kit.videoLinks, [
    { label: "Eroticon live at Tresor, Berlin 1998", url: YT("live1") },
    { label: "Eroticon Boiler Room set", url: "https://vimeo.com/555" },
    { label: "Eroticon - Signal (official video)", url: YT("vid1") },
    { label: "YouTube channel", url: "https://www.youtube.com/@eroticon" }], "live sets first, then videos, then the channel");
  assert.ok(job.draft.aiFields.includes("videoLinks"));

  // A video the artist typed themselves is listed too, under its site's name.
  const typed = ai.buildDraft({ input: { artistName: "X", links: ["https://youtu.be/abc"] }, confirmed: [], facts: [], writing: { shortPitch: "", shortBio: "a", bio: "b", factIds: [], checklist: [] }, videos: [] });
  assert.equal(typed.kit.videoLinks.length, 1);
  console.log("AI EPK videos: YouTube and Vimeo asked by name with the music words, live sets / videos / channel listed after the pages (no adult results), ticked videos never read and outside the page cap, Video section named by title, live first.");
})().catch(error => { console.error(error); process.exit(1); });
