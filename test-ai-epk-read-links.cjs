"use strict";
// The AI EPK opens the links before deciding (owner 2026-12-03: "the ai needs to able to read the links and such that are
// not in the data and go and open those links and read the pages and see if they go in the epk select or not"):
//   - the Facebook download's other outside links (articles, venues, labels) on posts about music are sent, never social
//     sites, shorteners, shops or maps; the server keeps them (https only, 40 at most);
//   - readForMatch opens the links the act posted first, then search results, at most 18, 6 at a time, and stops at its
//     time limit (a hanging site never holds the screen);
//   - what each page says goes to the AI that decides, and is not kept in the saved draft.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const core = require("./assets/epk-facebook-core.js");

(async () => {
  const ai = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/ai-epk.mjs")).href);

  // The download: other links on music posts only, never social sites or shorteners.
  const post = (ts, text, url, title = "") => ({ timestamp: ts, data: [{ post: text }], attachments: [{ data: [{ external_context: { url, name: title } }] }] });
  const posts = [
    post(1764000000, "Great review of our show at Tresor", "https://www.residentadvisor.net/reviews/1234", "Eroticon at Tresor"),
    post(1763900000, "Our new record is out", "https://instagram.com/p/abc"),
    post(1763800000, "Our new record on the label", "https://bit.ly/xyz"),
    post(1763700000, "Look at my dog", "https://dogs.example.com/fido"),
    post(1763600000, "Interview on the radio today", "https://kalx.berkeley.edu/interviews/eroticon")
  ];
  const scanned = core.scan([{ name: "your_activity_across_facebook/posts/your_posts__check_ins__photos_and_videos_1.json", data: posts }]);
  assert.deepEqual(scanned.other.map(link => link.url).sort(), ["https://kalx.berkeley.edu/interviews/eroticon", "https://www.residentadvisor.net/reviews/1234"], JSON.stringify(scanned.other));

  // The server keeps them, https only.
  const social = ai.cleanSocial({ digest: "", other: [{ url: "http://insecure.example/a" }, { url: "https://kalx.berkeley.edu/interviews/eroticon", title: "KALX" }] });
  assert.deepEqual(social.other.map(item => item.url), ["https://kalx.berkeley.edu/interviews/eroticon"]);

  // readForMatch: posted links first, the limit, and the time limit.
  const opened = [];
  const items = Array.from({ length: 25 }, (_, n) => ({ url: `https://site${n}.example.com/`, social: n >= 20 }));
  const count = await ai.readForMatch(items, async url => { opened.push(url); return { ok: true, title: "Eroticon live", text: `Page ${url} about Eroticon, techno from San Francisco. ${"words ".repeat(400)}` }; });
  assert.equal(count, ai.MATCH_READ_MAX); assert.equal(opened.length, ai.MATCH_READ_MAX);
  assert.ok(opened.slice(0, 5).every(url => /site2[0-4]/.test(url)), "the links the act posted are opened first");
  assert.ok(items[20].read.startsWith("Eroticon live. Page"), "title then text"); assert.ok(items[20].read.length <= ai.MATCH_READ_CHARS);
  const slow = [{ url: "https://hangs.example.com/" }, { url: "https://fast.example.com/" }];
  const started = Date.now();
  const got = await ai.readForMatch(slow, url => /hangs/.test(url) ? new Promise(() => {}) : Promise.resolve({ ok: true, title: "", text: "fast page" }), { ms: 300 });
  assert.ok(Date.now() - started < 1500, "a hanging site never holds the screen"); assert.equal(got, 1); assert.equal(slow[1].read, "fast page"); assert.equal(slow[0].read, undefined);
  await ai.readForMatch([{ url: "https://down.example.com/" }], async () => { throw new Error("down"); }); // never throws

  // matchList carries what the page says.
  assert.match(ai.matchList([{ url: "https://a.example.com/", title: "A", read: "About Eroticon from San Francisco" }]), /the page says: About Eroticon from San Francisco/);

  // identify: the pages are read before the AI decides; the text is not saved with the draft.
  class Command { constructor(input) { this.input = input; } }
  class GetItemCommand extends Command {} class PutItemCommand extends Command {} class UpdateItemCommand extends Command {} class TransactWriteItemsCommand extends Command {} class QueryCommand extends Command {}
  const saved = new Map();
  const db = { async send(command) {
    const key = input => `${(input.Key || input.Item).userId.S}|${(input.Key || input.Item).tourId.S}`;
    if (command instanceof GetItemCommand) return { Item: saved.get(key(command.input)) };
    if (command instanceof PutItemCommand) { saved.set(key(command.input), command.input.Item); return {}; }
    if (command instanceof UpdateItemCommand) return { Attributes: { n: { N: "1" } } };
    return {};
  } };
  const userId = "user_12345678", origin = "https://danzstak.com";
  const search = { async search(query) { return /youtube|vimeo/.test(query) ? [] : [
    { url: "https://eroticon.bandcamp.com/", title: "Eroticon", snippet: "", site: "bandcamp.com" },
    { url: "https://www.discogs.com/artist/999-Eroticon-2", title: "Eroticon (2)", snippet: "", site: "discogs.com" }]; } };
  const pages = { "https://eroticon.bandcamp.com": "Eroticon. Techno from San Francisco since 1988, Sleeping Dragon Records.", "https://www.discogs.com/artist/999-Eroticon-2": "Eroticon is a death metal band from Kraków, Poland.", "https://kalx.berkeley.edu/interviews/eroticon": "KALX interview: Eroticon talks San Francisco techno." };
  let matchUser = "";
  const llm = { async complete(request) {
    matchUser = request.user;
    const lines = request.user.split("<pages>\n")[1].split("\n</pages>")[0].split("\n");
    return { json: { mine: lines.map((line, n) => /San Francisco/.test(line) ? n : -1).filter(n => n >= 0) } };
  } };
  const fetchPage = async url => { const body = pages[url.replace(/\/$/, "")]; return body ? { ok: true, url, title: "", text: body } : { ok: false, reason: "unreachable" }; };
  const svc = ai.createAiEpk({ db, commands: { GetItemCommand, PutItemCommand, UpdateItemCommand, TransactWriteItemsCommand, QueryCommand }, authenticate: async () => userId, corsHeaders: o => ({ "access-control-allow-origin": o }), tableName: "Tours", llm, search, fetchPage, log: () => {} });
  const res = await svc({ requestContext: { http: { method: "POST" } }, rawPath: "/epk/ai/identify", headers: { origin }, body: JSON.stringify({ input: { artistName: "Eroticon", city: "San Francisco", links: [] }, social: { digest: "", other: [{ url: "https://kalx.berkeley.edu/interviews/eroticon", title: "KALX" }] } }) });
  assert.equal(res.statusCode, 200, res.body);
  const draft = JSON.parse(res.body).draft;
  assert.match(matchUser, /the page says: Eroticon is a death metal band from Kraków/, "the AI decides on what the page says");
  assert.ok(draft.confirmed.includes("https://kalx.berkeley.edu/interviews/eroticon") && draft.confirmed.some(url => /bandcamp/.test(url)), JSON.stringify(draft.confirmed));
  assert.ok(!draft.confirmed.some(url => /Eroticon-2/.test(url)), "the other act, told apart by its own page, is left out");
  assert.ok(draft.pagesRead >= 3);
  assert.ok(!JSON.stringify(JSON.parse(saved.get(`${userId}|${ai.AI_EPK_KEYS.draft}`).data.S)).includes("death metal"), "what a page says is not kept in the draft");
  console.log("AI EPK reads the links before deciding: Facebook's other music links sent (no social sites, shorteners or off-topic posts), posted links opened first, 18 at most within 7 s, a hanging site never waits, the AI decides on what each page says, nothing of it saved.");
})().catch(error => { console.error(error); process.exit(1); });
