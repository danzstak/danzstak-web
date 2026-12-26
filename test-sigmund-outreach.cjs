"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// SIGMUND-BACKLINKS step 1 (docs/tasks/QUEUE.md; finder.md Part 22 and the `outreach-mail` row of Part 8; owner 18 Dec
// 2026), infrastructure/auth-api/sigmund-outreach.mjs. The owner's list of tests: "refusals for every rule above, one
// send per Yes, a No never sends, the caps, the brakes, and nothing sends while the switch is off". Also: Yes needs a
// sign-in in the last 15 minutes and writes one admin-log line; a failed send gives everything back; one follow-up for
// a roundup after 14 days; the unsubscribe link; bounces and complaints go on the shared suppression list; and the
// router, the deploy, the smoke check and the Admin folder with its words in it/fr/es are wired.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF

(async () => {
  const O = await import("./infrastructure/auth-api/sigmund-outreach.mjs");
  const C = await import("./infrastructure/auth-api/sigmund-connectors.mjs");
  const ORIGIN = "https://danzstak.com", OWNER = "11111111-1111-4111-8111-111111111111", MEMBER = "22222222-2222-4222-8222-222222222222";
  const TOURS = "DANZSTAK-Tours", MEMORY = "DANZSTAK-Sigmund";
  let now = Date.parse("2026-12-18T20:00:00.000Z");

  // A small DynamoDB that reads the expressions the module writes.
  class Command { constructor(input) { this.input = input; } }
  const commands = Object.fromEntries(["GetItemCommand", "PutItemCommand", "QueryCommand", "UpdateItemCommand", "TransactWriteItemsCommand"].map(name => [name, class extends Command { get kind() { return name; } }]));
  const keyNames = table => table === MEMORY ? ["pk", "sk"] : ["userId", "tourId"];
  const conditionFailed = () => Object.assign(new Error("condition"), { name: "ConditionalCheckFailedException" });
  function fakeDb() {
    const tables = new Map(), calls = [];
    const table = name => { if (!tables.has(name)) tables.set(name, new Map()); return tables.get(name); };
    const id = (name, item) => JSON.stringify(keyNames(name).map(k => item[k]?.S));
    const nameOf = (raw, names = {}) => names[raw] || raw;
    const holds = (condition, item, names, values) => !condition || condition.split(" OR ").some(atom => {
      atom = atom.trim();
      let m = atom.match(/^attribute_not_exists\((.+)\)$/); if (m) return !item || item[nameOf(m[1], names)] === undefined;
      m = atom.match(/^attribute_exists\((.+)\)$/); if (m) return Boolean(item && item[nameOf(m[1], names)] !== undefined);
      m = atom.match(/^(\S+) (=|<) (:\w+)$/); if (!m || !item) return false;
      const have = item[nameOf(m[1], names)], want = values[m[3]];
      if (!have) return false;
      return m[2] === "=" ? (have.S ?? have.N) === (want.S ?? want.N) : Number(have.N) < Number(want.N);
    });
    const applyUpdate = (current, expression, names = {}, values = {}) => {
      const next = { ...current };
      for (const [, verb, body] of expression.matchAll(/(SET|ADD|REMOVE) (.*?)(?= (?:SET|ADD|REMOVE) |$)/g)) {
        for (const part of body.split(",").map(text => text.trim()).filter(Boolean)) {
          if (verb === "REMOVE") { delete next[nameOf(part, names)]; continue; }
          if (verb === "SET") { const [left, right] = part.split(" = "); next[nameOf(left, names)] = values[right]; continue; }
          const [left, right] = part.split(" "); const field = nameOf(left, names);
          next[field] = { N: String(Number(next[field]?.N || 0) + Number(values[right].N)) };
        }
      }
      return next;
    };
    const step = (op, dry) => {
      if (op.Put) {
        const { TableName, Item, ConditionExpression, ExpressionAttributeNames, ExpressionAttributeValues } = op.Put;
        const current = table(TableName).get(id(TableName, Item));
        if (!holds(ConditionExpression, current, ExpressionAttributeNames, ExpressionAttributeValues)) return false;
        if (!dry) table(TableName).set(id(TableName, Item), Item);
        return true;
      }
      if (op.Update) {
        const { TableName, Key, ConditionExpression, UpdateExpression, ExpressionAttributeNames, ExpressionAttributeValues } = op.Update;
        const current = table(TableName).get(id(TableName, Key));
        if (!holds(ConditionExpression, current, ExpressionAttributeNames, ExpressionAttributeValues)) return false;
        if (!dry) table(TableName).set(id(TableName, Key), applyUpdate({ ...(current || Key) }, UpdateExpression, ExpressionAttributeNames, ExpressionAttributeValues));
        return true;
      }
      if (op.Delete) { if (!dry) table(op.Delete.TableName).delete(id(op.Delete.TableName, op.Delete.Key)); return true; }
      throw new Error("unknown op");
    };
    return {
      tables, calls,
      get: (name, key) => table(name).get(id(name, key)),
      put: (name, item) => table(name).set(id(name, item), item),
      async send(command) {
        calls.push(command.kind);
        const input = command.input;
        if (command.kind === "GetItemCommand") return { Item: table(input.TableName).get(id(input.TableName, input.Key)) };
        if (command.kind === "PutItemCommand") { if (!step({ Put: input }, false)) throw conditionFailed(); return {}; }
        if (command.kind === "UpdateItemCommand") { if (!step({ Update: input }, false)) throw conditionFailed(); return {}; }
        if (command.kind === "QueryCommand") {
          const pk = input.ExpressionAttributeValues[":pk"].S, prefix = input.ExpressionAttributeValues[":d"].S;
          return { Items: [...table(input.TableName).values()].filter(item => item.pk?.S === pk && item.sk.S.startsWith(prefix)) };
        }
        if (command.kind === "TransactWriteItemsCommand") {
          const reasons = input.TransactItems.map(op => step(op, true) ? { Code: "None" } : { Code: "ConditionalCheckFailed" });
          if (reasons.some(reason => reason.Code !== "None")) throw Object.assign(new Error("cancelled"), { name: "TransactionCanceledException", CancellationReasons: reasons });
          input.TransactItems.forEach(op => step(op, false));
          return {};
        }
        throw new Error(`unexpected ${command.kind}`);
      }
    };
  }

  function setup({ on = true, signedInAgo = 60, failSend = false } = {}) {
    const db = fakeDb(), mails = [], logs = [];
    const k = C.connectorKey("outreach-mail");
    if (on) db.put(MEMORY, { pk: { S: k.pk }, sk: { S: k.sk }, on: { BOOL: true } });
    let hex = 0;
    const outreach = O.createSigmundOutreach({
      db, commands, toursTable: TOURS,
      authenticate: async event => ({ userId: event.headers.user, authenticatedAt: Math.floor(now / 1000) - signedInAgo }),
      isOwner: async userId => userId === OWNER,
      corsHeaders: () => ({}), allowedOrigins: new Set([ORIGIN]),
      sendMail: async mail => { if (failSend) throw Object.assign(new Error("ses"), { name: "MessageRejected" }); mails.push(mail); return `msg-${mails.length}`; },
      clock: () => now, randomHex: bytes => (hex += 1).toString(16).padStart(bytes * 2, "0"), log: (...line) => logs.push(line.join(" "))
    });
    const call = async (method, body, user = OWNER) => {
      const response = await outreach.handle({ headers: { origin: ORIGIN, user }, body: body ? JSON.stringify(body) : undefined }, method, O.OUTREACH_PATH);
      return { status: response.statusCode, data: JSON.parse(response.body) };
    };
    let request = 0;
    const act = (action, id, user) => call("POST", { action, id, requestId: `request-${String(request += 1).padStart(4, "0")}` }, user);
    const adminLog = () => [...db.tables.get(TOURS)?.values() || []].filter(item => item.userId.S === "ops-log").map(item => item.action.S);
    const suppress = email => db.put(TOURS, { userId: { S: "TOUR_MANAGER#GLOBAL_SUPPRESSION" }, tourId: { S: crypto.createHash("sha256").update(email.toLowerCase()).digest("hex") }, reason: { S: "recipient_opt_out" } });
    return { db, mails, logs, outreach, call, act, adminLog, suppress };
  }
  const missing = (host = "musicblog.com", extra = {}) => ({ way: "missing-link", host, page: `https://${host}/news/danzstak`, reason: "Mentions DanzStak with no link.", to: `editor@${host}`, toPage: `https://${host}/contact`, subject: "A link to DanzStak", body: "Hi, thanks for writing about DanzStak. Would you add a link to https://danzstak.com where you name it?", lang: "en", ...extra });
  const roundup = (host = "djguide.com", extra = {}) => ({ way: "roundup", host, page: `https://${host}/best-tools-for-djs`, reason: "A list of tools for DJs.", article: `https://${host}/best-tools-for-djs`, articleTitle: "Best tools for DJs", to: `tips@${host}`, toPage: `https://${host}/about`, subject: "For your list of tools for DJs", body: "Hi, DanzStak is a free home for artists. It may fit your list.", lang: "en", ...extra });

  // 1. The switch starts off; while it is off nothing sends, and the refusal is logged and shown.
  assert.equal(C.CONNECTORS.find(c => c.name === "outreach-mail")?.start, false, "outreach-mail starts Off");
  {
    const t = setup({ on: false });
    const { id } = await t.outreach.addDraft(missing());
    assert.ok(id, "Sigmund can still write a draft while the switch is off");
    const yes = await t.act("yes", id);
    assert.equal(yes.status, 409); assert.equal(yes.data.rule, "off");
    assert.equal(t.mails.length, 0, "nothing sends while the switch is off");
    assert.deepEqual(t.adminLog(), ["sigmund_outreach_refused"], "the refusal writes one admin-log line");
    const list = await t.call("GET");
    assert.equal(list.data.on, false); assert.equal(list.data.drafts[0].refused, "off", "the draft shows why");
  }

  // 2. One send per Yes: one email, From DanzStak's own address, Reply-To support, the postal address and the
  //    unsubscribe link in the text and the header; a second Yes on the same draft sends nothing more.
  {
    const t = setup();
    const { id } = await t.outreach.addDraft(missing());
    const listed = (await t.call("GET")).data.drafts[0];
    assert.equal(listed.body, missing().body, "the full text is shown before Yes");
    assert.equal(listed.toPage, "https://musicblog.com/contact", "with the page the address came from");
    const yes = await t.act("yes", id);
    assert.equal(yes.status, 200); assert.equal(yes.data.draft.status, "sent");
    assert.equal(t.mails.length, 1, "one email for one Yes");
    const mail = t.mails[0];
    assert.equal(mail.from, "support@danzstak.com", "owner 18 Dec: support, not the press sender"); assert.equal(mail.replyTo, "support@danzstak.com"); assert.equal(mail.to, "editor@musicblog.com");
    assert.match(mail.text, /DanzStak LLC, 2063 Main St\. #237, Oakley, CA 94561, USA/, "the postal address");
    assert.match(mail.unsubscribeLink, /^https:\/\/api\.danzstak\.com\/outreach\/unsubscribe\/[a-f0-9]{96}$/);
    assert.ok(mail.text.includes(mail.unsubscribeLink), "the unsubscribe link is in the text too");
    assert.equal(mail.tag, id, "the mail events find the draft by its tag");
    assert.deepEqual(t.adminLog(), ["sigmund_outreach_yes"], "a Yes writes one admin-log line");
    const again = await t.act("yes", id);
    assert.equal(again.status, 409); assert.equal(t.mails.length, 1, "a second Yes sends nothing");
    assert.equal((await t.call("GET")).data.counts.asked, 1, "the counts line counts it as asked");
  }

  // 3. A No never sends, and a Yes after a No sends nothing.
  {
    const t = setup();
    const { id } = await t.outreach.addDraft(missing());
    const no = await t.act("no", id);
    assert.equal(no.status, 200); assert.equal(no.data.draft.status, "no");
    assert.equal((await t.act("yes", id)).status, 409);
    assert.equal(t.mails.length, 0, "a No never sends");
    assert.deepEqual(t.adminLog(), ["sigmund_outreach_no"]);
    assert.equal((await t.call("GET")).data.counts.declined, 1);
  }

  // 4. Only the owner, only from DanzStak's pages, and a Yes or No needs a sign-in in the last 15 minutes.
  {
    const t = setup();
    const { id } = await t.outreach.addDraft(missing());
    assert.equal((await t.call("GET", null, MEMBER)).status, 403, "a member gets nothing");
    assert.equal((await t.act("yes", id, MEMBER)).status, 403);
    const stale = setup({ signedInAgo: 16 * 60 });
    const draft = await stale.outreach.addDraft(missing());
    const yes = await stale.act("yes", draft.id);
    assert.notEqual(yes.data.reauthenticationRequired, true, "Owner 18 Dec 2026: Admin works until he signs out: an older sign-in (still signed in) is never asked to sign in again"); assert.equal(yes.status, 200, JSON.stringify(yes.data));
    assert.equal(stale.mails.length, 1, "his Yes sends that one email");
    assert.equal((await t.outreach.handle({ headers: { origin: "https://evil.example", user: OWNER } }, "GET", O.OUTREACH_PATH)).statusCode, 403, "another site's page gets nothing");
    assert.equal(t.mails.length, 0);
  }

  // 5. The refusals, each with its reason: when Sigmund writes the draft, and again at Yes.
  {
    const t = setup();
    t.suppress("editor@blocked.com");
    const refused = async (draft, rule, why) => assert.equal((await t.outreach.addDraft(draft)).error, rule, why);
    await refused(missing("blocked.com"), "suppressed", "an address on the shared suppression list");
    await refused(missing("clubmag.de"), "dach", "a .de site");
    await refused(missing("clubmag.com", { to: "editor@clubmag.at" }), "dach", "an .at address");
    await refused(missing("clubmag.com", { to: "editor@clubmag.ch" }), "dach", "a .ch address");
    await refused(missing("clubmag.li"), "dach", "a .li site");
    await refused(missing("clubmag.com", { country: "CH" }), "dach", "a Swiss site on a .com");
    await refused(missing("clubmag.com", { country: "DE" }), "dach", "a German site on a .com");
    await refused(missing("clubmag.com", { to: "jane.smith@clubmag.com" }), "person", "a named person's address");
    await refused(roundup("djguide.com", { to: "jane@djguide.com" }), "person", "a person's address the site doesn't give for pitches");
    assert.ok((await t.outreach.addDraft(roundup("djguide.com", { to: "jane@djguide.com", toKind: "named-pitch" }))).id, "a writer's address the site gives for pitches, for a roundup");
    await refused(missing("clubmag.com", { to: "jane@clubmag.com", toKind: "named-pitch" }), "person", "a missing-link ask never goes to a person");
    await refused(missing("a1.com", { body: "DanzStak is free; Pro is $9 a month." }), "price", "a price");
    await refused(missing("a2.com", { body: "Pro costs 9 EUR." }), "price", "a price in euros");
    await refused(missing("a3.com", { body: "Over 250 artists already joined." }), "count", "a count about DanzStak");
    await refused(missing("a4.com", { body: "Thousands of DJs use it." }), "count", "a count in words");
    await refused(missing("a5.com", { body: "Call us on +1 925 555 0100." }), "phone", "a phone number");
    await refused(missing("a6.com", { subject: "Your booking agency online" }), "agency", "agency");
    await refused(missing("a7.com", { body: "Like an agent, but free." }), "agency", "agent");
    await refused(missing("a8.com", { body: "Un'agenzia per artisti." , lang: "it" }), "agency", "agenzia");
    assert.ok((await t.outreach.addDraft(missing("a9.com", { body: "See https://danzstak.com/s/2026/12/18 for the story." }))).id, "a number inside a link is not a count");
    assert.equal(O.wordsProblem("DanzStak is free for artists."), "");

    // Already asked once: one ask a site (missing link), one pitch an article (roundup).
    const first = await t.outreach.addDraft(missing("onesite.com"));
    const second = await t.outreach.addDraft(missing("onesite.com", { page: "https://onesite.com/other" }));
    assert.equal((await t.act("yes", first.id)).status, 200);
    const twice = await t.act("yes", second.id);
    assert.equal(twice.status, 409); assert.equal(twice.data.rule, "asked", "the same site twice is refused at Yes");
    assert.equal((await t.outreach.addDraft(missing("onesite.com"))).error, "asked", "and a new draft for it is refused");
    const pitch = await t.outreach.addDraft(roundup("listsite.com"));
    assert.equal((await t.act("yes", pitch.id)).status, 200);
    assert.equal((await t.outreach.addDraft(roundup("listsite.com", { to: "editor@listsite.com" }))).error, "asked", "the same article twice");
    assert.ok((await t.outreach.addDraft(roundup("listsite.com", { article: "https://listsite.com/another-list", page: "https://listsite.com/another-list" }))).id, "another article on the same site may be pitched");
    assert.equal(t.mails.length, 2);

    // Suppressed after the draft was written: refused at Yes, logged, nothing sent.
    const late = await t.outreach.addDraft(missing("latecomer.com"));
    t.suppress("editor@latecomer.com");
    const yes = await t.act("yes", late.id);
    assert.equal(yes.data.rule, "suppressed"); assert.equal(t.mails.length, 2);
    assert.ok(t.adminLog().includes("sigmund_outreach_refused"));
    assert.ok(t.logs.some(line => /refused suppressed/.test(line)), "the reason goes in the log");
    assert.ok(!t.logs.some(line => /@/.test(line)), "the log never holds an address");
  }

  // 6. The caps: 2 a San Francisco day for each way; the next day opens again; the other way has its own count.
  {
    const t = setup();
    const ids = [];
    for (const host of ["c1.com", "c2.com", "c3.com"]) ids.push((await t.outreach.addDraft(missing(host))).id);
    assert.equal((await t.act("yes", ids[0])).status, 200);
    assert.equal((await t.act("yes", ids[1])).status, 200);
    const third = await t.act("yes", ids[2]);
    assert.equal(third.status, 409); assert.equal(third.data.rule, "capped");
    assert.equal(t.mails.length, 2, "no third missing-link email today");
    assert.equal((await t.call("GET")).data.drafts.find(d => d.id === ids[2]).status, "draft", "the capped draft waits");
    const pitch = await t.outreach.addDraft(roundup());
    assert.equal((await t.act("yes", pitch.id)).status, 200, "roundups have their own cap");
    assert.deepEqual((await t.call("GET")).data.today, { "missing-link": 2, roundup: 1 });
    now += 24 * 3600 * 1000;
    assert.equal((await t.act("yes", ids[2])).status, 200, "the next day, it goes");
    assert.equal(t.mails.length, 4);
    assert.deepEqual(O.SEND_CAPS, { "missing-link": 2, roundup: 2 });
    now = Date.parse("2026-12-18T20:00:00.000Z");
    // A San Francisco day: 7:59 p.m. and 8:00 p.m. 18 Dec San Francisco time are the same day, though UTC has turned.
    assert.equal(O.sfDay(Date.parse("2026-12-19T03:59:00Z")), "2026-12-18");
    assert.equal(O.sfDay(Date.parse("2026-12-19T08:00:00Z")), "2026-12-19");
  }

  // 7. The brakes: any complaint stops sending; bounces over 4% stop it once 50 are sent.
  assert.equal(O.braked({ sent: 1, complained: 1 }), "complaint");
  assert.equal(O.braked({ sent: 49, bounced: 10 }), "", "not before 50 sent");
  assert.equal(O.braked({ sent: 50, bounced: 2 }), "", "4% is not over 4%");
  assert.equal(O.braked({ sent: 50, bounced: 3 }), "bounces");
  {
    const t = setup();
    const first = await t.outreach.addDraft(missing("b1.com"));
    await t.act("yes", first.id);
    const complaint = { Sns: { Message: JSON.stringify({ eventType: "Complaint", mail: { tags: { DanzStakOutreach: [first.id] } } }) } };
    assert.equal(t.outreach.isOutreachRecord(complaint), true);
    assert.equal(t.outreach.isOutreachRecord({ Sns: { Message: JSON.stringify({ eventType: "Complaint", mail: { tags: {} } }) } }), false, "other mail is left to its own handler");
    assert.equal(await t.outreach.events([complaint]), 1);
    assert.ok(t.db.get(TOURS, { userId: { S: "TOUR_MANAGER#GLOBAL_SUPPRESSION" }, tourId: { S: crypto.createHash("sha256").update("editor@b1.com").digest("hex") } }), "a complaint goes on the shared suppression list");
    const next = await t.outreach.addDraft(missing("b2.com"));
    const yes = await t.act("yes", next.id);
    assert.equal(yes.data.rule, "braked"); assert.equal(t.mails.length, 1, "nothing sends after a complaint");
    assert.equal((await t.call("GET")).data.brake, "complaint", "the page says why");

    const b = setup();
    const sent = await b.outreach.addDraft(missing("b3.com"));
    await b.act("yes", sent.id);
    await b.outreach.events([{ Sns: { Message: JSON.stringify({ notificationType: "Bounce", bounce: { bounceType: "Permanent" }, mail: { tags: { DanzStakOutreach: [sent.id] } } }) } }]);
    assert.equal((await b.call("GET")).data.drafts[0].status, "bounced");
    assert.equal((await b.call("GET")).data.totals.bounced, 1);
    assert.equal((await b.outreach.addDraft(missing("b3.com", { page: "https://b3.com/x" }))).error, "suppressed", "a hard bounce is not asked again");
    b.db.put(MEMORY, { pk: { S: "outreach" }, sk: { S: "totals" }, sent: { N: "50" }, bounced: { N: "3" } });
    const after = await b.outreach.addDraft(missing("b4.com"));
    assert.equal((await b.act("yes", after.id)).data.rule, "braked", "bounces over 4% after 50 stop sending");
    assert.equal(b.mails.length, 1);
  }

  // 8. A send that fails gives everything back: no ask, no day's count, the draft waits again.
  {
    const t = setup({ failSend: true });
    const { id } = await t.outreach.addDraft(missing("fail.com"));
    const yes = await t.act("yes", id);
    assert.equal(yes.status, 502); assert.match(yes.data.error, /Nothing was sent/);
    const state = (await t.call("GET")).data;
    assert.equal(state.drafts[0].status, "draft"); assert.equal(state.today["missing-link"], 0);
    assert.equal((await t.outreach.addDraft(missing("fail.com", { page: "https://fail.com/y" }))).error, undefined, "the site isn't marked as asked");
  }

  // 9. One follow-up for a roundup, only 14 days after its pitch, only with no answer; never for a missing link.
  {
    const t = setup();
    const pitch = await t.outreach.addDraft(roundup());
    await t.act("yes", pitch.id);
    const early = await t.act("follow-up", pitch.id);
    assert.equal(early.status, 409); assert.equal(early.data.rule, "follow-up", "not before 14 days");
    now += 14 * 86400000;
    const made = await t.act("follow-up", pitch.id);
    assert.equal(made.status, 200);
    const follow = (await t.call("GET")).data.drafts.find(d => d.id === made.data.id);
    assert.equal(follow.followUpOf, pitch.id); assert.match(follow.subject, /^Re: /); assert.equal(follow.status, "draft", "a follow-up is a draft too: it waits for Yes");
    assert.equal(t.mails.length, 1, "making the follow-up sends nothing");
    assert.equal((await t.act("yes", made.data.id)).status, 200);
    assert.equal(t.mails.length, 2);
    assert.equal((await t.act("follow-up", pitch.id)).status, 409, "only one follow-up");
    const link = await t.outreach.addDraft(missing("nofollow.com"));
    await t.act("yes", link.id);
    now += 15 * 86400000;
    assert.equal((await t.act("follow-up", link.id)).data.rule, "follow-up", "never for a missing link");
    const answered = await t.outreach.addDraft(roundup("answered.com"));
    await t.act("yes", answered.id);
    await t.outreach.answered(answered.id);
    now += 15 * 86400000;
    assert.equal((await t.act("follow-up", answered.id)).data.rule, "follow-up", "never after an answer");
    now = Date.parse("2026-12-18T20:00:00.000Z");
  }

  // 10. The unsubscribe link: opening it changes nothing; the button puts the address on the shared list.
  {
    const t = setup();
    const { id } = await t.outreach.addDraft(missing("unsub.com", { lang: "fr" }));
    await t.act("yes", id);
    const path = new URL(t.mails[0].unsubscribeLink).pathname;
    const opened = await t.outreach.handle({ headers: {} }, "GET", path);
    assert.equal(opened.statusCode, 200); assert.match(opened.body, /Arrêter les emails de DanzStak/);
    const key = { userId: { S: "TOUR_MANAGER#GLOBAL_SUPPRESSION" }, tourId: { S: crypto.createHash("sha256").update("editor@unsub.com").digest("hex") } };
    assert.equal(t.db.get(TOURS, key), undefined, "a GET (a mail scanner) changes nothing");
    const done = await t.outreach.handle({ headers: {} }, "POST", path);
    assert.equal(done.statusCode, 200); assert.match(done.body, /n&#39;écrira plus/);
    assert.equal(t.db.get(TOURS, key)?.reason?.S, "recipient_opt_out");
    assert.equal((await t.outreach.handle({ headers: {} }, "GET", `${O.UNSUBSCRIBE_PREFIX}${"0".repeat(96)}`)).statusCode, 404);
    assert.equal((await t.outreach.handle({ headers: {} }, "GET", `${O.UNSUBSCRIBE_PREFIX}nope`)).statusCode, 404);
    // The press emails he sends by himself (press-unsub.mjs): the same page, the address sealed in the link; the button stops both lists.
    const U = await import("./infrastructure/auth-api/press-unsub.mjs"), pressKey = "ab".repeat(32), pressPath = `${O.UNSUBSCRIBE_PREFIX}${U.pressToken("news@press.example", pressKey)}`, off = { pk: { S: "settings" }, sk: { S: `${U.OFF_PREFIX}${U.addressHash("news@press.example")}` } }, shared = { userId: { S: "TOUR_MANAGER#GLOBAL_SUPPRESSION" }, tourId: { S: crypto.createHash("sha256").update("news@press.example").digest("hex") } };
    assert.equal((await t.outreach.handle({ headers: {} }, "POST", pressPath)).statusCode, 404, "no key, no change"); t.db.put(MEMORY, { pk: { S: "settings" }, sk: { S: U.UNSUB_KEY }, key: { S: pressKey } });
    const asked = await t.outreach.handle({ headers: {} }, "GET", pressPath); assert.equal(asked.statusCode, 200); assert.doesNotMatch(asked.body, /news@press/); assert.equal(t.db.get(MEMORY, off), undefined, "opening it changes nothing");
    assert.equal((await t.outreach.handle({ headers: {} }, "POST", pressPath)).statusCode, 200); assert.ok(t.db.get(MEMORY, off)); assert.equal(t.db.get(TOURS, shared)?.reason?.S, "recipient_opt_out"); assert.doesNotMatch(JSON.stringify(t.db.get(MEMORY, off)), /@/, "no address kept");
    assert.equal((await t.outreach.handle({ headers: {} }, "POST", `${pressPath}x`)).statusCode, 404);
  }

  // 11. Wiring: the router, the mail events, the sender, the deploy, the smoke check, the connector card.
  const index = read("infrastructure/auth-api/index.mjs");
  assert.match(index, /from "\.\/sigmund-outreach\.mjs"/);
  assert.match(index, /path === OUTREACH_PATH \|\| path\?\.startsWith\(UNSUBSCRIBE_PREFIX\)/, "the router sends both routes to it");
  assert.match(index, /isOutreachRecord/, "mail events for outreach go to it first");
  assert.match(index, /List-Unsubscribe-Post: List-Unsubscribe=One-Click/, "one-click unsubscribe header");
  assert.match(index, /ConfigurationSetName/, "the sender uses the configuration set");
  const deploy = read("aws-deploy-auth-api.ps1");
  for (const route of ["GET /sigmund/outreach", "POST /sigmund/outreach", "GET /outreach/unsubscribe/{token}", "POST /outreach/unsubscribe/{token}"]) assert.ok(deploy.includes(`"${route}"`), `deploy route ${route}`);
  // The deploy lets the Auth API use his table's "outreach" partition with every action the module sends there (deploy
  // run 159, 18 Dec 2026: none was granted, so the unsubscribe page answered 500 with AccessDenied on GetItem).
  const outreachSource = read("infrastructure/auth-api/sigmund-outreach.mjs");
  const grantBlocks = deploy.split("      @{").filter(block => /table\/DANZSTAK-Sigmund"/.test(block));
  const outreachGrant = grantBlocks.find(block => /"dynamodb:LeadingKeys" = @\([^)]*"outreach"/.test(block));
  assert.ok(outreachGrant, "a grant on DANZSTAK-Sigmund for the outreach partition");
  assert.equal(O.PK, "outreach", "the partition the grant names");
  const commandActions = { GetItemCommand: "GetItem", PutItemCommand: "PutItem", UpdateItemCommand: "UpdateItem", QueryCommand: "Query", TransactWriteItemsCommand: "TransactWriteItems", DeleteItemCommand: "DeleteItem", ScanCommand: "Scan" };
  for (const [command, action] of Object.entries(commandActions)) if (new RegExp(`new ${command}\\(`).test(outreachSource)) assert.ok(outreachGrant.includes(`"dynamodb:${action}"`), `the deploy grants dynamodb:${action}, which sigmund-outreach.mjs sends`);
  // Transactions inside sigmund-outreach.mjs use Put and Update on the table: both granted above.
  assert.ok(outreachGrant.includes('"dynamodb:PutItem"') && outreachGrant.includes('"dynamodb:UpdateItem"'));
  const smoke = read("scripts/deploy-smoke.cjs");
  assert.match(smoke, /"\/sigmund\/outreach"/); assert.match(smoke, /outreach\/unsubscribe/);
  const sigmund = read("assets/ops-sigmund.js");
  assert.match(sigmund, /"outreach-mail"/); assert.match(sigmund, /danzstakOpsSigmundOutreach\?\.open\(askReauth\)/);

  // 12. The Admin folder: closed on load, the full text and the 44px buttons, and every word in it/fr/es.
  const html = read("ops.html"), css = read("assets/ops.css"), page = read("assets/ops-sigmund-outreach.js");
  assert.match(html, /id="opsSigOut" class="[^"]*" hidden/);
  assert.match(html, /id="opsSigOutBody" class="ops-sig__fold-body" hidden>[\s\S]*?id="opsSigOutList"/);
  assert.match(html, /assets\/ops-sigmund-outreach\.js\?v=\d+/);
  assert.match(css, /\.ops-sig__out-actions \.ds-btn\{min-height:44px;min-width:44px\}/);
  assert.match(css, /\.ops-sig__out-body\{[^}]*white-space:pre-wrap/, "the full text, as written");
  assert.match(page, /"Yes, send it"/); assert.match(page, /el\("p", "ops-sig__out-body", draft\.body\)/, "the body is shown before Yes");
  assert.match(page, /rel = "noopener noreferrer nofollow"/);
  const phrases = new Set([...page.matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)].map(m => m[1]));
  for (const word of Object.values(O.RULE_WORDS)) phrases.add(word);
  for (const word of ["Missing link", "Roundup pitch"]) phrases.add(word);
  const words = Function(`"use strict"; ${page.match(/const WORDS = (\{[\s\S]*?\n  \});/)[0]} return WORDS;`)();
  for (const lang of ["it", "fr", "es"]) for (const phrase of phrases) assert.ok(words[lang][phrase], `${lang}: "${phrase}"`);

  console.log("Sigmund outreach-mail checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
