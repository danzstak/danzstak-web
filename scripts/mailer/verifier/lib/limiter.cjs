"use strict";
// Politeness. Per provider key (gmail, outlook, yahoo, or other:<MX host>):
//  - one connection at a time (the engine holds a lock per key);
//  - a pause between connections, and an hourly cap on mailbox questions;
//  - a daily cap over everything;
//  - back-off that doubles on every 4xx;
//  - a stop switch: after `breakerThreshold` refusals the provider is left alone for 24 hours.
const HOUR = 3600e3, DAY = 24 * HOUR;

class Limiter {
  constructor(config, store, now = Date.now) {
    this.c = config; this.store = store; this.now = now;
    this.notBefore = new Map(); this.refusals = new Map(); this.backoffLevel = new Map();
  }

  hourlyCapFor(key) {
    const caps = this.c.hourlyCaps || {};
    return key.startsWith("other:") ? caps.other ?? 40 : caps[key] ?? caps.other ?? 40;
  }

  // -> 0 when a question may be asked now, else the time it may.
  waitUntil(key) {
    const now = this.now();
    let at = Math.max(this.notBefore.get(key) || 0, this.store.stoppedUntil(key) ? Infinity : 0);
    const hourAgo = now - HOUR;
    const recent = this.store.checks.filter(e => e.k === key && e.t > hourAgo);
    if (recent.length >= this.hourlyCapFor(key)) at = Math.max(at, recent[recent.length - this.hourlyCapFor(key)].t + HOUR);
    const day = this.store.checks.filter(e => e.t > now - DAY);
    if (day.length >= (this.c.dailyCap ?? 1500)) at = Math.max(at, day[day.length - (this.c.dailyCap ?? 1500)].t + DAY);
    return at > now ? at : 0;
  }

  consume(key) { this.store.recordCheck(key); }
  pauseAfterSession(key) { this.notBefore.set(key, Math.max(this.notBefore.get(key) || 0, this.now() + (this.c.sessionPauseMs ?? 20000))); }

  // A 4xx: wait longer each time (15 min, 30 min, 1 h ... capped at 6 h).
  backoff(key) {
    const level = (this.backoffLevel.get(key) || 0) + 1;
    this.backoffLevel.set(key, level);
    const ms = Math.min((this.c.backoffMs ?? 900000) * 2 ** (level - 1), 6 * HOUR);
    this.notBefore.set(key, Math.max(this.notBefore.get(key) || 0, this.now() + ms));
    return ms;
  }
  calm(key) { this.backoffLevel.delete(key); }

  // A refusal (blocked, 421, a 4xx about reputation). Returns true once the provider is stopped.
  refuse(key) {
    const n = (this.refusals.get(key) || 0) + 1;
    this.refusals.set(key, n);
    if (n >= (this.c.breakerThreshold ?? 3)) { this.store.stop(key, this.now() + DAY); return true; }
    return false;
  }
  isStopped(key) { return Boolean(this.store.stoppedUntil(key)); }
}

module.exports = { Limiter };
