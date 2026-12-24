"use strict";
// Press replies in SYNC (queue PRESS-REPLIES; owner 2026-12-11: "And the replies come back to the account sync module").
// Tokens are made only for the owner group (route or direct invoke) and kept only as a hash; a reply to
// <token>@reply.danzstak.com lands in that outlet's one thread on the official account; a member sees nothing; unsubscribe
// words in five languages put the address on the shared suppression list; the owner's answer goes out from the same reply
// address; no address, token or message words ever reach a log.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

class Command { constructor(input) { this.input = input; } }
const commands = Object.fromEntries(["GetItemCommand", "PutItemCommand", "QueryCommand", "UpdateItemCommand", "TransactWriteItemsCommand"].map(name => [name, class extends Command { get kind() { return name; } }]));

// A small DynamoDB stand-in for exactly the expressions these modules write (userId / tourId keys).
function fakeDb() {
  const rows = new Map(), id = key => `${key.userId.S}|${key.tourId.S}`, val = v => v === undefined ? undefined : "N" in v ? Number(v.N) : v.S ?? v.BOOL;
  const cond = (item, expression = "", values = {}) => !expression || expression.split(" OR ").some(part => {
    const clause = part.trim(); let m;
    if ((m = clause.match(/^attribute_not_exists\((\w+)\)$/))) return !item || item[m[1]] === undefined;
    if ((m = clause.match(/^(\w+) = (:\w+)$/))) return Boolean(item) && val(item[m[1]]) === val(values[m[2]]);
    throw new Error(`Condition not understood: ${clause}`);
  });
  const apply = (item, expression, names = {}, values = {}) => {
    const next = { ...item };
    for (const raw of expression.replace(/^SET\s+/, "").split(/,\s*(?![^()]*\))/)) {
      const [left, right] = raw.split(" = ").map(part => part.trim()), name = names[left] || left; let m;
      if ((m = right.match(/^if_not_exists\((\w+), (:\w+)\) \+ (:\w+)$/))) next[name] = { N: String((val(next[m[1]]) ?? val(values[m[2]])) + val(values[m[3]])) };
      else if ((m = right.match(/^if_not_exists\((\w+), (:\w+)\)$/))) next[name] = next[m[1]] ?? values[m[2]];
      else next[name] = values[right];
    }
    return next;
  };
  const put = input => { const key = { userId: input.Item.userId, tourId: input.Item.tourId }; if (!cond(rows.get(id(key)), input.ConditionExpression, input.ExpressionAttributeValues)) throw Object.assign(new Error("failed"), { name: "ConditionalCheckFailedException" }); return () => rows.set(id(key), { ...input.Item }); };
  const upd = input => { const current = rows.get(id(input.Key)); if (!cond(current, input.ConditionExpression, input.ExpressionAttributeValues)) throw Object.assign(new Error("failed"), { name: "ConditionalCheckFailedException" }); return () => rows.set(id(input.Key), apply({ ...input.Key, ...(current || {}) }, input.UpdateExpression, input.ExpressionAttributeNames, input.ExpressionAttributeValues)); };
  const sent = [];
  return {
    rows, sent,
    async send(command) {
      const input = command.input, kind = command.kind; sent.push(kind);
      if (kind === "GetItemCommand") return { Item: rows.get(id(input.Key)) };
      if (kind === "PutItemCommand") { put(input)(); return {}; }
      if (kind === "UpdateItemCommand") { upd(input)(); return {}; }
      if (kind === "QueryCommand") { const p = input.ExpressionAttributeValues[":p"].S; const items = [...rows.values()].filter(item => item.userId.S === p).sort((a, b) => a.tourId.S.localeCompare(b.tourId.S)); return { Items: input.ScanIndexForward === false ? items.reverse() : items }; }
      if (kind === "TransactWriteItemsCommand") {
        let commits;
        try { commits = input.TransactItems.map(step => step.Put ? put(step.Put) : upd(step.Update)); }
        catch { throw Object.assign(new Error("cancelled"), { name: "TransactionCanceledException" }); }
        commits.forEach(commit => commit()); return {};
      }
      throw new Error(`Unexpected ${kind}`);
    }
  };
}

