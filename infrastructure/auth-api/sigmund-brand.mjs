// Sigmund's names and brands (SIGMUND-BRAND, docs/sigmund-training/finder.md Part 13 point 5), part 1: lookalike web
// addresses. Once a day, in a finder run, while the `brand-watch` and `web` switches are on, he reads the public
// certificate logs at crt.sh for certificates whose names carry DanzStak or one of the owner's names (his list in the
// private bucket, contacts/owner-names.json, read at run time and never written here or in a log). DanzStak's own
// addresses are skipped. Each find is a host and the day its first certificate was logged: no page is read, nothing is
// sent, and the name it matched is kept only as "danzstak" or "name". A find waits for the owner on Admin (part 2).
//
// crt.sh is read like any site: robots.txt, public https only, at most one lookup per name a day, and a refusal (401,
// 403, 429, 503) stops the check until the next day. Its lookups are taken from the run's fetch budget, so the run's and
// the day's caps hold.

import { baseDomain } from "./sigmund-finder.mjs";

const DAY = 86400000;
export const BRAND_EVERY_DAYS = 1;
// Claude's choice, not the owner's: DanzStak and up to 8 of his names, 3 minutes, the newest 200 finds kept.
export const BRAND_CAPS = Object.freeze({ lookups: 9, ms: 3 * 60000, kept: 200 });
export const CRTSH = "https://crt.sh/";
const OWN = /(^|\.)danzstak\.com$/;
const HOST = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const letters = value => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "");

