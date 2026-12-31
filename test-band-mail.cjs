"use strict";
// Owner, 31 Dec 2026: a band's own booking address. Mail somebody writes to it opens a thread in SYNC; the band answers there.
const assert = require("node:assert/strict"), fs = require("node:fs"), { createHash } = require("node:crypto");
(async () => {
  const fresh = await import("./infrastructure/booking-inbound/fresh.mjs"), mime = await import("./infrastructure/booking-inbound/mime.mjs");
  assert.equal(fresh.bandName(["Eroticon@book.danzstak.com"]), "eroticon"); assert.equal(fresh.bandName(["x@reply.danzstak.com", "<paper-wolves@book.danzstak.com>"]), "paper-wolves");
  for (const other of ["eroticon@danzstak.com", "eroticon@book.danzstak.com.evil.example", "a b@book.danzstak.com", "x@xbook.danzstak.com", ""]) assert.equal(fresh.bandName([other]), "", other);

  const T = "Tours", rows = new Map(), told = [], key = Key => `${Key.userId.S}|${Key.tourId.S}`, cmd = kind => class { constructor(input) { this.kind = kind; this.input = input; } };
  const commands = { GetItemCommand: cmd("get"), TransactWriteItemsCommand: cmd("write") };
  const db = { async send({ kind, input }) {
    if (kind === "get") return { Item: rows.get(key(input.Key)) };
    const reasons = input.TransactItems.map(({ Put, Update }) => { if (Put) return rows.has(key(Put.Item)) ? "ConditionalCheckFailed" : "None"; const row = rows.get(key(Update.Key)); return Update.ConditionExpression.startsWith("attribute_exists") ? (row ? "None" : "ConditionalCheckFailed") : Number(row?.threads?.N || 0) < Number(Update.ExpressionAttributeValues[":most"].N) ? "None" : "ConditionalCheckFailed"; });
    if (reasons.some(one => one !== "None")) throw Object.assign(new Error("cancelled"), { name: "TransactionCanceledException", CancellationReasons: reasons.map(Code => ({ Code })) });
    for (const { Put, Update } of input.TransactItems) {
      assert.equal((Put || Update).TableName, T);
      if (Put) rows.set(key(Put.Item), Put.Item);
      else { const row = rows.get(key(Update.Key)) || { ...Update.Key }; if (Update.UpdateExpression.startsWith("ADD")) row.threads = { N: String(Number(row.threads?.N || 0) + 1) }; else row.repliedAt = Update.ExpressionAttributeValues[":at"]; rows.set(key(Update.Key), row); }
    }
    return {};
  } };
  rows.set("BAND_MAIL|paper-wolves", { userId: { S: "BAND_MAIL" }, tourId: { S: "paper-wolves" }, artistId: { S: "band-1" }, artistName: { S: "Paper Wolves" }, artistEmail: { S: "band@example.test" } });
  const mail = (more = {}) => fresh.acceptFreshMail({ db, commands, tableName: T, name: "paper-wolves", sender: "maria@club.example", from: '"Maria Rossi" <maria@club.example>', subject: "27 marzo?", content: "Siete liberi il 27?", messageId: "m1", automatic: false, tell: async about => told.push(about), now: () => "2026-12-31T10:00:00.000Z", ...more });
  assert.deepEqual(await mail(), { accepted: true });
  const id = fresh.threadId("band-1", "maria@club.example"), thread = rows.get(`band-1|TOUR_MANAGER#EMAIL_SEND#${id}`), replies = () => [...rows.values()].filter(row => row.tourId.S.startsWith(`TOUR_MANAGER#BOOKING_REPLY#${id}#`));
  assert.match(id, /^[a-zA-Z0-9_-]{16,100}$/, "SYNC and the reply route take this id"); assert.equal(thread.venueName.S, "Maria Rossi"); assert.equal(thread.recipient.S, "maria@club.example"); assert.equal(thread.subject.S, "27 marzo?");
  assert.equal(thread.status.S, "received"); assert.equal(thread.venueKey.S, "");
  for (const file of ["booking-pipeline.mjs", "club-directory.mjs", "index.mjs"]) for (const line of fs.readFileSync(`infrastructure/auth-api/${file}`, "utf8").split("\n")) if (/(PITCH_SENT|PITCH_STATUSES|FIRST_PITCH|const sent) = new Set/.test(line)) assert.doesNotMatch(line, /"received"/, "mail that came in is no pitch in any count");
  assert.equal(replies()[0].content.S, "Siete liberi il 27?"); assert.equal(told.length, 1); assert.equal(told[0].artistEmail, "band@example.test"); assert.equal(told[0].outreachId, id);
  // The band's answer carries this token; what comes back finds the thread through it.
  const route = rows.get(`TOUR_MANAGER#OPT_OUT_TOKEN|${createHash("sha256").update(`tour-manager-opt-out:${thread.replyToken.S}`).digest("hex")}`);
  assert.match(thread.replyToken.S, /^[a-f0-9]{64}$/); assert.equal(route.outreachId.S, id); assert.equal(route.artistId.S, "band-1");
  assert.deepEqual(await mail(), { accepted: true, duplicate: true }, "the same mail twice is one message"); assert.equal(replies().length, 1); assert.equal(told.length, 1);
  await mail({ messageId: "m2", subject: "Also", content: "28 works too" }); assert.equal(replies().length, 2, "same person, same thread"); assert.ok(replies().some(row => row.content.S === "Also\n\n28 works too"));
  await mail({ messageId: "m3", sender: "photo@else.example", from: "photo@else.example", subject: "", content: "" });
  const photo = fresh.threadId("band-1", "photo@else.example"); assert.equal(rows.get(`band-1|TOUR_MANAGER#EMAIL_SEND#${photo}`).venueName.S, "photo@else.example"); assert.ok([...rows.values()].some(row => row.outreachId?.S === photo && /No text/.test(row.content?.S || "")), "never dropped without a word");
  const count = rows.size;
  assert.equal((await mail({ messageId: "m4", automatic: true })).accepted, false); assert.equal((await mail({ messageId: "m5", name: "nobody" })).accepted, false); assert.equal((await mail({ messageId: "m6", sender: "booking@danzstak.com" })).accepted, false, "our own mail makes no loop"); assert.equal(rows.size, count);
  rows.get("BAND_MAIL|day#band-1#2026-12-31").threads = { N: String(fresh.MAX_NEW_THREADS_A_DAY) };
  assert.equal((await mail({ messageId: "m7", sender: "flood@else.example" })).review, "too_many"); assert.equal((await mail({ messageId: "m8" })).accepted, true, "someone already in a thread still gets through");
  assert.equal(fresh.senderName('"A\r\nB" <a@b.example>', "a@b.example"), "A B");

  // What clubs in Italy really send: older letter sets, web pages only, and the old mail under the answer.
  const part = (type, body, coding = "quoted-printable") => mime.decodePart(`Content-Type: ${type}\r\nContent-Transfer-Encoding: ${coding}\r\n\r\n${body}`);
  assert.equal(part("text/plain; charset=iso-8859-1", "Perch=E9 no? =C8 libero."), "Perché no? È libero."); assert.equal(part('text/plain; charset="windows-1252"', Buffer.from([0x80, 0x35, 0x30, 0x30]).toString("base64"), "base64"), "€500"); assert.equal(part("text/plain; charset=nonsense", "ok"), "ok");
  assert.equal(part("text/html; charset=utf-8", "<html><head><title>x</title><style>p{}</style></head><body><p>Ciao&nbsp;Shawn,</p><p>&egrave; libero&#33;<br>A presto</p><img src=3D\"https://track.example/x\"><script>bad()</script></body></html>"), "Ciao Shawn,\nè libero!\nA presto");
  assert.equal(mime.decodePart('Content-Type: multipart/alternative; boundary="b"\r\n\r\n--b\r\nContent-Type: text/html\r\n\r\n<p>page</p>\r\n--b\r\nContent-Type: text/plain\r\n\r\nplain\r\n--b--'), "plain", "plain words win");
  for (const line of ["Il giorno gio 31 dic 2026 alle ore 10:00 Eroticon via DanzStak <\nbooking@danzstak.com> ha scritto:", "Il 31/12/2026 10:00, Eroticon ha scritto:", "Le jeu. 31 déc. 2026 à 10:00, Eroticon a écrit :", "El jue, 31 dic 2026, Eroticon escribió:", "Da: Eroticon", "On Thu, Dec 31, 2026 at 2:00 AM Eroticon via DanzStak <\nbooking@danzstak.com> wrote:"]) assert.equal(mime.cleanReply(`Va bene!\n\n${line}\n> vecchio`), "Va bene!", line);
  assert.equal(mime.cleanReply("Ciao\nIl 27 va bene. Il fonico c'è.\nA presto"), "Ciao\nIl 27 va bene. Il fonico c'è.\nA presto", "a sentence that starts with Il stays");

  const index = fs.readFileSync("infrastructure/booking-inbound/index.mjs", "utf8");
  assert.ok(index.indexOf("!receiptIsSafe(receipt)") < index.indexOf("freshMail(record"), "spam, virus and sender checks come first"); assert.match(index, /direction\?\.S === "inbound" \? "received" : "replied"/);
  assert.doesNotMatch(fs.readFileSync("infrastructure/booking-inbound/fresh.mjs", "utf8"), /eroticon/i, "which band is behind a name is data");
  console.log("Band mail checks passed: whose address, one thread a person, never counted as a pitch, the way back, no doubles, no loops, a daily limit, and mail the way clubs send it.");
})().catch(error => { console.error(error); process.exitCode = 1; });
