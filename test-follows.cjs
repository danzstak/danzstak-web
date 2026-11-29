"use strict";
// Follow (owner 2026-11-29: "and have a way to follow"). Runs the real follows module against an in-memory table:
// one tap follows with no request, both counts move, the lists carry names and pictures, a blocked pair can't follow
// or see each other, nobody follows themselves, unfollow always works. Then the wiring: route, deploy list, smoke
// line, the profile button, the Following tab, translations and the Help answer.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8");

const table = new Map();
const clone = value => JSON.parse(JSON.stringify(value));
const keyOf = source => `${source.userId.S}|${source.tourId.S}`;
let queries = 0;
const db = { async send(command) {
  const input = command.input;
  if (command.kind === "Get") { const item = table.get(keyOf(input.Key)); return { Item: item ? clone(item) : undefined }; }
  if (command.kind === "Query") {
    queries++;
    const items = [...table.values()].filter(item => item.userId.S === input.ExpressionAttributeValues[":p"].S);
    return input.Select === "COUNT" ? { Count: items.length } : { Items: items.map(clone) };
  }
  if (command.kind === "Transact") { for (const step of input.TransactItems) { if (step.Put) table.set(keyOf(step.Put.Item), clone(step.Put.Item)); else table.delete(keyOf(step.Delete.Key)); } return {}; }
  throw new Error("unexpected command");
} };
const command = kind => class { constructor(input) { this.input = input; this.kind = kind; } };

