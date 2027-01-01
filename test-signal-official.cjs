"use strict";
// SIGNAL-OFFICIAL, the weekly update (spec 53 Part 4d; owner 23 Dec 2026: "Sigmund should be doing danzstak
// publicity"). Sigmund publishes DanzStak's own update on The Signal through a direct invoke. Checks:
// - it publishes as the official account, tagged official, with the DanzStak logo and "Sigmund for DanzStak";
// - no waiting time between stories (owner 1 Jan 2027: "get rid of that rule"): a second, a third right after all go out;
// - a story's words may link whole https:// pages (credits, organisers); any other outside link, a missing or too long field and a number of members or places are refused with a plain reason;
// - one admin-log line, written with the story; a draft publishes nothing;
// - a web request can never start it, whatever its "source" says; Admin's view and Take down are owner only;
// - an owner can take it down from Admin and from the story's page, and only official updates.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");

(async () => {
  const P = await import("./infrastructure/auth-api/official-publicity.mjs");
  const S = await import("./infrastructure/auth-api/signal.mjs");
  const official = "11111111-1111-4111-8111-111111111111", owner = "22222222-2222-4222-8222-222222222222", member = "33333333-3333-4333-8333-333333333333";
  const origin = "https://danzstak.com", DAY = 86400000;
  let clock = Date.parse("2026-12-24T18:00:00Z"), session = null, account = official, pausedNow = false;
  const rows = new Map(), keyOf = key => `${key.userId.S}|${key.tourId.S}`, attempts = new Map(), logged = [];
  class Get { constructor(input) { this.input = input; } } class Put extends Get {} class Query extends Get {} class Del extends Get {} class Update extends Get {} class Transact extends Get {}
  const allowed = put => { const old = rows.get(keyOf(put.Item)); if (!old) return true; return /untilMs <= :now/.test(put.ConditionExpression || "") && Number(old.untilMs.N) <= Number(put.ExpressionAttributeValues[":now"].N); };
  const db = { async send(command) {
    const input = command.input;
    if (command instanceof Transact) { const puts = input.TransactItems.map(item => item.Put); if (!puts.every(allowed)) throw Object.assign(new Error("no"), { name: "TransactionCanceledException" }); for (const put of puts) rows.set(keyOf(put.Item), put.Item); return {}; }
    if (command instanceof Put) { rows.set(keyOf(input.Item), input.Item); return {}; }
    if (command instanceof Del) { rows.delete(keyOf(input.Key)); return {}; }
    if (command instanceof Update) return {};
    if (command instanceof Query) { const values = input.ExpressionAttributeValues, pk = (values[":p"] || values[":u"]).S; return { Items: [...rows.values()].filter(item => item.userId.S === pk).sort((a, b) => b.tourId.S.localeCompare(a.tourId.S)).slice(0, input.Limit || 1000) }; }
    return { Item: rows.get(keyOf(input.Key)) };
  } };
  const cors = () => ({ "access-control-allow-origin": origin }), allowedOrigins = new Set([origin]);
  const signal = S.createSignal({ db, commands: { GetItemCommand: Get, PutItemCommand: Put, QueryCommand: Query, DeleteItemCommand: Del, UpdateItemCommand: Update, TransactWriteItemsCommand: Transact }, tableName: "T", authenticate: async () => session, corsHeaders: cors, allowedOrigins, epkOf: async () => null, isOwner: async id => [official, owner].includes(id), clock: () => clock });
  const publicity = P.createPublicity({
    officialAccount: async () => account, paused: async () => pausedNow, signal, newsletter: { latestOf: async () => null },
    store: { readAttempt: async kind => attempts.get(kind) || null, saveAttempt: async (kind, value) => { attempts.set(kind, value); }, clearAttempt: async kind => { attempts.delete(kind); }, log: async line => { logged.push(line); } },
    authenticate: async () => session, isOwner: async id => [official, owner].includes(id), corsHeaders: cors, allowedOrigins, clock: () => clock
  });
  const story = { kind: "news", headline: "What's new on DanzStak this week", town: "San Francisco", language: "en", link: "https://danzstak.com/ideas.html", body: "Sigmund now reads press kits and tells you what to fix.\n\nOpen Ask Sigmund and paste yours. Read more at https://danzstak.com/sigmund.html." };
  const send = (change = {}, more = {}) => publicity.invoke({ source: "danzstak.signal-update", story: { ...story, ...change }, ...more });
  const stories = () => [...rows.values()].filter(item => item.userId.S === "signal"), logs = () => [...rows.values()].filter(item => item.userId.S === "ops-log");

  // Refused, with a plain reason, and nothing published.
  const refused = async (change, pattern) => { const answer = await send(change); assert.equal(answer.refused, true, JSON.stringify(change).slice(0, 90)); assert.match(answer.why, pattern); assert.equal(answer.id, undefined); };
  for (const field of ["kind", "headline", "town", "body", "link", "language"]) { await refused({ [field]: "" }, new RegExp(`${field} is missing`)); await refused({ [field]: undefined }, /is missing/); }
  await refused({ kind: "gossip" }, /has to be one of/); await refused({ language: "xx" }, /language has to be one of/);
  await refused({ headline: "x".repeat(121) }, /120 characters/); await refused({ body: "x".repeat(8001) }, /8000 characters/); await refused({ town: "x".repeat(61) }, /town short/);
  for (const link of ["http://danzstak.com", "https://danzstak.com@evil.test/", "https://danzstak.com:8443/", "javascript:alert(1)", "danzstak.com/x", "https://localhost/"]) await refused({ link }, /whole https:\/\/ address/);
  for (const link of ["https://example.com/x", "https://api.danzstak.com/x", "https://www.nme.com/news/music/x"]) assert.ok(P.checkUpdate({ ...story, link }).story, `a story may link its source: ${link}`);
  for (const link of ["www.example.org", "example.com", "bit.ly/abc", "someone@example.com", "http://danzstak.com", "http://example.com/x", "https://user:pw@example.com/", "https://example.com:8443/"]) await refused({ body: `${story.body} See ${link}.` }, /has a link that isn't on https:\/\/danzstak\.com/);
  for (const link of ["https://example.com/x", "https://www.stereogum.com/2484116/news"]) assert.ok(P.checkUpdate({ ...story, body: `${story.body} (Source: ${link})` }).story, `a whole https link is fine in a story: ${link}`);
  await refused({ headline: "Read it at https://example.com/x" }, /headline has a link/);
  for (const count of ["1,200 members", "over 300 new clubs", "two thousand venues", "hundreds of record shops", "2.5 million people", "più di 300 locali", "1 200 membres", "miles de artistas"]) await refused({ body: `${story.body} We now have ${count}.` }, /number of members or places/);
  await refused({ headline: "DanzStak passes 250 members" }, /headline gives a number of members/);
  assert.equal(P.memberCount("Everything in one place for bands. From 24 December members can add 3 tracks for $9.90 a month."), "", "a date, a price and one place aren't counts");
  assert.equal(P.outsideLink("Write to support@danzstak.com or open danzstak.com/ideas.html."), "");
  account = ""; await refused({}, /account wasn't found/); account = official;
  pausedNow = true; await refused({}, /paused/); pausedNow = false;
  assert.equal(stories().length, 0, "nothing refused was published"); assert.equal(logs().length, 0);
  assert.equal(attempts.get("update").state, "refused", "Admin shows the refusal");
  assert.deepEqual(await send({}, { draft: true }), { drafted: true }); assert.equal(stories().length, 0, "a draft publishes nothing"); assert.equal(attempts.get("update").state, "drafted");

  // Published as the official account.
  const made = await send();
  assert.match(made.url, /^https:\/\/danzstak\.com\/signal\/[a-z0-9]{8,12}-[a-f0-9]{8}$/); assert.ok(made.url.endsWith(made.id));
  assert.equal(stories().length, 1);
  const row = stories()[0];
  assert.equal(row.ownerId.S, official); assert.equal(row.official.S, "danzstak"); assert.equal(row.act.S, "Sigmund for DanzStak"); assert.equal(row.city.S, "San Francisco");
  const shown = S.publicStory(row);
  assert.equal(shown.byline, "danzstak"); assert.match(shown.picture, /danzstak/i, "the DanzStak logo"); assert.equal(shown.photo, ""); assert.equal(JSON.stringify(shown).includes(official), false, "never the account id");
  assert.equal(logs().length, 1, "one admin-log line"); assert.equal(logs()[0].action.S, "publicity_update"); assert.equal(logs()[0].by.S, "sigmund"); assert.equal(logs()[0].note.S, story.headline);
  const long = { ...story, body: "Words. ".repeat(900).trim() }; assert.ok(P.checkUpdate(long).story, "600 words and more fit"); assert.ok(S.cleanStory({ ...long, city: "X" }).error, "a member's story keeps its own limit");

  // The page: byline, Take down's script on official updates only, and its own content policy.
  const page = S.articlePage(S.publicStory(row)), plain = S.articlePage({ ...S.publicStory(row), byline: "" });
  assert.ok(page.body.includes("Sigmund for DanzStak")); assert.match(page.body, /"@type":"Organization","name":"DanzStak"/);
  assert.ok(page.body.includes(`<div id="sgOfficial" data-story="${made.id}" hidden></div><script src="https://danzstak.com/assets/signal-official.js?v=`));
  assert.match(page.headers["content-security-policy"], /script-src https:\/\/danzstak\.com\/assets\/signal-official\.js; connect-src https:\/\/api\.danzstak\.com$/);
  assert.ok(page.body.includes("sg-art__brandlogo") && page.body.includes("danzstak-d-icon"), "logo on by default");
  // Logo off (owner 24 Dec): no DanzStak logo at the top of the page; the share card stands in; anything but on/off is refused.
  assert.equal(P.checkUpdate({ ...story, logo: "off" }).story.noLogo, true); assert.equal(P.checkUpdate({ ...story, logo: "on" }).story.noLogo, undefined);
  assert.match(P.checkUpdate({ ...story, logo: "maybe" }).why, /logo has to be on or off/);
  const bare = S.publicStory({ ...row, noLogo: { BOOL: true } }), barePage = S.articlePage(bare);
  assert.equal(bare.noLogo, true); assert.match(bare.picture, /signal-share-card/); assert.equal(/danzstak-d-icon|sg-art__brandlogo|sg-art__logo/.test(barePage.body), false, "no logo at the top");
  assert.ok(barePage.body.includes("Sigmund for DanzStak"), "the byline stays");
  assert.equal(S.publicStory({ ...row, noLogo: { BOOL: true }, official: { S: "" } }).noLogo, undefined, "only DanzStak's own updates");
  assert.equal(/signal-official/.test(plain.body), false); assert.equal(/script-src/.test(plain.headers["content-security-policy"]), false, "a member's story still runs no script");

  // Admin: owners only, checked on the server.
  const call = (method, body, { from = origin, query = {} } = {}) => publicity.handle({ requestContext: { http: { method } }, headers: { origin: from }, queryStringParameters: query, body: body ? JSON.stringify(body) : undefined }, method, "/ops/sigmund");
  const view = () => call("GET", null, { query: { view: "publicity" } });
  session = null; assert.equal((await view()).statusCode, 401);
  session = { userId: member }; assert.equal((await view()).statusCode, 403); assert.equal((await call("POST", { action: "publicity-take-down", id: made.id })).statusCode, 403); assert.equal(stories().length, 1);
  session = { userId: owner }; assert.equal((await call("POST", { action: "publicity-take-down", id: made.id }, { from: "https://evil.test" })).statusCode, 403);
  assert.equal(await call("GET", null), null, "Sigmund's own tab is left to his tasks"); assert.equal(await call("POST", { action: "start" }), null); assert.equal(await publicity.handle({}, "GET", "/ops/me"), null);
  attempts.delete("update");
  let seen = JSON.parse((await view()).body);
  assert.equal(seen.update.last.state, "published"); assert.equal(seen.update.last.url, made.url); assert.equal(seen.update.nextAt, "", "no waiting time after a story"); assert.equal(seen.newsletter.last, null);
  // A member's story can't be taken down this way; the official one can, by any owner.
  rows.set("signal|abcdefgh1-00000001", { ...row, tourId: { S: "abcdefgh1-00000001" }, id: { S: "abcdefgh1-00000001" }, ownerId: { S: member }, official: undefined });
  assert.equal((await call("POST", { action: "publicity-take-down", id: "abcdefgh1-00000001" })).statusCode, 404); assert.equal(stories().length, 2);
  seen = JSON.parse((await call("POST", { action: "publicity-take-down", id: made.id })).body);
  assert.equal(seen.update.last.state, "down"); assert.deepEqual(stories().map(item => item.id.S), ["abcdefgh1-00000001"]); assert.equal(rows.has(`${official}|SIGNAL#${made.id}`), false);
  assert.deepEqual(logged.map(line => [line.action, line.by]), [["publicity_take_down", owner]]);

  // No waiting time: a whole issue goes out on its first day, one story after another.
  clock += 1000; const next = await send({ headline: "Second story of the issue" }); assert.ok(next.id, "a second story right away");
  clock += 1000; assert.ok((await send({ headline: "Third story of the issue" })).id, "and a third");
  assert.equal(P.STORY_GAP_MS, 0); assert.equal(P.GAP_MS, 6 * DAY, "DanzStak News keeps its 6 days");

  // Only a direct invoke.
  for (const source of ["danzstak.signal-update", "danzstak.newsletter-send"]) {
    assert.equal(P.isPublicityInvoke({ source }), true);
    for (const web of [{ requestContext: { http: { method: "POST" } } }, { headers: {} }, { rawPath: "/signal/stories" }, { version: "2.0" }, { httpMethod: "POST" }, { body: "{}" }, { Records: [] }]) assert.equal(P.isPublicityInvoke({ source, story, ...web }), false, `an HTTP event can't: ${JSON.stringify(web)}`);
  }
  assert.equal(P.isPublicityInvoke({ source: "aws.events" }), false); assert.equal(P.isPublicityInvoke(undefined), false); assert.equal(P.isPublicityInvoke({ body: JSON.stringify({ source: "danzstak.signal-update" }) }), false);
  const index = read("infrastructure/auth-api/index.mjs"), deploy = read("aws-deploy-auth-api.ps1");
  assert.match(index, /export const handler = async event => isPublicityInvoke\(event\) \? await publicity\.invoke\(event\)/); assert.equal((index.match(/publicity\.invoke\(/g) || []).length, 1, "nothing else starts it");
  assert.equal(/publicity/.test(deploy.match(/[A-Z]+ \/[a-z][^"']*publicity[^"']*/)?.[0] || ""), false, "no route");
  // What it needs is already granted: the tours table's transaction and the owner group's list.
  assert.match(deploy, /"dynamodb:TransactWriteItems"[^\n]*\n\s*Resource = "arn:aws:dynamodb:us-west-1:\$\(\$identity\.Account\):table\/DANZSTAK-Tours"/); assert.match(deploy, /cognito-idp:ListUsersInGroup/);
  assert.match(read("assets/signal-official.js"), /\/ops\/me/); assert.ok(read("service-worker.js").includes('"/assets/ops-publicity.js"'));
  console.log("The Signal's official update: ok");
})().catch(error => { console.error(error); process.exit(1); });
