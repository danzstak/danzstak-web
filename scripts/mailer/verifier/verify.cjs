#!/usr/bin/env node
"use strict";
// The email verifier: asks each domain's mail server whether a mailbox exists, without sending anything.
// Runs on its own rented server with its own domain (docs/VERIFIER.md), never from DanzStak's sending domain.
//
//   node verify.cjs doctor  --config verifier.config.json [--port25 gmail-smtp-in.l.google.com]
//   node verify.cjs run     --config verifier.config.json --in send.csv --out verified.csv [--data ~/verifier-data]
//                           [--dns-only] [--retry-unknown] [--reset-stops]
//   node verify.cjs sample  --bouncer bouncer.csv --n 500 --out sample-500.csv [--seed 1]
//   node verify.cjs compare --bouncer bouncer.csv --ours verified.csv --out compare.md
//
// A run that stops (Ctrl-C, a cap, a crash) picks up where it left off: run the same command again.
// Lists and results must live outside any git repository; the script refuses otherwise.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const dns = require("node:dns").promises;
const csv = require("./lib/csv.cjs");
const { normalize, isShared, isFree } = require("./lib/address.cjs");
const { makeResult } = require("./lib/result.cjs");
const { Store, insideGitRepository } = require("./lib/store.cjs");
const { Verifier, checkConfig } = require("./lib/engine.cjs");
const { SmtpSession } = require("./lib/smtp.cjs");
const compareLib = require("./lib/compare.cjs");

const OUT_COLUMNS = ["verify_status", "verify_reason", "accept_all", "shared_inbox", "free", "provider", "mx", "score", "smtp_code", "smtp_reply", "checked_at"];

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) { out._.push(argv[i]); continue; }
    const name = argv[i].slice(2);
    if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) out[name] = argv[++i]; else out[name] = true;
  }
  return out;
}

const home = p => String(p).replace(/^~(?=$|\/)/, os.homedir());
function mustBeOutsideGit(file, what) {
  const repo = insideGitRepository(path.dirname(path.resolve(home(file))));
  if (repo) throw new Error(`${what} must not be written inside a git repository (${repo}). Keep lists and results in a folder like ~/lists.`);
}

function readConfig(file) {
  const config = JSON.parse(fs.readFileSync(home(file || "verifier.config.json"), "utf8"));
  checkConfig(config);
  return config;
}

function emailColumn(headers, rows) {
  const named = headers.find(h => /^e-?mail( ?address)?$/i.test(h.trim()));
  if (named) return named;
  return headers.find(h => rows.slice(0, 20).some(r => String(r[h]).includes("@")));
}

function resultFor(store, raw) {
  const n = normalize(raw);
  if (!n.ok) return makeResult({ status: "undeliverable", reason: "bad_syntax" });
  return store.getAddress(n.key) || { ...makeResult({ status: "unknown", reason: "not_checked_yet", retryable: true, shared: isShared(n.local), free: isFree(n.domain) }), checkedAt: "" };
}

function writeOutput(file, headers, rows, column, store) {
  const lines = [csv.line([...headers, ...OUT_COLUMNS])];
  for (const row of rows) {
    const r = resultFor(store, row[column]);
    lines.push(csv.line([...headers.map(h => row[h]), r.status, r.reason, r.acceptAll, r.shared ? "yes" : "no", r.free ? "yes" : "no", r.provider, r.mx, r.score, r.code, r.reply, r.checkedAt]));
  }
  fs.writeFileSync(file, lines.join("\n") + "\n", { mode: 0o600 });
}

