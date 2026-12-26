"use strict";
// SIGMUND-OWN-PROFILE (owner 24 Dec 2026: "Let him post himself", "and have sigmund friend every user"). Checks:
// - nothing runs until an owner says which account is his; a member can't, and it can't be the owner's own account;
// - at most one post every 2 days, in the day in San Francisco, each once, all on danzstak.com and with no member count;
// - every member gets one friend request, ever; a friend, a request or a block already there stays; requests to him are accepted;
// - the server's own writes: post and list in one write, both sides of a request in one write.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const id = n => `${String(n).padStart(8, "0")}-1111-4111-8111-111111111111`;

(async () => {
  const S = await import("./infrastructure/auth-api/sigmund-profile.mjs"), P = await import("./infrastructure/auth-api/official-publicity.mjs");
  const DAY = 86400000, HOUR = 3600000, sigmund = id(1), owner = id(2), member = id(3), origin = "https://danzstak.com";
  let clock = Date.parse("2026-12-26T20:00:00Z"), session = { userId: owner }, calls = [], story = null, held = new Set(), next = 100;

  // The words.
  assert.ok(S.SIGMUND_BIO.length <= 160, "the bio fits");
  assert.equal(S.WRITTEN[0].key, "hello"); assert.equal(new Set(S.WRITTEN.map(post => post.key)).size, S.WRITTEN.length);
  for (const { text } of [...S.WRITTEN, { text: S.SIGMUND_BIO }]) { assert.equal(P.outsideLink(text), ""); assert.equal(P.memberCount(text), ""); assert.doesNotMatch(text, /social network|\bCMP\b|\bAPR\b|certified|licen[cs]ed|\bagency\b|\bagent\b|—/i); }
  assert.match(S.WRITTEN[0].text, /I'm the AI at DanzStak/);

  // The server's own store and friends code (index.mjs), over an in-memory table that keeps DynamoDB's conditions.
  const index = read("infrastructure/auth-api/index.mjs");
  const block = index.slice(index.indexOf("const sigmundProfileKey = "), index.indexOf("// The hourly schedule: the account eraser first"));
  assert.ok(block.length > 2000);
  const tables = { tours: new Map(), posts: new Map(), friends: new Map(), settings: new Map(), names: new Map() };
  const keyOf = (name, key) => name === "tours" ? `${key.userId.S}|${key.tourId.S}` : name === "posts" ? key.postId.S : name === "friends" ? `${key.userEmail.S}|${key.friendEmail.S}` : name === "settings" ? key.userEmail.S : key.claim.S;
  const at = (name, key) => { const table = tables[name === "DanzStak-ProfileNames" ? "names" : name]; assert.ok(table, name); return [table, keyOf(name === "DanzStak-ProfileNames" ? "names" : name, key)]; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function holds(old, input) {
    if (!input.ConditionExpression) return true;
    const field = name => old?.[input.ExpressionAttributeNames?.[name] || name];
    const one = text => {
      let m; text = text.trim();
      if ((m = /^attribute_not_exists\((\S+)\)$/.exec(text))) return field(m[1]) === undefined;
      if ((m = /^attribute_exists\((\S+)\)$/.exec(text))) return field(m[1]) !== undefined;
      if ((m = /^(\S+) = (:\S+)$/.exec(text))) return same(field(m[1]), input.ExpressionAttributeValues[m[2]]);
      throw new Error(`condition: ${text}`);
    };
    return input.ConditionExpression.split(" OR ").some(part => part.split(" AND ").every(one));
  }
  const write = (kind, input) => {
    const [table, key] = at(input.TableName, input.Key || input.Item);
    if (kind === "Delete") return table.delete(key);
    if (kind === "Put") return table.set(key, input.Item);
    const row = { ...(input.TableName === "settings" ? { userEmail: input.Key.userEmail } : input.Key), ...table.get(key) };
    for (const part of input.UpdateExpression.replace(/^SET /, "").split(",")) { const [name, value] = part.split("=").map(word => word.trim()); row[input.ExpressionAttributeNames?.[name] || name] = input.ExpressionAttributeValues[value]; }
    table.set(key, row);
  };
  const no = name => Object.assign(new Error(name), { name });
  class Get { constructor(input) { this.input = input; } } class Put extends Get {} class Query extends Get {} class Del extends Get {} class Update extends Get {} class Transact extends Get {} class List extends Get {} class PutObject extends Get {}
  const objects = [], deleted = [], logged = [];
  const db = { async send(command) {
    const input = command.input;
    if (command instanceof Transact) {
      const parts = input.TransactItems.map(item => Object.entries(item)[0]), ok = parts.map(([, part]) => { const [table, key] = at(part.TableName, part.Key || part.Item); return holds(table.get(key), part); });
      if (!ok.every(Boolean)) throw Object.assign(no("TransactionCanceledException"), { CancellationReasons: ok.map(yes => ({ Code: yes ? "None" : "ConditionalCheckFailed" })) });
      for (const [kind, part] of parts) write(kind, part); return {};
    }
    if (command instanceof Query) { const value = Object.values(input.ExpressionAttributeValues)[0].S; return { Items: [...tables[input.TableName].values()].filter(row => (input.TableName === "friends" ? row.userEmail.S : row.userId.S) === value && (!input.FilterExpression || row.status.S === "incoming")) }; }
    const [table, key] = at(input.TableName, input.Key || input.Item);
    if (command instanceof Put || command instanceof Update) { if (!holds(table.get(key), input)) throw no("ConditionalCheckFailedException"); write(command instanceof Put ? "Put" : "Update", input); return {}; }
    if (command instanceof Del) { table.delete(key); return {}; }
    return { Item: table.get(key) };
  } };
  const user = (sub, email, more = {}) => ({ UserStatus: "CONFIRMED", Enabled: true, UserCreateDate: "2026-12-24T18:00:00Z", Attributes: [{ Name: "sub", Value: sub }, { Name: "email", Value: email }], ...more });
  let users = [user(sigmund, "s@x.test"), user(owner, "o@x.test"), user(member, "m@x.test"), user(id(4), "blocked@x.test"), user(id(5), "friend@x.test"), user(id(6), "asks@x.test"), user(id(7), "new@x.test", { UserStatus: "UNCONFIRMED" }), user(id(8), "held@x.test")];
  const opsAttr = (who, name) => who.Attributes.find(one => one.Name === name)?.Value || "";
  const scope = {
    ...S, PROFILE_PARTITION: S.PROFILE_PARTITION, db, toursTable: "tours", postsTable: "posts", friendsTable: "friends", settingsTable: "settings", mediaBucket: "media", userPoolId: "pool",
    GetItemCommand: Get, PutItemCommand: Put, QueryCommand: Query, DeleteItemCommand: Del, UpdateItemCommand: Update, TransactWriteItemsCommand: Transact, ListUsersCommand: List, PutObjectCommand: PutObject,
    cognito: { send: async command => { const from = Number(command.input.PaginationToken || 0); return { Users: users.slice(from, from + 3), ...(from + 3 < users.length ? { PaginationToken: String(from + 3) } : {}) }; } },
    s3: { send: async command => { objects.push(command.input); } }, sha256: value => require("node:crypto").createHash("sha256").update(value).digest("hex"), randomUUID: () => id(next += 1),
    fetch: async url => { assert.equal(url, "https://danzstak.com/assets/sigmund-face.jpg"); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; },
    opsAttr, opsUserBy: async filter => users.find(one => filter.includes(`"${opsAttr(one, "email")}"`)) || null, opsMemberActions: { pausedIds: async () => held },
    referralAccount: async sub => { const found = users.find(one => opsAttr(one, "sub") === sub); return found ? { email: opsAttr(found, "email"), active: true } : null; },
    accountRestriction: async sub => held.has(sub) || null, stageOpenCalls: async () => ({ calls }), signalService: () => ({ officialState: async () => story }),
    deleteSecurePost: async (_, given) => { deleted.push(given); tables.posts.delete(given.postId); return { statusCode: 200, body: '{"deleted":true}' }; },
    getAuthenticatedSession: async () => session, ops: { isOwner: async who => who === owner }, corsHeaders: () => ({}), allowedOrigins: new Set([origin]),
    createSigmundProfile: given => S.createSigmundProfile({ ...given, clock: () => clock, log: (...line) => logged.push(line) })
  };
  const build = () => new Function(...Object.keys(scope), `${block}\nreturn sigmundProfile;`)(...Object.values(scope));
  const service = build(), posts = () => [...tables.posts.values()], link = (a, b) => tables.friends.get(`${a}|${b}`)?.status.S || "";
  const pair = (a, b, one, two) => { tables.friends.set(`${a}|${b}`, { userEmail: { S: a }, friendEmail: { S: b }, status: { S: one } }); tables.friends.set(`${b}|${a}`, { userEmail: { S: b }, friendEmail: { S: a }, status: { S: two } }); };
  const call = async (method, body, more = {}) => { const answer = await service.handle({ headers: { origin }, ...(method === "GET" ? { queryStringParameters: { view: "own-profile" } } : { body: JSON.stringify(body) }), ...more }, method, "/ops/sigmund"); return answer && { status: answer.statusCode, ...JSON.parse(answer.body) }; };

  // Before anyone connects him.
  assert.equal(await service.run({}), null); assert.equal(posts().length + tables.friends.size, 0, "nothing runs before the owner's tap");
  assert.deepEqual(await call("GET"), { status: 200, connected: false, candidate: null });
  tables.names.set("handle#sigmund", { claim: { S: "handle#sigmund" }, userEmail: { S: "s@x.test" } });
  assert.equal((await call("GET")).candidate.id, sigmund);
  assert.equal(await call("POST", { action: "publicity-stop" }), null, "other actions pass on"); assert.equal(await service.handle({ headers: {} }, "GET", "/ops/me"), null);
  for (const [who, status] of [[null, 401], [{ userId: member }, 403]]) { session = who; assert.equal((await call("GET")).status, status); assert.equal((await call("POST", { action: "own-profile-connect", accountId: sigmund })).status, status); }
  session = { userId: owner };
  assert.equal((await call("POST", { action: "own-profile-connect", accountId: sigmund }, { headers: { origin: "https://evil.test" } })).status, 403);
  assert.equal((await call("POST", { action: "own-profile-connect", accountId: member })).status, 409, "only the account on the screen");
  tables.names.get("handle#sigmund").userEmail.S = "o@x.test"; assert.equal((await call("POST", { action: "own-profile-connect", accountId: owner })).status, 409, "never the owner's own account"); tables.names.get("handle#sigmund").userEmail.S = "s@x.test";
  assert.equal((await call("POST", { action: "own-profile-on" })).status, 409); assert.equal(posts().length, 0);

  // Connected: hello right away, the bio and picture, and one request each.
  pair("s@x.test", "blocked@x.test", "blocked_by", "blocked"); pair("s@x.test", "friend@x.test", "friends", "friends"); pair("s@x.test", "asks@x.test", "incoming", "outgoing"); held = new Set([id(8)]);
  const first = await call("POST", { action: "own-profile-connect", accountId: sigmund });
  assert.equal(first.status, 200); assert.equal(first.connected, true); assert.equal(first.on, true); assert.deepEqual(logged, []);
  assert.equal(posts().length, 1); const hello = posts()[0]; assert.equal(hello.content.S, S.WRITTEN[0].text); assert.equal(hello.userId.S, sigmund); assert.equal(hello.userEmail.S, "s@x.test"); assert.equal(hello.audience.S, "public"); assert.equal(hello.profileOwnerId, undefined);
  assert.equal(first.last.url, `https://danzstak.com/feed.html#post-${hello.postId.S}`); assert.equal(first.next.text, S.WRITTEN[1].text);
  const set = tables.settings.get("s@x.test"); assert.equal(set.profileBio.S, S.SIGMUND_BIO); assert.match(set.profileAvatarKey.S, /^users\/[a-f0-9]{24}\/sigmund\/[a-f0-9-]{36}\.jpg$/); assert.equal(objects[0].Key, set.profileAvatarKey.S);
  assert.equal(link("s@x.test", "m@x.test"), "outgoing"); assert.equal(link("m@x.test", "s@x.test"), "incoming", "a request, not a friendship"); assert.equal(link("o@x.test", "s@x.test"), "incoming");
  assert.equal(link("blocked@x.test", "s@x.test"), "blocked"); assert.equal(link("friend@x.test", "s@x.test"), "friends");
  assert.equal(link("s@x.test", "asks@x.test"), "friends"); assert.ok(tables.friends.get("asks@x.test|s@x.test").acceptedAt, "who asked him hears yes");
  assert.equal(link("new@x.test", "s@x.test"), ""); assert.equal(link("held@x.test", "s@x.test"), ""); assert.equal(link("s@x.test", "s@x.test"), "");
  assert.equal((await call("POST", { action: "own-profile-connect", accountId: sigmund })).status, 409, "once");

  // A no stays a no; a new member is asked; a gone account's note goes.
  tables.friends.delete("m@x.test|s@x.test"); tables.friends.delete("s@x.test|m@x.test");
  users.find(one => opsAttr(one, "sub") === id(7)).UserStatus = "CONFIRMED"; held = new Set();
  assert.deepEqual(await service.run({}), { posted: false, accepted: 0, sent: 2 });
  assert.equal(link("m@x.test", "s@x.test"), "", "never asked twice"); assert.equal(link("new@x.test", "s@x.test"), "incoming"); assert.equal(link("held@x.test", "s@x.test"), "incoming");
  users = users.filter(one => opsAttr(one, "sub") !== id(5)); await service.run({}); assert.equal(tables.tours.has(`${S.ASKED_PARTITION}|${id(5)}`), false); assert.ok(tables.tours.has(`${S.ASKED_PARTITION}|${member}`));

  // The pace: 2 days apart, in the day in San Francisco, once each, and two runs at once post one.
  clock += DAY; await service.run({}); assert.equal(posts().length, 1, "one day is too soon");
  clock += DAY + 10 * HOUR; await service.run({}); assert.equal(posts().length, 1, "not at night"); // 10 p.m.
  clock += 14 * HOUR; await Promise.all([service.run({}), service.run({})]); assert.equal(posts().length, 2); assert.equal(posts()[1].content.S, S.WRITTEN[1].text);
  // New open calls and DanzStak's own update come first; a listing's words can't carry a link or a member count.
  calls = [{ title: "Riverside Fest\nopen stage", town: "Leeds, UK", applyBy: "2027-02-10", foundAt: "2026-12-27T10:00:00Z" }, { title: "Go to www.bad.test now", town: "X", foundAt: "2026-12-27T10:00:00Z" }, { title: "Join 5,000 members", town: "Y", foundAt: "2026-12-27T10:00:00Z" }];
  clock += 2 * DAY; await service.run({});
  assert.equal(posts()[2].content.S, "Looking for a gig? I found an open call:\n• Riverside Fest open stage, Leeds, UK (apply by 10 February)\n\nCheck who can apply first. Applying is up to you, and pitching from DanzStak is free. See them all: https://danzstak.com/booking.html?tab=calls".replace("10 February", "February 10"));
  story = { id: "a", headline: "What's new on DanzStak", at: new Date(clock).toISOString(), url: "https://danzstak.com/signal/a", down: false };
  clock += 2 * DAY; await service.run({}); assert.equal(posts()[3].content.S, "New on The Signal: What's new on DanzStak\n\nhttps://danzstak.com/signal/a");
  assert.equal(S.storyPost({ headline: "x", url: "https://evil.test/a" }), ""); assert.equal(S.callsPost(calls, "2026-12-28"), "", "only the ones he hasn't posted");
  // Remove: only a post of his, and the same words don't come back. Pause stops everything.
  assert.equal((await call("POST", { action: "own-profile-remove", postId: id(99) })).status, 404); assert.equal(deleted.length, 0);
  const lastId = posts()[3].postId.S, gone = await call("POST", { action: "own-profile-remove", postId: lastId }); assert.equal(gone.status, 200); assert.deepEqual(deleted, [{ authorId: sigmund, postId: lastId }]);
  assert.equal((await call("POST", { action: "own-profile-off" })).on, false); clock += 3 * DAY; assert.equal(await service.run({}), null); assert.equal(posts().length, 3);
  assert.equal((await call("POST", { action: "own-profile-on" })).on, true);
  for (let turn = 0; turn < 30; turn += 1) { await service.run({}); clock += 2 * DAY; }
  const words = posts().map(post => post.content.S); assert.equal(new Set(words).size, words.length, "nothing twice"); for (const { text } of S.WRITTEN) assert.ok(words.includes(text)); assert.equal(words.filter(text => text.startsWith("New on The Signal")).length, 0);
  assert.equal((await call("GET")).next, null); assert.deepEqual(logged, []);
  held = new Set([sigmund]); assert.equal(await service.run({}), null, "a paused account does nothing");
  assert.equal([...tables.tours.values()].filter(row => row.userId.S === "ops-log").length, 4);

  // Only the hourly run and the owner's tap start him, with no new route.
  assert.equal((index.match(/sigmundProfile\.run\(/g) || []).length, 1); assert.match(index.slice(index.indexOf("async function hourly()"), index.indexOf("export const handler")), /sigmundProfile\.run\(/);
  assert.ok(read("service-worker.js").includes('"/assets/ops-sigmund-profile.js"')); assert.doesNotMatch(read("aws-deploy-auth-api.ps1"), /own-profile/);
  console.log("Sigmund's own profile: ok");
})().catch(error => { console.error(error); process.exit(1); });
