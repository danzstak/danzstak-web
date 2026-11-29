"use strict";
// The verifier: DNS first (no mail server is contacted for a domain that can't take mail), then one polite SMTP
// conversation at a time per provider. Every answer is stored the moment it arrives.
const dns = require("node:dns");
const { SmtpSession } = require("./smtp.cjs");
const { classifyRcpt, classifyStep } = require("./classify.cjs");
const { providerFor } = require("./providers.cjs");
const { isShared, isFree, randomLocal } = require("./address.cjs");
const { makeResult } = require("./result.cjs");
const { Limiter } = require("./limiter.cjs");

const sleep = ms => new Promise(resolve => setTimeout(resolve, Math.max(0, ms)));
const FORBIDDEN = ["danzstak.com"]; // the real sending domain (and every name under it) is never used here

function checkConfig(c) {
  for (const field of ["heloHost", "mailFrom", "postmaster"]) if (!c[field]) throw new Error(`Set "${field}" in the config.`);
  const fromDomain = String(c.mailFrom).split("@")[1] || "";
  const never = [...FORBIDDEN, ...(c.neverUseDomains || [])].map(d => d.toLowerCase());
  for (const name of [c.heloHost, fromDomain, String(c.postmaster).split("@")[1] || ""]) {
    const n = String(name).toLowerCase();
    if (never.some(d => n === d || n.endsWith(`.${d}`))) throw new Error(`"${name}" is a sending domain. The verifier must use its own throwaway domain.`);
  }
  if (!/^[^@\s]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(c.mailFrom)) throw new Error('"mailFrom" must be an address at the verifier\'s own domain.');
}

async function lookupDomain(domain, resolver) {
  try {
    const records = await resolver.resolveMx(domain);
    const mx = records.filter(r => r.exchange && r.exchange !== ".").sort((a, b) => a.priority - b.priority).map(r => r.exchange.toLowerCase().replace(/\.$/, ""));
    return mx.length ? { kind: "ok", mx } : { kind: "no_mail" }; // a null MX (RFC 7505) says: no mail here
  } catch (err) {
    if (err.code === "ENOTFOUND" || err.code === "NXDOMAIN") return { kind: "no_domain" };
    if (err.code !== "ENODATA") return { kind: "dns_failed" };
    try { // no MX at all: mail goes to the domain's own address (RFC 5321 5.1)
      const a = await resolver.resolve4(domain);
      return a.length ? { kind: "ok", mx: [domain], implicit: true } : { kind: "no_mail" };
    } catch (e2) { return e2.code === "ENODATA" || e2.code === "ENOTFOUND" ? { kind: "no_mail" } : { kind: "dns_failed" }; }
  }
}

function defaultResolver() {
  const r = new dns.promises.Resolver({ timeout: 5000, tries: 2 });
  return r;
}

class Verifier {
  constructor({ config, store, resolver = defaultResolver(), dial = mx => ({ host: mx, port: 25 }), now = Date.now, log = () => {} }) {
    checkConfig(config);
    this.c = config; this.store = store; this.resolver = resolver; this.dial = dial; this.now = now; this.log = log;
    this.limiter = new Limiter(config, store, now);
    this.smtpCommands = []; // every command sent, for tests (addresses included, so it is never printed)
  }

  finish(d, key, fields) {
    this.store.putAddress(key, makeResult({ shared: isShared(d.locals.get(key)), free: isFree(d.domain), provider: d.info?.provider || "", mx: d.info?.mx?.[0] || "", now: this.now(), ...fields }));
    d.pending = d.pending.filter(k => k !== key);
  }
  finishAll(d, fields) { for (const key of [...d.pending]) this.finish(d, key, fields); }

  // addresses: [{ key, local, domain }] (already normalised and unique). dnsOnly: look up domains, ask no mail server.
  async run(addresses, { retryUnknown = false, dnsOnly = false } = {}) {
    const domains = new Map();
    for (const a of addresses) {
      const known = this.store.getAddress(a.key);
      if (known && !(retryUnknown && known.retryable)) continue;
      if (!domains.has(a.domain)) domains.set(a.domain, { domain: a.domain, pending: [], locals: new Map(), attempts: 0, nextAt: 0, info: null });
      const d = domains.get(a.domain);
      d.pending.push(a.key); d.locals.set(a.key, a.local);
    }
    const list = [...domains.values()];

    // DNS, ten at a time.
    for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map(d => this.prepare(d)));
    if (dnsOnly) return this.summary(list, 0);

