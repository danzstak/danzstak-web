// Sigmund's morning security check and the save (queue row SIGMUND-SECURITY; CLAUDE.md daily routine steps 5 and 6;
// finder.md Part 8). Owner 17 Dec 2026: "After system check in the morning Sigmund should run a security check and then
// save", "And check open ports and token visibility", "Sigmund is gonna need those connecters".
//
// Read only. Every line is green, amber or red with counts and the names of things (a role, a bucket, a function and
// its setting's name, a port), never a secret's value, a member's data, an address or an IP. A check whose connector
// is off, or that couldn't be read, is amber and says so: it never passes as green.
//   - aws-audit: IAM, CloudTrail, S3 Block Public Access, Secrets Manager (names and dates only), the owner group,
//     the admin log, the API's 401/403 counts, SES identities, security groups, Lambda settings and logs. Through the
//     role DANZSTAK-Sigmund-Audit (never GetSecretValue).
//   - backups: last night's backup and copy jobs, and the save to reports/<date>.json.
//   - github-watch: the repo's secret-scanning alerts and switches, collaborators, deploy keys.
//   - dns: MX, SPF, DKIM and DMARC from public DNS.
//   - stripe-read: test or live mode, and the webhook endpoints.
// Open ports and the served pages read only DanzStak's own hosts, never anyone else's.
// Things that should stay the same (the MX, the mail records, the SES identities, the owner group, the Stripe webhooks,
// the collaborators and deploy keys, the places the console is signed in from) are kept as hashes in a baseline. The
// first run learns them (amber, "learned"); after that a change is red on the day it is seen, and the new value becomes
// the baseline, so the next day is green unless it changes again (Claude's choice: the owner answers the red day).
import { createHash } from "node:crypto";

