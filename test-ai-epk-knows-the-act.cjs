"use strict";
// Owner 2026-12-23: "its crap. its dont work i had to do it 5 or more time to get something kinda to work and then did it
// myself". His 19 real builds, replayed: five ticked pages (two of them Discogs, which only answers through its API), 18
// releases found on the streaming pages, records with their own pages, a review found by search, and another act of the same name.
// The writer must get all of it; nothing about the other act; a build with nothing to go on gives the credit back.
const assert = require("node:assert/strict");
(async () => {
  const ai = await import("./infrastructure/auth-api/ai-epk.mjs"), D = await import("./infrastructure/auth-api/epk-discogs.mjs");
  const user = "user_12345678", origin = "https://danzstak.com", BC = "https://eroticon.bandcamp.com";
  const LINKS = [`${BC}/album/latch-on`, `${BC}/album/spermbot`, "https://www.discogs.com/artist/248682-Eroticon", "https://www.discogs.com/release/12830682-x", "https://soundcloud.com/eroticon"];
  const REVIEW = "https://zine.example.com/eroticon-live", OTHER = "https://other-eroticon.example.com/", CLOSED = "https://closed.example.com/interview";
  const releases = Array.from({ length: 18 }, (_, n) => ({ site: "Deezer", kind: "release", title: n ? `Record ${n}` : "SpermBot", url: `https://www.deezer.com/album/${n + 1}`, year: String(2005 + n), label: "" }));
  const build = async ({ nothing = false, split = false, kit = null } = {}) => {
    const rows = new Map(), logs = [], reads = [], asks = [];
    class Cmd { constructor(input) { this.input = input; } } class Get extends Cmd {} class Put extends Cmd {} class Update extends Cmd {} class Transact extends Cmd {}
    const id = key => `${key.userId.S}|${key.tourId.S}`;
    const update = input => { const row = rows.get(id(input.Key)) || { ...input.Key }; for (const [, field, value] of input.UpdateExpression.matchAll(/(\w+) (:\w+)/g)) if (/^ADD/.test(input.UpdateExpression) && input.ExpressionAttributeValues[value]?.N) row[field] = { N: String(Number(row[field]?.N || 0) + Number(input.ExpressionAttributeValues[value].N)) }; rows.set(id(input.Key), row); };
    const db = { async send(command) {
      if (command instanceof Get) return { Item: rows.get(id(command.input.Key)) };
      if (command instanceof Put) { rows.set(id(command.input.Item), command.input.Item); return {}; }
      if (command instanceof Update) { update(command.input); return {}; }
      for (const item of command.input.TransactItems) item.Put ? rows.set(id(item.Put.Item), item.Put.Item) : update(item.Update);
      return {};
    } };
    rows.set(`${user}|${ai.AI_EPK_KEYS.credits}`, { userId: { S: user }, tourId: { S: ai.AI_EPK_KEYS.credits }, builds: { N: "1" }, purchasedBuilds: { N: "1" } });
    let refused = 0; const written = [];
    const llm = { async complete(request) {
      const answer = json => ({ model: "claude-haiku-4-5", usage: { input: 100, output: 50 }, json });
      if (request.schema?.properties?.mine) { const lines = request.user.split("<pages>\n")[1].split("\n</pages>")[0].split("\n"); return answer({ mine: lines.map((line, n) => line.includes(OTHER) ? -1 : n).filter(n => n >= 0) }); }
      if (request.purpose === "extract") {
        asks.push(request.user);
        const urls = [...request.user.matchAll(/<page url="([^"]+)">/g)].map(m => m[1]);
        if (split && urls.length > 1) { refused += 1; throw new Error("The answer was cut off."); }
        if (nothing) return answer({ facts: [] });
        return answer({ facts: urls.flatMap(url => url === REVIEW ? [{ kind: "press", outlet: "Zine", quote: "The floor never stopped.", sourceUrl: url }, { kind: "show", text: "Warehouse, Seattle, 1996", sourceUrl: url }] : url.includes("discogs") ? [{ kind: "release", title: "First Twelve", year: "1996", label: "Sleeping Dragon Records", sourceUrl: url }] : url.endsWith("/spermbot") ? [{ kind: "release", title: "SPERMBOT", label: "Sleeping Dragon Records", text: "EP", sourceUrl: url }] : url === CLOSED ? [{ kind: "achievement", text: "Thirty years of techno", sourceUrl: url }] : []) });
      }
      written.push(request.user);
      return { model: "claude-sonnet-5-5", usage: { input: 100, output: 100 }, json: { shortPitch: "Techno since 1996", shortBio: "First Twelve came out on Sleeping Dragon Records in 1996.", bio: "Vinyl first, on Sleeping Dragon Records, and a warehouse in Seattle that never emptied.", bookingPitch: "Book the night.", checklist: [], look: "techno", factIds: ["f1"] } };
    } };
    const fetchPage = async url => { reads.push(url); if (nothing || url === CLOSED) return { ok: false, reason: "robots" }; return { ok: true, url, title: "Eroticon", text: `Words on ${url}`, pictures: [], records: url === LINKS[0] ? [`${BC}/album/night-drive`] : [] }; };
    const search = { async search() { return nothing ? [] : [{ url: REVIEW, title: "Eroticon live review", snippet: "techno", site: "zine.example.com" }, { url: OTHER, title: "Eroticon band", snippet: "a rock band", site: "other-eroticon.example.com" }, { url: CLOSED, title: "Eroticon interview", snippet: "Thirty years of techno with Eroticon", site: "closed.example.com" }]; } };
    const service = ai.createAiEpk({ db, commands: { GetItemCommand: Get, PutItemCommand: Put, UpdateItemCommand: Update, TransactWriteItemsCommand: Transact }, authenticate: async () => user, corsHeaders: o => ({ "access-control-allow-origin": o }), tableName: "T", llm, search, fetchPage, limit: { take: async () => ({ ok: true, usedAt: 1 }), giveBack: async () => {}, status: async () => ({ usesLeft: 3 }), refusal: () => ({}) },
      findStreaming: async () => ({ releases: nothing ? [] : releases }), discogs: async () => nothing ? null : { url: LINKS[2], title: "Eroticon on Discogs", text: "First release 1996", sites: [], members: [], aliases: [], labels: ["Sleeping Dragon Records"] }, log: (...args) => logs.push(args) });
    const send = async (method, path, body) => JSON.parse((await service({ requestContext: { http: { method } }, rawPath: path, headers: { origin }, body: body ? JSON.stringify(body) : "" })).body);
    // The draft as an earlier build left it: the five old pages. A redesign must look again, not only re-read these.
    rows.set(`${user}|${ai.AI_EPK_KEYS.draft}`, { userId: { S: user }, tourId: { S: ai.AI_EPK_KEYS.draft }, data: { S: JSON.stringify({ input: { artistName: "Eroticon", city: "San Francisco", genre: "techno", actType: "dj", links: [] }, candidates: LINKS.map(url => ({ url, title: "x" })), confirmed: LINKS }) } });
    let { job } = await send("POST", "/epk/ai/build", kit ? { kind: "redesign", kit } : {}), steps = 0;
    while (!["draft_ready", "failed"].includes(job.status) && steps++ < 40) job = (await send("POST", "/epk/ai/step", {})).job;
    return { job, written, asks, reads, refused, credits: rows.get(`${user}|${ai.AI_EPK_KEYS.credits}`) };
  };

  for (const kit of [null, { bio: "Eroticon has made techno since 1988. ".repeat(14) }]) {
    const { job, written, asks, reads } = await build({ kit });
    assert.equal(job.status, "draft_ready", job.error);
    const facts = written[0];
    for (const release of releases.slice(1)) assert.ok(facts.includes(`${release.title} | ${release.year}`), `${release.title} reaches the writer`);
    assert.match(facts, /First Twelve \| 1996 \| Sleeping Dragon Records/); assert.match(facts, /The floor never stopped|Zine/); assert.match(facts, /Warehouse, Seattle, 1996/); assert.match(facts, /Thirty years of techno/, "a page that won't be read still counts by what the search said");
    assert.match(facts, /SpermBot \| EP \| 2005 \| Sleeping Dragon Records/, "one record found twice is one fact with both halves");
    assert.ok(facts.indexOf("First Twelve") < facts.indexOf("Record 1 "), "oldest first");
    assert.ok(asks.some(ask => ask.includes(`${BC}/album/night-drive`)), "a record's own page is read for its words, not only its cover");
    assert.ok(!asks.some(ask => ask.includes(OTHER)), "the other act of the same name never reaches the facts");
    assert.ok(!reads.some(url => /discogs/.test(url)), "Discogs is asked through its API, never as a page");
    assert.equal(job.draft.kit.releases.length, 19); assert.match(job.draft.kit.releases[0], /First Twelve/);
    assert.ok(job.alsoFound.some(item => item.url === OTHER) && !job.alsoFound.some(item => item.url === REVIEW));
  }
  const cut = await build({ split: true }); assert.equal(cut.job.status, "draft_ready", cut.job.error); assert.ok(cut.refused > 0, "too much at once: the pages are read again in smaller groups");
  const none = await build({ nothing: true });
  assert.equal(none.job.status, "failed"); assert.equal(none.job.error, ai.AI_EPK_THIN_ERROR); assert.equal(none.job.restored, true); assert.equal(none.credits.builds.N, "1", "nothing is used up"); assert.equal(none.written.length, 0, "no filler is written");

  // Discogs: the key goes in the header, to Discogs only; a refusal is logged (it was silent for three weeks).
  const sent = [], told = [], web = status => async (url, options) => { sent.push(options.headers); return { ok: status === 200, status, headers: { get: () => "application/json" }, text: async () => "{\"name\":\"Eroticon\"}" }; };
  const dns = async () => [{ address: "93.184.216.34", family: 4 }];
  assert.equal((await D.safeFetchDiscogs({ fetcher: web(200), resolver: dns, token: async () => "abc" })("/artists/1")).name, "Eroticon"); assert.equal(sent[0].authorization, "Discogs token=abc");
  assert.equal(await D.safeFetchDiscogs({ fetcher: web(401), resolver: dns, log: (...args) => told.push(args) })("/artists/1"), null); assert.equal(sent[1].authorization, undefined); assert.deepEqual(told, [["discogs refused", { status: 401, key: false }]]);
  const fs = require("node:fs"), index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), words = fs.readFileSync("assets/i18n-music.js", "utf8");
  assert.match(index, /safeFetchDiscogs\(\{ token: discogsToken/); assert.match(index, /optionalAiSecret\("danzstak\/discogs\/token"/); assert.match(deploy, /DanzStakDiscogsKeyRead/); assert.match(deploy, /secret:danzstak\/discogs\/token-\*/);
  for (const line of [ai.AI_EPK_THIN_ERROR, "Discogs didn't answer, so it isn't in this draft."]) assert.equal(words.split(JSON.stringify(line)).length - 1, 3, `in Italian, French and Spanish: ${line}`);
  console.log("The AI EPK writes from everything it finds: 19 releases, Discogs, records' own pages and reviews; never another act; nothing to go on gives the credit back.");
})().catch(error => { console.error(error); process.exit(1); });
