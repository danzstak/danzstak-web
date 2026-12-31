"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const billing = fs.readFileSync("infrastructure/auth-api/tour-manager-billing.mjs", "utf8");
  const api = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const inboundSource = fs.readFileSync("infrastructure/booking-inbound/index.mjs", "utf8");
  const inboundSetup = fs.readFileSync("aws-configure-booking-replies.ps1", "utf8");
  const inbound = await import("./infrastructure/booking-inbound/mime.mjs");

  assert.match(billing, /replyToken: \{ S: replyToken \}/, "the send record must retain its opaque reply route");
  assert.match(billing, /sendBookingEmail\(\{[^}]+message: mailedMessage, replyToken,/s, "the mail adapter must receive the reply route, in the mailed copy only");
  assert.match(billing, /sendBookingReply\(\{[^}]+replyToken: message\.replyToken/s, "SYNC replies must keep the same email thread route");
  assert.match(api, /via DanzStak" <\$\{from\}>/, "mail must use the artist display name through a DanzStak sender"); assert.match(api, /const BOOKING_SENDER = "booking@danzstak\.com";/);
  assert.match(api, /@reply\.danzstak\.com/, "personal artist email must not be exposed as Reply-To");
  assert.doesNotMatch(api.slice(api.indexOf("sendBookingEmail:"), api.indexOf("const now =")), /accountForSub\(/, "booking email delivery must not expose the account mailbox");
  assert.match(inboundSource, /replySender\(\{[^}]*recipient: source\.recipient\?\.S, automatic: isAutomatic\(raw\) \}\);\s*if \(!sender\) return \{ accepted: false/, "who answered is worked out against the venue the pitch went to");
  // Owner, 31 Dec 2026: answers from clubs belong in SYNC. A club that answers from another mailbox was dropped without a word.
  const club = "Booking@Club.example", who = (from, envelope, automatic = false) => inbound.replySender({ from, envelope, recipient: club, automatic });
  assert.deepEqual(who("Club <booking@club.example>", "bounces+1@mailer.example"), { sender: "booking@club.example", other: false }, "the address in From counts, a mail service may use its own envelope");
  assert.deepEqual(who("Maria", "booking@club.example"), { sender: "booking@club.example", other: false });
  assert.deepEqual(who("\"Rossi, Maria\" <maria@else.example>", "maria@else.example"), { sender: "maria@else.example", other: true }, "somebody else at the club: kept, and said who");
  assert.deepEqual(who("maria@else.example", "", true), { sender: "", other: false }, "a machine's mail from elsewhere stays out"); assert.equal(who("", "x@else.example").sender, ""); assert.equal(inbound.replySender({ from: "a@b.example", recipient: "" }).sender, "");
  assert.match(inboundSource, /other \? `From: \$\{sender\}/);
  // Every table and action the function uses is granted, in both setup scripts. (No PutItem on Tours: not one reply was ever saved.)
  for (const [file, quote] of [["aws-configure-booking-replies.ps1", /Action = @\(([^)]*)\); Resource = "[^"]*table\/([A-Za-z-]+)"/g], ["scripts/configure-booking-replies.sh", /"Action":\[([^\]]*)\],"Resource":"[^"]*table\/([A-Za-z-]+)"/g]]) {
    const text = fs.readFileSync(file, "utf8"), may = Object.fromEntries([...text.matchAll(quote)].map(found => [found[2], found[1]]));
    for (const action of ["GetItem", "PutItem", "UpdateItem"]) assert.ok(may["DANZSTAK-Tours"]?.includes(`dynamodb:${action}`), `${file}: ${action} on Tours`);
    for (const table of ["DANZSTAK-EngagementNotifications", "DANZSTAK-ActivityPushOutbox"]) assert.ok(may[table]?.includes("dynamodb:PutItem"), `${file}: ${table}`);
    assert.equal((text.match(/ACTIVITY_PUSH_OUTBOX_TABLE=DANZSTAK-ActivityPushOutbox/g) || []).length, 2, `${file}: the phone notice, on a new and on an existing function`);
  }
  assert.match(inboundSource, /attribute_not_exists\(userId\)/, "provider retries must be idempotent");
  assert.match(inboundSource, /TOUR_MANAGER#BOOKING_REPLY#/, "accepted email must enter the existing private SYNC booking thread");
  assert.match(inboundSetup, /Recipients = @\("reply\.danzstak\.com", "book\.danzstak\.com"\)/, "the SES rule takes the reply subdomain and the bands' own addresses (31 Dec 2026), nothing else");
  assert.match(fs.readFileSync("scripts/configure-booking-replies.sh", "utf8"), /"Recipients":\["reply\.danzstak\.com","book\.danzstak\.com"\]/);
  assert.match(inboundSetup, /ScanEnabled = \$true/, "SES spam and malware scanning must remain enabled for EPK replies");
  assert.match(inboundSetup, /aws sts get-caller-identity/, "the setup must resolve its AWS account at runtime");
  assert.match(inboundSetup, /route53 list-hosted-zones-by-name/, "the setup must resolve the DanzStak hosted zone at runtime");
  assert.doesNotMatch(inboundSetup, /["']\d{12}["']/, "the public setup script must not commit an AWS account ID");
  assert.match(inboundSetup, /"AWS:SourceAccount" = \$AccountId/, "SES receipt writes must be scoped to the authenticated account");
  assert.match(inboundSetup, /"AWS:SourceArn" = "arn:aws:ses:\$\{Region\}:\$\{AccountId\}:receipt-rule-set\/\$\{RuleSet\}:receipt-rule\/\$Rule"/, "SES receipt writes must be scoped to the exact booking-reply rule");

  const plain = "Content-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\nWe can host you March 5.=0AWhat fee do you need?";
  assert.equal(inbound.decodePart(plain), "We can host you March 5.\nWhat fee do you need?");
  const multipart = [
    'Content-Type: multipart/alternative; boundary="reply-boundary"',
    "",
    "This is a multi-part message in MIME format.",
    "--reply-boundary",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: quoted-printable",
    "",
    "Ci vediamo a Novara.=0ACompenso: =E2=82=AC500.",
    "--reply-boundary",
    "Content-Type: text/html; charset=UTF-8",
    "",
    "<p>Ci vediamo a Novara.</p>",
    "--reply-boundary--",
    ""
  ].join("\r\n");
  assert.equal(inbound.decodePart(multipart), "Ci vediamo a Novara.\nCompenso: €500.", "multipart preambles must not replace the venue reply and UTF-8 amounts must remain intact");
  const mixedWithTextAttachment = [
    'Content-Type: multipart/mixed; boundary="mixed-boundary"',
    "",
    "--mixed-boundary",
    'Content-Type: text/plain; name="notes.txt"',
    "Content-Disposition: attachment; filename=notes.txt",
    "",
    "private attachment text",
    "--mixed-boundary",
    "Content-Type: text/plain; charset=UTF-8",
    "",
    "The venue reply body.",
    "--mixed-boundary--",
    ""
  ].join("\r\n");
  assert.equal(inbound.decodePart(mixedWithTextAttachment), "The venue reply body.", "text attachments must not be mistaken for the venue reply");
  assert.equal(inbound.cleanReply("Sounds good.\n\nOn Nov 8, Artist wrote:\nold copy"), "Sounds good.");
  assert.equal(inbound.receiptIsSafe({ spamVerdict: { status: "PASS" }, virusVerdict: { status: "PASS" }, spfVerdict: { status: "PASS" }, dkimVerdict: { status: "PASS" } }), true);
  assert.equal(inbound.receiptIsSafe({ spamVerdict: { status: "PASS" }, virusVerdict: { status: "PASS" }, spfVerdict: { status: "GRAY" }, dkimVerdict: { status: "PASS" } }), true, "one verified sender-authentication path is sufficient");
  assert.equal(inbound.receiptIsSafe({ spamVerdict: { status: "GRAY" }, virusVerdict: { status: "PASS" }, spfVerdict: { status: "PASS" } }), false, "inconclusive spam scans must fail closed");
  assert.equal(inbound.receiptIsSafe({ spamVerdict: { status: "PASS" }, virusVerdict: { status: "GRAY" }, spfVerdict: { status: "PASS" } }), false, "inconclusive virus scans must fail closed");
  assert.equal(inbound.receiptIsSafe({ spamVerdict: { status: "PASS" }, virusVerdict: { status: "PROCESSING_FAILED" }, dkimVerdict: { status: "PASS" } }), false, "failed malware processing must fail closed");
  assert.equal(inbound.receiptIsSafe({ spamVerdict: { status: "PASS" }, virusVerdict: { status: "PASS" }, spfVerdict: { status: "GRAY" }, dkimVerdict: { status: "GRAY" } }), false, "mail without a passing authentication verdict must fail closed");
  assert.equal(inbound.receiptIsSafe({ spamVerdict: { status: "PASS" }, virusVerdict: { status: "PASS" }, dmarcVerdict: { status: "PASS" } }), true, "a passing DMARC verdict authenticates the sender");
  assert.equal(inbound.receiptIsSafe({ spamVerdict: { status: "FAIL" }, virusVerdict: { status: "PASS" }, spfVerdict: { status: "PASS" } }), false);
  assert.equal(inbound.receiptIsSafe({}), false, "missing scan verdicts must fail closed");

  console.log("Booking email-to-SYNC bridge checks passed: artist sender identity, private route, sender binding, fail-closed SES verdicts, multipart/UTF-8 MIME extraction and duplicate protection.");
})().catch(error => { console.error(error); process.exitCode = 1; });