(async () => {
  const m = await import("./infrastructure/auth-api/follows.mjs");
  const id = letter => `00000000-0000-4000-8000-00000000000${letter}`;
  const ANA = id("a"), BO = id("b"), CY = id("c"), DEE = id("d"), GONE = id("e");
  const emails = { [ANA]: "ana@example.test", [BO]: "bo@example.test", [CY]: "cy@example.test", [DEE]: "dee@example.test" };
  const blockedPairs = new Set([`${emails[ANA]}|${emails[DEE]}`, `${emails[DEE]}|${emails[ANA]}`]);
  let clock = 0, signedIn = ANA;
  const service = m.createFollows({
    db, commands: { GetItemCommand: command("Get"), QueryCommand: command("Query"), TransactWriteItemsCommand: command("Transact") }, tableName: "tours",
    authenticate: async () => signedIn,
    accountEmail: async memberId => emails[memberId] || "",
    blocked: async (a, b) => blockedPairs.has(`${a}|${b}`),
    profilesFor: async list => new Map(list.map(email => [email, { name: email.split("@")[0].toUpperCase(), picture: email === emails[BO] ? "https://media.example.test/bo.jpg" : "" }])),
    corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }),
    originAllowed: origin => origin === "https://danzstak.com",
    now: () => `2026-11-29T00:00:0${clock++}.000Z`
  });
  const call = async (as, method, path, { body, query } = {}) => {
    signedIn = as;
    const response = await service.handle({ headers: { origin: "https://danzstak.com" }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, path);
    return { status: response.statusCode, data: JSON.parse(response.body), headers: response.headers };
  };

  // ---------- follow: one tap, no request ----------
  let r = await call(ANA, "POST", "/follows", { body: { memberId: BO } });
  assert.equal(r.status, 200); assert.deepEqual(r.data, { memberId: BO, isFollowing: true, followers: 1 });
  assert.match(r.headers["cache-control"], /no-store/);
  assert.equal(table.size, 2, "one record in each direction");
  r = await call(ANA, "POST", "/follows", { body: { memberId: BO } });
  assert.equal(r.status, 200); assert.equal(r.data.followers, 1, "following twice counts once"); assert.equal(table.size, 2);
  await call(CY, "POST", "/follows", { body: { memberId: BO } });
  await call(BO, "POST", "/follows", { body: { memberId: ANA } });

  // ---------- what a profile shows ----------
  r = await call(ANA, "GET", "/follows", { query: { member: BO } });
  assert.deepEqual(r.data, { memberId: BO, isOwner: false, followers: 2, following: 1, isFollowing: true, followsYou: true });
  r = await call(CY, "GET", "/follows", { query: { member: ANA } });
  assert.deepEqual(r.data, { memberId: ANA, isOwner: false, followers: 1, following: 1, isFollowing: false, followsYou: false });
  r = await call(BO, "GET", "/follows");
  assert.deepEqual(r.data, { memberId: BO, isOwner: true, followers: 2, following: 1, isFollowing: false, followsYou: false }, "your own counts without ?member");

  // ---------- the lists: newest first, names and pictures, never an email ----------
  r = await call(BO, "GET", "/follows", { query: { lists: "1" } });
  assert.deepEqual(r.data.followersList.map(person => person.name), ["CY", "ANA"], "newest follower first");
  assert.deepEqual(r.data.followingList, [{ memberId: ANA, name: "ANA", picture: "", since: "2026-11-29T00:00:02.000Z", isMe: false }]);
  assert.equal(r.data.listLimit, m.LIST_LIMIT);
  assert.doesNotMatch(JSON.stringify(r.data), /@example\.test/, "no account email leaves the server");
  r = await call(ANA, "GET", "/follows", { query: { member: BO, lists: "1" } });
  assert.equal(r.data.followersList.find(person => person.memberId === ANA).isMe, true, "you are marked in someone else's list");

  // ---------- blocked pairs ----------
  r = await call(ANA, "POST", "/follows", { body: { memberId: DEE } });
  assert.equal(r.status, 404); assert.equal(r.data.error, "Member not found.");
  assert.equal((await call(DEE, "GET", "/follows", { query: { member: ANA } })).status, 404, "a blocked member can't read the counts");
  await call(DEE, "POST", "/follows", { body: { memberId: BO } });
  r = await call(ANA, "GET", "/follows", { query: { member: BO, lists: "1" } });
  assert.equal(r.data.followers, 3); assert.ok(!r.data.followersList.some(person => person.memberId === DEE), "someone you blocked is left out of the lists you see");

  // ---------- refusals ----------
  assert.equal((await call(ANA, "POST", "/follows", { body: { memberId: ANA } })).data.error, "You can't follow yourself.");
  assert.equal((await call(ANA, "POST", "/follows", { body: { memberId: "nope" } })).status, 400);
  assert.equal((await call(ANA, "POST", "/follows", { body: { memberId: GONE } })).status, 404, "a member who doesn't exist");
  assert.equal((await call(ANA, "GET", "/follows", { query: { member: "x" } })).status, 400);
  signedIn = null;
  let raw = await service.handle({ headers: { origin: "https://danzstak.com" } }, "GET", "/follows");
  assert.equal(raw.statusCode, 401); assert.equal(JSON.parse(raw.body).error, "Authentication required.");
  raw = await service.handle({ headers: { origin: "https://evil.example" } }, "POST", "/follows");
  assert.equal(raw.statusCode, 403);
  assert.equal(await service.handle({ headers: {} }, "PATCH", "/follows"), null, "other methods are not ours");
  assert.equal(await service.handle({ headers: {} }, "GET", "/follows/x/y"), null);

  // ---------- the most a member can follow ----------
  const before = table.size;
  for (let i = 0; i < m.MAX_FOLLOWING; i++) table.set(`FOLLOWING#${CY}|fill-${i}`, { userId: { S: `FOLLOWING#${CY}` }, tourId: { S: `fill-${i}` } });
  r = await call(CY, "POST", "/follows", { body: { memberId: ANA } });
  assert.equal(r.status, 409); assert.match(r.data.error, /Unfollow someone first/);
  for (let i = 0; i < m.MAX_FOLLOWING; i++) table.delete(`FOLLOWING#${CY}|fill-${i}`);
  assert.equal(table.size, before);

  // ---------- unfollow ----------
  r = await call(ANA, "DELETE", `/follows/${BO}`);
  assert.deepEqual(r.data, { memberId: BO, isFollowing: false, followers: 2 });
  assert.equal((await call(ANA, "GET", "/follows", { query: { member: BO } })).data.isFollowing, false);
  assert.equal((await call(ANA, "DELETE", `/follows/${BO}`)).status, 200, "unfollowing twice is fine");
  blockedPairs.add(`${emails[CY]}|${emails[BO]}`); blockedPairs.add(`${emails[BO]}|${emails[CY]}`);
  assert.equal((await call(CY, "DELETE", `/follows/${BO}`)).status, 200, "you can always stop following, also after a block");
  assert.equal((await call(ANA, "DELETE", `/follows/${ANA}`)).status, 400);

  // ---------- wiring ----------
  const index = read("infrastructure/auth-api/index.mjs"), deploy = read("aws-deploy-auth-api.ps1");
  assert.match(index, /import \{ createFollows \} from "\.\/follows\.mjs";/);
  assert.match(index, /if \(path === "\/follows" \|\| path\.startsWith\("\/follows\/"\)\) \{ const follows = await followsService\(\)\.handle\(event, method, path\)/);
  assert.match(index, /blocked: \(viewerEmail, memberEmail\) => isBlockedPair\(viewerEmail, memberEmail\)/);
  for (const route of ["GET /follows", "POST /follows", "DELETE /follows/{memberId}"]) assert.ok(deploy.includes(`"${route}"`), `the deploy creates ${route}`);
  assert.ok(read("scripts/deploy-smoke.cjs").includes('["Follow", "/follows"]'), "the deploy smoke check asks /follows signed out");

  const profile = read("profile.html"), friends = read("friends.html"), worker = read("service-worker.js");
  assert.match(profile, /assets\/profile-follow\.js\?v=\d+" defer/);
  assert.ok(worker.includes('"/assets/profile-follow.js"'), "the Follow button works offline-first like the rest of the profile");
  const button = read("assets/profile-follow.js"), screen = read("assets/friends-screen.js");
  assert.match(button, /method: "POST"[^\n]*memberId/); assert.match(button, /method: "DELETE"/);
  assert.match(button, /friends\.html[^\n]*#following/, "the counts open the Following tab");
  assert.doesNotMatch(friends, /once Follow opens/, "the Following tab no longer says Follow isn't open");
  assert.match(friends, /id="followingList"/); assert.match(friends, /assets\/follow\.css\?v=\d+/); assert.match(profile, /assets\/follow\.css\?v=\d+/);
  // Icons instead of words (owner 2026-11-29): a radio to follow, sound bars once you do, headphones for followers.
  const sprite = read("assets/icons.svg");
  for (const name of ["radio", "audio-lines", "headphones"]) { assert.ok(require("./tools/ui-kit/icons.json").icons.includes(name)); assert.ok(sprite.includes(`id="${name}"`), `${name} is in the sprite`); }
  assert.match(button, /on \? "audio-lines" : "radio"/); assert.doesNotMatch(button, /danzstakShowFeedback\?\.\(t\(data\.isFollowing/, "no pop-up words after a tap");
  assert.match(read("assets/follow.css"), /prefers-reduced-motion:reduce/); assert.match(friends, /id="followersList"/);
  assert.match(screen, /\/follows\?/);
  const i18n = read("assets/i18n-people.js");
  for (const [word, it, fr, es] of [["Follow", "Segui", "Suivre", "Seguir"], ["Following|button", "Segui già", "Abonné", "Siguiendo"], ["Followers", "Follower", "Abonnés", "Seguidores"], ["{count} followers", "{count} follower", "{count} abonnés", "{count} seguidores"]]) {
    for (const translated of [it, fr, es]) assert.ok(i18n.includes(`"${word}": "${translated}"`), `${word} → ${translated}`);
  }
  // The Help says how (all four languages; test-help.cjs holds their structure together).
  global.window = {};
  for (const code of ["en", "it", "fr", "es"]) require(`./assets/help-content.${code}.js`);
  for (const code of ["en", "it", "fr", "es"]) assert.ok(global.window.danzstakHelp[code].sections.find(section => section.id === "profile").articles.some(item => item.id === "follow"), `${code}: Help has the Follow answer`);
  console.log("follows: ok");
})().catch(error => { console.error(error); process.exit(1); });
