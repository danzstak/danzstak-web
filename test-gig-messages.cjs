"use strict";
// Owner 2026-12-22: the gig folder shows "all the tickets sold and the purchasers", and the promoter can "text that group of upcoming gigs".
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const m = await import("./infrastructure/auth-api/gig-messages.mjs"), tickets = await import("./infrastructure/auth-api/ticket-orders.mjs");
  const S = v => ({ S: String(v) }), uuid = n => `${String(n).padStart(8, "0")}-1111-4111-8111-111111111111`;
  const GIG = uuid(1), NEXT = uuid(2), OLD = uuid(3), THEIRS = uuid(4), promoter = "promoter-1234", now = Date.parse("2026-12-22T20:00:00Z");
  const store = new Map(), key = (table, a, b) => `${table}|${a}|${b}`, put = (pk, sk, item) => store.set(key("T", pk, sk), { pk: S(pk), sk: S(sk), ...item });
  const gig = (id, organizer, startsAt, title) => put(`EVENT#${id}`, "META", { organizerId: S(organizer), title: S(title), startsAt: S(startsAt), endsAt: S(startsAt), timezone: S("America/Los_Angeles"), status: S("published") });
  gig(GIG, promoter, "2027-01-02T04:00:00.000Z", "TEST night"); gig(NEXT, promoter, "2027-02-01T04:00:00.000Z", "February"); gig(OLD, promoter, "2026-01-01T04:00:00.000Z", "Old"); gig(THEIRS, "someone-else", "2027-02-01T04:00:00.000Z", "Not mine");
  const order = (n, buyerId, buyerName) => put(`ORDER#${uuid(n)}`, "META", { buyerId: S(buyerId), ...(buyerName ? { buyerName: S(buyerName) } : {}) });
  const ticket = (code, n, name) => put(`EVENT#${GIG}`, `TICKET#${code}`, { code: S(code), orderId: S(uuid(n)), attendee: S(name), tierName: S("GA"), status: S("valid") });
  order(10, "buyer-aaaa1", "Mary Jones"); order(11, "buyer-aaaa1", "Mary Jones"); order(12, "buyer-bbbb2"); order(13, "erased"); order(14, "buyer-blocked"); order(15, "buyer-muted1"); order(16, promoter, "Me");
  ticket("AAAA-0001", 10, "Mary Jones"); ticket("AAAA-0002", 10, "Bo Lee"); ticket("AAAA-0003", 11, "Cy Fox"); ticket("BBBB-0001", 12, ""); ticket("CCCC-0001", 13, "Erased"); ticket("DDDD-0001", 14, "D"); ticket("EEEE-0001", 15, "E"); ticket("FFFF-0001", 16, "Me");
  const commands = Object.fromEntries(["GetItemCommand", "PutItemCommand", "DeleteItemCommand", "QueryCommand", "UpdateItemCommand", "TransactWriteItemsCommand"].map(name => [name, class { constructor(input) { this.input = input; this.kind = name; } }]));
  let failFor = "";
  const db = { async send({ input: i, kind }) {
    const id = k => key(i.TableName, (k.pk || k.userEmail).S, (k.sk || k.eventId).S);
    if (kind === "GetItemCommand") return { Item: store.get(id(i.Key)) };
    if (kind === "DeleteItemCommand") { store.delete(id(i.Key)); return {}; }
    if (kind === "PutItemCommand") {
      if (failFor && i.Item.userEmail?.S === failFor) throw Object.assign(new Error("slow"), { name: "ThrottlingException" });
      if (i.ConditionExpression && store.has(id(i.Item))) throw Object.assign(new Error("there"), { name: "ConditionalCheckFailedException" });
      store.set(id(i.Item), i.Item); return {};
    }
    if (kind === "QueryCommand") { // two rows a page: a long door list is read to its end
      const prefix = Object.entries(i.ExpressionAttributeValues).find(([name]) => name !== ":pk")[1].S, all = [...store.values()].filter(row => row.pk?.S === i.ExpressionAttributeValues[":pk"].S && row.sk.S.startsWith(prefix)), from = i.ExclusiveStartKey?.at || 0;
      return { Items: all.slice(from, from + 2), ...(from + 2 < all.length ? { LastEvaluatedKey: { at: from + 2 } } : {}) };
    }
    throw new Error(kind);
  } };
  const gigBuyers = m.createGigBuyers({ db, commands, tableName: "T", memberName: async id => id === "buyer-bbbb2" ? "Bea" : "" });
  const lists = [], mail = id => `${id}@example.test`, corsHeaders = o => o === "https://danzstak.com" ? { "access-control-allow-origin": o } : {};
  const api = m.createGigMessages({ db, commands, authenticate: async e => e.user, corsHeaders, tableName: "T", noticesTable: "N", gigBuyers, emailForUser: async id => mail(id), isBlocked: async buyer => buyer === mail("buyer-blocked"), newsletter: async (artist, member, { join }) => { lists.push([artist, member, join]); return { act: "Pat", joined: join }; }, clock: () => now });
  const call = async (path, user, body, origin = "https://danzstak.com") => { const r = await api({ rawPath: path, requestContext: { http: { method: "POST" } }, headers: { origin }, user, body: JSON.stringify(body) }); return { status: r.statusCode, ...JSON.parse(r.body) }; };
  const path = `/marketplace/events/${GIG}/message`, notices = () => [...store].filter(([k]) => k.startsWith("N|")).map(([, item]) => item);

  // The purchasers, through the promoter's door list
  const door = tickets.createTicketOrders({ db, commands, authenticate: async e => e.user, corsHeaders, tableName: "T", gigBuyers });
  const list = async user => { const r = await door({ rawPath: `/marketplace/events/${GIG}/door`, requestContext: { http: { method: "GET" } }, headers: { origin: "https://danzstak.com" }, user }); return { status: r.statusCode, raw: r.body, ...JSON.parse(r.body) }; };
  assert.equal((await list("buyer-aaaa1")).status, 403, "only the promoter sees who bought");
  const seen = await list(promoter);
  assert.equal(seen.tickets.length, 8, "every page of tickets");
  const mary = seen.tickets.filter(t => t.buyerName === "Mary Jones");
  assert.equal(mary.length, 3); assert.equal(new Set(mary.map(t => t.buyer)).size, 1, "two orders, one purchaser");
  assert.equal(seen.tickets.find(t => t.code === "BBBB-0001").buyerName, "Bea", "an order from before names were kept");
  assert.equal(seen.people, 4, "everyone who can be messaged, without the promoter and erased accounts");
  assert.doesNotMatch(seen.raw, /buyer-|@|promoter-1234/, "no account id or address reaches the browser");

  // A buyer whose every ticket was refunded stays on the list but isn't messaged; one ticket still good and they are.
  const beaTickets = [...store.values()].filter(row => row.sk?.S?.startsWith("TICKET#") && seen.tickets.filter(t => t.buyerName === "Bea").some(t => t.code === row.code?.S)), was = beaTickets.map(row => row.status);
  for (const row of beaTickets) row.status = { S: "refunded" };
  const kept = await list(promoter);
  assert.equal(kept.people, 3); assert.equal(kept.tickets.length, 8);
  beaTickets.forEach((row, index) => { if (was[index]) row.status = was[index]; else delete row.status; });
  assert.equal((await list(promoter)).people, 4);

  // Who may send, and what
  await put(`USER#buyer-muted1`, `GIGMUTE#${promoter}`, {});
  const words = { messageId: uuid(50), text: "See you in February!", gigs: [NEXT] };
  assert.equal((await call(path, promoter, words, "https://evil.example")).status, 403);
  assert.equal((await call(path, "", words)).status, 401);
  assert.equal((await call(path, "buyer-aaaa1", words)).status, 403);
  assert.equal((await call(path, promoter, { ...words, text: "  " })).status, 400);
  assert.equal((await call(path, promoter, { ...words, text: "x".repeat(501) })).status, 400);
  for (const id of [THEIRS, OLD]) assert.equal((await call(path, promoter, { ...words, gigs: [id] })).status, 400, "only the promoter's own upcoming gigs");
  assert.equal(notices().length, 0);

  // One slow write is reported; sending again finishes it, never twice, with the first words
  failFor = mail("buyer-bbbb2");
  assert.deepEqual(await call(path, promoter, words), { status: 200, sent: 1, failed: 1, next: null });
  failFor = "";
  assert.deepEqual(await call(path, promoter, { ...words, text: "Changed" }), { status: 200, sent: 2, failed: 0, next: null });
  assert.deepEqual(notices().map(n => n.userEmail.S).sort(), [mail("buyer-aaaa1"), mail("buyer-bbbb2")], "one each; blocked, muted, erased and the promoter get none");
  const fields = m.gigMessageFields(notices()[0]);
  assert.equal(fields.preview, "See you in February!"); assert.deepEqual(fields.gigs.map(g => g.title), ["February"]);
  assert.doesNotMatch(JSON.stringify(fields), /@/); assert.deepEqual(m.gigMessageFields({ type: S("gift") }), {});

  // Three a day per gig, then tomorrow
  for (const n of [51, 52]) assert.equal((await call(path, promoter, { messageId: uuid(n), text: "Hi" })).status, 200);
  assert.equal((await call(path, promoter, { messageId: uuid(53), text: "Hi" })).status, 429);
  // The buyer's switch
  assert.equal((await call(`/marketplace/events/${GIG}/mute`, "buyer-aaaa1", { muted: true })).muted, true);
  assert.ok(store.has(key("T", "USER#buyer-aaaa1", `GIGMUTE#${promoter}`)));
  assert.equal((await call(`/marketplace/events/${GIG}/mute`, "buyer-aaaa1", { muted: false })).muted, false);
  assert.ok(!store.has(key("T", "USER#buyer-aaaa1", `GIGMUTE#${promoter}`)));

  // The buyer's option to get the promoter's newsletter: asking never joins, only a yes does
  assert.deepEqual(await call(`/marketplace/events/${GIG}/newsletter`, "buyer-aaaa1", {}), { status: 200, act: "Pat", joined: false });
  assert.deepEqual(await call(`/marketplace/events/${GIG}/newsletter`, "buyer-aaaa1", { join: true }), { status: 200, act: "Pat", joined: true });
  assert.equal((await call(`/marketplace/events/${GIG}/newsletter`, promoter, { join: true })).status, 404, "not their own list");
  assert.deepEqual(lists, [[promoter, "buyer-aaaa1", false], [promoter, "buyer-aaaa1", true]]);

  // A list longer than one part
  for (let n = 0; n < 230; n += 1) { order(1000 + n, `crowd-${String(n).padStart(4, "0")}`, "C"); ticket(`ZZZZ-${n}`, 1000 + n, "C"); }
  store.forEach((v, k) => { if (k.includes("|MESSAGE#")) store.delete(k); });
  let after = 0, sent = 0, calls = 0; while (after !== null) { const r = await call(path, promoter, { messageId: uuid(60), text: "All", after }); sent += r.sent; after = r.next; calls += 1; }
  assert.deepEqual([sent, calls], [232, 3]);

  const { blockedWhenPaused } = await import("./infrastructure/auth-api/account-restriction.mjs");
  assert.equal(blockedWhenPaused("POST", path), true, "a paused promoter can't message"); assert.equal(blockedWhenPaused("POST", `/marketplace/events/${GIG}/mute`), false);
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(index.indexOf("await gigMessages(event)") > 0 && index.indexOf("await gigMessages(event)") < index.indexOf("await ticketOrders(event)"));
  assert.match(fs.readFileSync("infrastructure/auth-api/ticket-orders.mjs", "utf8"), /buyerName = :name/, "the purchaser's name is kept with the paid order");
  console.log("Gig message checks passed: purchasers grouped for the promoter only, one private copy each, own upcoming gigs, blocks and mutes, 3 a day, long lists.");
})().catch(error => { console.error(error); process.exit(1); });