(async () => {
  const core = await import("./infrastructure/auth-api/press-reply-core.mjs");
  const { createPressReplies } = await import("./infrastructure/auth-api/press-replies.mjs");
  const { acceptPressReply } = await import("./infrastructure/booking-inbound/press.mjs");
  const S = value => ({ S: value });

  // The two copies of the shared rules are the same file.
  assert.equal(fs.readFileSync("infrastructure/auth-api/press-reply-core.mjs", "utf8"), fs.readFileSync("infrastructure/booking-inbound/press-reply-core.mjs", "utf8"), "press-reply-core.mjs must be the same in the Auth API and the inbound Lambda");

  // Log capture: nothing an outlet wrote or where it lives may reach a log.
  const logged = [], originalError = console.error, originalLog = console.log;
  console.error = (...args) => logged.push(args.map(arg => typeof arg === "string" ? arg : JSON.stringify(arg)).join(" "));
  console.log = (...args) => logged.push(args.map(arg => typeof arg === "string" ? arg : JSON.stringify(arg)).join(" "));

  const db = fakeDb(), now = Date.parse("2026-12-17T18:00:00Z"), mails = [];
  let tokenCount = 0;
  const tokenFor = () => crypto.createHash("sha256").update(`token-${tokenCount++}`).digest("hex");
  const replies = owner => createPressReplies({
    db, commands, tableName: "DANZSTAK-Tours", corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
    authenticate: async event => event.headers?.cookie ? { userId: owner ? "owner-sub" : "member-sub" } : null, isOwner: async userId => userId === "owner-sub",
    readOutlet: async key => key === "outlet:rumore.it" ? { name: "Rumore", contactEmail: "redazione@rumore.it" } : null,
    sendReply: async message => { mails.push(message); return { messageId: "ses-0001" }; }, clock: () => now, newToken: tokenFor
  });
  const call = (api, method, body, query, origin = "https://danzstak.com", cookie = "s=1") => api.handle({ headers: { origin, cookie }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, method === "POST" && body?.outlets ? "/ops/press/reply-tokens" : "/ops/press/replies");
  const parse = response => ({ status: response.statusCode, ...JSON.parse(response.body) });

  // 1. Only the owner group gets tokens; signed out 401; a member 403 "Not found"; another origin 403.
  const sendBody = { releaseId: "2026-12-24", releaseTitle: "DanzStak launch", subject: "DanzStak Debuts Tour Booking Network", outlets: [{ outletKey: "outlet:albumism.com", name: "Albumism", email: "Editor@Albumism.com" }, { outletKey: "outlet:rumore.it" }, { outletKey: "outlet:nowhere.example" }, { outletKey: "outlet:albumism.com" }, { outletKey: "BAD KEY" }] };
  assert.equal((await call(replies(true), "POST", sendBody, null, "https://danzstak.com", "")).statusCode, 401);
  const memberTry = parse(await call(replies(false), "POST", sendBody));
  assert.equal(memberTry.status, 403); assert.equal(memberTry.error, "Not found");
  assert.equal(parse(await call(replies(true), "POST", sendBody, null, "https://evil.example")).status, 403);
  assert.equal([...db.rows.keys()].length, 0, "a refused call writes nothing");

  const made = parse(await call(replies(true), "POST", sendBody));
  assert.equal(made.status, 200);
  assert.equal(made.tokens.length, 2, "one token for each outlet with an address");
  assert.deepEqual(made.skipped.map(item => item.reason).sort(), ["bad_key", "no_address", "repeated"]);
  const albumism = made.tokens.find(item => item.outletKey === "outlet:albumism.com"), rumore = made.tokens.find(item => item.outletKey === "outlet:rumore.it");
  assert.match(albumism.replyTo, /^[a-f0-9]{64}@reply\.danzstak\.com$/);
  const albumismToken = albumism.replyTo.split("@")[0], rumoreToken = rumore.replyTo.split("@")[0];
  // The token is never a stored key or value: only its hash is.
  const allStored = JSON.stringify([...db.rows.entries()]);
  assert.ok(!allStored.includes(albumismToken) && !allStored.includes(rumoreToken), "the plain token is never stored at token time");
  const route = db.rows.get(`PRESS#REPLY_TOKEN|${core.pressTokenHash(albumismToken)}`);
  assert.equal(route.recipient.S, "editor@albumism.com"); assert.equal(route.outletKey.S, "outlet:albumism.com"); assert.equal(route.releaseId.S, "2026-12-24");
  assert.equal(Number(route.expiresAt.N), Math.floor(now / 1000) + 60 * 86400, "tokens last 60 days");
  assert.equal(db.rows.get("PRESS#REPLY_TOKEN|" + core.pressTokenHash(rumoreToken)).recipient.S, "redazione@rumore.it", "the address comes from the outlet's row when not given");

  // 1b. The direct invoke makes tokens the same way, and only without a requestContext.
  const api = replies(true);
  assert.equal(api.isInvoke({ source: "danzstak.press-reply-tokens", detail: {} }), true);
  assert.equal(api.isInvoke({ source: "danzstak.press-reply-tokens", requestContext: { http: {} } }), false, "a web request can never be the direct invoke");
  const invoked = await api.invoke({ source: "danzstak.press-reply-tokens", detail: { releaseId: "2026-12-24", outlets: [{ outletKey: "outlet:fuze.de", name: "Fuze", email: "news@fuze.de" }] } });
  assert.equal(invoked.tokens.length, 1);
  const handler = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(handler, /export const handler = async event => isPublicityInvoke\(event\) \? await publicity\.invoke\(event\) : isFoundingInvoke\(event\) \? await foundingGift\.backfill\(\{ by: "code", deadline: Date\.now\(\) \+ 25000 \}\) : pressReplies\(\)\.isInvoke\(event\) \? await pressReplies\(\)\.invoke\(event\)/);

  // 2. A reply to the token lands in the right outlet's thread on the official account.
  const accept = (token, extra = {}) => {
    const stored = db.rows.get(`PRESS#REPLY_TOKEN|${core.pressTokenHash(token)}`);
    return acceptPressReply({ db, commands, tableName: "DANZSTAK-Tours", route: stored, token, sender: "music@albumism.com", subject: "Re: DanzStak Debuts Tour Booking Network", content: "We'd love to run this on the 24th. Can you send a hi-res photo?", messageHash: "aa".repeat(32), receivedAt: "2026-12-17T17:00:00.000Z", nowMs: now, ...extra });
  };
  const first = await accept(albumismToken);
  assert.deepEqual(first, { accepted: true, unsubscribed: false });
  assert.deepEqual(await accept(albumismToken), { accepted: true, duplicate: true }, "a provider retry files nothing twice");
  const thread = db.rows.get("PRESS#THREAD|outlet:albumism.com");
  assert.equal(thread.replyToken.S, albumismToken); assert.equal(Number(thread.unread.N), 1); assert.equal(thread.outletName.S, "Albumism");
  assert.equal([...db.rows.keys()].filter(key => key.startsWith("PRESS#MSG#outlet:albumism.com|")).length, 1);
  assert.equal([...db.rows.keys()].filter(key => key.startsWith("PRESS#MSG#outlet:rumore.it|")).length, 0, "nothing lands in another outlet's thread");
  // Someone outside the outlet's domain is not filed; an expired token is not filed.
  assert.deepEqual(await accept(albumismToken, { sender: "spammer@example.net", messageHash: "bb".repeat(32) }), { accepted: false, review: "sender_mismatch" });
  assert.deepEqual(await accept(albumismToken, { nowMs: now + 61 * 86400000, messageHash: "cc".repeat(32) }), { accepted: false });
  assert.equal(core.senderMatches("editor@news.albumism.com", "music@albumism.com"), true, "another desk at the same outlet counts");
  assert.equal(core.senderMatches("x@albumism.com.evil.net", "music@albumism.com"), false);
  assert.equal(core.senderMatches("stranger@gmail.com", "smallzine@gmail.com"), false, "a free mail domain is shared by strangers: only the same address counts");
  assert.equal(core.senderMatches("SmallZine@gmail.com", "smallzine@gmail.com"), true);

  // 3. The owner group reads the threads; the list has no address; the open thread shows it; a member sees nothing.
  const list = parse(await call(replies(true), "GET"));
  assert.equal(list.threads.length, 1); assert.equal(list.threads[0].outletKey, "outlet:albumism.com"); assert.equal(list.threads[0].unread, 1);
  assert.ok(!JSON.stringify(list).includes("@"), "no address in the thread list");
  const memberList = parse(await call(replies(false), "GET"));
  assert.equal(memberList.status, 403); assert.ok(!JSON.stringify(memberList).includes("albumism"), "a member sees nothing");
  assert.equal(parse(await call(replies(false), "GET", null, { outlet: "outlet:albumism.com" })).status, 403);
  const opened = parse(await call(replies(true), "GET", null, { outlet: "outlet:albumism.com" }));
  assert.equal(opened.thread.address, "music@albumism.com"); assert.equal(opened.thread.canReply, true);
  assert.equal(opened.messages.length, 1); assert.match(opened.messages[0].content, /hi-res photo/);
  assert.equal(Number(db.rows.get("PRESS#THREAD|outlet:albumism.com").unread.N), 0, "opening the thread marks it read");

  // 4. The owner's answer goes out from the same reply address, once per client id.
  const answer = { outletKey: "outlet:albumism.com", content: "Thanks! Photo attached on the press page.", clientMessageId: "client0000000000001" };
  assert.equal(parse(await call(replies(false), "POST", answer)).status, 403, "a member can't answer as DanzStak");
  assert.equal(mails.length, 0);
  assert.equal(parse(await call(replies(true), "POST", answer)).statusText, "sent");
  assert.equal(mails.length, 1); assert.equal(mails[0].to, "music@albumism.com"); assert.equal(mails[0].replyToken, albumismToken);
  assert.equal(parse(await call(replies(true), "POST", answer)).duplicate, true); assert.equal(mails.length, 1, "a double tap sends once");
  assert.match(handler, /ReplyToAddresses: \[`\$\{replyToken\}@reply\.danzstak\.com`\]/, "the answer carries the same reply address");
  assert.match(handler, /FromEmailAddress: `"\$\{INVITE_FROM_NAME\}" <\$\{INVITE_FROM\}>`/, "the answer comes from The Signal");

  // 5. Unsubscribe words suppress the address, in en/it/fr/es/de, and only when the outlet wrote them.
  for (const text of ["Please remove us from your list.", "Unsubscribe", "STOP", "Vi prego di cancellarmi: disiscrivetemi.", "Rimuovetemi dalla lista per favore", "Merci de me désinscrire.", "Por favor, darme de baja.", "Bitte abmelden.", "Keine E-Mails mehr, danke.", "Stopp"]) assert.equal(core.unsubscribeAsked({ text }), true, text);
  for (const text of ["We'll stop by the show on Friday.", "Please remove the second photo, it's blurry.", "Sounds great, we'll run it.", "> unsubscribe\nThanks, scheduled for the 24th."]) assert.equal(core.unsubscribeAsked({ text }), false, text);
  assert.equal(core.unsubscribeAsked({ subject: "Unsubscribe", text: "" }), true);
  assert.equal(core.unsubscribeAsked({ subject: "Re: Stop sending fake news", text: "Love it", originalSubject: "Stop sending fake news" }), false, "our own headline in Re: never counts");
  const stop = await acceptPressReply({ db, commands, tableName: "DANZSTAK-Tours", route: db.rows.get(`PRESS#REPLY_TOKEN|${core.pressTokenHash(rumoreToken)}`), token: rumoreToken, sender: "redazione@rumore.it", subject: "Re: DanzStak", content: "Rimuovetemi dalla vostra lista, grazie.", messageHash: "dd".repeat(32), receivedAt: "2026-12-17T17:30:00.000Z", nowMs: now });
  assert.deepEqual(stop, { accepted: true, unsubscribed: true });
  const suppressed = db.rows.get(`TOUR_MANAGER#GLOBAL_SUPPRESSION|${core.recipientHash("redazione@rumore.it")}`);
  assert.equal(suppressed.reason.S, "recipient_opt_out"); assert.equal(suppressed.source.S, "press_reply");
  assert.ok(db.rows.get("PRESS#THREAD|outlet:rumore.it").unsubscribedAt.S);
  const closed = parse(await call(replies(true), "GET", null, { outlet: "outlet:rumore.it" }));
  assert.equal(closed.thread.canReply, false); assert.equal(closed.messages[0].unsubscribe, true);
  assert.equal(parse(await call(replies(true), "POST", { outletKey: "outlet:rumore.it", content: "Sorry!", clientMessageId: "client0000000000002" })).status, 409);
  assert.equal(mails.length, 1, "nothing is sent to an outlet that asked to be left alone");
  // A later send skips it, and so does a token request.
  const again = parse(await call(replies(true), "POST", { releaseId: "2027-01-05", outlets: [{ outletKey: "outlet:rumore.it" }] }));
  assert.deepEqual(again.skipped, [{ outletKey: "outlet:rumore.it", reason: "suppressed" }]);

  // 6. No address, token or message words in any log.
  console.error = originalError; console.log = originalLog;
  const logs = logged.join("\n");
  for (const secret of ["albumism.com", "rumore.it", "@", albumismToken, rumoreToken, "hi-res", "Rimuovetemi"]) assert.ok(!logs.includes(secret), `log carries ${secret}`);

  // 7. The inbound Lambda routes a token it doesn't know as booking to the press path; every module ships; IAM is unchanged.
  const inbound = fs.readFileSync("infrastructure/booking-inbound/index.mjs", "utf8");
  assert.match(inbound, /if \(!route\) return await pressReply\(record, messageId, token\);/);
  assert.match(fs.readFileSync("aws-configure-booking-replies.ps1", "utf8"), /press\.mjs.*press-reply-core\.mjs/);
  assert.match(fs.readFileSync("scripts/configure-booking-replies.sh", "utf8"), /cp "\$SRC"\/\*\.mjs/);
  for (const route of ['"GET /ops/press/replies"', '"POST /ops/press/replies"', '"POST /ops/press/reply-tokens"']) assert.ok(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8").includes(route), route);
  assert.ok(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8").includes('["Press replies", "/ops/press/replies"]'));
  // The Press tab is hidden until the server says owner.
  assert.match(fs.readFileSync("messages.html", "utf8"), /data-chat-filter="press"[^>]*hidden>Press<\/button>/);

  console.log("Press replies checks passed: owner-only tokens kept as hashes, reply → its outlet's thread, member sees nothing, unsubscribe words in five languages suppress, the answer goes out from the same reply address, nothing private in logs.");
})().catch(error => { process.stderr.write(`${error?.stack || error}\n`); process.exitCode = 1; });