export const SECURITY_SOURCE = "danzstak.security-check";
export const isSecurityEvent = event => Boolean(event) && !event.requestContext && event.source === SECURITY_SOURCE;
export const WINDOW_MS = 26 * 3600000;
export const OWN_HOSTS = Object.freeze(["danzstak.com", "www.danzstak.com", "api.danzstak.com", "reply.danzstak.com", "dk7kawr758jtd.cloudfront.net"]);
export const WEB_PORTS = Object.freeze([80, 443]);
// The ports a server commonly leaves open by mistake: remote shells and desktops, databases, caches, mail, admin pages.
export const PORTS_TO_TRY = Object.freeze([21, 22, 23, 25, 110, 143, 445, 587, 993, 995, 1433, 2375, 3000, 3306, 3389, 5432, 5900, 6379, 8000, 8080, 8443, 9200, 11211, 27017]);
export const REGIONS = Object.freeze(["us-west-1", "us-east-1"]);
export const BACKUP_VAULT = "danzstak-backups";
// Roles whose policies only the owner changes: the Auth API, call-signaling and the GitHub deploy role.
export const WATCHED_ROLES = Object.freeze([/^DANZSTAK-Auth-API-role/, /^DANZSTAK-Call-Signaling-/, /^DanzStak-GitHub-Deploy$/]);
export const DEPLOY_ROLE = "DanzStak-GitHub-Deploy";
export const ROLE_POLICY_EVENTS = Object.freeze(["PutRolePolicy", "AttachRolePolicy", "DetachRolePolicy", "DeleteRolePolicy", "UpdateAssumeRolePolicy", "PutRolePermissionsBoundary", "DeleteRolePermissionsBoundary"]);
export const OWN_NAME = /^danzstak/i;
// Admin-log lines written by DanzStak itself rather than a person (a sign-up's founding gift, Code's one-time pass), and
// the one line a member writes about themself (a gift code they redeemed).
export const SYSTEM_BY = Object.freeze(["signup", "code", "backfill", "sigmund"]);
export const MEMBER_ACTIONS = Object.freeze(["redeem_code"]);
// Stripe goes live on Monday 21 Dec 2026 at 10:00 a.m. San Francisco time (owner 14 Dec); live mode before that is red.
export const STRIPE_LIVE_AT = Date.parse("2026-12-21T18:00:00Z");
// The kinds of key a security check looks for. A match keeps where it was and the kind's name, never the value.
export const KEY_PATTERNS = Object.freeze([
  ["AWS access key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["Stripe secret key", /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,}/],
  ["Stripe webhook secret", /\bwhsec_[0-9A-Za-z]{20,}/],
  ["GitHub token", /\b(?:ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{30,}|\bgithub_pat_[0-9A-Za-z_]{40,}/],
  ["Twilio key", /\bSK[0-9a-f]{32}\b/],
  ["Anthropic key", /\bsk-ant-[0-9A-Za-z_-]{20,}/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["Private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["JWT", /\beyJ[0-9A-Za-z_-]{10,}\.eyJ[0-9A-Za-z_-]{10,}\.[0-9A-Za-z_-]{10,}/]
]);
// The same set as one CloudWatch Logs Insights pattern, for the last day's logs.
export const LOG_PATTERN = "/(AKIA|ASIA)[0-9A-Z]{16}|(sk|rk)_live_[0-9A-Za-z]{16}|whsec_[0-9A-Za-z]{20}|gh[pousr]_[0-9A-Za-z]{30}|github_pat_|sk-ant-[0-9A-Za-z_-]{20}|AIza[0-9A-Za-z_-]{35}|BEGIN [A-Z ]*PRIVATE KEY|eyJ[0-9A-Za-z_-]{10,}\\.eyJ[0-9A-Za-z_-]{10,}\\./";
export const keyKinds = text => KEY_PATTERNS.filter(([, pattern]) => pattern.test(String(text || ""))).map(([name]) => name);
export const hash = value => createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex").slice(0, 32);
// San Francisco's date for a time: the report's name.
export const sfDate = ms => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));

const line = (area, check, state, extra = {}) => ({ area, check, state, ...extra });
const names = list => [...new Set(list.map(String))].sort().slice(0, 20);
const recent = (iso, since) => Date.parse(iso || "") >= since;
const off = (area, check, connector) => line(area, check, "amber", { note: "CONNECTOR_OFF", connector });
const unread = (area, check) => line(area, check, "amber", { note: "UNREAD" });

// A value that should stay the same: learned on the first run, red on the day it changes.
function compare(area, check, baseline, key, value, extra = {}) {
  const now = hash(value), before = baseline[key];
  baseline[key] = now;
  if (!before) return line(area, check, "amber", { note: "LEARNED", ...extra });
  return before === now ? line(area, check, "green", extra) : line(area, check, "red", { note: "CHANGED", ...extra });
}
// A list that should only change when the owner changes it: new entries are red, by name.
function compareList(area, check, baseline, key, list, { show = true } = {}) {
  const all = [...new Set(list.map(String))].sort(), now = all.map(hash), before = baseline[key];
  baseline[key] = now;
  if (!Array.isArray(before)) return line(area, check, "amber", { note: "LEARNED", count: all.length });
  const added = all.filter(item => !before.includes(hash(item))), removed = before.filter(item => !now.includes(item)).length;
  if (!added.length && !removed) return line(area, check, "green", { count: all.length });
  return line(area, check, "red", { note: "CHANGED", count: all.length, added: added.length, removed, ...(show ? { names: names(added) } : {}) });
}

// Things only the owner can vouch for (a sign-in, a new secret, a new name in the code): "Was this you?" on the Admin page. It waits,
// amber, until the owner answers there, however many mornings that takes; Yes clears it, No keeps it red. Never answered from a chat.
export const ASK_CHECKS = Object.freeze(["root-sign-in", "sign-in-places", "secrets", "committers"]);
function askOwner(area, check, baseline, answers, found, at, extra = {}) {
  const asks = baseline.asks || (baseline.asks = {}), before = asks[check] || { waiting: [], cleared: [] }, cleared = new Set(before.cleared), waiting = [];
  for (const item of before.waiting) if (answers[item.id]?.yes === true) cleared.add(item.key); else waiting.push(item);
  for (const { key, name = "" } of found) {
    const mark = hash(`${check}|${key}`);
    if (!cleared.has(mark) && !waiting.some(item => item.key === mark)) waiting.push({ key: mark, id: hash(`${mark}|${at}`), name: String(name).slice(0, 120) });
  }
  asks[check] = { waiting: waiting.slice(-50), cleared: [...cleared].slice(-200) };
  const say = (list, state, note) => (list.length ? [line(area, check, state, { note, count: list.length, ids: list.map(item => item.id), ...(list.some(item => item.name) ? { names: names(list.map(item => item.name).filter(Boolean)) } : {}) })] : []);
  const no = asks[check].waiting.filter(item => answers[item.id]?.yes === false), open = asks[check].waiting.filter(item => answers[item.id]?.yes !== false);
  return waiting.length ? [...say(no, "red", "NOT_YOU"), ...say(open, "amber", "ASK")] : [line(area, check, "green", extra)];
}

// Names that only grow (who committed): learned on the first run; a new one is asked about, and joins the known ones on the owner's yes.
function newNames(area, check, baseline, key, list, answers, at) {
  const known = Array.isArray(baseline[key]) ? baseline[key] : null, now = names(list);
  if (!known) baseline[key] = now.map(hash);
  if (!known) return line(area, check, "amber", { note: "LEARNED", count: now.length });
  return askOwner(area, check, baseline, answers, now.filter(name => !known.includes(hash(name))).map(name => ({ key: name, name })), at, { count: now.length });
}

// --- AWS ---------------------------------------------------------------------------------------------------------
async function iamLines(aws, since) {
  const [users, roles] = await Promise.all([aws.users(), aws.roles()]);
  const newUsers = users.filter(user => recent(user.created, since)).map(user => user.name);
  const keys = (await Promise.all(users.map(async user => (await aws.accessKeys(user.name)).filter(key => recent(key.created, since)).map(() => user.name)))).flat();
  const newRoles = roles.filter(role => !role.serviceLinked && recent(role.created, since));
  const strange = newRoles.filter(role => !OWN_NAME.test(role.name)).map(role => role.name), own = newRoles.filter(role => OWN_NAME.test(role.name)).map(role => role.name);
  return [
    newUsers.length ? line("aws", "iam-users", "red", { count: newUsers.length, names: names(newUsers) }) : line("aws", "iam-users", "green", { count: users.length }),
    keys.length ? line("aws", "access-keys", "red", { count: keys.length, names: names(keys) }) : line("aws", "access-keys", "green"),
    strange.length ? line("aws", "iam-roles", "red", { count: strange.length, names: names(strange) }) : own.length ? line("aws", "iam-roles", "amber", { note: "NEW_OWN_ROLE", count: own.length, names: names(own) }) : line("aws", "iam-roles", "green", { count: roles.length })
  ];
}
async function rolePolicyLine(aws, since) {
  const events = await aws.trailEvents({ source: "iam.amazonaws.com", since });
  const watched = events.filter(event => ROLE_POLICY_EVENTS.includes(event.name) && WATCHED_ROLES.some(pattern => pattern.test(String(event.roleName || ""))));
  // A change made by the GitHub deploy role is a deploy the owner approved in GitHub (owner 20 Dec). Only a change by
  // anyone else is red.
  const deploys = watched.filter(event => event.by === DEPLOY_ROLE), hits = watched.filter(event => event.by !== DEPLOY_ROLE).map(event => event.roleName);
  return hits.length ? line("aws", "role-policies", "red", { count: hits.length, names: names(hits) }) : deploys.length ? line("aws", "role-policies", "green", { note: "DEPLOYS", count: deploys.length }) : line("aws", "role-policies", "green");
}
// Console sign-ins: a root sign-in, or one from a network not seen before, is asked about. Places are kept as hashes of
// the network's first two parts (IPv4) or first three (IPv6), never the address.
export const placeOf = ip => { const text = String(ip || ""); return text.includes(":") ? text.split(":").slice(0, 3).join(":") : text.split(".").slice(0, 2).join("."); };
async function signInLines(aws, since, baseline, answers, at) {
  const known = Array.isArray(baseline.signInPlaces) ? baseline.signInPlaces : null;
  const events = await aws.consoleSignIns({ since: known ? since : since - 89 * 86400000 });
  const root = events.filter(event => event.root && recent(event.at, since)).map(event => ({ key: event.at }));
  const places = events.map(event => hash(placeOf(event.ip)));
  const fresh = known ? [...new Set(events.filter(event => recent(event.at, since) && !known.includes(hash(placeOf(event.ip)))).map(event => placeOf(event.ip)))].map(key => ({ key })) : [];
  if (!known) baseline.signInPlaces = [...new Set(places)].slice(-200); // later ones are cleared by the owner (askOwner)
  return [
    ...askOwner("aws", "root-sign-in", baseline, answers, root, at),
    !known ? line("aws", "sign-in-places", "amber", { note: "LEARNED", count: new Set(places).size }) : askOwner("aws", "sign-in-places", baseline, answers, fresh, at, { count: events.filter(event => recent(event.at, since)).length })
  ].flat();
}
async function trailLine(aws) {
  const trails = await aws.trails();
  if (!trails.length) return line("aws", "cloudtrail", "red", { note: "NO_TRAIL" });
  const stopped = trails.filter(trail => !trail.logging).map(trail => trail.name);
  return stopped.length ? line("aws", "cloudtrail", "red", { count: stopped.length, names: names(stopped) }) : line("aws", "cloudtrail", "green", { count: trails.length });
}
async function publicAccessLines(aws) {
  const account = await aws.accountPublicAccess();
  const accountOn = Boolean(account) && ["BlockPublicAcls", "IgnorePublicAcls", "BlockPublicPolicy", "RestrictPublicBuckets"].every(key => account[key] === true);
  const buckets = await aws.buckets();
  const open = (await Promise.all(buckets.map(async name => (await aws.bucketIsPublic(name)) ? name : null))).filter(Boolean);
  return [
    accountOn ? line("aws", "block-public-access", "green") : line("aws", "block-public-access", "red"),
    open.length ? line("aws", "public-buckets", "red", { count: open.length, names: names(open) }) : line("aws", "public-buckets", "green", { count: buckets.length })
  ];
}
async function secretsLine(aws, since, baseline, answers, at) {
  const secrets = await aws.secrets();
  const changed = secrets.filter(secret => recent(secret.created, since) || recent(secret.changed, since)).map(secret => ({ key: `${secret.name}|${secret.changed || secret.created}`, name: secret.name }));
  return askOwner("aws", "secrets", baseline, answers, changed, at, { count: secrets.length });
}

// --- App ---------------------------------------------------------------------------------------------------------
async function refusalLine(aws, since) {
  // The API's 401 and 403 answers in the last day against the week before's daily average.
  const { today, week } = await aws.refusals({ since });
  const average = Number(week || 0) / 7, count = Number(today || 0);
  if (!week && !count) return unread("app", "refusals"); // a public site is refused something every week: nothing at all means nothing was read
  if (count > Math.max(50, average * 3)) return line("app", "refusals", "red", { count, average: Math.round(average) });
  if (count > Math.max(25, average * 2)) return line("app", "refusals", "amber", { note: "HIGH", count, average: Math.round(average) });
  return line("app", "refusals", "green", { count, average: Math.round(average) });
}
async function ownerGroupLine(aws, baseline) {
  const members = await aws.ownerGroup();
  return compareList("app", "owner-group", baseline, "ownerGroup", members, { show: false });
}
async function adminLogLine(aws, since, owners) {
  const entries = await aws.adminLog({ since });
  const strangers = entries.filter(entry => !owners.includes(entry.by) && !SYSTEM_BY.includes(entry.by) && !(MEMBER_ACTIONS.includes(entry.action) && entry.by === entry.accountId)).map(entry => entry.action || "?");
  return strangers.length ? line("app", "admin-log", "red", { count: strangers.length, names: names(strangers) }) : line("app", "admin-log", "green", { count: entries.length });
}

// --- Mail and domain ---------------------------------------------------------------------------------------------
async function mailLines(dns, baseline) {
  const mx = (await dns.mx("danzstak.com")).map(record => String(record.exchange || "").toLowerCase().replace(/\.$/, "")).sort();
  const zoho = mx.length > 0 && mx.every(host => /(^|\.)zoho(mail)?\.(com|eu)$/.test(host));
  const txt = async host => (await dns.txt(host).catch(() => [])).map(parts => (Array.isArray(parts) ? parts.join("") : String(parts)));
  const spf = (await txt("danzstak.com")).filter(value => /^v=spf1/i.test(value)).sort();
  const dmarc = (await txt("_dmarc.danzstak.com")).filter(value => /^v=DMARC1/i.test(value)).sort();
  const dkim = (await txt("zmail._domainkey.danzstak.com")).filter(value => /v=DKIM1|k=rsa/i.test(value)).sort();
  return [
    zoho ? compare("mail", "mx", baseline, "mx", mx) : line("mail", "mx", "red", { note: "NOT_ZOHO", count: mx.length }),
    spf.length === 1 ? compare("mail", "spf", baseline, "spf", spf) : line("mail", "spf", "red", { note: spf.length ? "MANY" : "MISSING", count: spf.length }),
    dmarc.length === 1 ? compare("mail", "dmarc", baseline, "dmarc", dmarc) : line("mail", "dmarc", "red", { note: dmarc.length ? "MANY" : "MISSING", count: dmarc.length }),
    dkim.length ? compare("mail", "dkim", baseline, "dkim", dkim) : line("mail", "dkim", "red", { note: "MISSING" })
  ];
}
async function sesLines(aws, baseline) {
  const identities = (await Promise.all(REGIONS.map(region => aws.sesIdentities(region)))).flat();
  // Domains are named; a single address is only counted (never an address in a report).
  const domains = identities.filter(identity => identity.type === "DOMAIN"), addresses = identities.filter(identity => identity.type !== "DOMAIN");
  // SES says FAILED only once DKIM has been broken for days; PENDING or TEMPORARY_FAILURE is a check in flight, which
  // SES settles by itself within hours. Those are amber, with the status named, so a passing blip is never a red.
  const unsettled = domains.filter(identity => identity.dkim && identity.dkim !== "SUCCESS");
  const badDkim = unsettled.filter(identity => identity.dkim === "FAILED").map(identity => `${identity.name} ${identity.dkim}`);
  const waitDkim = unsettled.filter(identity => identity.dkim !== "FAILED").map(identity => `${identity.name} ${identity.dkim}`);
  return [
    compareList("mail", "ses-domains", baseline, "sesDomains", domains.map(identity => `${identity.region} ${identity.name}`)),
    compareList("mail", "ses-addresses", baseline, "sesAddresses", addresses.map(identity => `${identity.region} ${identity.name}`), { show: false }),
    badDkim.length ? line("mail", "ses-dkim", "red", { count: badDkim.length, names: names(badDkim) })
      : waitDkim.length ? line("mail", "ses-dkim", "amber", { note: "CHECKING", count: waitDkim.length, names: names(waitDkim) })
      : line("mail", "ses-dkim", "green", { count: domains.length })
  ];
}

// --- Stripe ------------------------------------------------------------------------------------------------------
async function stripeLines(stripe, now, baseline) {
  const mode = await stripe.mode();
  // The mode is the read key's own. A test key once payments are open sees none of the real ones: said so, never green.
  if (mode === "test" && now >= STRIPE_LIVE_AT) return [line("stripe", "mode", "amber", { note: "TEST_KEY" }), line("stripe", "webhooks", "amber", { note: "TEST_KEY" })];
  const hooks = await stripe.webhooks();
  const modeLine = mode === "live" && now < STRIPE_LIVE_AT ? line("stripe", "mode", "red", { note: "LIVE_EARLY" })
    : line("stripe", "mode", "green", { note: mode === "live" ? "LIVE" : "TEST" });
  const shape = hooks.map(hook => `${String(hook.url || "").replace(/^https?:\/\//, "").split("?")[0]}|${hook.status}|${[...(hook.events || [])].sort().join(",")}`).sort();
  return [modeLine, compare("stripe", "webhooks", baseline, "stripeWebhooks", shape, { count: hooks.length })];
}

// --- Open ports --------------------------------------------------------------------------------------------------
async function securityGroupLine(aws) {
  const groups = (await Promise.all(REGIONS.map(region => aws.securityGroups(region)))).flat();
  const open = groups.filter(group => group.rules.some(rule => rule.world)).map(group => `${group.region} ${group.name} ${group.rules.filter(rule => rule.world).map(rule => rule.ports).join("/")}`);
  return open.length ? line("ports", "security-groups", "red", { count: open.length, names: names(open) }) : line("ports", "security-groups", "green", { count: groups.length });
}
async function portLine(net) {
  // The web port must answer first: when nothing answers at all, he had no way out and "all closed" would mean nothing.
  if (!(await Promise.all(OWN_HOSTS.map(host => net.tcpOpen(host, WEB_PORTS[1]).catch(() => false)))).some(Boolean)) return unread("ports", "own-hosts");
  const answered = [];
  for (const host of OWN_HOSTS) {
    const results = await Promise.all(PORTS_TO_TRY.map(async port => (await net.tcpOpen(host, port).catch(() => false)) ? `${host}:${port}` : null));
    answered.push(...results.filter(Boolean));
  }
  return answered.length ? line("ports", "own-hosts", "red", { count: answered.length, names: names(answered) }) : line("ports", "own-hosts", "green", { count: OWN_HOSTS.length });
}

// --- Token visibility --------------------------------------------------------------------------------------------
async function lambdaSettingsLine(aws) {
  const functions = (await Promise.all(REGIONS.map(region => aws.functions(region)))).flat();
  const hits = [];
  for (const fn of functions) for (const [name, value] of Object.entries(fn.settings || {})) for (const kind of keyKinds(value)) hits.push(`${fn.name}: ${name} (${kind})`);
  return hits.length ? line("tokens", "lambda-settings", "red", { count: hits.length, names: names(hits) }) : line("tokens", "lambda-settings", "green", { count: functions.length });
}
async function logsLine(aws, since) {
  const hits = await aws.logKeyMatches({ since, pattern: LOG_PATTERN });
  const found = hits.filter(hit => Number(hit.count) > 0);
  return found.length ? line("tokens", "logs", "red", { count: found.reduce((sum, hit) => sum + Number(hit.count), 0), names: names(found.map(hit => hit.group)) }) : line("tokens", "logs", "green", { count: hits.length });
}
// danzstak.com's own pages and scripts as served: the home page, the scripts it loads from its own host, and the
// service worker. A match keeps the file's path and the key's kind.
async function servedLine(net) {
  const home = await net.fetchText("https://danzstak.com/");
  if (!home) return unread("tokens", "served");
  const scripts = [...home.matchAll(/<script[^>]+src="([^"]+)"/g)].map(match => match[1]).filter(src => !/^https?:/.test(src) || /^https:\/\/danzstak\.com\//.test(src)).map(src => new URL(src, "https://danzstak.com/").pathname);
  const paths = ["/", ...new Set([...scripts, "/service-worker.js", "/assets/i18n.js"])].slice(0, 80);
  const hits = []; let missed = 0;
  for (const path of paths) {
    const text = path === "/" ? home : await net.fetchText(`https://danzstak.com${path}`);
    if (!text) missed += 1;
    for (const kind of keyKinds(text)) hits.push(`${path} (${kind})`);
  }
  return hits.length ? line("tokens", "served", "red", { count: hits.length, names: names(hits) }) : missed ? line("tokens", "served", "amber", { note: "UNREAD", count: missed }) : line("tokens", "served", "green", { count: paths.length });
}
// Cookies as served: the pages, and the first step of a real sign-in (Log in, which always sets one, made by the same code as the
// sign-in cookie itself). Every one must be HttpOnly, Secure and SameSite. No cookie seen means nothing was checked: never green.
async function cookieLine(net) {
  const cookies = await net.servedCookies();
  if (!cookies.length) return line("tokens", "cookies", "amber", { note: "NONE_SET" });
  const weak = cookies.filter(cookie => !/;\s*HttpOnly/i.test(cookie) || !/;\s*Secure/i.test(cookie) || !/;\s*SameSite=(Lax|Strict|None)/i.test(cookie)).map(cookie => String(cookie).split("=")[0].trim());
  return weak.length ? line("tokens", "cookies", "red", { count: weak.length, names: names(weak) }) : line("tokens", "cookies", "green", { count: cookies.length });
}

// --- GitHub ------------------------------------------------------------------------------------------------------
async function githubLines(github, baseline, answers, at) {
  const [settings, alerts, collaborators, keys, committers] = await Promise.all([github.settings(), github.secretAlerts(), github.collaborators(), github.deployKeys(), github.committers()]);
  const switches = [settings.secretScanning, settings.pushProtection];
  return [
    alerts > 0 ? line("tokens", "repo-alerts", "red", { count: alerts }) : line("tokens", "repo-alerts", "green"),
    switches.every(value => value === "enabled") ? line("github", "secret-scanning", "green") : line("github", "secret-scanning", "red", { names: names([settings.secretScanning !== "enabled" ? "secret scanning" : "", settings.pushProtection !== "enabled" ? "push protection" : ""].filter(Boolean)) }),
    compareList("github", "collaborators", baseline, "collaborators", collaborators),
    compareList("github", "deploy-keys", baseline, "deployKeys", keys),
    // Who committed to main in the last day: a name never seen before is asked about.
    newNames("github", "committers", baseline, "committers", committers, answers, at)
  ].flat();
}

// --- Backups -----------------------------------------------------------------------------------------------------
async function backupLines(aws, since) {
  const [jobs, copies] = await Promise.all([aws.backupJobs({ since }), aws.copyJobs({ since })]);
  const done = jobs.filter(job => job.state === "COMPLETED").length, failed = jobs.filter(job => ["FAILED", "ABORTED", "EXPIRED"].includes(job.state)).length;
  const copied = copies.filter(job => job.state === "COMPLETED").length, copyFailed = copies.filter(job => ["FAILED", "ABORTED", "EXPIRED"].includes(job.state)).length;
  return [
    failed ? line("backup", "backup", "red", { note: "FAILED", count: failed }) : done ? line("backup", "backup", "green", { count: done }) : line("backup", "backup", "red", { note: "NONE" }),
    copyFailed ? line("backup", "copy", "red", { note: "FAILED", count: copyFailed }) : copied ? line("backup", "copy", "green", { count: copied }) : line("backup", "copy", "red", { note: "NONE" })
  ];
}

// One check, kept apart: a check that throws is amber UNREAD (with the error's name only), never a stop.
async function guarded(area, check, run, log) {
  try { const result = await run(); return Array.isArray(result) ? result : [result]; }
  catch (error) { log("Security check couldn't read", `${area}/${check} ${error?.name || "Error"}`); return [unread(area, check)]; }
}

// The whole morning check. io holds what each part reads (built from AWS in sigmund-finder-lambda.mjs, or fixtures in
// the tests); on(name) says whether a connector is on.
export async function runSecurityCheck({ io, on, baseline = {}, answers = {}, clock = Date.now, log = () => {} }) {
  const now = clock(), since = now - WINDOW_MS, next = JSON.parse(JSON.stringify(baseline || {})), lines = [];
  // A check whose connector is off is amber CONNECTOR_OFF and never runs; one with no connector (own hosts) always runs.
  // A switch that is on with no key behind it (the owner hasn't pasted it yet) is amber NO_KEY.
  const add = async (area, check, connector, run, part) => lines.push(...(connector && !on(connector) ? [off(area, check, connector)] : part && !io[part] ? [line(area, check, "amber", { note: part === "aws" ? "NO_ROLE" : "NO_KEY", connector })] : await guarded(area, check, run, log)));
  await add("aws", "iam", "aws-audit", () => iamLines(io.aws, since), "aws");
  await add("aws", "role-policies", "aws-audit", () => rolePolicyLine(io.aws, since), "aws");
  await add("aws", "sign-ins", "aws-audit", () => signInLines(io.aws, since, next, answers, now), "aws");
  await add("aws", "cloudtrail", "aws-audit", () => trailLine(io.aws), "aws");
  await add("aws", "public-access", "aws-audit", () => publicAccessLines(io.aws), "aws");
  await add("aws", "secrets", "aws-audit", () => secretsLine(io.aws, since, next, answers, now), "aws");
  await add("app", "refusals", "aws-audit", () => refusalLine(io.aws, since), "aws");
  await add("app", "owner-group", "aws-audit", () => ownerGroupLine(io.aws, next), "aws");
  await add("app", "admin-log", "aws-audit", async () => adminLogLine(io.aws, since, await io.aws.ownerIds()), "aws");
  // The site still locked in the morning: a reminder, so it is never forgotten (sigmund-lockdown.mjs). He can't open it.
  await add("app", "lockdown", "aws-audit", async () => { const level = await io.aws.lockdown(); return level ? line("app", "lockdown", "amber", { note: "LOCKED" }) : line("app", "lockdown", "green"); }, "aws");
  await add("mail", "records", "dns", () => mailLines(io.dns, next));
  await add("mail", "ses", "aws-audit", () => sesLines(io.aws, next), "aws");
  await add("stripe", "stripe", "stripe-read", () => stripeLines(io.stripe, now, next), "stripe");
  await add("ports", "security-groups", "aws-audit", () => securityGroupLine(io.aws), "aws");
  await add("ports", "own-hosts", "", () => portLine(io.net));
  await add("tokens", "lambda-settings", "aws-audit", () => lambdaSettingsLine(io.aws), "aws");
  await add("tokens", "logs", "aws-audit", () => logsLine(io.aws, since), "aws");
  await add("tokens", "served", "", () => servedLine(io.net));
  await add("tokens", "cookies", "", () => cookieLine(io.net));
  await add("github", "github", "github-watch", () => githubLines(io.github, next, answers, now), "github");
  await add("backup", "backups", "backups", () => backupLines(io.aws, since), "aws");
  // Red first, then amber, then green (daily routine step 5: anything red goes at the top).
  const rank = { red: 0, amber: 1, green: 2 };
  lines.sort((a, b) => rank[a.state] - rank[b.state]);
  const count = state => lines.filter(item => item.state === state).length;
  return { date: sfDate(now), at: new Date(now).toISOString(), lines, red: count("red"), amber: count("amber"), green: count("green"), baseline: next };
}

// Daily routine step 7: anything red stops the day's sends until the owner answers (his answer clears `securityRed`).
// last: the day's summary ({ date, red }); answered: the day the owner answered it.
export const sendsBlocked = ({ last, answered = "" } = {}, today) => Boolean(last) && last.date === today && Number(last.red) > 0 && answered !== today;

// The save (daily routine step 6): the day's report as one file, reports/<date>.json in Sigmund's private bucket, with
// the system check when one was recorded that morning, and the day's line kept for Admin → Sigmund → Security.
export function reportFile({ security, system = null, night = null }) {
  const clean = security.lines.map(({ area, check, state, note, count, names: list, added, removed, average, connector }) => ({ area, check, state, ...(note ? { note } : {}), ...(count !== undefined ? { count } : {}), ...(list ? { names: list } : {}), ...(added !== undefined ? { added } : {}), ...(removed !== undefined ? { removed } : {}), ...(average !== undefined ? { average } : {}), ...(connector ? { connector } : {}) }));
  // The night's steps open the day's report (CLAUDE.md daily routine step 4: "the night's four steps first").
  return { date: security.date, at: security.at, ...(night ? { night } : {}), system, security: { red: security.red, amber: security.amber, green: security.green, lines: clean } };
}
// Nothing in a saved report may look like a key, an email address or an IP address.
export function reportIsClean(report) {
  const text = JSON.stringify(report);
  return !keyKinds(text).length && !/[^\s"@]+@[^\s"@]+\.[a-z]{2,}/i.test(text) && !/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(text);
}
