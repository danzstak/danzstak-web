#!/usr/bin/env node
"use strict";
// DanzStak mailer (owner 2026-11-29: "go on the mailer"). Sends a card or news email to the owner's own contact list,
// correctly marked as marketing mail, in small batches with a brake. Run in AWS CloudShell (it uses the `aws` command;
// nothing to install). The contact list never goes into this repository: it stays in the folder you run this from.
//
//   node scripts/mailer/mailer.cjs setup                                   one time: suppression on, sender checked
//   node scripts/mailer/mailer.cjs test   --to you@example.com             one card to yourself
//   node scripts/mailer/mailer.cjs send   --list washed.csv --batch 200    the next 200 people who haven't had it
//   node scripts/mailer/mailer.cjs status --list washed.csv                sent / said yes / unsubscribed
//   node scripts/mailer/mailer.cjs export --list washed.csv --out out.csv  the list with Permission Status filled in
//
// Settings come from mailer.config.json beside the list (see docs/MAILER.md): from, replyTo, subject, template,
// campaign, postalAddress, signature. Options: --tiers 1-send-first,2-send-next  --category "Venue booking correspondence"
// --include-europe  --dry-run  --force.
//
// Every message carries: a one-click unsubscribe header (RFC 8058; Gmail and Yahoo require it of bulk senders), a visible
// Unsubscribe link, a "Yes, keep me posted" link, the sender's postal address, and "Precedence: bulk". Before each batch
// the script asks SES how many addresses bounced or complained since the last one and stops when that is too many.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const TABLE = process.env.TOURS_TABLE || "DANZSTAK-Tours";
const TABLE_REGION = "us-west-1", SES_REGION = "us-east-1";
const PARTITION = "mail-contact", KEY_SECRET = "danzstak/mailer/token-key";
const API = "https://api.danzstak.com";
const LIMITS = Object.freeze({ bounceShare: 0.05, complaintShare: 0.001, restMinutes: 30, maxBatch: 500 });

// ---------- pure parts (test-mailer.cjs) ----------
const tokenFor = (key, email) => crypto.createHmac("sha256", key).update(String(email).trim().toLowerCase()).digest("hex").slice(0, 32);
const validEmail = email => /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]{1,64}@[a-z0-9.-]{1,253}\.[a-z]{2,24}$/.test(email) && !/[\r\n]/.test(email);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);
const headerText = value => String(value ?? "").replace(/[\r\n]+/g, " ").trim();
const encodeWord = value => /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
const wrap64 = text => Buffer.from(text, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n").trimEnd();

function parseCsv(text) {
  const rows = []; let row = [], cell = "", quoted = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === "\"") { if (text[i + 1] === "\"") { cell += "\""; i++; } else quoted = false; } else cell += c; }
    else if (c === "\"") quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.length > 1 || row[0] !== "") rows.push(row); row = []; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift() || [];
  return { head, rows: rows.map(cells => Object.fromEntries(head.map((name, index) => [name, cells[index] ?? ""]))) };
}
const csvCell = value => /[",\r\n]/.test(String(value)) ? `"${String(value).replace(/"/g, "\"\"")}"` : String(value);

// Who on the washed list may get this mailing. Never "do-not-mail" or "removed"; Europe only when asked for.
function pickRecipients(rows, { tiers = ["1-send-first"], category = "", includeEurope = false } = {}) {
  const seen = new Set(), picked = [];
  for (const row of rows) {
    const email = String(row["Washed Email"] || row["Email Address"] || row.email || "").trim().toLowerCase();
    const tier = row.Tier || "";
    if (!validEmail(email) || seen.has(email)) continue;
    if (tier === "do-not-mail" || tier === "removed") continue;
    if (row.Tier !== undefined && !tiers.includes(tier)) continue;
    if (category && row.Category !== category) continue;
    if (!includeEurope && row.Europe === "yes") continue;
    seen.add(email); picked.push({ email, name: headerText(row.Name || "") });
  }
  return picked;
}

function fillTemplate(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (whole, name) => { if (!(name in values)) throw new Error(`The template uses {{${name}}} but no value was given for it.`); return name.endsWith("_url") ? values[name] : escapeHtml(values[name]); });
}
const plainText = (config, links) => [
  config.subject, "", ...(config.text || ["Peace, loud rooms and good people. See you on the dance floor in 2027."]), "",
  `${config.signature}`, "", `Yes, keep me posted: ${links.yes}`, `Unsubscribe: ${links.unsubscribe}`, `DanzStak · ${config.postalAddress}`
].join("\r\n");

