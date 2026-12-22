"use strict";
// ACCT part 2: the eraser. An in-memory store with one member's whole footprint, plus a friend's and a stranger's
// rows, then: every row of the member is gone, the friend's own things stay, money rows are kept under an anonymous id,
// a founded Tribe is handed on, messages are gone on both sides, a run that runs out of time carries on next time, and
// nothing is logged with an email or a member id.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const sha = value => crypto.createHash("sha256").update(value).digest("hex");
const S = value => ({ S: String(value) });

function memoryStore(seed) {
  const tables = new Map(Object.entries(seed).map(([name, rows]) => [name, rows.map(row => structuredClone(row))]));
  const rows = table => { if (!tables.has(table)) tables.set(table, []); return tables.get(table); };
  const same = (item, key) => Object.entries(key).every(([name, value]) => item[name]?.S === value.S);
  return {
    tables,
    async query(table, { pk, sk }) { return rows(table).filter(item => item[pk[0]]?.S === pk[1] && (!sk || String(item[sk[0]]?.S || "").startsWith(sk[1]))).map(item => structuredClone(item)); },
    async scan(table, _filter, match = () => true) { return rows(table).filter(match).map(item => structuredClone(item)); },
    async get(table, key) { const found = rows(table).find(item => same(item, key)); return found ? structuredClone(found) : null; },
    async put(table, item) { const list = rows(table), keyNames = table === "Tours" ? ["userId", "tourId"] : table === "Market" ? ["pk", "sk"] : Object.keys(item).slice(0, 2); const index = list.findIndex(row => keyNames.every(name => row[name]?.S === item[name]?.S)); if (index >= 0) list[index] = structuredClone(item); else list.push(structuredClone(item)); },
    async del(table, key) { const list = rows(table), index = list.findIndex(item => same(item, key)); if (index >= 0) list.splice(index, 1); },
    async update(table, key, { set = {}, remove = [], deleteFromSet = {} }) {
      let item = rows(table).find(row => same(row, key));
      if (!item) { item = structuredClone(key); rows(table).push(item); }
      Object.assign(item, structuredClone(set));
      for (const name of remove) delete item[name];
      for (const [name, value] of Object.entries(deleteFromSet)) if (item[name]?.SS) item[name].SS = item[name].SS.filter(entry => !value.SS.includes(entry));
    }
  };
}

