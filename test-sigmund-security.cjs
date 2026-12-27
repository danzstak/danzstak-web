"use strict";
// Sigmund's morning security check and the save (queue row SIGMUND-SECURITY; CLAUDE.md daily routine steps 5 and 6;
// finder.md Part 8; sigmund-security.mjs, sigmund-security-aws.mjs). Owner 17 Dec 2026: "After system check in the morning
// Sigmund should run a security check and then save", "And check open ports and token visibility".
// Every line is green, amber or red; a check whose connector is off, or that couldn't be read, is amber, never green.
// Names are things (a role, a bucket, a setting's name, a port), never a key's value, an address or an IP.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"); // Windows checkouts use CRLF

// Key-shaped test values are put together here, so this file itself never holds one.
const FAKE = {
  aws: "AK" + "IA" + "Q".repeat(16),
  stripe: ["sk", "live", "Z".repeat(24)].join("_"),
  google: "AI" + "za" + "B".repeat(35),
  github: "gh" + "p_" + "C".repeat(36),
  anthropic: "sk-" + "ant-" + "D".repeat(30),
  pem: "-----BEGIN " + "RSA PRIVATE KEY-----"
};
const NOW = Date.parse("2026-12-18T15:20:00Z");
const HOUR = 3600000, DAY = 24 * HOUR;
const ago = ms => new Date(NOW - ms).toISOString();

// A healthy account: everything the check reads, as the morning of 18 Dec would answer.
function healthy() {
  const io = {
    aws: {
      users: async () => [{ name: "danzstak-claude", created: ago(60 * DAY) }],
      accessKeys: async () => [{ created: ago(30 * DAY) }],
      roles: async () => [{ name: "DANZSTAK-Auth-API-role-zjknf4ur", created: ago(90 * DAY) }, { name: "AWSServiceRoleForBackup", created: ago(2 * HOUR), serviceLinked: true }],
      trailEvents: async () => [{ name: "CreateRole", roleName: "DANZSTAK-Sigmund-Audit" }],
      consoleSignIns: async () => [{ at: ago(3 * HOUR), root: false, ip: "203.0.113.10" }],
      trails: async () => [{ name: "danzstak-audit", logging: true }],
      accountPublicAccess: async () => ({ BlockPublicAcls: true, IgnorePublicAcls: true, BlockPublicPolicy: true, RestrictPublicBuckets: true }),
      buckets: async () => ["danzstak-sigmund-private", "danzstak-media"],
      bucketIsPublic: async () => false,
      secrets: async () => [{ name: "danzstak/ai/anthropic-key", created: ago(40 * DAY), changed: ago(40 * DAY) }],
      refusals: async () => ({ today: 30, week: 210 }),
      ownerGroup: async () => ["owner-username"],
      ownerIds: async () => ["owner-username", "owner-sub"],
      lockdown: async () => 0, adminLog: async () => [{ action: "give_credits", by: "owner-sub", accountId: "a" }, { action: "redeem_code", by: "member-1", accountId: "member-1" }, { action: "founding_gift", by: "signup", accountId: "member-2" }],
      sesIdentities: async region => (region === "us-east-1" ? [{ region, name: "danzstak.com", type: "DOMAIN", dkim: "SUCCESS" }, { region, name: "someone" + "@" + "example.org", type: "EMAIL_ADDRESS", dkim: "" }] : []),
      securityGroups: async region => [{ region, name: "default", rules: [{ world: false, ports: "all" }] }],
      functions: async region => (region === "us-west-1" ? [{ name: "DANZSTAK-Auth-API", settings: { SESSIONS_TABLE: "DANZSTAK-Sessions", STRIPE_SECRET_NAME: "danzstak/stripe/secret-key" } }] : []),
      logKeyMatches: async () => [{ group: "/aws/lambda/DANZSTAK-Auth-API", count: 0 }],
      backupJobs: async () => [{ state: "COMPLETED" }, { state: "COMPLETED" }],
      copyJobs: async () => [{ state: "COMPLETED" }]
    },
    dns: {
      mx: async () => [{ exchange: "mx.zoho.com", priority: 10 }, { exchange: "mx2.zoho.com", priority: 20 }, { exchange: "mx3.zoho.com", priority: 50 }],
      txt: async host => ({ "danzstak.com": [["v=spf1 include:zoho.com include:amazonses.com ~all"], ["zoho-verification=zb1.zmverify.zoho.com"]], "_dmarc.danzstak.com": [["v=DMARC1; p=quarantine"]], "zmail._domainkey.danzstak.com": [["v=DKIM1; k=rsa; p=MIGf"]] }[host] || [])
    },
    stripe: { mode: async () => "test", webhooks: async () => [{ url: "https://api.danzstak.com/stripe/webhook", status: "enabled", events: ["checkout.session.completed"] }] },
    net: {
      tcpOpen: async (host, port) => port === 443,
      fetchText: async url => (url === "https://danzstak.com/" ? '<script src="assets/app.js?v=1" defer></script><script src="https://cdn.example.net/x.js"></script>' : "console.log('hi')"),
      servedCookies: async () => ["__Host-danzstak_oauth=x; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=900"]
    },
    github: {
      settings: async () => ({ secretScanning: "enabled", pushProtection: "enabled" }),
      secretAlerts: async () => 0,
      collaborators: async () => ["owner-login"],
      deployKeys: async () => [],
      committers: async () => ["owner-login"]
    }
  };
  return io;
}
const allOn = () => true;
const find = (report, check) => report.lines.find(item => item.check === check);