// One complete message, ready for SES SendEmail Content.Raw.
function buildMessage({ config, to, token, template }) {
  for (const field of ["from", "subject", "postalAddress", "signature", "campaign"]) if (!headerText(config[field])) throw new Error(`mailer.config.json needs "${field}".`);
  if (!validEmail(to)) throw new Error("Not an email address.");
  const links = { unsubscribe: `${API}/mail/u/${token}`, yes: `${API}/mail/yes/${token}` };
  const html = fillTemplate(template, { unsubscribe_url: links.unsubscribe, yes_url: links.yes, postal_address: config.postalAddress, signature: config.signature });
  const boundary = `ds-${crypto.createHash("sha256").update(token + config.campaign).digest("hex").slice(0, 24)}`;
  const fromName = headerText(config.fromName || "DanzStak");
  const headers = [
    `From: ${encodeWord(fromName)} <${headerText(config.from)}>`, `To: ${to}`, `Subject: ${encodeWord(headerText(config.subject))}`,
    ...(config.replyTo ? [`Reply-To: ${headerText(config.replyTo)}`] : []),
    `List-Unsubscribe: <${links.unsubscribe}>`, "List-Unsubscribe-Post: List-Unsubscribe=One-Click",
    `List-Id: DanzStak cards <cards.danzstak.com>`, "Precedence: bulk", `X-DanzStak-Campaign: ${headerText(config.campaign).replace(/[^a-z0-9-]/gi, "")}`,
    "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${boundary}"`
  ];
  const part = (type, body) => [`--${boundary}`, `Content-Type: ${type}; charset=UTF-8`, "Content-Transfer-Encoding: base64", "", wrap64(body)].join("\r\n");
  return [...headers, "", part("text/plain", plainText(config, links)), part("text/html", html), `--${boundary}--`, ""].join("\r\n");
}

// The brake. since: what SES suppressed (bounces, complaints) after the last batch started.
function brake({ lastBatchSize = 0, lastBatchAt = "", totalSent = 0, bounces = 0, complaints = 0, now = Date.now(), force = false }) {
  if (!lastBatchSize) return { go: true, why: "first batch" };
  const minutes = (now - Date.parse(lastBatchAt)) / 60000;
  if (complaints / Math.max(totalSent, 1) > LIMITS.complaintShare) return { go: false, why: `${complaints} complaint(s) in ${totalSent} sent: over 1 in 1,000. Stop and look at who complained before sending more.` };
  if (bounces / lastBatchSize > LIMITS.bounceShare) return { go: false, why: `${bounces} of the last ${lastBatchSize} bounced: over 5%. Wash the rest of the list (Bouncer) before sending more.` };
  if (minutes < LIMITS.restMinutes && !force) return { go: false, why: `The last batch went out ${Math.round(minutes)} minutes ago. Bounces take a while to come back: wait until ${LIMITS.restMinutes} minutes have passed.` };
  return { go: true, why: `${bounces} bounced and ${complaints} complained since the last batch of ${lastBatchSize}` };
}

// ---------- AWS (the `aws` command; a test passes its own runner) ----------
function makeAws(run = (args, input) => execFileSync("aws", args, { input, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["pipe", "pipe", "pipe"] })) {
  const call = (args, input) => { const out = run([...args, "--output", "json"], input); return out && out.trim() ? JSON.parse(out) : {}; };
  const key = { userId: { S: PARTITION } };
  return {
    tokenKey() {
      try { return call(["secretsmanager", "get-secret-value", "--region", TABLE_REGION, "--secret-id", KEY_SECRET]).SecretString; }
      catch (error) {
        if (!/ResourceNotFoundException/.test(String(error.stderr || error.message))) throw error;
        const fresh = crypto.randomBytes(32).toString("hex");
        call(["secretsmanager", "create-secret", "--region", TABLE_REGION, "--name", KEY_SECRET, "--description", "DanzStak mailer: derives each contact's unsubscribe token", "--secret-string", fresh]);
        return fresh;
      }
    },
    contacts(tokens) { // token -> stored record (up to 100 per call)
      const found = new Map();
      for (let i = 0; i < tokens.length; i += 100) {
        let keys = tokens.slice(i, i + 100).map(token => ({ ...key, tourId: { S: token } }));
        while (keys.length) {
          const answer = call(["dynamodb", "batch-get-item", "--region", TABLE_REGION, "--request-items", JSON.stringify({ [TABLE]: { Keys: keys, ConsistentRead: true } })]);
          for (const item of answer.Responses?.[TABLE] || []) found.set(item.tourId.S, item);
          keys = answer.UnprocessedKeys?.[TABLE]?.Keys || [];
        }
      }
      return found;
    },
    register(token, now) { // creates the contact if it isn't there; never touches a stored yes or unsubscribe
      call(["dynamodb", "update-item", "--region", TABLE_REGION, "--table-name", TABLE, "--key", JSON.stringify({ ...key, tourId: { S: token } }),
        "--update-expression", "SET createdAt = if_not_exists(createdAt, :now)", "--expression-attribute-values", JSON.stringify({ ":now": { S: now } })]);
    },
    markSent(token, campaign, now) {
      call(["dynamodb", "update-item", "--region", TABLE_REGION, "--table-name", TABLE, "--key", JSON.stringify({ ...key, tourId: { S: token } }),
        "--update-expression", "SET #c = :now", "--expression-attribute-names", JSON.stringify({ "#c": `sent_${campaign}` }), "--expression-attribute-values", JSON.stringify({ ":now": { S: now } })]);
    },
    campaign(name) { return call(["dynamodb", "get-item", "--region", TABLE_REGION, "--table-name", TABLE, "--consistent-read", "--key", JSON.stringify({ ...key, tourId: { S: `campaign#${name}` } })]).Item || null; },
    saveCampaign(name, { totalSent, lastBatchSize, lastBatchAt }) {
      call(["dynamodb", "put-item", "--region", TABLE_REGION, "--table-name", TABLE, "--item", JSON.stringify({ ...key, tourId: { S: `campaign#${name}` }, totalSent: { N: String(totalSent) }, lastBatchSize: { N: String(lastBatchSize) }, lastBatchAt: { S: lastBatchAt } })]);
    },
    suppressedSince(iso) {
      const list = call(["sesv2", "list-suppressed-destinations", "--region", SES_REGION, "--start-date", iso]).SuppressedDestinationSummaries || [];
      return { bounces: list.filter(entry => entry.Reason === "BOUNCE").length, complaints: list.filter(entry => entry.Reason === "COMPLAINT").length };
    },
    suppressed() { // every address SES has put on its do-not-send list -> why ("BOUNCE" | "COMPLAINT")
      const list = call(["sesv2", "list-suppressed-destinations", "--region", SES_REGION]).SuppressedDestinationSummaries || [];
      return new Map(list.map(entry => [String(entry.EmailAddress).toLowerCase(), entry.Reason]));
    },
    send(from, to, message) {
      return call(["sesv2", "send-email", "--region", SES_REGION, "--cli-input-json", JSON.stringify({ FromEmailAddress: from, Destination: { ToAddresses: [to] }, Content: { Raw: { Data: Buffer.from(message, "utf8").toString("base64") } } })]);
    },
    setup(domain) {
      call(["sesv2", "put-account-suppression-attributes", "--region", SES_REGION, "--suppressed-reasons", "BOUNCE", "COMPLAINT"]);
      const account = call(["sesv2", "get-account", "--region", SES_REGION]);
      let identity = null;
      try { identity = call(["sesv2", "get-email-identity", "--region", SES_REGION, "--email-identity", domain]); } catch { identity = null; }
      return { production: account.ProductionAccessEnabled === true, max24h: account.SendQuota?.Max24HourSend, sentLast24h: account.SendQuota?.SentLast24Hours, perSecond: account.SendQuota?.MaxSendRate, identity };
    }
  };
}

