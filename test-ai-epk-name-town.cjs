"use strict";
// AI EPK from a name and a home town (owner 2026-12-03: "ai should scour the web and use the social download data to build
// the epk. user should add artist name and home town and ai does the rest better than a human", "users should not have to
// select anything unless its wrong data"). Fake DynamoDB, fake search, fake model.
//   - identify needs the act name and home town; the AI decides which pages are the act (no "Is this you?"); another act with
//     the same name is left out; the links the member posted on Facebook join the list and count as evidence;
//   - without the AI's answer, the member's own links and what they posted themselves are used;
//   - 10 starts a day; the Facebook text is capped and read first in the build, sourced to the download, and a press quote
//     from it never links to the made-up source address.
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

  // cleanSocial: only text and https links, capped.
  assert.equal(ai.cleanSocial(null), null);
  assert.equal(ai.cleanSocial({ digest: "short" }), null, "too little to read");
  const big = ai.cleanSocial({ digest: "x".repeat(ai.SOCIAL_MAX_CHARS + 5000), music: [{ url: "http://insecure.example/a" }, { url: "https://eroticon.bandcamp.com/album/latch-on", title: "Latch On" }] });
  assert.equal(big.digest.length, ai.SOCIAL_MAX_CHARS); assert.deepEqual(big.music.map(item => item.url), ["https://eroticon.bandcamp.com/album/latch-on"]);

  const search = { name: "fake", async search(query) {
    if (/site:youtube\.com/.test(query)) return [{ url: "https://www.youtube.com/watch?v=live1", title: "Eroticon live at Tresor 1998", snippet: "", site: "youtube.com" }];
    return [
      { url: "https://eroticon.bandcamp.com/", title: "Eroticon", snippet: "Techno out of San Francisco since 1988", site: "bandcamp.com" },
      { url: "https://other-eroticon.example.com/", title: "Eroticon (Polish metal band)", snippet: "Death metal from Kraków", site: "other-eroticon.example.com" }];
  } };
  const matchCalls = [], extracts = [];
  let matchMode = "ok";
  const llm = { name: "fake", async complete(request) {
    if (request.schema?.properties?.mine) {
      matchCalls.push(request);
      if (matchMode === "fail") throw new Error("provider down");
      const lines = request.user.split("<pages>\n")[1].split("\n</pages>")[0].split("\n");
      return { model: "claude-haiku-4-5", usage: { input: 10, output: 5 }, json: { mine: lines.map((line, index) => /Polish metal/.test(line) ? -1 : index).filter(n => n >= 0).concat([99, -3]) } };
    }
    if (request.purpose === "extract") {
      extracts.push(request);
      return { model: "claude-haiku-4-5", usage: { input: 10, output: 10 }, json: { facts: [{ kind: "press", text: "", title: "", year: "", label: "", outlet: "SF Weekly", date: "2019", quote: "A legend of the underground.", sourceUrl: ai.SOCIAL_SOURCE }, { kind: "show", text: "Kilowatt, San Francisco", title: "", year: "2026", label: "", outlet: "", date: "", quote: "", sourceUrl: ai.SOCIAL_SOURCE }] } };
    }
    return { model: "claude-sonnet-5-5", usage: { input: 10, output: 10 }, json: { shortPitch: "Techno since 1988", shortBio: "Techno out of San Francisco since 1988.", bio: "Played the Kilowatt in 2026.", factIds: [], checklist: [], bookingPitch: "", look: "techno" } };
  } };
  const db = fakeDb();
  db.records.set(`${userId}|${ai.AI_EPK_KEYS.credits}`, { userId: { S: userId }, tourId: { S: ai.AI_EPK_KEYS.credits }, builds: { N: "1" } });
  const pagesRead = [];
  const fetchPage = async url => { pagesRead.push(url); return { ok: true, url, title: "Eroticon", text: "Eroticon, techno since 1988." }; };
  const svc = ai.createAiEpk({ db, commands, authenticate: async () => userId, corsHeaders, tableName: "Tours", llm, search, fetchPage, log: () => {} });

  assert.equal((await svc(event("POST", "/epk/ai/identify", { input: { artistName: "Eroticon", links: [] } }))).statusCode, 400, "a name alone is not enough");
  const social = { digest: "2026-11-20 | timeline | Tonight at the Kilowatt, SF!\n2019-05-01 | page | SF Weekly called us a legend of the underground", music: [{ url: "https://eroticon.bandcamp.com/album/latch-on", title: "Latch On" }], video: [] };
  const res = await svc(event("POST", "/epk/ai/identify", { input: { artistName: "Eroticon", city: "San Francisco", links: [] }, social }));
  assert.equal(res.statusCode, 200);
  const draft = parse(res).draft;
  assert.equal(draft.auto, true, "the AI decided");
  assert.ok(draft.confirmed.includes("https://eroticon.bandcamp.com") && draft.confirmed.includes("https://www.youtube.com/watch?v=live1"), "the act's pages and video are picked");
  assert.ok(!draft.confirmed.some(url => /other-eroticon/.test(url)), "the other act with the same name is left out");
  assert.ok(draft.candidates.some(item => item.social && /latch-on/.test(item.url)), "a link the member posted on Facebook joins the list, marked");
  assert.match(matchCalls[0].user, /home town: San Francisco/); assert.match(matchCalls[0].user, /posted by the act on Facebook/); assert.match(matchCalls[0].user, /<own_facebook>[\s\S]*Kilowatt/);
  assert.equal(draft.social.chars, social.digest.length, "the browser is told the download was taken, not sent it back");

  // Build: the Facebook text is read first, sourced to the download; a quote from it links nowhere.
  let job = parse(await svc(event("POST", "/epk/ai/build", {}))).job;
  for (let n = 0; n < 14 && !["draft_ready", "failed"].includes(job.status); n++) job = parse(await svc(event("POST", "/epk/ai/step", {}))).job;
  assert.equal(job.status, "draft_ready", JSON.stringify(job.error || job.progress));
  assert.match(extracts[0].user, new RegExp(`<page url="${ai.SOCIAL_SOURCE.replace(/[./]/g, "\\$&")}">[\\s\\S]*Kilowatt`), "the download is read first, as a page");
  assert.ok(!pagesRead.includes(ai.SOCIAL_SOURCE), "the made-up address is never fetched");
  assert.equal(job.draft.kit.pressQuotes[0].url, "", "a quote from the download links nowhere");
  assert.ok(job.draft.kit.notableShows.some(show => /Kilowatt/.test(show)));

  // Without the AI's answer: the member's own links and what they posted themselves.
  matchMode = "fail";
  const fallback = parse(await svc(event("POST", "/epk/ai/identify", { input: { artistName: "Eroticon", city: "San Francisco", links: ["https://eroticon.example.com"] }, social }))).draft;
  assert.deepEqual(fallback.confirmed.sort(), ["https://eroticon.bandcamp.com/album/latch-on", "https://eroticon.example.com"].sort(), "own links + posted links only");

  // 3 starts every 24 hours (owner 2026-12-07), rolling.
  const db2 = fakeDb(), svc2 = ai.createAiEpk({ db: { ...db2, send: async command => { const out = await db2.send(command); if (command instanceof UpdateItemCommand && command.input.ReturnValues) { const item = db2.records.get(db2.keyOf(command.input.Key)); return { Attributes: item }; } return out; } }, commands, authenticate: async () => userId, corsHeaders, tableName: "Tours", llm, search, fetchPage, log: () => {} });
  matchMode = "ok";
  let last;
  for (let n = 0; n <= ai.IDENTIFY_PER_DAY; n++) last = await svc2(event("POST", "/epk/ai/identify", { input: { artistName: "Eroticon", city: "San Francisco", links: [] } }));
  assert.equal(last.statusCode, 429, "the 4th start in 24 hours waits"); assert.match(JSON.parse(last.body).error, /The next one opens in/);
  console.log("AI EPK from name and home town: the AI picks the act's pages (not the other act), Facebook links as evidence, fallback to own and posted links, the download read first and sourced to it, 3 starts every 24 hours.");
})().catch(error => { console.error(error); process.exit(1); });
