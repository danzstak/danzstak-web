"use strict";
// The email verifier (scripts/mailer/verifier). Runs against fake mail servers on this machine, never a real one:
// every answer kind, accept-all, greylisting and back-off, a blocking provider (stop switch), DNS failures, caps and
// resuming, one connection per provider, no message ever sent, and the guards (no DanzStak sending domain, no data
// inside a git repository).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const dir = "./scripts/mailer/verifier";
const { classifyRcpt } = require(`${dir}/lib/classify.cjs`);
const { parseReply, SmtpSession } = require(`${dir}/lib/smtp.cjs`);
const { normalize, isShared, isFree } = require(`${dir}/lib/address.cjs`);
const { providerFor } = require(`${dir}/lib/providers.cjs`);
const { Store } = require(`${dir}/lib/store.cjs`);
const { Verifier, checkConfig } = require(`${dir}/lib/engine.cjs`);
const csv = require(`${dir}/lib/csv.cjs`);
const cli = require(`${dir}/verify.cjs`);
const compareLib = require(`${dir}/lib/compare.cjs`);

const reply = text => parseReply(text.split("\n"));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "verifier-test-"));

// ---- what server answers mean
assert.equal(classifyRcpt(reply("250 2.1.5 OK")), "accepted");
assert.equal(classifyRcpt(reply("550-5.1.1 The email account that you tried to reach does not exist. Please try\n550 5.1.1 double-checking the recipient's email address")), "not_found"); // Gmail
assert.equal(classifyRcpt(reply("550 5.4.1 Recipient address rejected: Access denied. AS(201806281)")), "not_found"); // Microsoft 365
assert.equal(classifyRcpt(reply("550 5.5.0 Requested action not taken: mailbox unavailable.")), "not_found"); // Outlook.com
assert.equal(classifyRcpt(reply("554 delivery error: dd This user doesn't have a yahoo.com account")), "not_found"); // Yahoo
assert.equal(classifyRcpt(reply("550 5.1.1 <x@y.com>: Recipient address rejected: User unknown in virtual mailbox table")), "not_found"); // Postfix
assert.equal(classifyRcpt(reply("552 5.2.2 Mailbox full")), "full");
assert.equal(classifyRcpt(reply("554 5.7.1 Service unavailable; Client host [203.0.113.10] blocked using zen.spamhaus.org")), "blocked");
assert.equal(classifyRcpt(reply("550 5.7.1 [203.0.113.10] Our system has detected an unusual rate of unsolicited mail")), "blocked");
assert.equal(classifyRcpt(reply("550 SC-001 (BAY004-MC1F11) Unfortunately, messages from 203.0.113.10 weren't sent. S3150")), "blocked"); // Outlook IP block
assert.equal(classifyRcpt(reply("421 4.7.0 [TSS04] Messages from 203.0.113.10 temporarily deferred due to unexpected volume")), "throttled"); // Yahoo
assert.equal(classifyRcpt(reply("451 4.7.1 Greylisted, please try again later")), "temporary");
assert.equal(classifyRcpt(reply("554 5.7.1 <x@y.com>: Relay access denied")), "blocked");
assert.equal(classifyRcpt(reply("550 Relay access denied")), "unclear");
assert.equal(classifyRcpt(reply("550 Rejected")), "unclear", "an answer with no meaning stays unclear, never 'exists'");

// ---- addresses
assert.equal(normalize("  Booking@Band.COM ").key, "booking@band.com");
assert.equal(normalize("a@b").ok, false); assert.equal(normalize("two@@x.com").ok, false); assert.equal(normalize("x@-bad.com").ok, false);
assert.equal(normalize("mike@bücher.de").domain, "xn--bcher-kva.de");
for (const s of ["info", "booking", "sales", "support", "booking+eu", "info.paris", "customer.service"]) assert.ok(isShared(s), s);
for (const s of ["mike", "mike.press", "shawn"]) assert.ok(!isShared(s), s);
assert.ok(isFree("gmail.com") && isFree("yahoo.co.uk") && isFree("libero.it") && !isFree("band.com"));
assert.deepEqual(providerFor("band.com", ["aspmx.l.google.com"]), { provider: "Gmail", key: "gmail" });
assert.deepEqual(providerFor("co.com", ["co-com.mail.protection.outlook.com"]), { provider: "Outlook", key: "outlook" });
assert.deepEqual(providerFor("aol.com", ["mx-aol.mail.gm0.yahoodns.net"]), { provider: "Yahoo", key: "yahoo" });
assert.deepEqual(providerFor("x.org", ["mx1.mailhost.co.uk"]), { provider: "other", key: "other:mailhost.co.uk" });