function counts(rows, column, store) {
  const by = {};
  for (const row of rows) { const r = resultFor(store, row[column]); const id = `${r.status} (${r.reason})`; by[id] = (by[id] || 0) + 1; }
  return Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${String(v).padStart(6)}  ${k}`).join("\n");
}

async function run(a) {
  const config = readConfig(a.config);
  const input = home(a.in), output = home(a.out || "verified.csv"), data = home(a.data || "~/verifier-data");
  mustBeOutsideGit(output, "The results");
  if (insideGitRepository(path.dirname(path.resolve(input)))) console.warn("Warning: the input list sits inside a git repository. Move it out so it never gets committed.");
  const store = new Store(data);
  if (a["reset-stops"]) store.resetStops();
  const { headers, rows } = csv.parseObjects(fs.readFileSync(input, "utf8"));
  const column = emailColumn(headers, rows);
  if (!column) throw new Error("No email column found in the input.");
  const seen = new Set(), addresses = [];
  for (const row of rows) { const n = normalize(row[column]); if (n.ok && !seen.has(n.key)) { seen.add(n.key); addresses.push(n); } }

  const verifier = new Verifier({ config, store, log: line => console.error(line) });
  let stopping = false;
  const flush = () => writeOutput(output, headers, rows, column, store);
  process.on("SIGINT", () => { if (stopping) process.exit(130); stopping = true; flush(); console.log(`\nStopped. Results so far are in ${output}. Run the same command again to carry on.`); process.exit(130); });
  const timer = setInterval(flush, 60e3); timer.unref();

  console.log(`${rows.length} rows, ${addresses.length} distinct addresses${a["dns-only"] ? " (DNS only: no mail server is contacted)" : ""}.`);
  const summary = await verifier.run(addresses, { retryUnknown: Boolean(a["retry-unknown"]), dnsOnly: Boolean(a["dns-only"]) });
  clearInterval(timer);
  flush();
  console.log(`Results: ${output}\n${counts(rows, column, store)}`);
  if (summary.stopped.length) console.log(`Stopped for 24 hours after refusals: ${summary.stopped.join(", ")}. Their addresses are "unknown (provider_stopped)".`);
  if (summary.pending) console.log(`${summary.pending} addresses still to check (caps or back-off). Run the same command again${summary.resumeAt ? ` after ${new Date(summary.resumeAt).toISOString()}` : ""}.`);
}

async function doctor(a) {
  const config = readConfig(a.config);
  const lines = [];
  const check = (ok, text) => lines.push(`${ok ? "PASS" : "FAIL"}  ${text}`);
  check(true, "The verifier's names are not DanzStak's sending domain.");
  const fromDomain = config.mailFrom.split("@")[1];
  let ips = [];
  try { ips = await dns.resolve4(config.heloHost); check(true, `${config.heloHost} has an address: ${ips.join(", ")}`); } catch { check(false, `${config.heloHost} has no A record.`); }
  if (config.publicIp) check(ips.includes(config.publicIp), `${config.heloHost} points at this server (${config.publicIp}).`);
  if (config.publicIp) {
    try { const names = (await dns.reverse(config.publicIp)).map(n => n.toLowerCase().replace(/\.$/, "")); check(names.includes(config.heloHost.toLowerCase()), `Reverse DNS of ${config.publicIp} is ${config.heloHost} (found: ${names.join(", ") || "none"}).`); }
    catch { check(false, `Reverse DNS of ${config.publicIp} is not set. Set it to ${config.heloHost} in the server provider's panel.`); }
  } else check(false, 'Set "publicIp" in the config to check reverse DNS.');
  try {
    const spf = (await dns.resolveTxt(fromDomain)).map(r => r.join("")).find(t => /^v=spf1\b/i.test(t)) || "";
    check(Boolean(spf) && (!config.publicIp || spf.includes(`ip4:${config.publicIp}`) || /\b[+]?a\b|\bmx\b/.test(spf)), `SPF on ${fromDomain}: ${spf || "none"}`);
  } catch { check(false, `No SPF record on ${fromDomain}.`); }
  try { const mx = await dns.resolveMx(fromDomain); check(mx.length > 0, `${fromDomain} receives mail (MX: ${mx.map(m => m.exchange).join(", ")}), so ${config.postmaster} can be reached.`); }
  catch { check(false, `${fromDomain} has no MX: ${config.postmaster} can't receive mail. Set up forwarding first.`); }
  if (a.port25) { // the only check that talks to a real mail server: banner, EHLO, QUIT
    const s = new SmtpSession({ host: a.port25, timeouts: { connect: 10000, banner: 30000 } });
    try { const banner = await s.open(); const hello = await s.hello(config.heloHost); check(banner.code === 220 && hello.code === 250, `Port 25 to ${a.port25}: ${banner.code} then ${hello.code}.`); }
    catch (err) { check(false, `Port 25 to ${a.port25} is closed (${err.message}). Ask the server provider to open outbound port 25.`); }
    finally { await s.quit(); }
  }
  console.log(lines.join("\n"));
  if (lines.some(l => l.startsWith("FAIL"))) process.exitCode = 1;
}

function sampleCmd(a) {
  const out = home(a.out || "sample.csv");
  mustBeOutsideGit(out, "The sample");
  const { rows } = csv.parseObjects(fs.readFileSync(home(a.bouncer), "utf8"));
  const picked = compareLib.sample(rows, Number(a.n || 500), Number(a.seed || 1));
  fs.writeFileSync(out, [csv.line(["email"]), ...picked.map(r => csv.line([r.email]))].join("\n") + "\n", { mode: 0o600 });
  const by = {}; for (const r of picked) by[r.status] = (by[r.status] || 0) + 1;
  console.log(`${picked.length} addresses (emails only, no Bouncer answers) in ${out}: ${JSON.stringify(by)}`);
}

function compareCmd(a) {
  const bouncer = csv.parseObjects(fs.readFileSync(home(a.bouncer), "utf8")).rows;
  const ours = csv.parseObjects(fs.readFileSync(home(a.ours), "utf8"));
  const column = emailColumn(ours.headers, ours.rows);
  const rows = ours.rows.map(r => ({ ...r, email: r[column] }));
  const text = compareLib.markdown(compareLib.compare(bouncer, rows));
  if (a.out) fs.writeFileSync(home(a.out), text);
  console.log(text);
}

if (require.main === module) {
  const a = args(process.argv.slice(2));
  const cmd = { run, doctor, sample: sampleCmd, compare: compareCmd }[a._[0]];
  if (!cmd) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(2, 13).map(l => l.replace(/^\/\/ ?/, "")).join("\n")); process.exit(1); }
  Promise.resolve(cmd(a)).catch(err => { console.error(err.message); process.exit(1); });
}

module.exports = { emailColumn, writeOutput, resultFor, OUT_COLUMNS, args };