(async () => {
  const Sec = await import("./infrastructure/auth-api/sigmund-security.mjs");
  const Aws = await import("./infrastructure/auth-api/sigmund-security-aws.mjs");
  const C = await import("./infrastructure/auth-api/sigmund-connectors.mjs");

  // --- The kinds of key it looks for, by shape. A match keeps the kind's name, never the value.
  assert.deepEqual(Sec.keyKinds(FAKE.aws), ["AWS access key"]);
  assert.deepEqual(Sec.keyKinds(`x ${FAKE.stripe} y`), ["Stripe secret key"]);
  assert.deepEqual(Sec.keyKinds(FAKE.google), ["Google API key"]);
  assert.deepEqual(Sec.keyKinds(FAKE.github), ["GitHub token"]);
  assert.deepEqual(Sec.keyKinds(FAKE.anthropic), ["Anthropic key"]);
  assert.deepEqual(Sec.keyKinds(FAKE.pem), ["Private key"]);
  for (const plain of ["danzstak/stripe/secret-key", "DANZSTAK-Sessions", "us-east-1_qA4B46ilc", "pk_test_publishable", ""]) assert.deepEqual(Sec.keyKinds(plain), [], plain);
  assert.equal(Sec.sfDate(Date.parse("2026-12-18T07:00:00Z")), "2026-12-17", "the report is named by San Francisco's date");
  assert.equal(Sec.isSecurityEvent({ source: "danzstak.security-check" }), true);
  assert.equal(Sec.isSecurityEvent({ source: "danzstak.security-check", requestContext: {} }), false, "never from a web request");
  assert.equal(Sec.placeOf("203.0.113.10"), "203.0", "a place is the network's first two parts, never the address");

  // --- First morning: what should stay the same is learned (amber), everything else is green. Nothing red.
  const first = await Sec.runSecurityCheck({ io: healthy(), on: allOn, clock: () => NOW });
  assert.equal(first.red, 0, JSON.stringify(first.lines.filter(item => item.state === "red")));
  for (const check of ["mx", "spf", "dmarc", "dkim", "owner-group", "ses-domains", "ses-addresses", "webhooks", "collaborators", "deploy-keys", "committers", "sign-in-places"]) assert.equal(find(first, check).note, "LEARNED", check);
  assert.equal(first.date, "2026-12-18");
  assert.ok(!JSON.stringify(first.baseline).includes("owner-username") && !JSON.stringify(first.baseline).includes("203.0"), "the baseline keeps hashes, never the names or places");
  // The second morning with nothing changed: all green.
  const second = await Sec.runSecurityCheck({ io: healthy(), on: allOn, baseline: first.baseline, clock: () => NOW + DAY });
  assert.equal(second.red + second.amber, 0, JSON.stringify(second.lines.filter(item => item.state !== "green")));
  assert.ok(second.green >= 30);

  // --- Each thing that should be red is red, by name, never by value.
  const askWith = async (change, check) => {
    const io = healthy(); change(io); const item = find(await Sec.runSecurityCheck({ io, on: allOn, baseline: first.baseline, clock: () => NOW + DAY }), check);
    assert.equal(item.state, "amber", check); assert.equal(item.note, "ASK"); assert.equal(item.ids.length, item.count); return item;
  };
  const redWith = async (change, check, baseline = first.baseline) => {
    const io = healthy(); change(io);
    const report = await Sec.runSecurityCheck({ io, on: allOn, baseline, clock: () => NOW + DAY });
    const item = find(report, check);
    assert.equal(item?.state, "red", `${check}: ${JSON.stringify(item)}`);
    assert.equal(report.lines[0].state, "red", "anything red goes at the top");
    return item;
  };
  assert.deepEqual((await redWith(io => { io.aws.users = async () => [{ name: "intruder", created: ago(2 * HOUR - DAY) }]; }, "iam-users")).names, ["intruder"]);
  await redWith(io => { io.aws.accessKeys = async () => [{ created: ago(HOUR - DAY) }]; }, "access-keys");
  assert.deepEqual((await redWith(io => { io.aws.roles = async () => [{ name: "cryptominer", created: ago(HOUR - DAY) }]; }, "iam-roles")).names, ["cryptominer"]);
  {
    const io = healthy(); io.aws.roles = async () => [{ name: "DANZSTAK-New-Thing", created: ago(HOUR - DAY) }];
    assert.equal(find(await Sec.runSecurityCheck({ io, on: allOn, baseline: first.baseline, clock: () => NOW + DAY }), "iam-roles").state, "amber", "a new role of DanzStak's own is amber");
  }
  assert.deepEqual((await redWith(io => { io.aws.trailEvents = async () => [{ name: "AttachRolePolicy", roleName: "DanzStak-GitHub-Deploy" }]; }, "role-policies")).names, ["DanzStak-GitHub-Deploy"]);
  // Owner 20 Dec ("Need to fix the red"): a watched role changed by the GitHub deploy role is an approved deploy, green;
  // the same change by anyone else stays red.
  {
    const io = healthy(); io.aws.trailEvents = async () => [{ name: "AttachRolePolicy", roleName: "DANZSTAK-Auth-API-role-x", by: "DanzStak-GitHub-Deploy" }, { name: "DeleteRolePolicy", roleName: "DANZSTAK-Auth-API-role-x", by: "DanzStak-GitHub-Deploy" }];
    const item = find(await Sec.runSecurityCheck({ io, on: allOn, baseline: first.baseline, clock: () => NOW + DAY }), "role-policies");
    assert.equal(item.state, "green", JSON.stringify(item)); assert.equal(item.note, "DEPLOYS"); assert.equal(item.count, 2);
  }
  assert.deepEqual((await redWith(io => { io.aws.trailEvents = async () => [{ name: "AttachRolePolicy", roleName: "DANZSTAK-Auth-API-role-x", by: "Root" }, { name: "PutRolePolicy", roleName: "DANZSTAK-Auth-API-role-x", by: "DanzStak-GitHub-Deploy" }]; }, "role-policies")).count, 1);
  await askWith(io => { io.aws.consoleSignIns = async () => [{ at: ago(HOUR - DAY), root: true, ip: "203.0.113.10" }]; }, "root-sign-in");
  const place = await askWith(io => { io.aws.consoleSignIns = async () => [{ at: ago(HOUR - DAY), root: false, ip: "198.51.100.7" }]; }, "sign-in-places");
  assert.ok(!JSON.stringify(place).includes("198.51"), "a new place is counted, never shown");
  await redWith(io => { io.aws.trails = async () => [{ name: "danzstak-audit", logging: false }]; }, "cloudtrail");
  await redWith(io => { io.aws.trails = async () => []; }, "cloudtrail");
  await redWith(io => { io.aws.accountPublicAccess = async () => ({ BlockPublicAcls: true, IgnorePublicAcls: true, BlockPublicPolicy: true, RestrictPublicBuckets: false }); }, "block-public-access");
  assert.deepEqual((await redWith(io => { io.aws.bucketIsPublic = async name => name === "danzstak-media"; }, "public-buckets")).names, ["danzstak-media"]);
  assert.deepEqual((await askWith(io => { io.aws.secrets = async () => [{ name: "danzstak/github/sigmund-watch", created: ago(HOUR - DAY), changed: ago(HOUR - DAY) }]; }, "secrets")).names, ["danzstak/github/sigmund-watch"]);
  await redWith(io => { io.aws.refusals = async () => ({ today: 400, week: 210 }); }, "refusals");
  {
    const io = healthy(); io.aws.refusals = async () => ({ today: 55, week: 140 });
    assert.equal(find(await Sec.runSecurityCheck({ io, on: allOn, baseline: first.baseline, clock: () => NOW + DAY }), "refusals").state, "amber", "over twice the usual day is amber");
  }
  const group = await redWith(io => { io.aws.ownerGroup = async () => ["owner-username", "someone-else"]; }, "owner-group");
  assert.equal(group.names, undefined, "who is in the owner group is never shown");
  assert.deepEqual((await redWith(io => { io.aws.adminLog = async () => [{ action: "give_credits", by: "stranger", accountId: "x" }]; }, "admin-log")).names, ["give_credits"]);
  await redWith(io => { io.dns.mx = async () => [{ exchange: "mail.evil.example" }]; }, "mx");
  await redWith(io => { const txt = io.dns.txt; io.dns.txt = async host => (host === "danzstak.com" ? [["v=spf1 include:other.example ~all"]] : txt(host)); }, "spf");
  await redWith(io => { const txt = io.dns.txt; io.dns.txt = async host => (host === "_dmarc.danzstak.com" ? [] : txt(host)); }, "dmarc");
  assert.deepEqual((await redWith(io => { const list = io.aws.sesIdentities; io.aws.sesIdentities = async region => [...await list(region), ...(region === "us-west-1" ? [{ region, name: "lookalike.example", type: "DOMAIN", dkim: "SUCCESS" }] : [])]; }, "ses-domains")).names, ["us-west-1 lookalike.example"]);
  const address = await redWith(io => { const list = io.aws.sesIdentities; io.aws.sesIdentities = async region => [...await list(region), { region, name: "new" + "@" + "example.org", type: "EMAIL_ADDRESS" }]; }, "ses-addresses");
  assert.equal(address.names, undefined, "a single address is counted, never shown");
  assert.deepEqual((await redWith(io => { io.aws.sesIdentities = async region => [{ region, name: "danzstak.com", type: "DOMAIN", dkim: "FAILED" }]; }, "ses-dkim", {})).names, ["danzstak.com FAILED"], "a failed DKIM is red, with its status");
  for (const status of ["PENDING", "TEMPORARY_FAILURE"]) {
    const io = healthy(); io.aws.sesIdentities = async region => (region === "us-east-1" ? [{ region, name: "danzstak.com", type: "DOMAIN", dkim: "SUCCESS" }, { region, name: "inbox.danzstak.com", type: "DOMAIN", dkim: status }] : []);
    const dkimLine = find(await Sec.runSecurityCheck({ io, on: allOn, baseline: first.baseline, clock: () => NOW + DAY }), "ses-dkim");
    assert.equal(dkimLine.state, "amber", `${status} is SES still checking: amber, not red`);
    assert.deepEqual(dkimLine.names, [`inbox.danzstak.com ${status}`], "the status is named so the owner sees what SES said");
  }
  assert.equal((await redWith(io => { io.stripe.mode = async () => "live"; }, "mode")).note, "LIVE_EARLY", "live before Mon 21 Dec 10:00 a.m. San Francisco time is red");
  {
    const io = healthy(); io.stripe.mode = async () => "live";
    assert.equal(find(await Sec.runSecurityCheck({ io, on: allOn, baseline: first.baseline, clock: () => Date.parse("2026-12-22T15:20:00Z") }), "mode").state, "green", "live after the switch is the plan");
    io.stripe.mode = async () => "test";
    assert.equal(find(await Sec.runSecurityCheck({ io, on: allOn, baseline: first.baseline, clock: () => Date.parse("2026-12-22T15:20:00Z") }), "mode").note, "TEST_KEY");
    assert.equal(find(await Sec.runSecurityCheck({ io, on: allOn, baseline: first.baseline, clock: () => Date.parse("2026-12-22T15:20:00Z") }), "webhooks").note, "TEST_KEY", "a test key sees none of the real payments: never green");
  }
  await redWith(io => { io.stripe.webhooks = async () => [{ url: "https://elsewhere.example/hook", status: "enabled", events: ["*"] }]; }, "webhooks");
  assert.deepEqual((await redWith(io => { io.aws.securityGroups = async region => [{ region, name: "open-db", rules: [{ world: true, ports: "5432-5432" }] }]; }, "security-groups")).names, ["us-east-1 open-db 5432-5432", "us-west-1 open-db 5432-5432"]);
  assert.deepEqual((await redWith(io => { io.net.tcpOpen = async (host, port) => port === 443 || (host === "api.danzstak.com" && port === 22); }, "own-hosts")).names, ["api.danzstak.com:22"]);
  // Token visibility: a Lambda setting shaped like a key is reported by the function and the setting's name, never the value.
  const setting = await redWith(io => { io.aws.functions = async region => (region === "us-west-1" ? [{ name: "DANZSTAK-Example-Fn", settings: { EXAMPLE_MAPS_KEY: FAKE.google, STRIPE_SECRET_NAME: "danzstak/stripe/secret-key" } }] : []); }, "lambda-settings");
  assert.deepEqual(setting.names, ["DANZSTAK-Example-Fn: EXAMPLE_MAPS_KEY (Google API key)"]);
  assert.ok(!JSON.stringify(setting).includes(FAKE.google));
  assert.deepEqual((await redWith(io => { io.aws.logKeyMatches = async () => [{ group: "/aws/lambda/DANZSTAK-Posts-API", count: 3 }]; }, "logs")).names, ["/aws/lambda/DANZSTAK-Posts-API"]);
  const served = await redWith(io => { io.net.fetchText = async url => (url === "https://danzstak.com/" ? '<script src="assets/app.js?v=1"></script>' : `const k="${FAKE.stripe}"`); }, "served");
  assert.ok(served.names.includes("/assets/app.js (Stripe secret key)") && !JSON.stringify(served).includes(FAKE.stripe));
  assert.deepEqual((await redWith(io => { io.net.servedCookies = async () => ["tracker=1; Path=/"]; }, "cookies")).names, ["tracker"]);
  await redWith(io => { io.github.secretAlerts = async () => 2; }, "repo-alerts");
  await redWith(io => { io.github.settings = async () => ({ secretScanning: "enabled", pushProtection: "disabled" }); }, "secret-scanning");
  assert.deepEqual((await redWith(io => { io.github.collaborators = async () => ["owner-login", "stranger"]; }, "collaborators")).names, ["stranger"]);
  await redWith(io => { io.github.deployKeys = async () => ["123 laptop"]; }, "deploy-keys");
  assert.deepEqual((await askWith(io => { io.github.committers = async () => ["owner-login", "unknown-pusher"]; }, "committers")).names, ["unknown-pusher"]);
  assert.equal((await redWith(io => { io.aws.backupJobs = async () => [{ state: "COMPLETED" }, { state: "FAILED" }]; }, "backup")).note, "FAILED");
  assert.equal((await redWith(io => { io.aws.backupJobs = async () => []; }, "backup")).note, "NONE", "a backup that didn't run is red (daily routine step 6)");
  await redWith(io => { io.aws.copyJobs = async () => []; }, "copy");

  // --- Owner 27 Dec: "no keys or tokens the security checks are coming back good". A check that saw nothing is never green.
  for (const [change, check, note] of [[io => { io.net.servedCookies = async () => []; }, "cookies", "NONE_SET"], [io => { io.net.tcpOpen = async () => false; }, "own-hosts", "UNREAD"], [io => { io.aws.refusals = async () => ({ today: 0, week: 0 }); }, "refusals", "UNREAD"], [io => { const get = io.net.fetchText; io.net.fetchText = async url => (/service-worker/.test(url) ? "" : get(url)); }, "served", "UNREAD"]]) {
    const io = healthy(); change(io); const item = find(await Sec.runSecurityCheck({ io, on: allOn, baseline: first.baseline, clock: () => NOW + DAY }), check);
    assert.equal(item.state, "amber", check); assert.equal(item.note, note);
  }
  // "Was this you?" waits, morning after morning, until the owner answers; Yes clears that one thing only, No stays red.
  {
    const io = healthy(); io.github.committers = async () => ["owner-login", "helper"];
    const run = (baseline, answers, day, parts = healthy()) => Sec.runSecurityCheck({ io: parts, on: allOn, baseline, answers, clock: () => NOW + day * DAY });
    const one = await run(first.baseline, {}, 1, io), asked = find(one, "committers"), two = await run(one.baseline, {}, 2), id = asked.ids[0];
    assert.equal(find(two, "committers").note, "ASK", "still waiting the next morning, though nothing new came"); assert.deepEqual(find(two, "committers").ids, asked.ids);
    const no = await run(two.baseline, { [id]: { yes: false } }, 3); assert.equal(find(no, "committers").state, "red"); assert.equal(find(no, "committers").note, "NOT_YOU");
    const yes = await run(no.baseline, { [id]: { yes: true } }, 4, io); assert.equal(find(yes, "committers").state, "green", "the owner's yes clears it");
    assert.equal(find(await run(yes.baseline, {}, 5, io), "committers").state, "green", "and it isn't asked again");
    io.github.committers = async () => ["helper", "stranger"]; assert.deepEqual(find(await run(yes.baseline, {}, 5, io), "committers").names, ["stranger"], "a yes covers that name alone");
    const T = await import("./infrastructure/auth-api/sigmund-tasks.mjs"), last = JSON.stringify({ date: one.date, at: one.at, red: one.red, amber: one.amber, green: one.green, lines: one.lines });
    const shown = T.securitySummary(last, { [id]: { yes: true } }), row = shown.lines.find(item => item.check === "committers");
    assert.equal(row.state, "green"); assert.equal(shown.amber, one.amber - 1); assert.equal(shown.green, one.green + 1);
    assert.equal(T.securitySummary(last, { [id]: { yes: false } }).red, one.red + 1);
    assert.ok(!JSON.stringify(Sec.reportFile({ security: one })).includes(id), "the marks never go in the saved report");
    assert.doesNotMatch(read("infrastructure/auth-api/sigmund.mjs"), /security_answer|securityAnswers/, "never from a chat");
  }
  // The extension's zip: a key in any file stops the build, named by file and kind.
  {
    const { noKeys } = require("./scripts/build-sigmund-extension.cjs");
    assert.throws(() => noKeys({ "popup.js": Buffer.from(`const k = "${FAKE.google}"`) }), error => /popup\.js \(Google API key\)/.test(error.message) && !error.message.includes(FAKE.google));
    assert.doesNotThrow(() => noKeys({ "popup.js": Buffer.from("const k = 1") }));
  }

  // --- Connectors: off is amber and never read; on with no key or no role is amber; a throw is amber UNREAD.
  {
    const io = healthy(), touched = [];
    for (const part of ["aws", "github", "stripe"]) for (const name of Object.keys(io[part])) { const real = io[part][name]; io[part][name] = async (...args) => { touched.push(`${part}.${name}`); return real(...args); }; }
    const report = await Sec.runSecurityCheck({ io, on: name => !["aws-audit", "backups", "github-watch", "stripe-read"].includes(name), clock: () => NOW });
    assert.deepEqual(touched, [], "a switched-off connector is never called");
    assert.equal(report.red, 0);
    for (const item of report.lines.filter(line => ["aws", "app", "github", "stripe", "backup"].includes(line.area) || line.check === "ses" || line.check === "security-groups" || line.check === "lambda-settings" || line.check === "logs")) assert.equal(item.note, "CONNECTOR_OFF", item.check);
    assert.ok(find(report, "mx") && find(report, "own-hosts").state === "green", "dns and DanzStak's own hosts still run");
  }
  {
    const io = healthy(); io.github = null; io.stripe = null; io.aws = null;
    const report = await Sec.runSecurityCheck({ io, on: allOn, clock: () => NOW });
    assert.equal(find(report, "github").note, "NO_KEY");
    assert.equal(find(report, "stripe").note, "NO_KEY");
    assert.equal(find(report, "iam").note, "NO_ROLE");
    assert.equal(report.red, 0);
  }
  {
    const io = healthy(); io.aws.trails = async () => { throw Object.assign(new Error("denied"), { name: "AccessDenied" }); };
    const logged = [];
    const report = await Sec.runSecurityCheck({ io, on: allOn, baseline: first.baseline, clock: () => NOW + DAY, log: (message, name) => logged.push(name) });
    assert.equal(find(report, "cloudtrail").note, "UNREAD", "a check that couldn't read is amber, never green");
    assert.equal(find(report, "secrets").state, "green", "and the others still run");
    assert.ok(logged.every(entry => !/denied/.test(entry)), "only the error's name is logged");
  }

  // --- The report: states and names, never a value, an address or an IP.
  {
    const io = healthy(); io.aws.functions = async () => [{ name: "F", settings: { K: FAKE.aws } }];
    const security = await Sec.runSecurityCheck({ io, on: allOn, clock: () => NOW });
    const file = Sec.reportFile({ security, system: { date: "2026-12-18", email: "green" } });
    assert.ok(Sec.reportIsClean(file));
    assert.ok(!JSON.stringify(file).includes(FAKE.aws));
    assert.equal(Sec.reportIsClean({ x: "someone" + "@" + "example.org" }), false);
    assert.equal(Sec.reportIsClean({ x: "203.0.113.10" }), false);
    assert.equal(Sec.reportIsClean({ x: FAKE.github }), false);
  }

  // --- The run and the save (sigmund-security-aws.mjs createSecurityRun).
  const runWith = async ({ switches = {}, days = [], putFails = false } = {}) => {
    const io = healthy(), put = [], saved = [];
    io.aws.putReport = async (key, body) => { if (putFails) throw new Error("denied"); put.push({ key, body }); };
    const parts = {
      connectors: async () => switches,
      settings: async () => ({ days, baseline: {}, system: null }),
      io: async () => io,
      save: async value => { saved.push(value); }
    };
    const logs = []; const original = console.log; console.log = (...args) => logs.push(args);
    try { return { result: await Aws.createSecurityRun({ build: async () => parts, clock: () => NOW })(), put, saved, logs }; }
    finally { console.log = original; }
  };
  const on = Object.fromEntries(["aws-audit", "backups", "github-watch", "stripe-read"].map(name => [name, { on: true, at: ago(DAY) }]));
  {
    const { result, put, saved, logs } = await runWith({ switches: on, days: Array.from({ length: 20 }, (_, index) => ({ date: `2026-11-${String(index + 1).padStart(2, "0")}`, red: 0 })) });
    assert.equal(result.ok, true);
    assert.equal(result.saved, true);
    assert.deepEqual(put.map(item => item.key), ["reports/2026-12-18.json"], "the save: reports/<San Francisco date>.json");
    assert.ok(put[0].body.security.lines.length >= 30);
    assert.equal(saved[0].days.length, Aws.DAYS_KEPT, "two weeks of days on Admin");
    assert.equal(saved[0].days[0].date, "2026-12-18");
    assert.equal(logs.length, 1);
    assert.deepEqual(Object.keys(logs[0][1]).sort(), ["amber", "green", "red", "saved"], "the run log is counts only");
  }
  {
    const { result, put } = await runWith({ switches: { ...on, backups: { on: false, at: ago(DAY) } } });
    assert.equal(result.saved, false);
    assert.deepEqual(put, [], "no save while backups is off");
  }
  assert.equal((await runWith({ switches: on, putFails: true })).result.saved, false, "a failed save says so");
  {
    const parts = { connectors: async () => { throw new Error("throttled"); } };
    const warned = []; const original = console.warn; console.warn = (...args) => warned.push(args);
    try { assert.deepEqual(await Aws.createSecurityRun({ build: async () => parts })(), { ok: false, stopped: "CONNECTORS_UNREAD" }, "switches unread: nothing runs"); }
    finally { console.warn = original; }
  }

  // --- The finder function takes the rule's event; a web request never runs it.
  {
    const L = await import("./infrastructure/auth-api/sigmund-finder-lambda.mjs");
    const calls = [];
    const handler = L.createFinderHandler({ security: async event => { calls.push(event.source); return { ok: true, red: 0 }; }, build: async () => { throw new Error("the finder's own run must not start"); } });
    assert.deepEqual(await handler({ source: "danzstak.security-check" }), { ok: true, red: 0 });
    assert.deepEqual(calls, ["danzstak.security-check"]);
    assert.deepEqual(await handler({ source: "danzstak.security-check", requestContext: { http: {} } }), { ok: false, reason: "not_a_schedule" });
  }

  // --- Own hosts only, his user agent, and the GitHub and Stripe readers only read.
  {
    const hosts = Aws.ownHosts({ tcp: async () => true });
    assert.equal(await hosts.tcpOpen("example.com", 22), false, "never anyone else's host");
    assert.equal(await hosts.tcpOpen("api.danzstak.com", 22), true);
    const seen = [];
    const fetchImpl = async (url, options) => { seen.push({ url, method: options.method || "GET", agent: options.headers["user-agent"] }); return { ok: true, url, status: 200, headers: { get: () => "", getSetCookie: () => [] }, json: async () => (url.includes("/repos/danzstak/danzstak-web?") || url.endsWith("/repos/danzstak/danzstak-web") ? { security_and_analysis: {} } : []), text: async () => "" }; };
    const github = Aws.githubWatch({ token: "t", fetchImpl, clock: () => NOW });
    await github.settings(); await github.secretAlerts(); await github.collaborators(); await github.deployKeys(); await github.committers();
    const stripe = Aws.stripeRead({ key: "rk_test_x", fetchImpl: async (url, options) => { seen.push({ url, method: options.method || "GET", agent: options.headers["user-agent"] }); return { ok: true, json: async () => ({ data: [] }) }; } });
    assert.equal(await stripe.mode(), "test");
    await stripe.webhooks();
    assert.ok(seen.every(call => call.method === "GET" && call.agent === "DanzStakSigmund/1.0 (+https://danzstak.com)"), "GETs only, with his user agent");
    assert.ok(seen.every(call => /^https:\/\/api\.(github|stripe)\.com\//.test(call.url)));
    assert.ok(seen.filter(call => call.url.includes("github")).every(call => call.url.includes("/repos/danzstak/danzstak-web")), "only DanzStak's own repository");
    assert.equal(Aws.githubWatch({ token: "" }), null, "no key: no reader");
    assert.equal(Aws.stripeRead({ key: "" }), null);
  }

  // --- The code: the audit side never asks for a secret's value, and the sign-in cookie's flags stay.
  {
    const aws = read("infrastructure/auth-api/sigmund-security-aws.mjs");
    const auditPart = aws.slice(aws.indexOf("export async function auditAws"), aws.indexOf("// --- GitHub and Stripe"));
    assert.ok(!/GetSecretValue/.test(auditPart), "the audit role's reads never include a secret's value");
    const commands = [...auditPart.matchAll(/\.(\w+Command)\(/g)].map(match => match[1]);
    const writes = commands.filter(name => !/^(List|Get|Describe|Lookup|Query|StartQuery|AssumeRole)/.test(name));
    assert.deepEqual([...new Set(writes)], ["PutObjectCommand"], "its one write is the day's report");
    assert.match(auditPart, /putReport: \(key, body\) => s3Client\.send\(new s3\.PutObjectCommand\(\{ Bucket: env\.BRAIN_BUCKET \|\| "danzstak-sigmund-private", Key: key/);
    assert.match(aws, /createSecurityRun[\s\S]*`\$\{REPORTS_PREFIX\}\$\{security\.date\}\.json`/);
    assert.equal(Aws.REPORTS_PREFIX, "reports/");
    assert.ok(!/console\.(log|warn|info|error)\([^)]*(names|lines|settings|token|key)\b/.test(aws.replace(/console\.log\("Sigmund security check", \{ red: summary\.red, amber: summary\.amber, green: summary\.green, saved \}\);/, "")), "nothing but counts and error names is logged");
    const index = read("infrastructure/auth-api/index.mjs");
    assert.match(index, /"; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=" \+/, "the sign-in cookie stays Secure, HttpOnly and SameSite (daily routine step 5)");
  }

  // --- The connectors: the five, their starts, and Admin's words.
  const starts = Object.fromEntries(C.connectorStates(null).map(state => [state.name, state.on]));
  assert.deepEqual(["aws-audit", "backups", "github-watch", "dns", "stripe-read"].map(name => starts[name]), [false, false, false, true, false], "dns is public and starts on; the rest wait for the owner's tap");

  // --- Admin → Sigmund → Security check: owner only (the status is), lines shaped right, and every word in it, fr and es.
  {
    const T = await import("./infrastructure/auth-api/sigmund-tasks.mjs");
    const summary = T.securitySummary(JSON.stringify({ date: "2026-12-18", at: "2026-12-18T15:21:00Z", red: 1, amber: 2, green: 30, saved: true, lines: [
      { area: "tokens", check: "lambda-settings", state: "red", count: 1, names: ["DANZSTAK-Example-Fn: EXAMPLE_TOKEN (GitHub token)"] },
      { area: "mail", check: "ses-addresses", state: "red", names: ["someone" + "@" + "example.org"] },
      { area: "x", check: "<script>", state: "red" },
      { area: "aws", check: "iam", state: "purple" }
    ] }));
    assert.equal(summary.lines.length, 2, "a line not shaped like one never reaches Admin");
    assert.deepEqual(summary.lines[1].names, [], "a name with an @ never reaches Admin");
    assert.equal(T.securitySummary("{}"), null);
    assert.equal(T.securitySummary("not json"), null);
    const tasks = read("infrastructure/auth-api/sigmund-tasks.mjs");
    assert.match(tasks, /security: securitySummary\(settings\?\.securityLast\?\.S, securityAnswers\(settings\?\.securityAnswers\?\.S\)\),/);
    const html = read("ops.html"), page = read("assets/ops-sigmund.js");
    assert.match(html, /<div id="opsSigSecurity" class="ops-codes__make ops-sig__mentions ops-watch-security" hidden>/, "hidden until there is a report");
    // First on the Watch tab (owner 27 Dec 2026), not folded into Logs: above the Watch body, shown only with Watch, filled when Admin opens.
    assert.ok(html.indexOf('id="opsSigSecurity"') < html.indexOf('<div id="opsBody">') && html.indexOf('id="opsSigSecurity"') > html.indexOf('id="opsWatchTop"'), "the security check sits first on Watch");
    assert.doesNotMatch(html.slice(html.indexOf('<section id="opsSigmund"'), html.indexOf('<section id="opsLog"')), /id="opsSigSecurity"/, "not inside the Logs folder");
    const ops = read("assets/ops.js");
    assert.match(ops, /byId\("opsWatchTop"\)\.hidden = !watch;/);
    assert.match(ops, /window\.danzstakOpsSigmund\?\.watch\?\.\(\);/);
    assert.match(page, /async function watch\(\) \{[\s\S]*?drawSecurity\(status\.security\)/);
    assert.doesNotMatch(page, /\["opsSigSecurity", "Security check"\]/, "no longer counted in the Logs folder");
    for (const id of ["opsSigSecurityTitle", "opsSigSecurityLine", "opsSigSecurityList"]) assert.match(html, new RegExp(`id="${id}"`));
    const count = text => page.split(JSON.stringify(text)).length - 1;
    const checks = Function(`return ${page.match(/const SECURITY_CHECKS = (\{.*?\});/)[1]}`)();
    const notes = Function(`return ${page.match(/const SECURITY_NOTES = (\{.*?\});/)[1]}`)();
    for (const text of [...Object.values(checks), ...Object.values(notes), "Security check", "{day}: {red} red, {amber} to look at, {green} fine.", "Saved to his private store.", "Not saved: the save is switched off or didn't go through.", "Red", "To look at", "{count} found"]) assert.ok(count(text) >= 4, `"${text}" in English, Italian, French and Spanish`);
    // Every check the rules can write has its words.
    const rules = read("infrastructure/auth-api/sigmund-security.mjs");
    const written = new Set([...rules.matchAll(/(?:line|compare|compareList|newNames|unread|off)\("[a-z]+", "([a-z-]+)"/g)].map(match => match[1]).concat([...rules.matchAll(/await add\("[a-z]+", "([a-z-]+)"/g)].map(match => match[1])));
    for (const check of written) assert.ok(checks[check], `words for ${check}`);
    const writtenNotes = new Set([...rules.matchAll(/note: "([A-Z_]+)"/g)].map(match => match[1]).concat(["NO_KEY", "NO_ROLE", "NAMES_HELD", "LIVE", "TEST"]));
    for (const note of writtenNotes) assert.ok(notes[note], `words for ${note}`);
    assert.ok(!/innerHTML|insertAdjacentHTML/.test(page));
  }

  console.log("Sigmund's security check: read only, red/amber/green by name never by value, off and unread are amber, saved to reports/, Admin words in it/fr/es.");
})().catch(error => { console.error(error); process.exit(1); });
