"use strict";
// Sigmund sends the press release to every verified outlet (owner 25 Dec 2026), infrastructure/auth-api/press-autosend.mjs.
const assert = require("node:assert/strict");

(async () => {
  const P = await import("./infrastructure/auth-api/press-autosend.mjs");
  const NOW = Date.parse("2026-12-31T18:00:00.000Z");

  // Every valid address goes (owner 25 Dec: "Deliver to all addresses").
  assert.equal(P.deskAddress("News@Example.com"), "news@example.com");
  assert.equal(P.deskAddress("redaktion@example.de"), "redaktion@example.de");
  assert.equal(P.deskAddress("not an address"), "");
  assert.equal(P.deskAddress("bad\n@x.com"), "");

  // Picking.
  const outlets = {
    "a.com": { to: "news@a.com", verdict: "verified" },
    "b.com": { to: "press@b.com", verdict: "verified" },
    "c.com": { to: "editor@c.com", verdict: "maybe-person" },
    "d.com": { to: "news@d.com", verdict: "verified" },
    "e.com": { to: "news@e.com", verdict: "verified" },
    "f.com": { to: "news@f.com", verdict: "verified" },
    "g.com": { to: "news@g.com", verdict: "verified" },
    "h.com": { to: "john@h.com", verdict: "verified" },
    "i.com": { to: "news@i.com", verdict: "verified" }
  };
  const row = (extra = {}) => ({ verdict: "verified", verifiedAt: "2026-12-20T00:00:00.000Z", ...extra });
  const rows = new Map([
    ["a.com", row({ verifiedAt: "2026-12-31T10:00:00.000Z" })], ["b.com", row()], ["c.com", row()],
    ["d.com", row({ verdict: "held" })], ["e.com", row({ status: "rejected" })], ["f.com", row()], ["g.com", row()], ["h.com", row()]
  ]);
  const picked = P.pickRecipients({ outlets, rows, sent: new Set(["g.com"]), suppressed: new Set(["news@f.com"]), held: new Set(), now: NOW });
  assert.deepEqual(picked.fresh.map(o => o.host), ["a.com"]);
  assert.deepEqual(picked.backlog.map(o => o.host), ["b.com", "h.com"]);
  assert.deepEqual(picked.skipped, { notVerified: 1, rowNotVerified: 2, rowOut: 1, suppressed: 1, sent: 1 });
  // An address listed under two sites gets it once, also when the first site was sent on an earlier run.
  const twin = { "x.com": { to: "news@shared.com", verdict: "verified" }, "y.com": { to: "News@shared.com", verdict: "verified" } }, twinRows = new Map([["x.com", row()], ["y.com", row()]]);
  assert.equal(P.pickRecipients({ outlets: twin, rows: twinRows, now: NOW }).backlog.length, 1, "same run");
  const later = P.pickRecipients({ outlets: twin, rows: twinRows, sent: new Set(["x.com"]), sentTo: new Set(["news@shared.com"]), now: NOW });
  assert.equal(later.backlog.length, 0, "a later run"); assert.equal(later.skipped.sameAddress, 1);
  // Verified before the story opened counts as backlog, even if verified in the last 48 hours.
  const early = P.pickRecipients({ outlets: { "q.com": { to: "news@q.com", verdict: "verified" } }, rows: new Map([["q.com", row({ verifiedAt: "2026-12-30T10:00:00.000Z" })]]), now: Date.parse("2026-12-30T18:00:00.000Z") });
  assert.equal(early.fresh.length, 0); assert.equal(early.backlog.length, 1);
  // Daily backlog cap; new outlets aren't held back by it.
  const many = {}, manyRows = new Map();
  for (let i = 0; i < 350; i++) { many[`o${i}.com`] = { to: `news@o${i}.com`, verdict: "verified" }; manyRows.set(`o${i}.com`, row()); }
  many["new.com"] = { to: "news@new.com", verdict: "verified" }; manyRows.set("new.com", row({ verifiedAt: "2026-12-31T17:00:00.000Z" }));
  const capped = P.pickRecipients({ outlets: many, rows: manyRows, sentToday: 250, now: NOW });
  assert.equal(capped.backlog.length, 50); assert.equal(capped.waiting, 300); assert.equal(capped.fresh.length, 1);
  assert.equal(P.pickRecipients({ outlets: many, rows: manyRows, sentToday: 300, now: NOW }).backlog.length, 0);

  // Brakes.
  assert.equal(P.brakeReason({ complaints: 1, sent: 5 }), "COMPLAINT");
  assert.equal(P.brakeReason({ bounces: 2, sent: 19 }), "");
  assert.equal(P.brakeReason({ bounces: 2, sent: 25 }), "");
  assert.equal(P.brakeReason({ bounces: 3, sent: 25 }), "BOUNCES");

  // Not before the story is published and not before 30 Dec 9:25 a.m. PT.
  const story = { headline: "DanzStak test headline for the Signal", body: "First paragraph.\n\nSecond paragraph.", status: "published", link: "https://danzstak.com/signal/abc" };
  assert.equal(P.releaseOpen(null, NOW), false);
  assert.equal(P.releaseOpen({ ...story, status: "draft" }, NOW), false);
  assert.equal(P.releaseOpen(story, Date.parse("2026-12-30T17:00:00.000Z")), false);
  assert.equal(P.releaseOpen(story, NOW), true);

  // The email.
  const U = await import("./infrastructure/auth-api/press-unsub.mjs"), theKey = "ab".repeat(32), out = `${U.PRESS_UNSUBSCRIBE}${U.pressToken("News@a.com", theKey)}`;
  assert.throws(() => P.releaseMail({ story, link: story.link, to: "news@a.com" }), /no unsubscribe link/, "no email goes without a working link");

  // Each email carries the San Francisco date it is sent; The Signal's story keeps its own.
  { const jan10 = Date.parse("2027-01-10T18:00:00Z");
    assert.equal(P.datedForSend("SAN FRANCISCO, CA – December 30, 2026 – Independent musicians, DJs…", jan10), "SAN FRANCISCO, CA – January 10, 2027 – Independent musicians, DJs…");
    assert.equal(P.datedForSend("SAN FRANCISCO, December 30, 2026 /The Signal/ — x", jan10), "SAN FRANCISCO, December 30, 2026 /The Signal/ — x", "only the dash form is touched");
    assert.equal(P.datedForSend("No dateline here, December 30, 2026 – x", jan10), "No dateline here, December 30, 2026 – x");
    assert.equal(P.sendDate(Date.parse("2027-01-01T07:30:00Z")), "December 31, 2026", "San Francisco day, not UTC");
    const dated = P.releaseMail({ story: { headline: "H", body: "SAN FRANCISCO, CA – December 30, 2026 – Body.\n\nMore." }, link: "https://danzstak.com/signal/x", to: "news@a.com", unsubscribeLink: out, sentAt: jan10 });
    assert.match(dated.text, /SAN FRANCISCO, CA – January 10, 2027 – Body\./); assert.doesNotMatch(dated.text, /December 30/); }
  const mail = P.releaseMail({ story, link: story.link, to: "news@a.com", outletName: "A <b>", unsubscribeLink: out });
  assert.match(mail.raw, /^From: DanzStak Press <press@danzstak\.com>\r\n/);
  assert.ok(mail.raw.includes(`\r\nList-Unsubscribe: <${out}>, <mailto:press@danzstak.com?subject=unsubscribe>\r\n`), "one-click needs the https link, first"); assert.ok(mail.text.includes(out) && mail.html.includes(out));
  // The link holds the address sealed: only our own link opens, and it says nothing to anyone else.
  assert.equal(U.readPressToken(new URL(out).pathname.split("/").at(-1), theKey), "news@a.com"); assert.ok(!Buffer.from(out.split("/p.")[1], "base64url").toString("latin1").includes("news"));
  const token = U.pressToken("x@y.com", theKey), turned = token.slice(0, -3) + (token.at(-3) === "A" ? "B" : "A") + token.slice(-2); for (const [bad, with_] of [[turned, theKey], [token, "cd".repeat(32)], [token, ""], ["p.short", theKey], ["", theKey]]) assert.equal(U.readPressToken(bad, with_), "");
  assert.match(mail.raw, /\r\nList-Unsubscribe-Post: List-Unsubscribe=One-Click\r\n/);
  assert.match(mail.raw, /\r\nPrecedence: bulk\r\n/);
  assert.match(mail.text, /2063 Main St/);
  assert.match(mail.html, /A &lt;b&gt;/);
  assert.doesNotMatch(mail.html, /<img/);

  // A pass: nothing before publish; brakes stop it; one claim per outlet; a failed send gives the slot back.
  function fakeStore(over = {}) {
    const claimed = new Set(), ok = new Set();
    return Object.assign({
      claimed, ok,
      story: async () => story, counts: async () => ({ complaints: 0, bounces: 0, sent: 0 }),
      outlets: async () => outlets, rows: async () => rows, sent: async () => new Set(), suppressed: async () => new Set(),
      sentToday: async () => 0,
      claim: async host => claimed.has(host) ? false : (claimed.add(host), true),
      unsubscribeLink: async to => `${U.PRESS_UNSUBSCRIBE}${U.pressToken(to, theKey)}`,
      sentOk: async host => { ok.add(host); }, release: async host => { claimed.delete(host); }
    }, over);
  }
  const sentMail = [];
  const send = async (raw, meta) => { if (meta.host === "b.com") throw Object.assign(new Error("x"), { name: "Throttling" }); sentMail.push(meta.host); };
  let report = await P.runPress({ store: fakeStore({ story: async () => null }), send, now: () => NOW });
  assert.equal(report.stopped, "NOT_PUBLISHED"); assert.equal(sentMail.length, 0);
  report = await P.runPress({ store: fakeStore({ counts: async () => ({ complaints: 1, bounces: 0, sent: 10 }) }), send, now: () => NOW });
  assert.equal(report.stopped, "COMPLAINT"); assert.equal(sentMail.length, 0);
  // The dry run counts, even before the story is out, and sends and claims nothing.
  const dryStore = fakeStore({ story: async () => null });
  report = await P.runPress({ store: dryStore, send, now: () => NOW, countOnly: true });
  assert.equal(report.stopped, "NOT_PUBLISHED"); assert.equal(report.eligible, 5); assert.equal(report.freshReady, 1); assert.equal(report.sent, 0);
  assert.equal(sentMail.length, 0); assert.equal(dryStore.claimed.size, 0);
  const s = fakeStore();
  report = await P.runPress({ store: s, send, now: () => NOW });
  assert.deepEqual(sentMail, ["a.com", "f.com", "g.com", "h.com"]); assert.equal(report.sent, 4); assert.equal(report.fresh, 1); assert.equal(report.backlog, 3); assert.equal(report.failed, 1);
  assert.ok(!s.claimed.has("b.com"), "a failed send gives the slot back");
  // SES took the email but recording it failed: the slot is kept, so the next run doesn't send it again.
  const mailed = [], kept = fakeStore({ sentOk: async () => { throw Object.assign(new Error("x"), { name: "ProvisionedThroughputExceeded" }); } });
  report = await P.runPress({ store: kept, send: async (raw, meta) => { mailed.push(meta.host); }, now: () => NOW });
  assert.equal(report.unrecorded, report.sent); assert.equal(report.failed, 0); assert.ok(mailed.every(h => kept.claimed.has(h)), "slots stay taken");
  const second = await P.runPress({ store: kept, send: async (raw, meta) => { mailed.push(meta.host); }, now: () => NOW });
  assert.equal(second.sent, 0, "nothing goes twice");

  // The AWS store (press-autosend-lambda.mjs): switches, the public story, the ledger with hashes only.
  const L = await import("./infrastructure/auth-api/press-autosend-lambda.mjs");
  class Cmd { constructor(input) { this.input = input; } }
  const D = Object.fromEntries(["GetItemCommand", "QueryCommand", "BatchGetItemCommand", "PutItemCommand", "UpdateItemCommand", "DeleteItemCommand"].map(n => [n, class extends Cmd { get kind() { return n; } }]));
  const S3 = { GetObjectCommand: class extends Cmd { get kind() { return "GetObject"; } } };
  const SES = { ListSuppressedDestinationsCommand: class extends Cmd { get kind() { return "List"; } } };
  const writes = []; let keyRow, offRows = [];
  let settings = { enabled: { BOOL: true }, storyId: { S: "0mxgs0szb-31f097f6" } };
  const ledger = [{ pk: { S: "press#signal-2026-12-30" }, sk: { S: "a.com" }, state: { S: "sent" }, toHash: { S: L.addressHash("news@a.com") } }, { pk: { S: "press#signal-2026-12-30" }, sk: { S: "b.com" }, state: { S: "sent" }, toHash: { S: L.addressHash("press@b.com") } }];
  const db = { send: async c => {
    if (c.kind === "GetItemCommand") return { Item: c.input.Key.sk.S === "press" ? settings : c.input.Key.sk.S === U.UNSUB_KEY ? keyRow : undefined };
    if (c.kind === "QueryCommand") return { Items: c.input.ExpressionAttributeValues[":pk"].S === "settings" ? offRows : ledger };
    if (c.kind === "PutItemCommand" && c.input.Item.sk.S === U.UNSUB_KEY) { assert.equal(c.input.ConditionExpression, "attribute_not_exists(pk)"); keyRow = c.input.Item; return {}; }
    if (c.kind === "BatchGetItemCommand") return { Responses: { "DANZSTAK-VenueDirectory": c.input.RequestItems["DANZSTAK-VenueDirectory"].Keys.map(k => ({ venueKey: k.venueKey, contactVerdict: { S: "verified" } })) } };
    writes.push(c); return {};
  } };
  const s3 = { send: async () => ({ Body: { transformToString: async () => JSON.stringify({ "a.com": { to: "news@a.com", verdict: "verified" } }) } }) };
  const ses = { send: async () => ({ SuppressedDestinationSummaries: [{ EmailAddress: "News@a.com", Reason: "COMPLAINT" }] }) };
  let fetched = "";
  const fetcher = async url => { fetched = url; return { ok: true, json: async () => ({ story }) }; };
  const env = { MEMORY_TABLE: "DANZSTAK-Sigmund", DIRECTORY_TABLE: "DANZSTAK-VenueDirectory", CONTACTS_BUCKET: "private" };
  let st = L.createPressStore({ db, s3, ses, D, S3, SES, env, fetcher });
  assert.ok(await st.story()); assert.match(fetched, /^https:\/\/api\.danzstak\.com\/signal\/story\/0mxgs0szb-31f097f6\?original=1$/);
  assert.deepEqual(await st.counts(), { sent: 2, bounces: 0, complaints: 1 });
  assert.equal((await st.rows()).get("a.com").verdict, "verified");
  assert.ok((await st.sent()).has("a.com"));
  assert.deepEqual([...await st.sentTo()], ["news@a.com"], "addresses already sent, from the ledger's hashes");
  assert.ok(await st.claim("a.com", "fresh", "2026-12-31"));
  const put = writes.find(c => c.kind === "PutItemCommand");
  assert.equal(put.input.ConditionExpression, "attribute_not_exists(sk)");
  assert.doesNotMatch(JSON.stringify(put.input), /@/, "the ledger never holds an address");
  // The key is made once and used again; an outlet that pressed Unsubscribe gets nothing more.
  const one = await st.unsubscribeLink("news@a.com"); assert.match(keyRow.key.S, /^[a-f0-9]{64}$/); const made = keyRow.key.S, again = L.createPressStore({ db, s3, ses: { send: async () => ({}) }, D, S3, SES, env, fetcher }); await again.unsubscribeLink("b@b.com"); assert.equal(keyRow.key.S, made); assert.equal(U.readPressToken(one.split("/").at(-1), made), "news@a.com");
  assert.equal((await again.suppressed()).size, 0); offRows = [{ sk: { S: `${U.OFF_PREFIX}${U.addressHash("news@a.com")}` } }]; assert.deepEqual([...await again.suppressed()], ["news@a.com"]); offRows = [];
  // The test email: only DanzStak's own press mailbox, a real unsubscribe link, no ledger; refused after its Unsubscribe is pressed.
  const TO = "press+unsub-test1@danzstak.com", mails = [], ran = writes.length, quiet = { send: async () => ({}) };
  const tester = L.createPressStore({ db, s3, ses: quiet, D, S3, SES, env, fetcher }), sendTest = async raw => { mails.push(raw); };
  for (const to of ["news@a.com", "press@danzstak.com", "press+unsub-test@danzstak.com.evil.com", "x@y.com,press+unsub-test@danzstak.com", "press+unsub-test@danzstak.com\r\nBcc: x@y.com", "", undefined]) assert.equal((await P.runPressTest({ store: tester, send: sendTest, to })).stopped, "NOT_OUR_ADDRESS");
  assert.equal(mails.length, 0);
  assert.deepEqual(await P.runPressTest({ store: tester, send: sendTest, to: TO }), { test: true, sent: 1, stopped: "DONE" });
  assert.match(mails[0], /^To: press\+unsub-test1@danzstak\.com\r$/m); assert.match(mails[0], /^Subject: TEST:/m);
  assert.equal(U.readPressToken(/unsubscribe\/(p\.[A-Za-z0-9_-]+)>/.exec(mails[0])[1], keyRow.key.S), TO, "the link opens to that address");
  offRows = [{ sk: { S: `${U.OFF_PREFIX}${U.addressHash(TO)}` } }];
  assert.equal((await P.runPressTest({ store: tester, send: sendTest, to: TO })).stopped, "UNSUBSCRIBED"); offRows = [];
  assert.equal(mails.length, 1); assert.equal(writes.length, ran, "a test writes no ledger row");
  settings = { enabled: { BOOL: false }, storyId: { S: "0mxgs0szb-31f097f6" } };
  st = L.createPressStore({ db, s3, ses, D, S3, SES, env, fetcher });
  assert.equal(await st.story(), null, "switch off: no story, nothing sends");
  settings = { enabled: { BOOL: true } };
  st = L.createPressStore({ db, s3, ses, D, S3, SES, env, fetcher });
  assert.equal(await st.story(), null, "no story id: nothing sends");
  const notPublic = L.createPressStore({ db, s3, ses, D, S3, SES, env: env, fetcher: async () => ({ ok: false }) });
  settings = { enabled: { BOOL: true }, storyId: { S: "0mxgs0szb-31f097f6" } };
  assert.equal(await notPublic.story(), null, "a story not public yet: nothing sends");

  // The stack: the sender's own role sends only From press@, reads one contacts file, starts in a dry run.
  const fs = require("node:fs");
  const t = fs.readFileSync("infrastructure/sigmund-press/template.yaml", "utf8").replace(/\r\n/g, "\n");
  const press = t;
  assert.match(press, /ses:FromAddress: press@danzstak\.com/);
  assert.match(press, /contacts\/outlets\.json'/);
  assert.doesNotMatch(press, /dynamodb:(?:Scan|PutItem|UpdateItem)[^\n]*\n[^\n]*VenueDirectory/);
  assert.match(t, /DryRun:\n    Type: String\n    Default: '1'/);
  // Sigmund's nightly finds are read too (owner 30 Dec: "every news outlet and club in the dbase needs to get one").
  assert.match(press, /contacts\/sigmund-found\.json'/, "the sender may read Sigmund's finds");
  const found = {
    "outlet:new.com": { kind: "outlet", to: "news@new.com", verdict: "verified", checkedAt: "2026-12-29T03:00:00Z" },
    "outlet:a.com": { kind: "outlet", to: "other@a.com", verdict: "verified" },
    "club:x.club": { kind: "club", to: "booking@x.club", verdict: "verified", checkedAt: "2026-12-29T03:00:00Z" },
    "club:old.club": { kind: "club", to: "booking@old.club", verdict: "verified" },
    "radio:r.fm": { kind: "radio", to: "music@r.fm", verdict: "verified" },
  };
  const mergedOutlets = P.withFoundOutlets({ "a.com": { to: "news@a.com", verdict: "verified" } }, found);
  assert.deepEqual(Object.keys(mergedOutlets).sort(), ["a.com", "new.com"], "a new outlet joins, by its host");
  assert.equal(mergedOutlets["a.com"].to, "news@a.com", "the older list's row wins");
  assert.equal(mergedOutlets["new.com"].verdict, "verified");
  const mergedClubs = P.withFoundClubs({ "club:old.club": { kind: "club", to: "booking@old.club", verdict: "verified", toRemoved: true } }, found);
  assert.deepEqual(Object.keys(mergedClubs).sort(), ["club:old.club", "club:x.club"], "only clubs join the club list");
  assert.equal(mergedClubs["club:old.club"].toRemoved, true, "a held or removed mark on the older list stays");
  assert.equal(mergedClubs["club:x.club"].host, "x.club");
  assert.deepEqual(P.withFoundOutlets({ "a.com": {} }, undefined), { "a.com": {} }, "no finds file: the list as it was");
  // A found outlet still needs its directory row verified, like any other.
  const pickedFound = P.pickRecipients({ outlets: mergedOutlets, rows: new Map([["new.com", { verdict: "verified", verifiedAt: "2026-12-29T03:00:00Z" }]]), now: NOW });
  assert.equal([...pickedFound.fresh, ...pickedFound.backlog].map(r => r.host).join(), "new.com");
  // An address on both lists is mailed once.
  const C = await import("./infrastructure/auth-api/club-news.mjs");
  const twice = P.withFoundClubs({ "club:a": { kind: "club", to: "book@same.club", verdict: "verified" } }, { "club:b": { kind: "club", to: "Book@same.club", verdict: "verified" } });
  assert.equal(C.pickClubs({ assets: twice }).today.length, 1, "one email to an address listed twice");
  const finder = fs.readFileSync("infrastructure/sigmund-finder/template.yaml", "utf8");
  assert.doesNotMatch(finder, /ses:Send/, "the finder still can't send");
  console.log("press autosend: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
