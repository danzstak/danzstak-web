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
      else { const row = rows.get(key(Update.Key)) || { ...Update.Key }; if (Update.UpdateExpression.startsWith("ADD")) row.threads = { N: String(Number(row.threads?.N || 0) + 1) }; else { row.repliedAt = Update.ExpressionAttributeValues[":at"]; row.status = Update.ExpressionAttributeValues[":status"]; } rows.set(key(Update.Key), row); }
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
  assert.equal(thread.status.S, "received", "more mail doesn't make it a pitch");
  // A club that was pitched and writes to the band's address by hand lands in the thread of that pitch.
  const pitchId = "a".repeat(24), hashed = value => createHash("sha256").update(value).digest("hex");
  rows.set(`band-1|TOUR_MANAGER#RECIPIENT_COOLDOWN#${hashed("gate@club.example")}`, { userId: { S: "band-1" }, tourId: { S: `TOUR_MANAGER#RECIPIENT_COOLDOWN#${hashed("gate@club.example")}` }, sendId: { S: pitchId } });
  rows.set(`band-1|TOUR_MANAGER#EMAIL_SEND#${pitchId}`, { userId: { S: "band-1" }, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${pitchId}` }, status: { S: "sent" }, recipient: { S: "gate@club.example" }, venueKey: { S: "gate|milano" }, venueName: { S: "Gate" } });
  await mail({ messageId: "m9", sender: "gate@club.example", from: "gate@club.example", content: "Va bene" });
  const joined = [...rows.values()].find(row => row.tourId.S.startsWith(`TOUR_MANAGER#BOOKING_REPLY#${pitchId}#`)); assert.equal(joined.venueKey.S, "gate|milano"); assert.equal(rows.get(`band-1|TOUR_MANAGER#EMAIL_SEND#${pitchId}`).status.S, "replied"); assert.equal(told.at(-1).venueName, "Gate"); assert.equal(rows.has(`band-1|TOUR_MANAGER#EMAIL_SEND#${fresh.threadId("band-1", "gate@club.example")}`), false);
  // Reply in any mail program goes to the band's address and names the mail it answers: that thread, also from a colleague's address, with one line that says who wrote. Another band's pitch is never opened by it.
  const { answeredIds } = await import("./infrastructure/booking-inbound/thread.mjs"), sesId = "0100019a1b2c3d4e-11111111-2222-3333-4444-555555555555-000000", other = "0100019a1b2c3d4e-99999999-2222-3333-4444-555555555555-000000";
  assert.deepEqual(answeredIds("<x@club.example> <" + other + "@email.amazonses.com>", "<" + sesId + "@email.amazonses.com>"), [sesId, other]); assert.deepEqual(answeredIds("<" + sesId + "@evil-amazonses.com>", ""), []);
  const names = (id, artistId, sendId) => rows.set(`TOUR_MANAGER#PROVIDER_MESSAGE|${hashed(id)}`, { userId: { S: "TOUR_MANAGER#PROVIDER_MESSAGE" }, tourId: { S: hashed(id) }, artistId: { S: artistId }, sendId: { S: sendId } }); names(sesId, "band-1", pitchId); names(other, "band-2", pitchId);
  await mail({ messageId: "r1", sender: "gate@club.example", from: "gate@club.example", subject: "Re: Date", content: "Il 27 va bene", answers: [sesId] }); assert.ok([...rows.values()].some(row => row.content?.S === "Il 27 va bene" && row.outreachId.S === pitchId), "the answer alone, without its subject");
  await mail({ messageId: "r2", sender: "luca@club.example", from: "Luca <luca@club.example>", content: "Rispondo io", answers: [sesId] }); assert.ok([...rows.values()].some(row => row.content?.S === "From: luca@club.example\n\nRispondo io" && row.outreachId.S === pitchId));
  await mail({ messageId: "r3", sender: "eva@club.example", from: "eva@club.example", content: "Ciao", answers: [other] }); assert.equal(rows.get(`band-1|TOUR_MANAGER#EMAIL_SEND#${fresh.threadId("band-1", "eva@club.example")}`).status.S, "received", "another band's pitch opens nothing here");
  assert.equal((await mail({ messageId: "r4", sender: "gate@club.example", automatic: true, content: "Via fino a lunedì", answers: [sesId] })).accepted, true, "the club is away: worth knowing"); assert.equal((await mail({ messageId: "r5", sender: "robot@else.example", automatic: true, answers: [sesId] })).why, "machine");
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

  // The address itself: made with the first booking email, one band one address, and a name goes to one band only.
  const { createBandMail, mailName, sendAs } = await import("./infrastructure/auth-api/band-mail.mjs");
  assert.equal(mailName("@Eroticon"), "eroticon"); assert.equal(mailName("Café Noir!"), "cafe-noir"); assert.equal(mailName("press"), "press-band"); assert.equal(mailName("DanzStak Help"), "danzstak-help-band"); assert.equal(mailName("!"), ""); assert.equal(fresh.bandName([`${mailName("x".repeat(60))}@book.danzstak.com`]), "x".repeat(32));
  const shelf = new Map(), addressDb = { async send({ kind, input }) {
    if (kind === "get") return { Item: shelf.get(key(input.Key)) };
    for (const { Put } of input.TransactItems) { const there = shelf.get(key(Put.Item)); if (there && !(Put.ConditionExpression.includes("artistId") && there.artistId?.S === Put.ExpressionAttributeValues[":me"].S)) throw Object.assign(new Error("x"), { name: "TransactionCanceledException" }); }
    for (const { Put } of input.TransactItems) shelf.set(key(Put.Item), Put.Item); return {};
  } };
  const book = createBandMail({ db: addressDb, commands, tableName: T, who: async id => id === "gone" ? { handle: "", email: "" } : { handle: "@Paper Wolves", email: `${id}@example.test` } });
  // No address before they paid for booking credits (owner, 31 Dec 2026); credits given for free don't count, and the owner's own accounts never pay.
  const credits = (id, more) => shelf.set(`${id}|TOUR_MANAGER#BOOKING_EMAIL_CREDITS`, { userId: { S: id }, ...more });
  assert.equal(await book.address({ userId: "one" }), ""); credits("one", { credits: { N: "5" }, includedCredits: { N: "5" } }); assert.equal(await book.address({ userId: "one" }), ""); assert.equal(shelf.size, 1);
  for (const id of ["one", "two", "gone", "three"]) credits(id, { purchasedCredits: { N: "1" } });
  assert.equal(await createBandMail({ db: addressDb, commands, tableName: T, house: id => id === "owner", who: async () => ({ handle: "owner-act", email: "" }) }).address({ userId: "owner" }), "owner-act@book.danzstak.com");
  const bills = fs.readFileSync("infrastructure/auth-api/tour-manager-billing.mjs", "utf8"), grant = bills.slice(bills.indexOf("async function grantCredits("), bills.indexOf("async function grantContactUnlock(")); assert.ok(grant.indexOf("onCreditsBought(verified.userId)") > grant.indexOf("TransactWriteItemsCommand"), "a paid order sets the address up, after the credits are saved"); assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /onCreditsBought: userId => bandMail\(\)\.address/);
  assert.equal(await book.address({ userId: "one", artistName: "Paper Wolves" }), "paper-wolves@book.danzstak.com"); assert.equal(await book.address({ userId: "two" }), "paper-wolves-2@book.danzstak.com"); assert.equal(await book.address({ userId: "one" }), "paper-wolves@book.danzstak.com");
  assert.equal(await book.address({ userId: "gone" }), ""); assert.equal(shelf.get("BAND_MAIL|paper-wolves").artistEmail.S, "one@example.test");
  shelf.set("BAND_MAIL|solo", { userId: { S: "BAND_MAIL" }, tourId: { S: "solo" }, artistId: { S: "three" } }); assert.equal(await createBandMail({ db: addressDb, commands, tableName: T, who: async () => ({ handle: "solo", email: "" }) }).address({ userId: "three" }), "solo@book.danzstak.com", "an address set up by hand is taken over");
  const from = [], no = (name, message = "") => async address => { from.push(address); if (address !== "old") throw Object.assign(new Error(message), { name }); return "sent"; };
  assert.equal(await sendAs("new", no("MailFromDomainNotVerifiedException"), "old"), "sent"); assert.equal(await sendAs("", no("x"), "old"), "sent"); await assert.rejects(sendAs("new", no("TimeoutError"), "old"), /./, "never a second mail when the first may have gone"); await assert.rejects(sendAs("new", no("MessageRejected", "Email content"), "old")); assert.deepEqual(from, ["new", "old", "old", "new", "new"]);
  const api = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"); assert.equal((api.match(/await sendAs\(await bandMail\(\)\.address\(/g) || []).length, 2, "pitches and answers from SYNC both go out from the band's address");
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /identity\/book\.danzstak\.com/); assert.match(fs.readFileSync("infrastructure/auth-api/account-eraser.mjs", "utf8"), /BAND_MAIL_OWNER\][\s\S]{0,500}off: \{ BOOL: true \}/, "an erased member's address is closed and nameless");
  const sync = fs.readFileSync("assets/booking-sync.js", "utf8"); assert.match(sync, /const theirs = thread\.message\.status === "received"/, "a mail that came in isn't shown as a pitch the band sent");

  // The band never sees its address (owner, 31 Dec 2026: "so they cant use it like a gmail"): only the code that sends and receives knows it.
  const { execFileSync } = require("node:child_process"), files = execFileSync("git", ["ls-files", "*.html", "assets/*.js", "infrastructure/*.mjs", "extensions/*.js"], { encoding: "utf8" }).split("\n").filter(Boolean);
  assert.deepEqual(files.filter(file => /book\.danzstak\.com/.test(fs.readFileSync(file, "utf8"))).filter(file => !["infrastructure/auth-api/band-mail.mjs", "infrastructure/booking-inbound/fresh.mjs", "infrastructure/booking-inbound/index.mjs"].includes(file)), []); assert.equal((api.match(/bandMail\(\)\./g) || []).length, 3, "two senders and the purchase, nothing that shows it");

  const index = fs.readFileSync("infrastructure/booking-inbound/index.mjs", "utf8");
  assert.ok(index.indexOf("!receiptIsSafe(receipt)") < index.indexOf("freshMail(record"), "spam, virus and sender checks come first"); assert.match(index, /direction\?\.S === "inbound" \? "received" : "replied"/);
  // Nothing is dropped without a line that says why, and the line holds no address and no words.
  for (const file of ["index.mjs", "fresh.mjs"]) assert.doesNotMatch(fs.readFileSync(`infrastructure/booking-inbound/${file}`, "utf8"), /accepted: false \}/, file); assert.match(index, /console\.warn\("Booking mail not kept", JSON\.stringify\(\{ why: /);
  assert.match(index, /answers: answeredIds\(headerValue\(raw, "References"\), headerValue\(raw, "In-Reply-To"\)\)/); assert.equal((api.match(/\.\.\.\(from === BOOKING_SENDER \? \{ ReplyToAddresses: \[replyTo\] \} : \{\}\)/g) || []).length, 2, "Reply shows the band's address, never the long one, when the band has one");
  const pack = fs.readFileSync("aws-configure-booking-replies.ps1", "utf8"); for (const [, name] of `${index}${fs.readFileSync("infrastructure/booking-inbound/fresh.mjs", "utf8")}`.matchAll(/from "\.\/([a-z-]+\.mjs)"/g)) assert.ok(pack.includes(`"${name}"`), `${name} goes up with the function`);
  // DanzStak's lines are in the language of the email.
  const { pitchFooter, replyFooter } = await import("./infrastructure/auth-api/made-with.mjs"), { mailLanguage, MAIL_WORDS } = await import("./infrastructure/auth-api/mail-words.mjs"), { optOutFooter } = await import("./infrastructure/auth-api/tour-manager-billing.mjs"), { bookingEmailHtml } = await import("./infrastructure/auth-api/pitch-email.mjs");
  const ciao = "Ciao, sono Eroticon, da San Francisco. Il mio nuovo EP esce in vinile il 14 febbraio.\n\nPress kit: https://danzstak.com/epk.html?id=x", language = mailLanguage(`${ciao}\n\n---\nDanzStak LLC, the and to of is in for you with`); assert.equal(language, "it");
  for (const words of Object.values(MAIL_WORDS)) assert.deepEqual(Object.keys(words), Object.keys(MAIL_WORDS.en)); assert.equal(mailLanguage("Guten Tag, wir sind eine Band aus Berlin"), "", "no words in that language: English lines");
  const html = bookingEmailHtml({ body: `${ciao}\n\n---\n${optOutFooter("a".repeat(64), language)}`, footer: pitchFooter({ artistName: "Eroticon", venueName: "Gate", verified: true, language }), title: "Date", language }), text = html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
  assert.match(html, /<html lang="it">/); for (const words of ["Apri il press kit", "Artista verificato su DanzStak.", "Locale: Gate", "Fatto con DanzStak"]) assert.ok(text.includes(words), words); assert.doesNotMatch(text, /Sent by|Verified artist|Venue:|Reply |Opt out|View the EPK|Made with|Don't want/); assert.match(replyFooter({ artistName: "Eroticon", venueName: "Gate", language }), /^Risposta di Eroticon/);
  assert.doesNotMatch(fs.readFileSync("infrastructure/booking-inbound/fresh.mjs", "utf8"), /eroticon/i, "which band is behind a name is data");
  console.log("Band mail checks passed: whose address, one thread a person, never counted as a pitch, the way back, no doubles, no loops, a daily limit, and mail the way clubs send it.");
})().catch(error => { console.error(error); process.exitCode = 1; });
