"use strict";
// Everything the verifier learns, kept in its own folder (never inside a git repository): one line per answer,
// written the moment it is known, so a run that stops halfway loses nothing and nothing is asked twice.
//   addresses.jsonl  {k, r}       the answer for one address
//   domains.jsonl    {d, i}       MX hosts, provider, accept-all, when looked up
//   checks.jsonl     {k, t}       one line per mailbox question, for the hourly and daily caps
//   state.json       stopped providers (and until when)
const fs = require("node:fs");
const path = require("node:path");

const DOMAIN_TTL_MS = 7 * 24 * 3600e3;
const DAY_MS = 24 * 3600e3;

function insideGitRepository(target) {
  let dir = path.resolve(target);
  for (;;) {
    if (fs.existsSync(path.join(dir, ".git"))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

function readLines(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
}

class Store {
  constructor(dir, { now = Date.now } = {}) {
    const repo = insideGitRepository(dir);
    if (repo) throw new Error(`The verifier's data folder must not be inside a git repository (${repo}). Use a folder like ~/verifier-data.`);
    this.dir = dir; this.now = now;
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.files = { addresses: path.join(dir, "addresses.jsonl"), domains: path.join(dir, "domains.jsonl"), checks: path.join(dir, "checks.jsonl"), state: path.join(dir, "state.json") };
    this.addresses = new Map(readLines(this.files.addresses).map(e => [e.k, e.r]));
    this.domains = new Map(readLines(this.files.domains).map(e => [e.d, e.i]));
    const since = this.now() - DAY_MS;
    this.checks = readLines(this.files.checks).filter(e => e.t >= since);
    this.state = fs.existsSync(this.files.state) ? JSON.parse(fs.readFileSync(this.files.state, "utf8")) : { stopped: {} };
  }

  _append(file, entry) { fs.appendFileSync(file, `${JSON.stringify(entry)}\n`, { mode: 0o600 }); }

  getAddress(key) { return this.addresses.get(key); }
  putAddress(key, result) { this.addresses.set(key, result); this._append(this.files.addresses, { k: key, r: result }); }

  getDomain(domain) {
    const info = this.domains.get(domain);
    return info && this.now() - info.at < DOMAIN_TTL_MS ? info : null;
  }
  putDomain(domain, info) { const entry = { ...info, at: info.at || this.now() }; this.domains.set(domain, entry); this._append(this.files.domains, { d: domain, i: entry }); }

  recordCheck(key) { const entry = { k: key, t: this.now() }; this.checks.push(entry); this._append(this.files.checks, entry); }

  stop(key, until) { this.state.stopped[key] = until; this._saveState(); }
  stoppedUntil(key) { const until = this.state.stopped[key]; return until && until > this.now() ? until : 0; }
  resetStops() { this.state.stopped = {}; this._saveState(); }
  _saveState() { fs.writeFileSync(this.files.state, JSON.stringify(this.state), { mode: 0o600 }); }
}

module.exports = { Store, insideGitRepository };