// ---- guards
const config = { heloHost: "mx1.checks.test", mailFrom: "verify@checks.test", postmaster: "postmaster@checks.test" };
assert.throws(() => checkConfig({ ...config, mailFrom: "cards@mail.danzstak.com" }), /sending domain/);
assert.throws(() => checkConfig({ ...config, heloHost: "danzstak.com" }), /sending domain/);
assert.throws(() => checkConfig({ ...config, heloHost: "mx.mine.com", neverUseDomains: ["mine.com"] }), /sending domain/);
assert.doesNotThrow(() => checkConfig(config));
assert.throws(() => new Store(path.join(__dirname, "verifier-data-never")), /git repository/);
assert.ok(!fs.existsSync(path.join(__dirname, "verifier-data-never")), "nothing is created inside the repository");
assert.throws(() => new SmtpSession({ host: "x" }).command("DATA"), /never sends a message/);
assert.throws(() => new SmtpSession({ host: "x" }).command("bdat 10 LAST"), /never sends a message/);

// ---- fake mail servers, one per MX host
function fakeServer(rcpt, { starttls = false, mailFrom = "250 2.1.0 OK" } = {}) {
  const log = { active: 0, maxActive: 0, sessions: 0, data: false, rcpt: new Map(), commands: [] };
  const server = net.createServer(sock => {
    log.active++; log.sessions++; log.maxActive = Math.max(log.maxActive, log.active);
    sock.on("close", () => log.active--); sock.on("error", () => {});
    sock.setEncoding("latin1");
    sock.write("220 fake.test ESMTP\r\n");
    let buf = "";
    sock.on("data", chunk => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf("\r\n")) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        log.commands.push(line);
        const up = line.toUpperCase();
        if (/^(DATA|BDAT)/.test(up)) { log.data = true; sock.write("354 go ahead\r\n"); }
        else if (up.startsWith("EHLO")) sock.write(starttls ? "250-fake.test\r\n250-PIPELINING\r\n250 STARTTLS\r\n" : "250-fake.test\r\n250 PIPELINING\r\n");
        else if (up.startsWith("STARTTLS")) sock.write("454 4.7.0 TLS not available due to local problem\r\n");
        else if (up.startsWith("MAIL FROM")) sock.write(`${mailFrom}\r\n`);
        else if (up.startsWith("RCPT TO")) {
          const addr = line.match(/<([^>]+)>/)[1].toLowerCase();
          log.rcpt.set(addr, (log.rcpt.get(addr) || 0) + 1);
          sock.write(`${rcpt(addr, log.rcpt.get(addr))}\r\n`);
        } else if (up.startsWith("QUIT")) { sock.write("221 bye\r\n"); sock.end(); }
        else sock.write("502 5.5.1 unknown command\r\n");
      }
    });
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve({ server, log, port: server.address().port })));
}

const users = (list, miss = "550 5.1.1 user unknown") => addr => (list.includes(addr.split("@")[0]) ? "250 2.1.5 OK" : miss);