    const concurrency = this.c.concurrency ?? 3, maxWait = this.c.maxWaitInRunMs ?? 20 * 60e3;
    const busy = new Set(), running = new Set();
    let resumeAt = 0;
    for (;;) {
      const now = this.now();
      for (const d of list) {
        if (running.size >= concurrency) break;
        if (!d.pending.length || busy.has(d.key)) continue;
        if (this.limiter.isStopped(d.key)) { this.finishAll(d, { status: "unknown", reason: "provider_stopped", acceptAll: d.info.acceptAll || "unknown", retryable: true }); continue; }
        if (d.nextAt > now) continue;
        const wait = this.limiter.waitUntil(d.key);
        if (wait) { d.nextAt = wait; continue; }
        busy.add(d.key);
        const job = this.session(d).catch(err => this.log(`session error: ${err.message}`)).finally(() => { busy.delete(d.key); running.delete(job); });
        running.add(job);
      }
      if (running.size) { await Promise.race([...running, sleep(200)]); continue; }
      const left = list.filter(d => d.pending.length && !this.limiter.isStopped(d.key));
      if (!left.length) { if (list.some(d => d.pending.length)) continue; break; }
      const earliest = Math.min(...left.map(d => Math.max(d.nextAt, this.limiter.waitUntil(d.key))));
      if (earliest - now > maxWait) { resumeAt = earliest; break; }
      await sleep(earliest - now);
    }
    return this.summary(list, resumeAt);
  }

  summary(list, resumeAt) {
    const pending = list.reduce((n, d) => n + d.pending.length, 0);
    return { pending, resumeAt, stopped: Object.keys(this.store.state.stopped).filter(k => this.store.stoppedUntil(k)) };
  }

  async prepare(d) {
    let info = this.store.getDomain(d.domain);
    if (!info) {
      const found = await lookupDomain(d.domain, this.resolver);
      if (found.kind === "ok") { info = { mx: found.mx, ...providerFor(d.domain, found.mx), acceptAll: "unknown" }; this.store.putDomain(d.domain, info); }
      else info = { failed: found.kind };
      if (found.kind === "no_domain" || found.kind === "no_mail") this.store.putDomain(d.domain, info);
    }
    d.info = info;
    if (info.failed === "no_domain") this.finishAll(d, { status: "undeliverable", reason: "no_domain", acceptAll: "unknown" });
    else if (info.failed === "no_mail") this.finishAll(d, { status: "undeliverable", reason: "no_mail_server", acceptAll: "unknown" });
    else if (info.failed) this.finishAll(d, { status: "unknown", reason: "dns_failed", retryable: true });
    else d.key = info.key;
  }

  take(key) { if (this.limiter.waitUntil(key)) return false; this.limiter.consume(key); return true; }

  // One SMTP conversation: a made-up address first (once per domain), then up to rcptPerSession real ones.
  async ask(d, batch, needRandom) {
    const c = this.c, answers = new Map();
    let random = null;
    for (const mx of d.info.mx.slice(0, 2)) {
      const target = this.dial(mx);
      const s = new SmtpSession({ host: target.host, port: target.port, servername: mx, localAddress: c.bindAddress, timeouts: c.timeouts });
      s.sent = this.smtpCommands;
      let banner;
      try { banner = await s.open(); } catch { continue; } // try the next MX host
      try {
        let step = classifyStep(banner);
        if (step !== "ok") return { step, reply: banner, answers, random };
        let r = await s.hello(c.heloHost);
        if ((step = classifyStep(r)) !== "ok") return { step, reply: r, answers, random };
        if (s.offersStartTls && c.starttls !== false && !d.plainOnly) {
          try { if (await s.startTls()) { r = await s.hello(c.heloHost); if ((step = classifyStep(r)) !== "ok") return { step, reply: r, answers, random }; } }
          catch { d.plainOnly = true; return { step: "closed", answers, random }; } // next try without TLS
        }
        r = await s.command(`MAIL FROM:<${c.mailFrom}>`);
        if ((step = classifyStep(r)) !== "ok") return { step, reply: r, answers, random };
        if (needRandom) {
          if (!this.take(d.key)) return { step: "capped", answers, random };
          d.probe = d.probe || randomLocal(); // the same made-up name on every try, so greylisting lets it through
          random = await s.command(`RCPT TO:<${d.probe}@${d.domain}>`);
          const kind = classifyRcpt(random);
          if (kind === "accepted") return { step: "ok", answers, random };
          if (["temporary", "throttled", "blocked"].includes(kind)) return { step: kind, reply: random, answers, random: null };
        }
        for (const key of batch) {
          if (!this.take(d.key)) return { step: "capped", answers, random };
          if (c.rcptPauseMs) await sleep(c.rcptPauseMs);
          const reply = await s.command(`RCPT TO:<${key}>`);
          const kind = classifyRcpt(reply);
          if (["temporary", "throttled", "blocked"].includes(kind)) return { step: kind, reply, answers, random };
          answers.set(key, reply);
        }
        return { step: "ok", answers, random };
      } catch { return { step: "closed", answers, random }; } // timeout or hang-up mid-conversation
      finally { await s.quit(); }
    }
    return { step: "unreachable", answers, random };
  }

  async session(d) {
    const c = this.c, L = this.limiter;
    const needRandom = d.info.acceptAll !== "yes" && d.info.acceptAll !== "no";
    const batch = d.pending.slice(0, Math.max(1, (c.rcptPerSession ?? 5) - (needRandom ? 1 : 0)));
    const o = await this.ask(d, batch, needRandom);
    L.pauseAfterSession(d.key);

    if (o.random) {
      const kind = classifyRcpt(o.random);
      const acceptAll = kind === "accepted" ? "yes" : ["not_found", "full", "unclear"].includes(kind) ? "no" : "unknown";
      if (acceptAll !== d.info.acceptAll) { d.info = { ...d.info, acceptAll }; this.store.putDomain(d.domain, d.info); }
    }
    if (d.info.acceptAll === "yes") { // the server says yes to anything: its yes means nothing for this domain
      this.finishAll(d, { status: "risky", reason: "accept_all", acceptAll: "yes", reply: o.random });
      L.calm(d.key);
      return;
    }
    const acceptAll = d.info.acceptAll;
    for (const [key, reply] of o.answers) {
      const kind = classifyRcpt(reply);
      if (kind === "accepted") this.finish(d, key, { status: "deliverable", reason: "mailbox_exists", acceptAll, reply });
      else if (kind === "not_found") this.finish(d, key, { status: "undeliverable", reason: "mailbox_not_found", acceptAll, reply });
      else if (kind === "full") this.finish(d, key, { status: "risky", reason: "mailbox_full", acceptAll, reply });
      else this.finish(d, key, { status: "unknown", reason: "rejected_unclear", acceptAll, reply });
    }

    const maxAttempts = c.maxAttempts ?? 3;
    if (o.answers.size || o.random) d.attempts = 0; // progress: only fruitless tries count toward giving up
    if (o.step === "ok") { L.calm(d.key); d.attempts = 0; return; }
    if (o.step === "capped") return; // the loop waits for the cap to reset
    if (o.step === "throttled" || o.step === "blocked") {
      const stopped = L.refuse(d.key);
      L.backoff(d.key);
      if (!stopped && ++d.attempts >= maxAttempts) this.finishAll(d, { status: "unknown", reason: "server_refused_check", acceptAll, reply: o.reply, retryable: true });
      return;
    }
    // temporary (4xx: greylisting, busy), closed, unreachable
    if (o.step === "temporary") L.backoff(d.key);
    else d.nextAt = this.now() + (c.backoffMs ?? 900000);
    if (++d.attempts >= maxAttempts) {
      const reason = o.step === "temporary" ? "server_busy" : "smtp_unreachable";
      this.finishAll(d, { status: "unknown", reason, acceptAll, reply: o.reply, retryable: true });
    }
  }
}

module.exports = { Verifier, lookupDomain, checkConfig };