// The crt.sh pattern for a name: its letters and digits, every gap a wildcard, so "Sleeping Dragon Records" also finds
// sleeping-dragon-records and sleepingdragonrecords. "" for a name under 3 letters.
export function crtshPattern(name) {
  const parts = String(name || "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return parts.join("").length >= 3 ? `%${parts.join("%")}%` : "";
}

// The day's lookups: DanzStak first, then each of the owner's names, without repeats, at most cap.
export function brandQueries(ownerNames = [], cap = BRAND_CAPS.lookups) {
  const out = [], seen = new Set();
  for (const [index, name] of ["DanzStak", ...(Array.isArray(ownerNames) ? ownerNames : [])].entries()) {
    const pattern = crtshPattern(name);
    if (!pattern || seen.has(pattern)) continue;
    seen.add(pattern);
    out.push({ pattern, letters: letters(name), kind: index === 0 ? "danzstak" : "name" });
    if (out.length >= cap) break;
  }
  return out;
}

export const crtshUrl = pattern => `${CRTSH}?q=${encodeURIComponent(pattern)}&output=json&exclude=expired&deduplicate=Y`;

const day = value => {
  const at = Date.parse(String(value || "").replace(" ", "T").replace(/(T[\d:.]+)$/, "$1Z"));
  return Number.isFinite(at) ? new Date(at).toISOString().slice(0, 10) : "";
};

// The hosts in a crt.sh answer (JSON: one entry per certificate, its names in name_value and common_name), each with
// the day its first certificate was logged. A wildcard name counts as the name under it; anything that isn't a plain
// host name is dropped.
export function crtshHosts(body) {
  let entries;
  try { entries = typeof body === "string" ? JSON.parse(body) : body; } catch { return null; }
  if (!Array.isArray(entries)) return null;
  const first = new Map();
  for (const entry of entries) {
    const seen = day(entry?.entry_timestamp) || day(entry?.not_before);
    for (const raw of `${entry?.name_value || ""}\n${entry?.common_name || ""}`.split(/\s+/)) {
      const host = raw.toLowerCase().replace(/^\*\./, "").replace(/\.$/, "");
      if (!HOST.test(host)) continue;
      const before = first.get(host);
      if (before === undefined || (seen && (!before || seen < before))) first.set(host, seen);
    }
  }
  return [...first].map(([host, seenAt]) => ({ host, seenAt }));
}

// The finds among them: hosts whose letters carry the name's (checked here too, not only by crt.sh), not DanzStak's
// own, one per host.
export function lookalikeFinds(hosts, query) {
  const want = String(query?.letters || "");
  if (want.length < 3) return [];
  return (Array.isArray(hosts) ? hosts : []).filter(({ host }) => !OWN.test(host) && !OWN.test(baseDomain(host)) && letters(host).includes(want))
    .map(({ host, seenAt }) => ({ host, seenAt: seenAt || "", kind: query.kind === "danzstak" ? "danzstak" : "name" }));
}

// The kept finds: one per host with its earliest day and the day he first found it, newest first, at most cap.
export function mergeBrandFinds(before = [], fresh = [], cap = BRAND_CAPS.kept) {
  const rows = new Map();
  for (const row of [...(Array.isArray(before) ? before : []), ...(Array.isArray(fresh) ? fresh : [])]) {
    const host = String(row?.host || "").toLowerCase();
    if (!HOST.test(host)) continue;
    const old = rows.get(host);
    rows.set(host, old
      ? { ...old, seenAt: [old.seenAt, row.seenAt].filter(Boolean).sort()[0] || "", foundAt: [old.foundAt, row.foundAt].filter(Boolean).sort()[0] || "" }
      : { host, seenAt: String(row.seenAt || ""), foundAt: String(row.foundAt || ""), kind: row.kind === "danzstak" ? "danzstak" : "name" });
  }
  return [...rows.values()].sort((a, b) => String(b.foundAt).localeCompare(String(a.foundAt)) || String(b.seenAt).localeCompare(String(a.seenAt)) || a.host.localeCompare(b.host)).slice(0, cap);
}

// Whether the day's check is due: never done, or done a day or more ago.
export function brandDue(lastAt, now = Date.now()) {
  const last = Date.parse(lastAt || "");
  return !(Number.isFinite(last) && now - last < BRAND_EVERY_DAYS * DAY);
}

// The step. fetchJson(url) → { ok, body } or { ok: false, reason } (the finder's reader, with robots.txt). store needs
// ownerNames(), brandCheckedAt() and brandFinds(); saveBrandFinds({ at, finds }) keeps them. take(kind) is the run's
// budget. Stops: NOT_DUE, TIME, CAP, REFUSED (crt.sh said no or its robots.txt did), NO_ANSWER (no lookup answered),
// NO_SAVE, DONE. The report has counts only.
export function createBrandStep({ fetchJson, store, clock = Date.now, caps = BRAND_CAPS, log = () => {} }) {
  return async function run({ take = () => true, dryRun = true, endMs = Infinity } = {}) {
    const report = { stopped: "", lookups: 0, answered: 0, hosts: 0, finds: 0, newFinds: 0 };
    const now = clock();
    if (!brandDue(await store.brandCheckedAt().catch(() => ""), now)) return { ...report, stopped: "NOT_DUE" };
    const names = await store.ownerNames().catch(() => []);
    const stopAt = Math.min(endMs, now + caps.ms);
    const found = [];
    for (const query of brandQueries(names, caps.lookups)) {
      if (clock() >= stopAt) { report.stopped = "TIME"; break; }
      if (!take("fetches")) { report.stopped = "CAP"; break; }
      report.lookups += 1;
      const page = await fetchJson(crtshUrl(query.pattern)).catch(() => null);
      if (!page?.ok) {
        if (page?.reason === "refused" || page?.reason === "robots") { report.stopped = "REFUSED"; break; }
        continue;
      }
      const hosts = crtshHosts(page.body);
      if (!hosts) continue;
      report.answered += 1;
      report.hosts += hosts.length;
      found.push(...lookalikeFinds(hosts, query));
    }
    if (!report.stopped) report.stopped = report.answered ? "DONE" : "NO_ANSWER";
    const at = new Date(now).toISOString();
    const fresh = mergeBrandFinds([], found.map(row => ({ ...row, foundAt: at })), Infinity);
    report.finds = fresh.length;
    const before = await store.brandFinds().catch(() => []);
    const known = new Set((Array.isArray(before) ? before : []).map(row => row?.host));
    report.newFinds = fresh.filter(row => !known.has(row.host)).length;
    // Kept only when a lookup answered: a day crt.sh was down is tried again in the next run.
    if (!dryRun && report.answered) {
      try { await store.saveBrandFinds({ at, finds: mergeBrandFinds(before, fresh, caps.kept) }); }
      catch (error) { log("Brand finds not saved", error?.name || "Error"); report.stopped = "NO_SAVE"; }
    }
    return report;
  };
}