(async () => {
  const google = await fakeServer(addr => ({ "alice@gmail.com": 1, "bob@gmail.com": 1, "booking@workspace-band.com": 1 }[addr]
    ? "250 2.1.5 OK" : "550-5.1.1 The email account that you tried to reach does not exist.\n550 5.1.1 Please check"));
  const catchall = await fakeServer(() => "250 2.1.5 Recipient OK");
  const grey = await fakeServer((addr, n) => (n === 1 ? "451 4.7.1 Greylisted, try again later" : users(["dee"])(addr)));
  const full = await fakeServer(addr => (addr.startsWith("fullbox@") ? "552 5.2.2 Mailbox full" : users(["ok"])(addr)), { starttls: true });
  const m365 = await fakeServer(users(["ann"], "550 5.4.1 Recipient address rejected: Access denied. AS(201806281)"));
  const blocked = await fakeServer(() => "554 5.7.1 Service unavailable; Client host [127.0.0.1] blocked using zen.spamhaus.org");
  const closedPort = await new Promise(resolve => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); }); });

  const mx = {
    "gmail.com": ["gmail-smtp-in.l.google.com"], "workspace-band.com": ["aspmx.l.google.com"], "catchall.net": ["mx.catchall.net"],
    "grey.org": ["mx.grey.org"], "full.de": ["mx.full.de"], "m365co.com": ["m365co-com.mail.protection.outlook.com"],
    "blocked.io": ["mx.blocked.io"], "dead.example": ["mx.dead.example"], "nullmx.test": [""],
  };
  const resolver = {
    async resolveMx(domain) {
      if (domain === "nxdomain.test") throw Object.assign(new Error("nx"), { code: "ENOTFOUND" });
      if (domain === "servfail.test") throw Object.assign(new Error("sf"), { code: "ESERVFAIL" });
      if (!mx[domain]) throw Object.assign(new Error("nx"), { code: "ENOTFOUND" });
      return mx[domain].map((exchange, i) => ({ exchange, priority: 10 * i }));
    },
    async resolve4() { return []; },
  };
  const ports = { "gmail-smtp-in.l.google.com": google, "aspmx.l.google.com": google, "mx.catchall.net": catchall, "mx.grey.org": grey, "mx.full.de": full, "m365co-com.mail.protection.outlook.com": m365, "mx.blocked.io": blocked };
  const dial = host => ({ host: "127.0.0.1", port: ports[host]?.port ?? closedPort });
  const fast = { ...config, concurrency: 3, rcptPerSession: 3, rcptPauseMs: 0, sessionPauseMs: 5, backoffMs: 30, maxWaitInRunMs: 5000, breakerThreshold: 2, maxAttempts: 3, hourlyCaps: { gmail: 500, outlook: 500, yahoo: 500, other: 500 }, dailyCap: 5000, timeouts: { connect: 2000, banner: 2000, command: 2000 } };

  const emails = ["alice@gmail.com", "bob@gmail.com", "nobody@gmail.com", "booking@workspace-band.com", "carl@workspace-band.com",
    "x1@catchall.net", "x2@catchall.net", "dee@grey.org", "zed@grey.org", "fullbox@full.de", "ok@full.de", "ann@m365co.com", "ghost@m365co.com",
    "a@blocked.io", "b@blocked.io", "c@blocked.io", "d@blocked.io", "e@blocked.io", "someone@dead.example", "who@nxdomain.test", "who@nullmx.test", "who@servfail.test"];
  const inputRows = [...emails.map((email, i) => ({ email, name: `n${i}` })), { email: "not-an-email", name: "bad" }, { email: "ALICE@gmail.com", name: "dup" }];
  const addresses = [...new Map(inputRows.map(r => normalize(r.email)).filter(n => n.ok).map(n => [n.key, n])).values()];

  const data = tmp();
  const store = new Store(data);
  const verifier = new Verifier({ config: fast, store, resolver, dial });
  const summary = await verifier.run(addresses);
  const get = e => store.getAddress(normalize(e).key);

  assert.equal(summary.pending, 0, "everything got an answer");
  assert.deepEqual([get("alice@gmail.com").status, get("alice@gmail.com").reason, get("alice@gmail.com").provider, get("alice@gmail.com").acceptAll], ["deliverable", "mailbox_exists", "Gmail", "no"]);
  assert.equal(get("alice@gmail.com").score, 95);
  assert.deepEqual([get("nobody@gmail.com").status, get("nobody@gmail.com").reason, get("nobody@gmail.com").code], ["undeliverable", "mailbox_not_found", "550 5.1.1"]);
  assert.deepEqual([get("booking@workspace-band.com").status, get("booking@workspace-band.com").shared, get("booking@workspace-band.com").provider, get("booking@workspace-band.com").score], ["deliverable", true, "Gmail", 85]);
  assert.equal(get("carl@workspace-band.com").status, "undeliverable");
  for (const e of ["x1@catchall.net", "x2@catchall.net"]) assert.deepEqual([get(e).status, get(e).reason, get(e).acceptAll], ["risky", "accept_all", "yes"]);
  assert.ok(!catchall.log.rcpt.has("x1@catchall.net") && !catchall.log.rcpt.has("x2@catchall.net"), "an accept-all domain's real addresses are never asked");
  assert.equal(get("dee@grey.org").status, "deliverable", "greylisted, backed off, asked again"); assert.equal(get("zed@grey.org").status, "undeliverable");
  assert.deepEqual([get("fullbox@full.de").status, get("fullbox@full.de").reason], ["risky", "mailbox_full"]); assert.equal(get("ok@full.de").status, "deliverable", "a refused STARTTLS carries on in plain text");
  assert.deepEqual([get("ann@m365co.com").status, get("ann@m365co.com").provider], ["deliverable", "Outlook"]); assert.equal(get("ghost@m365co.com").status, "undeliverable");
  for (const e of ["a@blocked.io", "b@blocked.io", "c@blocked.io", "d@blocked.io", "e@blocked.io"]) {
    assert.equal(get(e).status, "unknown", `${e}: a block is never a yes or a no`); assert.ok(get(e).retryable);
  }
  assert.ok(["provider_stopped", "server_refused_check"].includes(get("e@blocked.io").reason));
  assert.ok(store.stoppedUntil("other:blocked.io") > Date.now(), "the blocking provider is left alone for 24 hours");
  assert.ok(blocked.log.sessions <= 2, "it stopped after 2 refusals");
  assert.deepEqual([get("someone@dead.example").status, get("someone@dead.example").reason], ["unknown", "smtp_unreachable"]);
  assert.deepEqual([get("who@nxdomain.test").status, get("who@nxdomain.test").reason], ["undeliverable", "no_domain"]);
  assert.deepEqual([get("who@nullmx.test").status, get("who@nullmx.test").reason], ["undeliverable", "no_mail_server"]);
  assert.deepEqual([get("who@servfail.test").status, get("who@servfail.test").reason], ["unknown", "dns_failed"]);
  for (const key of store.addresses.keys()) if (store.getAddress(key).status === "deliverable") assert.equal(store.getAddress(key).reason, "mailbox_exists", "deliverable only from a real yes");

  const all = [google, catchall, grey, full, m365, blocked];
  for (const s of all) {
    assert.equal(s.log.data, false, "no message is ever sent");
    assert.ok(s.log.commands.every(c => !/^(DATA|BDAT)/i.test(c)));
    assert.ok(s.log.maxActive <= 1, "one connection at a time per provider");
    for (const [addr, n] of s.log.rcpt) if (!addr.startsWith("x") || !/^x[0-9a-f]{18}@/.test(addr)) assert.ok(n <= (s === grey ? 2 : 1), `${addr} asked ${n} times`);
  }
  assert.ok(google.log.commands.filter(c => c.startsWith("MAIL FROM")).every(c => c === "MAIL FROM:<verify@checks.test>"));
  assert.ok(google.log.commands.some(c => c === "EHLO mx1.checks.test"));

  // Resume: the same run again asks nothing.
  const before = all.map(s => s.log.commands.length);
  const again = await new Verifier({ config: fast, store: new Store(data), resolver, dial }).run(addresses);
  assert.equal(again.pending, 0);
  assert.deepEqual(all.map(s => s.log.commands.length), before, "nothing is asked twice");

  // Output CSV keeps the input columns and adds the answer.
  const out = path.join(tmp(), "verified.csv");
  cli.writeOutput(out, ["email", "name"], inputRows, "email", new Store(data));
  const written = csv.parseObjects(fs.readFileSync(out, "utf8"));
  assert.deepEqual(written.headers, ["email", "name", ...cli.OUT_COLUMNS]);
  const row = e => written.rows.find(r => r.email === e);
  assert.equal(row("not-an-email").verify_status, "undeliverable"); assert.equal(row("not-an-email").verify_reason, "bad_syntax");
  assert.equal(row("ALICE@gmail.com").verify_status, "deliverable", "a duplicate gets the same answer");
  assert.equal(row("booking@workspace-band.com").shared_inbox, "yes"); assert.equal(row("x1@catchall.net").accept_all, "yes");
  assert.equal(cli.emailColumn(["Name", "E-mail"], []), "E-mail"); assert.equal(cli.emailColumn(["who", "addr"], [{ who: "x", addr: "a@b.co" }]), "addr");
  assert.equal(fs.statSync(out).mode & 0o077, 0, "results are readable by their owner only");

  // Caps: stops when the hourly cap is reached, carries on an hour later, still asks each address once.
  const capServer = await fakeServer(users(["u1", "u2", "u3"]));
  mx["capped.com"] = ["mx.capped.com"]; ports["mx.capped.com"] = capServer;
  const capList = ["u1", "u2", "u3", "u4"].map(u => normalize(`${u}@capped.com`));
  const capData = tmp();
  const capped = { ...fast, hourlyCaps: { other: 2 }, maxWaitInRunMs: 0 };
  const first = await new Verifier({ config: capped, store: new Store(capData), resolver, dial }).run(capList);
  assert.ok(first.pending > 0 && first.resumeAt > Date.now(), "the cap stops the run and says when to carry on");
  const later = () => Date.now() + 3601e3;
  const second = await new Verifier({ config: capped, store: new Store(capData, { now: later }), resolver, dial, now: later }).run(capList);
  const third = second.pending ? await new Verifier({ config: capped, store: new Store(capData, { now: () => later() + 3601e3 }), resolver, dial, now: () => later() + 3601e3 }).run(capList) : second;
  assert.equal(third.pending, 0);
  for (const [addr, n] of capServer.log.rcpt) if (!/^x[0-9a-f]{18}@/.test(addr)) assert.equal(n, 1, `${addr} asked once`);
  const capStore = new Store(capData);
  assert.deepEqual(capList.map(a => capStore.getAddress(a.key).status), ["deliverable", "deliverable", "deliverable", "undeliverable"]);

  // ---- the comparison table
  const bouncer = [
    { email: "a@g.com", status: "deliverable", provider: "google.com", acceptAll: "no" }, { email: "b@g.com", status: "deliverable", provider: "google.com", acceptAll: "no" },
    { email: "c@g.com", status: "undeliverable", provider: "google.com", acceptAll: "no" }, { email: "d@y.com", status: "deliverable", provider: "yahoo.com", acceptAll: "yes" },
    { email: "e@o.com", status: "risky", provider: "other", acceptAll: "yes" }, { email: "f@g.com", status: "undeliverable", provider: "google.com", acceptAll: "no" },
  ];
  const ours = [
    { email: "a@g.com", verify_status: "deliverable", provider: "Gmail", accept_all: "no" }, { email: "b@g.com", verify_status: "unknown", provider: "Gmail", accept_all: "unknown" },
    { email: "c@g.com", verify_status: "undeliverable", provider: "Gmail", accept_all: "no" }, { email: "d@y.com", verify_status: "risky", provider: "Yahoo", accept_all: "yes" },
    { email: "e@o.com", verify_status: "risky", provider: "other", accept_all: "yes" }, { email: "f@g.com", verify_status: "deliverable", provider: "Gmail", accept_all: "no" },
  ];
  const r = compareLib.compare(bouncer, ours);
  assert.deepEqual([r.both, r.agreed, r.decided, r.decidedAgreed, r.wouldBounce, r.wouldDrop], [6, 3, 5, 3, 1, 0]);
  const md = compareLib.markdown(r);
  assert.match(md, /\| deliverable \| Gmail \| 2 \| 1 \| 50\.0% \| 1 \| 0 \| 0 \| 1 \|/);
  assert.match(md, /would bounce\): \*\*1\*\*/);
  assert.doesNotMatch(md, /@/, "the table holds counts only, no addresses");
  const big = Array.from({ length: 1000 }, (_, i) => ({ email: `p${i}@d${i % 7}.com`, status: i < 880 ? "deliverable" : i < 940 ? "undeliverable" : i < 985 ? "risky" : "unknown" }));
  const s1 = compareLib.sample(big, 500, 7), s2 = compareLib.sample(big, 500, 7);
  assert.equal(s1.length, 500); assert.deepEqual(s1.map(x => x.email), s2.map(x => x.email), "same seed, same sample");
  assert.ok(s1.filter(x => x.status === "unknown").length === 15 && s1.filter(x => x.status === "risky").length >= 25, "rare statuses are in the sample");

  for (const s of [...all, capServer]) s.server.close();
  // The repo ignores lists, results and the verifier's settings.
  const ignore = fs.readFileSync(".gitignore", "utf8");
  for (const p of ["verifier.config.json", "verified*.csv", "verifier-data/", "sample-*.csv"]) assert.ok(ignore.includes(p), `.gitignore has ${p}`);
  console.log("Email verifier checks passed.");
})().catch(err => { console.error(err); process.exit(1); });
