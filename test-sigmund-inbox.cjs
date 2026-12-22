"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// Sigmund reads the replies to DanzStak's releases (docs/sigmund-training/finder.md Part 8; owner 14 Dec 2026: "sigmund
// needs permissions to go through my inbox and keep the emails and assets straight and verified"). Offline, with fakes:
// the Zoho reader makes only GET calls to the mail API (one POST, to swap the refresh token), the replies are told
// apart in four languages and German, mail that doesn't answer a DanzStak send is skipped with nothing kept, "remove
// me" goes on the SES suppression list, the rest is flagged for the owner, nothing he keeps holds an address, the
// cursor never gets stuck, and the inbox connector starts off and is never read while it is off.
const assert = require("node:assert/strict");

(async () => {
  const I = await import("./infrastructure/auth-api/sigmund-inbox.mjs");
  const M = await import("./infrastructure/auth-api/sigmund-memory-table.mjs");
  const S = await import("./infrastructure/auth-api/sigmund-finder.mjs");
  const L = await import("./infrastructure/auth-api/sigmund-finder-lambda.mjs");
  const T = await import("./infrastructure/auth-api/sigmund-tasks.mjs");
  const C = await import("./infrastructure/auth-api/sigmund-connectors.mjs");
  const NOW = Date.parse("2026-12-15T11:00:00Z");
  const HOUR = 3600000, DAY = 86400000;
  const SES_REF = "<0100019bc0ffee00-1234abcd-5678-90ef-aaaa-bbbbccccdddd-000000@email.amazonses.com>";
  const ADDRESS = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

  // --- The connector: listed, off at the start, and the owner may switch it on.
  assert.ok(C.CONNECTOR_NAMES.includes("inbox"));
  assert.equal(C.connectorStates().find(state => state.name === "inbox").on, false, "the inbox starts off");
  assert.equal(C.canSwitch("inbox"), true);

  // --- The Zoho reader: read-only.
  assert.equal(I.zohoReader({ secret: null }), null, "no key: no reader");
  assert.equal(I.zohoReader({ secret: { clientId: "a", clientSecret: "b" } }), null, "a key without its refresh token: no reader");
  const calls = [];
  const zohoFetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || "GET", headers: init.headers || {}, body: init.body || "" });
    const reply = body => ({ ok: true, status: 200, text: async () => body });
    if (url.endsWith("/oauth/v2/token")) return reply(JSON.stringify({ access_token: "tok-1", expires_in: 3600, api_domain: "https://www.zohoapis.eu" }));
    if (url.endsWith("/api/accounts")) return reply('{"data":[{"accountId":123456789012345678}]}');
    if (url.endsWith("/folders")) return reply('{"data":[{"folderId":"9000000000001","folderName":"Sent","folderType":"Sent"},{"folderId":9000000000002,"folderName":"Inbox","folderType":"Inbox"}]}');
    if (url.includes("/messages/view")) return reply('{"data":[{"messageId":1734260000000123456,"folderId":"9000000000002","receivedTime":"1734260000000","fromAddress":"desk@magazine.example","subject":"Re: DanzStak"}]}');
    if (url.endsWith("/header?raw=false")) return reply(JSON.stringify({ data: { headerContent: { "In-Reply-To": [SES_REF] } } }));
    if (url.endsWith("/content")) return reply(JSON.stringify({ data: { content: "<div>Sounds great</div>" } }));
    return { ok: false, status: 404, text: async () => "{}" };
  };
  const reader = I.zohoReader({ secret: { clientId: "id", clientSecret: "secret", refreshToken: "refresh", dc: "eu" }, fetch: zohoFetch, clock: () => NOW });
  const listed = await reader.list({ start: 1, limit: 50 });
  assert.deepEqual(listed, [{ id: "1734260000000123456", folderId: "9000000000002", receivedMs: 1734260000000, from: "desk@magazine.example", subject: "Re: DanzStak" }], "long ids stay exact, as strings");
  assert.deepEqual(await reader.header(listed[0]), { "In-Reply-To": [SES_REF] });
  assert.equal(await reader.content(listed[0]), "<div>Sounds great</div>");
  const posts = calls.filter(call => call.method !== "GET");
  assert.equal(posts.length, 1, "one POST in all: the token");
  assert.equal(posts[0].url, "https://accounts.zoho.eu/oauth/v2/token", "to the account's own data centre");
  assert.match(posts[0].body, /grant_type=refresh_token/);
  const mail = calls.filter(call => call.url.startsWith("https://mail.zoho.eu/api/"));
  assert.ok(mail.length >= 5 && mail.every(call => call.method === "GET"), "every mail call is a GET");
  assert.ok(mail.every(call => call.headers.authorization === "Zoho-oauthtoken tok-1"), "Zoho's own auth header");
  assert.ok(calls.every(call => call.headers["user-agent"] === "DanzStakSigmund/1.0 (+https://danzstak.com)"), "his user agent");
  assert.ok(mail.every(call => !/\/(?:send|move|delete|update|flag|label|read|unread|archive)\b|mode=/i.test(call.url)), "never a send, move, delete, flag or mark-read");
  assert.match(mail.find(call => call.url.includes("/messages/view")).url, /folderId=9000000000002&start=1&limit=50&sortorder=false/, "the Inbox, newest first");
  assert.ok(!mail.some(call => call.url.includes("includeBlockContent")), "only the reply's own words, not the quoted thread");
  const bad = I.zohoReader({ secret: { clientId: "id", clientSecret: "secret", refreshToken: "refresh", dc: "evil.example" }, fetch: zohoFetch });
  await bad.list().catch(() => {});
  assert.ok(calls.at(-1).url.startsWith("https://accounts.zoho.com/") || calls.some(call => call.url.startsWith("https://accounts.zoho.com/")), "an unknown data centre falls back to zoho.com, never another host");
  const refused = I.zohoReader({ secret: { clientId: "id", clientSecret: "x", refreshToken: "r" }, fetch: async () => ({ ok: false, status: 400, text: async () => '{"error":"invalid_client"}' }) });
  await assert.rejects(refused.list(), error => error.name === "ZohoAuth", "a refused key is told apart");

  // --- Which mail is a reply to a DanzStak send.
  assert.equal(I.answersOurSend({ "In-Reply-To": [SES_REF] }), true);
  assert.equal(I.answersOurSend({ references: [`<abc@mail.example> ${SES_REF}`] }), true, "References, any case");
  assert.equal(I.answersOurSend({ "In-Reply-To": ["<CAF123@mail.gmail.com>"] }), false, "a reply to someone's own mail");
  assert.equal(I.answersOurSend({}), false, "new mail");

  // --- The words of a reply, without the quoted send.
  assert.equal(I.replyText("<p>Please send the EPK.</p><blockquote>On Monday DanzStak wrote: remove me</blockquote>"), "Please send the EPK.");
  assert.equal(I.replyText("Thanks!<br>\nOn Mon, 14 Dec 2026 at 10:00, DanzStak <press@danzstak.com> wrote:<br>> unsubscribe"), "Thanks!");
  assert.equal(I.replyText("Grazie<br>\nIl giorno lun 14 dic 2026, DanzStak ha scritto:<br>stop"), "Grazie");
  assert.ok(I.replyText("x".repeat(9000)).length <= 4000);

  // --- The kinds of answer.
  const kind = (text, more = {}) => I.classifyReply({ subject: "Re: DanzStak", text, headers: {}, fromLocal: "desk", ...more });
  assert.equal(kind("", { fromLocal: "mailer-daemon" }), "bounce");
  assert.equal(kind("", { subject: "Undeliverable: DanzStak" }), "bounce");
  assert.equal(kind("", { headers: { "Content-Type": ["multipart/report; report-type=delivery-status"] } }), "bounce");
  for (const text of ["Please remove me from your list", "unsubscribe", "STOP", "Do not email us again", "Désabonnez-moi s'il vous plaît", "Cancellatemi dalla lista", "Por favor, darme de baja", "Bitte austragen"]) assert.equal(kind(text), "unsubscribe", text);
  for (const text of ["This address is no longer monitored.", "Anna has left the company.", "Questo indirizzo non è più attivo", "Cette adresse n'est plus utilisée", "Esta dirección ya no está en uso"]) assert.equal(kind(text), "gone", text);
  assert.equal(kind("I'm away until January.", { subject: "Out of Office: Re: DanzStak" }), "auto-reply");
  assert.equal(kind("Back soon", { headers: { "Auto-Submitted": ["auto-replied"] } }), "auto-reply");
  assert.equal(kind("Risposta automatica", { subject: "Risposta automatica: DanzStak" }), "auto-reply");
  assert.equal(kind("Sadly the magazine has closed after ten years."), "closed");
  assert.equal(kind("Please send future releases to news@magazine.example instead."), "new-desk");
  assert.equal(kind("Please write to press@danzstak.com"), "other", "our own address is not a new desk");
  assert.equal(kind("We published it this morning, here is the link."), "published");
  assert.equal(kind("Interested! Can you send hi-res photos?"), "interested");
  assert.equal(kind("Molto interessati, mandateci il press kit"), "interested");
  assert.equal(kind("Thanks."), "other");
  assert.deepEqual(I.actionFor("unsubscribe"), { suppress: true, reason: "COMPLAINT", flag: false }, "remove me: suppressed, no need to flag");
  assert.deepEqual(I.actionFor("gone"), { suppress: true, reason: "BOUNCE", flag: true }, "a dead address: suppressed and flagged");
  assert.deepEqual(I.actionFor("auto-reply"), { suppress: false, reason: "COMPLAINT", flag: false }, "an auto-reply is only counted");
  assert.equal(I.actionFor("interested").flag, true);
  assert.equal(I.plainAddress('"Desk" <Desk@Magazine.Example>'), "desk@magazine.example");
  assert.match(await I.fingerprint("zoho:1:2"), /^[a-f0-9]{16}$/);

  // --- The inbox step, with a fake mailbox.
  const msg = (id, ageMs, from, { subject = "Re: DanzStak", words = "Thanks.", headers = { "In-Reply-To": [SES_REF] } } = {}) => ({ id: String(id), folderId: "77", receivedMs: NOW - ageMs, from, subject, words, headers });
  const fakeMailbox = messages => {
    const box = { reads: { list: 0, header: 0, content: 0 }, sorted: [...messages].sort((a, b) => b.receivedMs - a.receivedMs) };
    box.reader = {
      list: async ({ start, limit }) => { box.reads.list += 1; return box.sorted.slice(start - 1, start - 1 + limit).map(({ id, folderId, receivedMs, from, subject }) => ({ id, folderId, receivedMs, from, subject })); },
      header: async m => { box.reads.header += 1; return box.sorted.find(item => item.id === m.id).headers; },
      content: async m => { box.reads.content += 1; return `<div>${box.sorted.find(item => item.id === m.id).words}</div>`; }
    };
    return box;
  };
  const fakeStore = (cursor = {}) => {
    const store = { cursor, kept: [], cursors: [], seen: new Set() };
    Object.assign(store, {
      inboxCursor: async () => store.cursor,
      saveInboxCursor: async next => { store.cursors.push(next); store.cursor = next; },
      replySeen: async fp => store.seen.has(fp),
      keepReply: async item => { M.guardItem(M.replyItem(item)); store.kept.push(item); store.seen.add(item.fp); }
    });
    return store;
  };
  const known = new Set(["magazine.example", "radio.example", "zine.de"]);
  const step = (box, store, { suppressed = [], caps } = {}) => I.createInboxStep({ reader: box.reader, suppress: async (address, reason) => { suppressed.push([address, reason]); }, knownHost: async host => known.has(host), store, clock: () => NOW, ...(caps ? { caps } : {}) });

  const mailbox = fakeMailbox([
    msg(1, 1 * HOUR, "Desk <desk@magazine.example>", { words: "Interested! Send the EPK please." }),
    msg(2, 2 * HOUR, "news@radio.example", { words: "Please remove me from this list." }),
    msg(3, 3 * HOUR, "support-question@someone.example", { headers: { "In-Reply-To": ["<CAF9@mail.gmail.com>"] }, words: "unsubscribe" }),
    msg(4, 4 * HOUR, "anna.rossi@magazine.example", { words: "We published it today." }),
    msg(5, 5 * HOUR, "redaktion@zine.de", { words: "Danke, interessant." }),
    msg(6, 6 * HOUR, "fan123@gmail.com", { words: "This address is no longer in use." }),
    msg(7, 7 * HOUR, "editor@unknown-blog.example", { subject: "Automatic reply: DanzStak", words: "Away" }),
    msg(8, 40 * DAY, "old@magazine.example", { words: "Interested" })
  ]);
  const store = fakeStore();
  const suppressed = [];
  const report = await step(mailbox, store, { suppressed })({ dryRun: false });
  assert.equal(report.stopped, "DONE");
  assert.equal(report.listed, 7, "the first run looks back 30 days, no further");
  assert.equal(report.skipped, 1, "mail that doesn't answer a DanzStak send is skipped…");
  assert.equal(mailbox.reads.content, 6, "…and its words are never read");
  assert.equal(store.kept.length, 6, "…and nothing about it is kept");
  assert.deepEqual(report.answers, { interested: 2, unsubscribe: 1, published: 1, gone: 1, "auto-reply": 1 }, "\"interessant\" is interest in German too");
  assert.deepEqual(suppressed, [["news@radio.example", "COMPLAINT"], ["fan123@gmail.com", "BOUNCE"]], "remove me and a dead address go on the suppression list, a free-mail one too");
  assert.equal(report.suppressed, 2);
  assert.equal(report.dach, 1, "a German outlet is flagged for the owner");
  assert.equal(report.personal, 1, "so is a person's own address");
  assert.ok(report.flagged >= 4);
  assert.deepEqual(report.places, [{ place: "magazine.example", answer: "interested" }, { place: "magazine.example", answer: "published" }, { place: "zine.de", answer: "interested" }], "only places DanzStak has are named");
  assert.equal(report.unmatched, 2, "a free-mail sender and an unknown blog are counted, never named");
  assert.ok(!ADDRESS.test(JSON.stringify(report)), "the report holds no address");
  assert.ok(!ADDRESS.test(JSON.stringify(store.kept)), "nor does anything he keeps");
  assert.ok(store.kept.every(item => !("words" in item) && !("subject" in item) && !("from" in item)), "never the words, the subject or the sender");
  assert.deepEqual(store.cursors, [{ since: NOW - HOUR, low: 0, top: 0 }], "done through to old mail: the next run starts after the newest");
  assert.doesNotThrow(() => M.guardItem(M.runLogItem(new Date(NOW).toISOString(), { inbox: report })), "the run log with the inbox passes his memory's guard");
  const german = store.kept.find(item => item.place === "zine.de");
  assert.deepEqual([german.dach, german.did], [true, ["flagged"]]);
  const removed = store.kept.find(item => item.answer === "unsubscribe");
  assert.deepEqual(removed.did, ["suppressed"]);
  assert.equal(store.kept.find(item => item.answer === "auto-reply").did[0], "counted");

  // The next run: nothing new, nothing read again.
  const again = await step(mailbox, store, { suppressed })({ dryRun: false });
  assert.equal(again.stopped, "DONE");
  assert.equal(again.read, 0);
  assert.equal(suppressed.length, 2, "an opt-out is sent to SES once");

  // A dry run reads and counts, and changes nothing.
  const dryStore = fakeStore(), drySuppressed = [];
  const dry = await step(fakeMailbox(mailbox.sorted), dryStore, { suppressed: drySuppressed })({ dryRun: true });
  assert.equal(dry.read, 6);
  assert.equal(dry.suppressed, 2, "it says what it would have done");
  assert.deepEqual([drySuppressed.length, dryStore.kept.length, dryStore.cursors.length], [0, 0, 0], "a dry run sends nothing to SES, keeps nothing and moves no cursor");

  // --- The cursor never gets stuck: more new mail than one run reads.
  const flood = fakeMailbox(Array.from({ length: 20 }, (_, n) => msg(100 + n, (n + 1) * 60000, `desk@magazine.example`, n % 2 ? { words: "Thanks." } : { headers: {}, words: "support" })));
  const floodStore = fakeStore();
  const caps = { ...I.INBOX_CAPS, page: 5, headers: 8, read: 60 };
  const first = await step(flood, floodStore, { caps })({ dryRun: false });
  assert.equal(first.stopped, "CAP");
  assert.equal(first.headers, 8);
  const window = floodStore.cursor;
  assert.deepEqual([window.since, window.top], [0, NOW - 60000], "a run that stopped early keeps the stretch it got through");
  const second = await step(flood, floodStore, { caps })({ dryRun: false });
  assert.equal(flood.reads.header, 16, "the next run reads none of that stretch again, and goes on below it");
  assert.equal(second.stopped, "CAP");
  const third = await step(flood, floodStore, { caps })({ dryRun: false });
  assert.equal(third.stopped, "DONE");
  assert.equal(flood.reads.header, 20, "every message's header read exactly once");
  assert.deepEqual(floodStore.cursor, { since: NOW - 60000, low: 0, top: 0 }, "through to the end: all done up to the newest");
  assert.equal(floodStore.kept.length, 10, "each reply to a DanzStak send kept once");

  // Errors: no key, a refused key, Zoho down.
  assert.equal((await I.createInboxStep({ reader: null, store: fakeStore() })({ dryRun: false })).stopped, "NO_INBOX_KEY");
  const failing = name => ({ list: async () => { const error = new Error("x"); error.name = name; throw error; } });
  assert.equal((await I.createInboxStep({ reader: failing("ZohoAuth"), store: fakeStore(), clock: () => NOW })({ dryRun: false })).stopped, "INBOX_AUTH");
  assert.equal((await I.createInboxStep({ reader: failing("ZohoRead"), store: fakeStore(), clock: () => NOW })({ dryRun: false })).stopped, "INBOX_ERROR");

  // --- His memory: the reply row.
  const reply = M.replyItem({ fp: "0123456789abcdef", at: "2026-12-15T10:00:00Z", place: "magazine.example", answer: "interested", did: ["flagged"], dach: false, personal: true });
  assert.deepEqual({ pk: reply.pk, sk: reply.sk, place: reply.place, answer: reply.answer, did: reply.did, personal: reply.personal }, { pk: "reply", sk: "0123456789abcdef", place: "magazine.example", answer: "interested", did: ["flagged"], personal: true });
  assert.equal(reply.expiresAt, Math.floor(Date.parse("2026-12-15T10:00:00Z") / 1000) + 730 * 86400, "kept 2 years");
  assert.throws(() => M.replyItem({ fp: "nope", at: NOW, answer: "other", did: ["counted"] }), /fingerprint/);
  assert.throws(() => M.replyItem({ fp: "0123456789abcdef", at: NOW, answer: "lovely", did: ["counted"] }), /answer/);
  assert.throws(() => M.replyItem({ fp: "0123456789abcdef", at: NOW, answer: "other", did: ["sent"] }), /action/, "he never sends");
  assert.throws(() => M.replyItem({ fp: "0123456789abcdef", at: NOW, place: "desk@magazine.example", answer: "other", did: ["counted"] }), "a place is a host, never an address");
  assert.throws(() => M.guardItem({ ...reply, from: "desk@magazine.example" }), "the guard refuses an address on a reply row");
  assert.throws(() => M.guardItem({ ...reply, text: "hello" }), "and the words");

  // --- The finder's core: the inbox runs first, on its own switch, and never stops the rest.
  const brain = { cities: [{ name: "Paris", country: "France", cc: "FR" }], lanes: { club: { queries: ["techno club {city}"] } } };
  const coreStore = () => {
    const store = { runs: [], lastRuns: [] };
    Object.assign(store, {
      enabled: async () => true, brain: async () => brain, dayUsage: async () => ({ brave: 0, usd: 0 }), addDayUsage: async () => {},
      seen: async () => null, markSeen: async () => {}, exists: async () => false, saveRow: async () => true, saveContact: async () => {},
      bump: async () => {}, saveCursor: async () => {}, writeRun: async (id, report) => { store.runs.push(report); }, saveLastRun: async summary => { store.lastRuns.push(summary); }
    });
    return store;
  };
  const coreRun = async ({ connectors, inbox }) => {
    const store = coreStore();
    const report = await S.createSigmundFinder({ search: { search: async () => [] }, fetchPage: async () => null, judge: async () => ({ code: "NONE" }), mx: async () => "ok", suppressed: async () => new Set(), store, connectors, inbox, clock: () => NOW, dryRun: false }).run();
    return { report, store };
  };
  let inboxCalls = 0;
  const inboxStep = async ({ dryRun }) => { inboxCalls += 1; return { stopped: "DONE", read: 3, suppressed: 1, flagged: 2, answers: { interested: 2, unsubscribe: 1 }, places: [{ place: "magazine.example", answer: "interested" }], dryRun }; };
  const off = await coreRun({ connectors: { off: ["inbox"] }, inbox: inboxStep });
  assert.equal(inboxCalls, 0, "the inbox switched off: never read");
  assert.deepEqual(off.report.inbox, { stopped: "CONNECTOR_OFF:inbox" });
  const on = await coreRun({ connectors: { off: [] }, inbox: inboxStep });
  assert.equal(inboxCalls, 1);
  assert.equal(on.report.inbox.read, 3);
  assert.deepEqual(on.store.lastRuns[0].inbox, { stopped: "DONE", read: 3, suppressed: 1, flagged: 2, answers: { interested: 2, unsubscribe: 1 }, places: [{ place: "magazine.example", answer: "interested" }] }, "Admin gets its counts and places");
  const noWeb = await coreRun({ connectors: { off: ["web"] }, inbox: inboxStep });
  assert.equal(inboxCalls, 2, "the inbox isn't the web: it runs with Websites off");
  assert.equal(noWeb.report.stopped, "CONNECTOR_OFF:web");
  const unread = await coreRun({ connectors: { off: [], unread: true }, inbox: inboxStep });
  assert.equal(inboxCalls, 2, "switches that can't be read: not even the inbox");
  assert.equal(unread.report.stopped, "CONNECTORS_UNREAD");
  const broken = await coreRun({ connectors: { off: [] }, inbox: async () => { throw new Error("boom"); } });
  assert.equal(broken.report.inbox.stopped, "INBOX_ERROR");
  assert.notEqual(broken.report.stopped, "ERROR", "a failed inbox never stops the rest of the run");

  // --- The finder function: the inbox's key is read, and its reader built, only while its switch is on.
  const handlerRun = async stored => {
    let built = 0;
    const store = { ...coreStore(), connectors: async () => stored, suppressed: async () => new Set(), inboxCursor: async () => ({}), saveInboxCursor: async () => {}, replySeen: async () => false, keepReply: async () => {} };
    const deps = { env: { DRY_RUN: "0" }, clock: () => NOW, build: async () => ({ store, search: null, fetchPage: async () => null, mx: async () => "ok", haiku: { complete: async () => ({ json: {} }) }, sonnet: { complete: async () => ({ json: {} }) }, inbox: async () => { built += 1; return { reader: null }; } }) };
    const quiet = console.log;
    console.log = () => {};
    try { await L.createFinderHandler(deps)({ source: "aws.events", "detail-type": "Scheduled Event" }, { getRemainingTimeInMillis: () => 899000 }); } finally { console.log = quiet; }
    return { built, store };
  };
  const startOff = await handlerRun({});
  assert.equal(startOff.built, 0, "no switch written: the inbox is off and its key is never read");
  assert.equal(startOff.store.lastRuns[0].inbox.stopped, "CONNECTOR_OFF:inbox");
  const allowed = await handlerRun({ inbox: { on: true, at: "2026-12-15T09:00:00.000Z" } });
  assert.equal(allowed.built, 1, "switched on: the key is read");
  assert.equal(allowed.store.lastRuns[0].inbox.stopped, "NO_INBOX_KEY", "no key saved yet: it says so and reads nothing");

  // --- The finder's store: the cursor on ops#sigmund, numbers only; replies through his memory's guard.
  const sent = [];
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  class GetItemCommand { constructor(input) { this.input = input; } }
  class PutItemCommand { constructor(input) { this.input = input; } }
  const db = { send: async command => { sent.push(command); if (command instanceof GetItemCommand) return { Item: command.input.TableName === "OPS" ? { inboxCursor: { S: '{"since":5,"low":0,"top":0}' } } : undefined }; return {}; } };
  const finderStore = L.createFinderStore({ db, s3: {}, commands: { GetItemCommand, PutItemCommand, UpdateItemCommand }, tables: { ops: "OPS", directory: "DIR", memory: "MEM" }, buckets: { brain: "B", contacts: "C" }, clock: () => NOW });
  assert.deepEqual(await finderStore.inboxCursor(), { since: 5, low: 0, top: 0 });
  await finderStore.saveInboxCursor({ since: 10.7, low: "x", top: -3, extra: "desk@magazine.example" });
  const update = sent.find(command => command instanceof UpdateItemCommand).input;
  assert.equal(update.Key.sessionId.S, "ops#sigmund");
  assert.equal(update.ExpressionAttributeValues[":c"].S, '{"since":10,"low":0,"top":0}', "three numbers, nothing else");
  assert.equal(await finderStore.replySeen("0123456789abcdef"), false);
  await finderStore.keepReply({ fp: "0123456789abcdef", at: NOW, place: "magazine.example", answer: "interested", did: ["flagged"] });
  const put = sent.find(command => command instanceof PutItemCommand).input;
  assert.deepEqual([put.TableName, put.Item.pk.S, put.Item.sk.S, put.Item.answer.S], ["MEM", "reply", "0123456789abcdef", "interested"], "the reply row, in his own table");

  // --- Admin's status passes only the inbox's counts and hosts.
  const summary = T.inboxSummary({ stopped: "DONE", read: 4, suppressed: 1, flagged: 2.5, answers: { interested: 2, "desk@magazine.example": 1 }, places: [{ place: "magazine.example", answer: "interested" }, { place: "desk@magazine.example", answer: "other" }], from: "desk@magazine.example" });
  assert.deepEqual(summary, { stopped: "DONE", read: 4, suppressed: 1, flagged: 2, answers: { interested: 2 }, places: [{ place: "magazine.example", answer: "interested" }] });
  assert.ok(!ADDRESS.test(JSON.stringify(summary)), "never an address on Admin");

  console.log("test-sigmund-inbox: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