// ---------- commands ----------
function readConfig(listFile) {
  const file = path.join(listFile ? path.dirname(path.resolve(listFile)) : process.cwd(), "mailer.config.json");
  if (!fs.existsSync(file)) throw new Error(`No mailer.config.json beside the list (${file}). See docs/MAILER.md.`);
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  config.campaign = String(config.campaign || "").replace(/[^a-z0-9-]/gi, "").toLowerCase();
  const template = fs.readFileSync(path.resolve(path.dirname(file), config.template || path.join(__dirname, "christmas-2026.html")), "utf8");
  return { config, template };
}

async function sendBatch({ aws, rows, config, template, options, log = console.log, now = () => new Date() }) {
  const batch = Math.min(Number(options.batch) || 200, LIMITS.maxBatch);
  const people = pickRecipients(rows, options);
  const tokenKey = aws.tokenKey();
  const state = aws.campaign(config.campaign);
  const lastBatchAt = state?.lastBatchAt?.S || "", lastBatchSize = Number(state?.lastBatchSize?.N || 0), totalSent = Number(state?.totalSent?.N || 0);
  const since = lastBatchAt ? aws.suppressedSince(lastBatchAt) : { bounces: 0, complaints: 0 };
  const decision = brake({ lastBatchSize, lastBatchAt, totalSent, ...since, now: now().getTime(), force: options.force });
  log(`Brake: ${decision.go ? "go" : "STOP"}: ${decision.why}`);
  if (!decision.go) return { sent: 0, stopped: decision.why };

  const withTokens = people.map(person => ({ ...person, token: tokenFor(tokenKey, person.email) }));
  const stored = aws.contacts(withTokens.map(person => person.token));
  const waiting = withTokens.filter(person => { const item = stored.get(person.token); return item?.mailStatus?.S !== "unsubscribed" && !item?.[`sent_${config.campaign}`]; });
  const due = waiting.slice(0, batch);
  log(`${people.length} on the list for this mailing; ${people.length - waiting.length} already had it or unsubscribed; sending ${due.length}${options.dryRun ? " (dry run: nothing is sent)" : ""}.`);
  if (options.dryRun || !due.length) return { sent: 0, due: due.length };

  const startedAt = now().toISOString();
  let sent = 0, failed = 0;
  for (const person of due) {
    try {
      aws.register(person.token, startedAt);
      aws.send(config.from, person.email, buildMessage({ config, to: person.email, token: person.token, template }));
      aws.markSent(person.token, config.campaign, now().toISOString());
      sent++;
    } catch (error) {
      failed++;
      // Never print the address: a count and SES's own reason are enough.
      log(`  one message was not sent (${String(error.stderr || error.message).split("\n").find(line => /Exception|error/i.test(line))?.replace(/[\w.+-]+@[\w.-]+/g, "<address>").slice(0, 160) || "unknown reason"})`);
      if (failed >= 5 && sent === 0) { log("Five failures and nothing sent: stopping."); break; }
    }
    if (config.perSecond !== 0) await new Promise(resolve => setTimeout(resolve, 1000 / (config.perSecond || 5)));
  }
  if (sent) aws.saveCampaign(config.campaign, { totalSent: totalSent + sent, lastBatchSize: sent, lastBatchAt: startedAt });
  log(`Sent ${sent}${failed ? `, ${failed} failed` : ""}. ${totalSent + sent} sent in "${config.campaign}" so far. Wait ${LIMITS.restMinutes} minutes before the next batch.`);
  return { sent, failed };
}