(async () => {
  const { createAccountEraser, conversationId, mediaPrefix, DELETION_PARTITION, ERASED_PARTITION, eraseMediaPrefixes } = await import(require("node:url").pathToFileURL(path.resolve("infrastructure/auth-api/account-eraser.mjs")).href);
  const me = "11111111-1111-4111-8111-111111111111", meEmail = "leaving@example.test";
  const friend = "22222222-2222-4222-8222-222222222222", friendEmail = "friend@example.test";
  const other = "33333333-3333-4333-8333-333333333333", otherEmail = "other@example.test";
  const conv = conversationId(meEmail, friendEmail);
  const T = { tours: "Tours", posts: "Posts", comments: "Comments", reactions: "Reactions", notifications: "Notes", reviews: "Reviews", reports: "Reports", support: "Support", marketplace: "Market", groups: "Groups", conversations: "Convs", messages: "Msgs", messageReactions: "MsgReacts", friends: "Friends", callSignals: "Calls", pushSubscriptions: "Push", callingDevices: "Devices", presence: "Presence", callInvites: "Invites", plans: "Plans", stories: "Stories", profileNames: "Names", settings: "Settings", sessions: "Sessions" };
  const seed = {
    Tours: [
      { userId: S(DELETION_PARTITION), tourId: S(me), email: S(meEmail), requestedAt: S("2026-12-01T00:00:00.000Z"), eraseAfter: S("2026-12-08T00:00:00.000Z") },
      { userId: S(DELETION_PARTITION), tourId: S(other), email: S(otherEmail), requestedAt: S("2026-12-07T00:00:00.000Z"), eraseAfter: S("2026-12-14T00:00:00.000Z") },
      { userId: S(me), tourId: S("epk-workspace-v1"), bio: S("my words") },
      { userId: S(me), tourId: S("SIGMUND#CHAT"), turns: S("[]") },
      { userId: S(me), tourId: S("TOUR_MANAGER#LEDGER#2026-12-01#x"), amount: { N: "365" }, paymentReference: S("cs_test_1") },
      { userId: S(me), tourId: S("AI_EPK#CREDITS"), purchasedBuilds: { N: "1" } },
      { userId: S(`FOLLOWING#${me}`), tourId: S(friend) }, { userId: S(`FOLLOWERS#${friend}`), tourId: S(me) },
      { userId: S(`FOLLOWING#${friend}`), tourId: S(other) }, { userId: S(`FOLLOWERS#${other}`), tourId: S(friend) },
      { userId: S(`fans#${me}`), tourId: S("k1"), email: S("fan@example.test"), unsubToken: S("t1") }, { userId: S("fan-token"), tourId: S("t1") },
      { userId: S(`fans#${friend}`), tourId: S("fankey:" + meEmail), email: S(meEmail), unsubToken: S("t2") }, { userId: S("fan-token"), tourId: S("t2") },
      { userId: S(`fans#${friend}`), tourId: S("fankey:" + otherEmail), email: S(otherEmail), unsubToken: S("t3") },
      { userId: S("epk-public"), tourId: S("epk1"), ownerId: S(me) }, { userId: S("epk-public"), tourId: S("epk2"), ownerId: S(friend) },
      { userId: S(`epkv#${me}`), tourId: S("epk1#2026") },
      { userId: S("waitlist"), tourId: S(sha("waitlist:" + meEmail)), email: S(meEmail) },
      { userId: S("gift-codes"), tourId: S("h1"), redeemedBy: S(me) },
      { userId: S("ops-log"), tourId: S("credits#1"), accountId: S(me), accountName: S("Leaving Act") },
      { userId: S("news-senders#" + me), tourId: S(friend) }, { userId: S("news-sends-for#" + friend), tourId: S(me) },
      { userId: S("ops-reports"), tourId: S("2026#r1"), reportedUserId: S(me) }
    ],
    Posts: [
      { postId: S("p-mine"), userId: S(me), userEmail: S(meEmail) },
      { postId: S("p-share"), userId: S(me), userEmail: S(meEmail), sharedPostId: S("p-friend") },
      { postId: S("p-wall"), userId: S(friend), userEmail: S(friendEmail), profileOwnerId: S(me) },
      { postId: S("p-friend"), userId: S(friend), userEmail: S(friendEmail), taggedUsers: { L: [{ M: { memberId: S(me), userEmail: S(meEmail) } }, { M: { memberId: S(other), userEmail: S(otherEmail) } }] } },
      { postId: S("p-tribe"), userId: S(friend), userEmail: S(friendEmail), groupId: S("g-alone") }
    ],
    Comments: [
      { postId: S("p-friend"), commentId: S("c-mine"), userId: S(me), userEmail: S(meEmail) },
      { postId: S("p-friend"), commentId: S("c-reply"), userId: S(friend), userEmail: S(friendEmail), parentCommentId: S("c-mine") },
      { postId: S("p-friend"), commentId: S("c-friend"), userId: S(friend), userEmail: S(friendEmail) }
    ],
    Reactions: [
      { postId: S("p-friend"), userId: S(me) }, { postId: S("p-friend"), userId: S(friend) },
      { postId: S("p-friend"), userId: S(`comment#c-friend#${me}`), actorUserId: S(me) }, { postId: S("p-friend"), userId: S(`comment#c-mine#${friend}`), actorUserId: S(friend) }
    ],
    Notes: [
      { userEmail: S(meEmail), eventId: S("reaction#p-mine#x") },
      { userEmail: S(friendEmail), eventId: S("comment#c-mine"), actorEmail: S(meEmail) },
      { userEmail: S(friendEmail), eventId: S("comment#c-other"), actorEmail: S(otherEmail) }
    ],
    Reviews: [
      { pk: S("REVIEW#r1"), sk: S("META"), reviewId: S("r1"), authorUserId: S(me), artistUserId: S(friend), targetType: S("show"), targetId: S("s1"), createdAt: S("2026-11-01") },
      { pk: S(`UNIQUE#${me}#show#s1`), sk: S("LOCK") }, { pk: S("REVIEWS"), sk: S("2026-11-01#r1") }, { pk: S("TARGET#show#s1"), sk: S("2026-11-01#r1") },
      { pk: S(`ARTIST#${friend}`), sk: S("2026-11-01#r1") }, { pk: S(`AUTHOR#${me}`), sk: S("2026-11-01#r1") }
    ],
    Reports: [{ reportId: S("r1"), reporterId: S(me) }, { reportId: S("r2"), reporterId: S(friend), reportedUserId: S(other) }],
    Support: [{ ticketId: S("t1"), userId: S(me), userEmail: S(meEmail) }],
    Market: [
      { pk: S(`SHOP#${me}`), sk: S("META") }, { pk: S(`SHOP#${me}`), sk: S("PRODUCT#1") },
      { pk: S("BAZAAR"), sk: S("PRODUCT#1"), ownerId: S(me) }, { pk: S("BAZAAR"), sk: S("PRODUCT#2"), ownerId: S(friend) },
      { pk: S(`SELLER#${me}`), sk: S("PAYOUTS"), accountId: S("acct_test") },
      { pk: S("ORDER#o1"), sk: S("META"), buyerId: S(me), organizerId: S(friend), eventId: S("e1"), attendees: { L: [S("Leaving Person")] } },
      { pk: S("EVENT#e1"), sk: S("TICKET#AB"), orderId: S("o1"), attendee: S("Leaving Person") },
      { pk: S(`USER#${me}`), sk: S("EVENT#e2") }, { pk: S("EVENT#e2"), sk: S("META"), organizerId: S(me) }, { pk: S("EVENT#e2"), sk: S("TIER#1") }, { pk: S("PUBLIC_EVENTS"), sk: S("EVENT#e2") }
    ],
    Groups: [
      { userEmail: S("GROUP#g1"), groupId: S("META"), ownerId: S(me) },
      { userEmail: S(meEmail), groupId: S("g1"), role: S("elder"), joinedAt: S("2026-10-01") },
      { userEmail: S(otherEmail), groupId: S("g1"), joinedAt: S("2026-10-05") },
      { userEmail: S(friendEmail), groupId: S("g1"), joinedAt: S("2026-10-02") },
      { userEmail: S("GROUP#g-alone"), groupId: S("META"), ownerId: S(me) },
      { userEmail: S(meEmail), groupId: S("g-alone"), role: S("elder") }
    ],
    Convs: [{ userEmail: S(meEmail), contactEmail: S(friendEmail) }, { userEmail: S(friendEmail), contactEmail: S(meEmail) }, { userEmail: S(friendEmail), contactEmail: S(otherEmail) }],
    Msgs: [{ conversationId: S(conv), messageId: S("m1"), senderEmail: S(friendEmail) }, { conversationId: S(conv), messageId: S("m2"), senderEmail: S(meEmail) }, { conversationId: S(conversationId(friendEmail, otherEmail)), messageId: S("m3") }],
    MsgReacts: [{ conversationId: S(conv), reactionId: S("m1#x") }],
    Friends: [{ userEmail: S(meEmail), friendEmail: S(friendEmail), status: S("friends") }, { userEmail: S(friendEmail), friendEmail: S(meEmail), status: S("friends") }, { userEmail: S(friendEmail), friendEmail: S(otherEmail), status: S("friends") }],
    Calls: [{ recipientEmail: S(meEmail), eventId: S("e1") }], Push: [{ userEmail: S(meEmail), endpointHash: S("h") }], Devices: [{ userEmail: S(meEmail), deviceId: S("d") }],
    Presence: [{ email: S(meEmail) }, { email: S(friendEmail) }],
    Invites: [{ inviteId: S("i1"), callerEmail: S(meEmail) }], Plans: [{ planId: S("pl1"), participantEmail: S(meEmail) }, { planId: S("pl1"), participantEmail: S(friendEmail) }],
    Stories: [{ storyId: S("st1"), userEmail: S(meEmail) }, { storyId: S("st2"), userEmail: S(friendEmail) }],
    Names: [{ claim: S("handle#leaving"), userEmail: S(meEmail) }, { claim: S("handle#friend"), userEmail: S(friendEmail) }],
    Settings: [{ userEmail: S(meEmail), profileName: S("Leaving Act") }, { userEmail: S(friendEmail) }],
    Sessions: [{ sessionId: S("restrict#" + me) }, { sessionId: S("restrict#index"), paused: { SS: [me, other] } }]
  };
  const store = memoryStore(seed);
  const calls = { deletePost: [], revoked: [], seats: [], phones: [], signIns: [], media: [] }, logs = [];
  let clock = Date.parse("2026-12-08T12:00:00Z");
  const deletePost = async (authorId, postId) => {
    calls.deletePost.push([authorId, postId]);
    const post = await store.get("Posts", { postId: S(postId) });
    if (!post) return;
    if (post.profileOwnerId?.S === authorId && post.userId?.S !== authorId) await store.update("Posts", { postId: S(postId) }, { remove: ["profileOwnerId"] });
    else await store.del("Posts", { postId: S(postId) });
  };
  const deps = {
    store, tables: T, now: () => clock, log: (message, detail) => logs.push(message + " " + JSON.stringify(detail)),
    deletePost, revokeSessions: async id => calls.revoked.push(id), releaseSeat: async id => calls.seats.push(id), removePhone: async id => calls.phones.push(id),
    fanEmailKey: async email => "fankey:" + email, subForEmail: async email => ({ [friendEmail]: friend, [otherEmail]: other }[email] || ""),
    eraseMedia: async prefixes => { calls.media.push(...prefixes); return { objects: 7, done: true }; },
    deleteSignIn: async id => calls.signIns.push(id)
  };
  const eraser = createAccountEraser(deps);

  // A run with no time left erases nothing and keeps its place; the next run finishes.
  let result = await eraser.eraseOne(me, { deadline: clock });
  assert.equal(result.done, false);
  assert.equal(calls.signIns.length, 0, "the sign-in is never deleted before everything else");
  // Run out of time partway: the step reached is kept, the run after carries on.
  let ticks = 0;
  const tight = createAccountEraser({ ...deps, now: () => { ticks += 1; return clock + (ticks > 40 ? 10_000 : 0); } });
  result = await tight.eraseOne(me, { deadline: clock + 5_000 });
  assert.equal(result.done, false, "a short run stops partway");
  const saved = await store.get("Tours", { userId: S(DELETION_PARTITION), tourId: S(me) });
  assert.ok(Number(saved.step.N) >= 1 && saved.erasedId.S, "the step reached and the anonymous id are saved");

  const due = await eraser.eraseDue({ deadline: clock + 60_000 });
  assert.deepEqual(due, { due: 1, erased: 1, waiting: 0 }, "only the account whose 7 days are over is erased");

  const all = table => store.tables.get(table) || [];
  const mentions = row => JSON.stringify(row).includes(me) || JSON.stringify(row).includes(meEmail);
  const leftovers = [...store.tables].flatMap(([table, rows]) => rows.filter(mentions).map(row => table + " " + JSON.stringify(row)));
  // The only rows still naming the member: none. Money rows carry an anonymous id instead.
  assert.deepEqual(leftovers.filter(line => !line.startsWith("Tours {\"userId\":{\"S\":\"ACCOUNT_DELETION\"},\"tourId\":{\"S\":\"" + other)), [], "nothing still names the member");

  // Posts: own posts and shares deleted, the wall post left the wall, tags taken off.
  assert.deepEqual(all("Posts").map(post => post.postId.S).sort(), ["p-friend", "p-wall"]);
  assert.equal(all("Posts").find(post => post.postId.S === "p-wall").profileOwnerId, undefined);
  assert.deepEqual(all("Posts").find(post => post.postId.S === "p-friend").taggedUsers.L.map(tag => tag.M.memberId.S), [other], "the other tag stays");
  assert.ok(calls.deletePost.findIndex(([, id]) => id === "p-share") < calls.deletePost.findIndex(([, id]) => id === "p-mine"), "shares before originals");
  // The closed Tribe's posts went with it.
  assert.ok(calls.deletePost.some(([, id]) => id === "p-tribe"));
  // Comments: mine and the reply to it; the friend's own comment stays.
  assert.deepEqual(all("Comments").map(item => item.commentId.S), ["c-friend"]);
  assert.deepEqual(all("Reactions").map(item => item.userId.S), [friend], "my reactions and reactions to my erased comment are gone");
  assert.deepEqual(all("Notes").map(item => item.eventId.S), ["comment#c-other"]);
  assert.equal(all("Reviews").length, 0, "the review's six rows are gone");
  assert.deepEqual(all("Reports").map(item => item.reportId.S), ["r2"]);
  assert.equal(all("Support").length, 0);
  // Money: kept, under the anonymous id, with the amounts.
  const kept = all("Tours").filter(row => row.userId.S.startsWith("erased#"));
  assert.deepEqual(kept.map(row => row.tourId.S).sort(), ["AI_EPK#CREDITS", "TOUR_MANAGER#LEDGER#2026-12-01#x"]);
  assert.equal(kept.find(row => row.tourId.S.startsWith("TOUR_MANAGER")).paymentReference.S, "cs_test_1");
  assert.ok(all("Market").some(row => row.pk.S.startsWith("erased#") && row.accountId.S === "acct_test"), "the seller's payout record is kept anonymously");
  // Follows: both directions gone; the friend's own follow of someone else stays.
  assert.deepEqual(all("Tours").filter(row => /^FOLLOW/.test(row.userId.S)).map(row => row.userId.S + ">" + row.tourId.S).sort(), [`FOLLOWERS#${other}>${friend}`, `FOLLOWING#${friend}>${other}`]);
  // Fan lists: my list gone with its links; my address off my friend's list; the other fan stays.
  assert.deepEqual(all("Tours").filter(row => row.userId.S.startsWith("fans#")).map(row => row.tourId.S), ["fankey:" + otherEmail]);
  assert.equal(all("Tours").filter(row => row.userId.S === "fan-token").length, 0);
  assert.deepEqual(all("Tours").filter(row => row.userId.S === "epk-public").map(row => row.tourId.S), ["epk2"]);
  assert.equal(all("Tours").find(row => row.userId.S === "gift-codes").redeemedBy.S, "erased");
  assert.equal(all("Tours").find(row => row.userId.S === "ops-log").accountId.S, "erased");
  assert.equal(all("Tours").find(row => row.userId.S === "ops-log").accountName, undefined);
  // Shop: products gone, the friend's product stays; the order stays for the organizer without the buyer's name.
  assert.deepEqual(all("Market").filter(row => row.pk.S === "BAZAAR").map(row => row.sk.S), ["PRODUCT#2"]);
  const order = all("Market").find(row => row.pk.S === "ORDER#o1");
  assert.equal(order.buyerId.S, "erased"); assert.deepEqual(order.attendees.L, [S("Erased")]);
  assert.equal(all("Market").find(row => row.sk.S === "TICKET#AB").attendee.S, "Erased");
  assert.equal(all("Market").filter(row => row.pk.S === "EVENT#e2" || row.sk.S === "EVENT#e2").length, 0, "an unsold event goes with its tiers and listing");
  // Tribes: g1 handed to its other Elder... none, so its longest-standing member (friend joined before other).
  assert.equal(all("Groups").find(row => row.userEmail.S === "GROUP#g1").ownerId.S, friend);
  assert.equal(all("Groups").find(row => row.userEmail.S === friendEmail && row.groupId.S === "g1").role.S, "elder");
  assert.equal(all("Groups").some(row => row.userEmail.S === "GROUP#g-alone"), false, "a Tribe with nobody left is closed");
  // SYNC: the conversation is gone on both sides with its messages; the friend's other conversation stays.
  assert.deepEqual(all("Msgs").map(row => row.messageId.S), ["m3"]);
  assert.equal(all("MsgReacts").length, 0);
  assert.deepEqual(all("Convs").map(row => row.contactEmail.S), [otherEmail]);
  assert.deepEqual(all("Friends").map(row => row.friendEmail.S), [otherEmail]);
  assert.equal(all("Plans").length, 0, "a plan between the two goes on both sides");
  assert.deepEqual(all("Stories").map(row => row.storyId.S), ["st2"]);
  assert.deepEqual(all("Names").map(row => row.claim.S), ["handle#friend"]);
  assert.deepEqual(all("Sessions").find(row => row.sessionId.S === "restrict#index").paused.SS, [other]);
  // Media under all four folders; sign-in, seat, phone and sessions, each once.
  const prefix = mediaPrefix(meEmail);
  assert.deepEqual(calls.media.slice(-5), [`users/${prefix}/`, `stories/${prefix}/`, `messages/${prefix}/`, `epk/${prefix}/`, `sigmund/art/${prefix}/`]);
  assert.deepEqual([calls.signIns, calls.seats, calls.phones], [[me], [me], [me]]);
  // The request is gone; a record of the erase stays with only a hash.
  assert.equal(all("Tours").some(row => row.userId.S === DELETION_PARTITION && row.tourId.S === me), false);
  const erased = all("Tours").find(row => row.userId.S === ERASED_PARTITION);
  assert.equal(erased.tourId.S, sha(me));
  // Logs never carry the email or the id.
  assert.ok(logs.length > 0 && logs.every(line => !line.includes(me) && !line.includes(meEmail)), "logs carry no email or id");
  // A second run is harmless.
  assert.deepEqual(await eraser.eraseDue({ deadline: clock + 60_000 }), { due: 0, erased: 0, waiting: 0 });

  // Media: every version and delete marker, page by page, then the CDN.
  const deleted = [], invalidated = [];
  const pages = [{ Versions: [{ Key: "users/a/1.jpg", VersionId: "v1" }, { Key: "users/a/1.jpg", VersionId: "v2" }], DeleteMarkers: [{ Key: "users/a/2.jpg", VersionId: "d1" }], IsTruncated: true, NextKeyMarker: "k", NextVersionIdMarker: "v" }, { Versions: [{ Key: "users/a/3.jpg", VersionId: "v3" }], IsTruncated: false }];
  class ListObjectVersionsCommand { constructor(input) { this.input = input; } }
  class DeleteObjectsCommand { constructor(input) { this.input = input; } }
  const s3 = { send: async command => command instanceof ListObjectVersionsCommand ? (command.input.Prefix === "users/a/" ? pages.shift() : { IsTruncated: false }) : (deleted.push(...command.input.Delete.Objects), {}) };
  const media = await eraseMediaPrefixes({ s3, bucket: "b", ListObjectVersionsCommand, DeleteObjectsCommand, prefixes: ["users/a/", "stories/a/"], invalidate: async paths => invalidated.push(...paths) });
  assert.deepEqual(media, { objects: 4, done: true });
  assert.deepEqual(deleted.map(item => item.VersionId), ["v1", "v2", "d1", "v3"]);
  assert.deepEqual(invalidated, ["/users/a/*", "/stories/a/*"]);

  // The source: no log line in the module prints an email, a name or a raw member id.
  const source = fs.readFileSync("infrastructure/auth-api/account-eraser.mjs", "utf8");
  for (const line of source.split(/\r?\n/).filter(text => /log\(/.test(text))) assert.doesNotMatch(line, /email|userId\b(?!\))/i, "a log line names an email or id: " + line.trim());
  console.log("Account eraser checks passed.");
})().catch(error => { console.error(error); process.exitCode = 1; });
