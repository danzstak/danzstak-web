"use strict";
// The DanzStak mailer (owner 2026-11-29: a Christmas card to his music contacts, "go on the mailer"). Checks that every
// message is marked as marketing mail (one-click unsubscribe, postal address), that unsubscribes and the brake are
// honoured, that the pages record a change only on POST, and that no address reaches the server, the logs or the repo.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");
const mailer = require("./scripts/mailer/mailer.cjs");

(async () => {
  const pages = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/mail-preferences.mjs")).href);
  const token = "0123456789abcdef0123456789abcdef";

  // ---- pages: a GET never changes anything (link scanners open every link); a POST does.
  assert.deepEqual(pages.mailAction("u", "GET", "t"), { view: "ask-off", change: null });
  assert.deepEqual(pages.mailAction("yes", "GET", "t"), { view: "ask-yes", change: null });
  assert.deepEqual(pages.mailAction("u", "POST", "t"), { view: "done-off", change: { status: "unsubscribed", at: "t" } });
  assert.deepEqual(pages.mailAction("yes", "POST", "t"), { view: "done-yes", change: { status: "yes", at: "t" } });
  assert.ok(pages.validMailToken(token)); assert.ok(!pages.validMailToken("../x")); assert.ok(!pages.validMailToken(token + "0"));
  let page = pages.mailPage({ token, view: "ask-off", language: "en" });
  assert.match(page.body, new RegExp(`<form method="post" action="/mail/u/${token}"><button class="go" type="submit">Unsubscribe</button>`));
  assert.match(page.headers["content-security-policy"], /default-src 'none'.*form-action 'self'/);
  assert.equal(page.headers["cache-control"], "no-store");
  page = pages.mailPage({ token, view: "done-off", language: "it" });
  assert.match(page.body, /DanzStak non scriverà più a questo indirizzo/); assert.match(page.body, /<html lang="it">/);
  for (const language of ["en", "it", "fr", "es", "de"]) for (const view of ["ask-off", "done-off", "ask-yes", "done-yes"]) {
    const body = pages.mailPage({ token, view, language }).body;
    assert.match(body, /<form method="post"/, `${language} ${view} has a button`);
    if (language !== "en") assert.doesNotMatch(body.replace(/<title>[^<]*<\/title>|<h1>DanzStak<\/h1>|<style>[\s\S]*?<\/style>/g, ""), /Unsubscribe|keep me posted|Thank you|Visit DanzStak/, `${language} ${view} has no English`);
  }
  assert.equal(pages.mailLanguage("fr-CH, fr;q=0.9, en;q=0.8"), "fr"); assert.equal(pages.mailLanguage("ja"), "en"); assert.equal(pages.mailLanguage(undefined), "en");

  // ---- Auth API wiring.
  const api = read("infrastructure/auth-api/index.mjs");
  assert.match(api, /path\.match\(\/\^\\\/mail\\\/\(u\|yes\)\\\/\(\[a-f0-9\]\{32\}\)\\\/\?\$\/\)/);
  const handler = api.slice(api.indexOf("async function mailPreference("), api.indexOf("// GET /share/post/<id> (the page link crawlers read"));
  assert.match(handler, /ConditionExpression: "attribute_exists\(tourId\)"/, "only a contact the script registered is changed");
  assert.doesNotMatch(handler, /console\.\w+\([^)]*token/, "the token is never logged");
  assert.match(read("aws-deploy-auth-api.ps1"), /"GET \/mail\/u\/\{token\}", "POST \/mail\/u\/\{token\}", "GET \/mail\/yes\/\{token\}", "POST \/mail\/yes\/\{token\}"/);
  assert.match(read("scripts/deploy-smoke.cjs"), /\/mail\/u\/0000000000000000000000000000000a/);

  // ---- tokens and recipients.
  assert.equal(mailer.tokenFor("k", " Ana@Example.com "), mailer.tokenFor("k", "ana@example.com"));
  assert.notEqual(mailer.tokenFor("k", "ana@example.com"), mailer.tokenFor("other", "ana@example.com"));
  assert.ok(pages.validMailToken(mailer.tokenFor("k", "ana@example.com")));
  const csv = 'Email Address,Name,Category,Washed Email,Tier,Europe\nA@x.com,"Ana, DJ",Venues,a@x.com,1-send-first,\nb@x.com,,Venues,b@x.com,2-send-next,\nc@x.de,,Venues,c@x.de,1-send-first,yes\nd@x.com,,Curators,d@x.com,do-not-mail,\ne@x.com,,Curators,e@x.com,1-send-first,\na@x.com,,Venues,a@x.com,1-send-first,\nbad,,Venues,not-an-address,1-send-first,\n';
  const { rows } = mailer.parseCsv(csv);
  assert.equal(rows.length, 7); assert.equal(rows[0].Name, "Ana, DJ");
  assert.deepEqual(mailer.pickRecipients(rows).map(p => p.email), ["a@x.com", "e@x.com"], "tier 1 only, no Europe, no duplicates, no do-not-mail");
  assert.deepEqual(mailer.pickRecipients(rows, { tiers: ["1-send-first", "2-send-next"], category: "Venues", includeEurope: true }).map(p => p.email), ["a@x.com", "b@x.com", "c@x.de"]);
  assert.deepEqual(mailer.pickRecipients(rows, { tiers: ["do-not-mail"] }), [], "do-not-mail can never be asked for");

  // ---- the message.
  const template = read("scripts/mailer/christmas-2026.html");
  for (const slot of ["{{unsubscribe_url}}", "{{yes_url}}", "{{postal_address}}", "{{signature}}"]) assert.ok(template.includes(slot), `the card has ${slot}`);
  assert.doesNotMatch(template, /\{\{your_name\}\}/);
  const config = { campaign: "christmas-2026", from: "cards@mail.danzstak.com", fromName: "DanzStak", replyTo: "support@danzstak.com", subject: "Merry Christmas from DanzStak", signature: "The <DanzStak> crew", postalAddress: "PO Box 1, San Francisco, CA", perSecond: 0 };
  const message = mailer.buildMessage({ config, to: "a@x.com", token, template });
  const [head, ...bodyParts] = message.split("\r\n\r\n");
  assert.match(head, /^From: DanzStak <cards@mail\.danzstak\.com>\r\nTo: a@x\.com\r\nSubject: Merry Christmas from DanzStak/);
  assert.match(head, new RegExp(`List-Unsubscribe: <https://api\\.danzstak\\.com/mail/u/${token}>\r\nList-Unsubscribe-Post: List-Unsubscribe=One-Click`), "one-click unsubscribe (RFC 8058)");
  assert.match(head, /Precedence: bulk/); assert.match(head, /Reply-To: support@danzstak\.com/); assert.match(head, /multipart\/alternative/);
  const decoded = bodyParts.join("\n").split(/--ds-[a-f0-9]+(?:--)?/).map(part => Buffer.from(part.replace(/^[\s\S]*?base64/, "").replace(/\s/g, ""), "base64").toString("utf8"));
  const text = decoded.find(part => part.includes("Unsubscribe: https://")), html = decoded.find(part => part.includes("<!doctype html>"));
  assert.ok(text.includes("PO Box 1, San Francisco, CA") && text.includes(`/mail/yes/${token}`), "the plain part has the address and both links");
  assert.ok(html.includes(`href="https://api.danzstak.com/mail/u/${token}"`) && html.includes(`href="https://api.danzstak.com/mail/yes/${token}"`));
  assert.ok(html.includes("PO Box 1, San Francisco, CA") && html.includes("The &lt;DanzStak&gt; crew"), "values are escaped");
  assert.doesNotMatch(html, /\{\{/);
  assert.throws(() => mailer.buildMessage({ config: { ...config, postalAddress: "" }, to: "a@x.com", token, template }), /postalAddress/, "no postal address, no send");
  assert.throws(() => mailer.buildMessage({ config, to: "a@x.com\r\nBcc: z@z.com", token, template }), /Not an email/);
  assert.doesNotMatch(mailer.buildMessage({ config: { ...config, subject: "Hi\r\nBcc: z@z.com" }, to: "a@x.com", token, template }).split("\r\n\r\n")[0], /\r\nBcc:/, "no header can be smuggled in");
  assert.match(mailer.buildMessage({ config: { ...config, subject: "Buon Natale è qui" }, to: "a@x.com", token, template }), /Subject: =\?UTF-8\?B\?/);

  // ---- the brake.
  const t0 = Date.parse("2026-12-01T10:00:00Z"), hour = 3600e3;
  assert.equal(mailer.brake({}).go, true);
  assert.equal(mailer.brake({ lastBatchSize: 200, lastBatchAt: "2026-12-01T10:00:00Z", totalSent: 200, bounces: 11, now: t0 + hour }).go, false, "over 5% bounced");
  assert.equal(mailer.brake({ lastBatchSize: 200, lastBatchAt: "2026-12-01T10:00:00Z", totalSent: 600, complaints: 1, now: t0 + hour }).go, false, "over 1 complaint in 1,000");
  assert.equal(mailer.brake({ lastBatchSize: 200, lastBatchAt: "2026-12-01T10:00:00Z", totalSent: 600, complaints: 1, now: t0 + hour, force: true }).go, false, "--force never overrides complaints");
  assert.equal(mailer.brake({ lastBatchSize: 200, lastBatchAt: "2026-12-01T10:00:00Z", totalSent: 200, bounces: 4, now: t0 + 600e3 }).go, false, "too soon");
  assert.equal(mailer.brake({ lastBatchSize: 200, lastBatchAt: "2026-12-01T10:00:00Z", totalSent: 200, bounces: 4, now: t0 + hour }).go, true);

  // ---- a batch, with a stand-in for AWS.
  const fake = (state = {}) => {
    const store = new Map(Object.entries(state.contacts || {})), sent = [], log = [];
    return { store, sent, log, saved: null,
      tokenKey: () => "k", campaign: () => state.campaign || null, suppressedSince: () => state.suppressed || { bounces: 0, complaints: 0 },
      contacts: tokens => new Map(tokens.filter(t => store.has(t)).map(t => [t, store.get(t)])),
      register(t) { if (!store.has(t)) store.set(t, {}); }, send(from, to, raw) { if (state.failFor === to) { const e = new Error("x"); e.stderr = `An error occurred (MessageRejected): Address ${to} is suppressed`; throw e; } sent.push({ from, to, raw }); },
      markSent(t, campaign, now) { store.set(t, { ...store.get(t), [`sent_${campaign}`]: { S: now } }); }, saveCampaign(name, value) { this.saved = { name, ...value }; } };
  };
  const big = mailer.parseCsv("Washed Email,Tier,Europe\n" + ["a", "b", "c", "d", "e"].map(n => `${n}@x.com,1-send-first,`).join("\n") + "\n").rows;
  let aws = fake({ contacts: { [mailer.tokenFor("k", "b@x.com")]: { mailStatus: { S: "unsubscribed" } }, [mailer.tokenFor("k", "c@x.com")]: { "sent_christmas-2026": { S: "t" } } } });
  let result = await mailer.sendBatch({ aws, rows: big, config, template, options: { batch: 2 }, log: line => aws.log.push(line) });
  assert.equal(result.sent, 2);
  assert.deepEqual(aws.sent.map(m => m.to), ["a@x.com", "d@x.com"], "skips the unsubscribed and the already sent; stops at the batch size");
  assert.equal(aws.saved.totalSent, 2); assert.equal(aws.saved.lastBatchSize, 2);
  result = await mailer.sendBatch({ aws: Object.assign(aws, { campaign: () => null }), rows: big, config, template, options: { batch: 10 }, log: () => {} });
  assert.deepEqual(aws.sent.map(m => m.to), ["a@x.com", "d@x.com", "e@x.com"], "a second run sends only who is left");
  aws = fake({ campaign: { lastBatchAt: { S: new Date(Date.now() - 2 * hour).toISOString() }, lastBatchSize: { N: "200" }, totalSent: { N: "200" } }, suppressed: { bounces: 30, complaints: 0 } });
  result = await mailer.sendBatch({ aws, rows: big, config, template, options: { batch: 5 }, log: () => {} });
  assert.equal(result.sent, 0); assert.equal(aws.sent.length, 0, "the brake stops the batch before anything is sent");
  aws = fake();
  result = await mailer.sendBatch({ aws, rows: big, config, template, options: { batch: 5, dryRun: true }, log: () => {} });
  assert.equal(aws.sent.length, 0); assert.equal(aws.store.size, 0, "a dry run sends and stores nothing");
  aws = fake({ failFor: "b@x.com" });
  result = await mailer.sendBatch({ aws, rows: big, config, template, options: { batch: 5 }, log: line => aws.log.push(line) });
  assert.equal(result.sent, 4); assert.equal(result.failed, 1);
  assert.doesNotMatch(aws.log.join("\n"), /@x\.com/, "no address in the log");

  // ---- the aws command lines.
  const calls = [];
  const cli = mailer.makeAws(args => { calls.push(args); return args[1] === "get-secret-value" ? JSON.stringify({ SecretString: "k" }) : "{}"; });
  cli.send("cards@mail.danzstak.com", "a@x.com", message);
  const sendCall = calls.find(args => args[1] === "send-email");
  assert.deepEqual(sendCall.slice(0, 4), ["sesv2", "send-email", "--region", "us-east-1"], "SES in us-east-1 (out of the sandbox there)");
  const input = JSON.parse(sendCall[sendCall.indexOf("--cli-input-json") + 1]);
  assert.deepEqual(input.Destination, { ToAddresses: ["a@x.com"] }, "one person per message, never a Bcc list");
  assert.equal(Buffer.from(input.Content.Raw.Data, "base64").toString("utf8"), message);
  const listed = mailer.makeAws(() => JSON.stringify({ SuppressedDestinationSummaries: [{ EmailAddress: "Gone@x.com", Reason: "BOUNCE" }, { EmailAddress: "angry@x.com", Reason: "COMPLAINT" }] })).suppressed();
  assert.equal(listed.get("gone@x.com"), "BOUNCE"); assert.equal(listed.get("angry@x.com"), "COMPLAINT");
  assert.match(read("scripts/mailer/mailer.cjs"), /"Send Result"/, "the export says what each send proved");
  cli.register(token, "t");
  assert.match(calls.find(args => args[1] === "update-item").join(" "), /if_not_exists\(createdAt, :now\)/, "registering never overwrites a yes or an unsubscribe");

  // ---- nothing private in the repo.
  const ignore = read(".gitignore");
  for (const line of ["mailer.config.json", "*-washed*.csv"]) assert.ok(ignore.split(/\r?\n/).includes(line), `${line} is ignored`);
  assert.match(JSON.parse(read("scripts/mailer/mailer.config.example.json")).postalAddress, /^DanzStak LLC, 2063 Main St\. #237, Oakley, CA 94561, USA$/, "the company's published mailing address (README)");
  console.log("mailer: ok");
})().catch(error => { console.error(error); process.exit(1); });