function tally({ aws, rows, config, options }) {
  const people = pickRecipients(rows, { ...options, tiers: options.tiers || ["1-send-first", "2-send-next", "3-not-yet-verified", "4-last"], includeEurope: true });
  const tokenKey = aws.tokenKey();
  const byEmail = new Map(people.map(person => [person.email, tokenFor(tokenKey, person.email)]));
  const stored = aws.contacts([...byEmail.values()]);
  const state = email => { const item = stored.get(byEmail.get(email)); return { sent: item?.[`sent_${config.campaign}`]?.S || "", status: item?.mailStatus?.S || "", yesAt: item?.yesAt?.S || "", unsubscribedAt: item?.unsubscribedAt?.S || "" }; };
  return { people, state };
}

async function main(argv) {
  const [command, ...rest] = argv;
  const value = name => { const i = rest.indexOf(name); return i < 0 ? "" : rest[i + 1] || ""; };
  const options = { batch: value("--batch"), tiers: value("--tiers") ? value("--tiers").split(",") : undefined, category: value("--category"), includeEurope: rest.includes("--include-europe"), dryRun: rest.includes("--dry-run"), force: rest.includes("--force") };
  const aws = makeAws();
  if (command === "setup") {
    const { config } = readConfig(value("--list"));
    const domain = String(config.from).split("@")[1];
    const report = aws.setup(domain);
    console.log(`Bounces and complaints are now kept on SES's own do-not-send list.`);
    console.log(`SES (us-east-1): ${report.production ? "production access" : "SANDBOX: SES will only send to verified addresses"}; ${report.max24h} a day, ${report.perSecond} a second; ${report.sentLast24h} sent in the last 24 hours.`);
    console.log(report.identity ? `${domain}: ${report.identity.VerifiedForSendingStatus ? "ready to send" : "NOT verified yet"}; DKIM ${report.identity.DkimAttributes?.Status || "unknown"}.` : `${domain} is not set up in SES yet. See docs/MAILER.md, step 2.`);
    return;
  }
  if (command === "test") {
    const { config, template } = readConfig(value("--list"));
    const to = value("--to").toLowerCase();
    const token = tokenFor(aws.tokenKey(), to);
    aws.register(token, new Date().toISOString());
    aws.send(config.from, to, buildMessage({ config: { ...config, subject: `[TEST] ${config.subject}` }, to, token, template }));
    console.log("Test card sent. Check the inbox, tap Unsubscribe and Yes, keep me posted, and read the message's headers.");
    return;
  }
  if (!["send", "status", "export"].includes(command)) { console.log("Commands: setup | test --to you@example.com | send --list file --batch 200 | status --list file | export --list file --out file"); return; }
  const listFile = value("--list");
  if (!listFile) throw new Error("Give the washed list: --list music-list-washed.csv");
  const { head, rows } = parseCsv(fs.readFileSync(listFile, "utf8"));
  const { config, template } = readConfig(listFile);
  if (command === "send") { await sendBatch({ aws, rows, config, template, options: { ...options, tiers: options.tiers || ["1-send-first"] } }); return; }
  const { people, state } = tally({ aws, rows, config, options });
  if (command === "status") {
    const states = people.map(person => state(person.email));
    console.log(`"${config.campaign}": ${states.filter(s => s.sent).length} sent · ${states.filter(s => s.status === "yes").length} said yes · ${states.filter(s => s.status === "unsubscribed").length} unsubscribed (of ${people.length} mailable addresses on the list).`);
    return;
  }
  // A real send is the only proof a mailbox exists: SES lists every address that bounced or complained.
  const suppressed = aws.suppressed();
  const sendResult = (email, s) => suppressed.get(email) === "COMPLAINT" ? "Complained (never mail)" : suppressed.get(email) === "BOUNCE" ? "Bounced (never mail)" : s?.sent ? (Date.now() - Date.parse(s.sent) > 72 * 3600e3 ? "Delivered (no bounce in 3 days)" : "Sent (bounces can take 3 days)") : "";
  const out = value("--out") || "mailer-export.csv";
  const columns = [...new Set([...head, "Permission Status", "Permission Date", "Card Sent", "Send Result"])];
  const lines = rows.map(row => {
    const email = String(row["Washed Email"] || row["Email Address"] || "").trim().toLowerCase();
    const s = people.some(person => person.email === email) ? state(email) : null;
    const filled = { ...row, "Card Sent": s?.sent || "", "Permission Date": s?.yesAt || s?.unsubscribedAt || "", "Send Result": sendResult(email, s) };
    if (s?.status === "yes") filled["Permission Status"] = "Verified (said yes)"; else if (s?.status === "unsubscribed") filled["Permission Status"] = "Unsubscribed (never mail)";
    return columns.map(column => csvCell(filled[column] ?? "")).join(",");
  });
  fs.writeFileSync(out, [columns.map(csvCell).join(","), ...lines].join("\n") + "\n");
  console.log(`Wrote ${out}.`);
}

module.exports = { tokenFor, validEmail, parseCsv, pickRecipients, fillTemplate, buildMessage, brake, makeAws, sendBatch, tally, LIMITS };
if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(String(error.message || error).replace(/[\w.+-]+@[\w.-]+/g, "<address>")); process.exit(1); });
