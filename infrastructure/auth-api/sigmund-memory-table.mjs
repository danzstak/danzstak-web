// Sigmund's own memory: the table DANZSTAK-Sigmund (docs/sigmund-training/finder.md Part 3; owner 13 Dec: "sigmund may
// need its own dbase to remember shit"). Part 3a: the table (infrastructure/sigmund-finder/template.yaml), its keys, its
// rules and the guard every write goes through. Part 3b moves the finder's ledger (sigmund#seen:<host>), run log and
// kill switch here from DANZSTAK-Sessions. (The members' chats with Sigmund are another memory: sigmund-memory.mjs.)
//
// Rules this module keeps, whatever it is asked to write:
// - Never an email address, a phone number, a person's name or page text. The guard refuses (throws MemoryRefused on)
//   any item that holds an address or a phone number anywhere, nested values and field names included, any string over
//   TEXT_MAX characters, or a field made for a contact or a page (email, phone, contactName, text, html…). The refusal
//   never repeats the value it refused.
// - Ties are between organisations only: a host to another host, never a person, a social profile or a listing site.
// - The owner's correction (place#<host> / owner) is read before the judge and wins over it.
// - Each look's log is kept 2 years and each run log 180 days: expiresAt, in epoch seconds, for the table's TTL.
// - Rest: a search used 3 times in a row with nothing new rests 60 days; a site that refused us (403, 429, robots.txt)
//   rests 90 days; a place checked by hand or by him is not read again before its recheckAfter (30 days, or the judge
//   code's own recheck time when the finder gives one).
//
// Everything outside (the table, the clock) is passed in, so all of it is testable offline (test-sigmund-memory-table.cjs).
//   store: get(key) → item | null, getMany(keys) → [item], put(item), query(pk, { prefix, limit }) → [item]
//   (dynamoMemoryStore builds it from an injected DynamoDB client and its commands; no AWS SDK import here.)

import { JUDGE_CODES, LANES, RECHECK_DAYS as CODE_RECHECK_DAYS, VERIFY_KINDS, baseDomain, hostOf, notOwnSite } from "./sigmund-finder.mjs";
import { CONNECTOR_NAMES, connectorKey } from "./sigmund-connectors.mjs";
import { ANSWERS, DID } from "./sigmund-inbox.mjs";
import { pathFingerprint as pathFingerprintOf } from "./sigmund-watch.mjs";

export const MEMORY_TABLE = "DANZSTAK-Sigmund";
export const TEXT_MAX = 500; // the longest string an item may hold; anything longer is page text
export const REASON_MAX = 200; // the judge's short reason on place#<host> / now
export const LOG_DAYS = 730; // place#<host> / log#<time>: 2 years
export const RUN_DAYS = 180; // run#<date> / <time>
export const REPLY_DAYS = 730; // reply / <fingerprint>: one reply read from the inbox, 2 years
export const RECHECK_DAYS = 30; // a place checked by hand or by him is not read again before this (the 30-day recheck)
export const SEARCH_EMPTY_USES = 3; // a search used this many times in a row with nothing new…
export const SEARCH_REST_DAYS = 60; // …rests this long; a city used up for a lane rests as long
export const SITE_REST_DAYS = 90; // a site that refused us
export const KINDS = VERIFY_KINDS;
export const LESSON_LANES = Object.freeze(LANES.map(lane => lane.lane));
export const CONTACT_VERDICTS = Object.freeze(["verified", "maybe-person", "free-mail", "no-mx", "held", "suppressed", "none-on-site", "dach-held"]);
// The owner's corrections (Admin → Sigmund, Part 4): Closed, Not this kind (and the right one), Wrong city (and the
// right one), Never look again. One correction per place; a new one replaces the last.
export const CORRECTIONS = Object.freeze(["closed", "wrong_kind", "wrong_city", "never"]);
// What ties two places, as read on their own sites.
export const TIES = Object.freeze(["books_at", "sells_tickets_for", "plays", "presents", "writes_about", "same_owner"]);
export const SITE_OUTCOMES = Object.freeze(["refused", "robots", "down"]);
export const REFUSED_STATUSES = Object.freeze([403, 429]);
// Who edited the brain or the switch: a role, never a person's name.
export const EDITORS = Object.freeze(["owner", "managing-session", "sigmund"]);

const DAY_MS = 86400000;
const TASK_ID = /^[a-f0-9]{12}$/; // the same ids sigmund-tasks.mjs gives
const FOUND_BY = /^(?:owner|sigmund(?:-[a-z]{1,20}){0,3}|claude(?:-[a-z]{1,20}){1,4})$/;
const BRAIN_PARTS = /^(?:cities|lanes|templates|cursor#[a-z_]{1,40})$/;

export class MemoryRefused extends Error {
  constructor(why, where = "") {
    super(`Sigmund's memory refused the write: ${why}${where ? ` (${where})` : ""}`);
    this.name = "MemoryRefused";
    this.why = why;
    this.where = where;
  }
}

const toMs = at => {
  const ms = typeof at === "number" ? at : at instanceof Date ? at.getTime() : Date.parse(String(at || ""));
  if (!Number.isFinite(ms)) throw new MemoryRefused("not a time");
  return ms;
};
const iso = at => new Date(toMs(at)).toISOString();
const addDays = (at, days) => new Date(toMs(at) + days * DAY_MS).toISOString();
const expiresAt = (at, days) => Math.floor(toMs(at) / 1000) + days * 86400;
const count = value => (Number.isFinite(Number(value)) && Number(value) > 0 ? Math.floor(Number(value)) : 0);

// ---- Keys: one builder for each row of the spec's table ----------------------------------------------------------
const hostKey = value => {
  const host = hostOf(value);
  if (!host) throw new MemoryRefused("not a host");
  return host;
};
const part = (value, what, max = 200) => {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!text || text.length > max || /[#\u0000-\u001f\u007f]/.test(text)) throw new MemoryRefused(`bad ${what}`);
  return text;
};
const laneKey = lane => {
  if (!LESSON_LANES.includes(lane)) throw new MemoryRefused("unknown lane");
  return lane;
};
const taskKey = id => {
  if (!TASK_ID.test(String(id || ""))) throw new MemoryRefused("bad task id");
  return id;
};
const dateKey = date => {
  const text = String(date || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || iso(`${text}T00:00:00Z`).slice(0, 10) !== text) throw new MemoryRefused("bad date");
  return text;
};
export const keys = Object.freeze({
  placeNow: host => ({ pk: `place#${hostKey(host)}`, sk: "now" }),
  placeLog: (host, at) => ({ pk: `place#${hostKey(host)}`, sk: `log#${iso(at)}` }),
  placeOwner: host => ({ pk: `place#${hostKey(host)}`, sk: "owner" }),
  placeTie: (host, other) => ({ pk: `place#${hostKey(host)}`, sk: `tie#${hostKey(other)}` }),
  taskCard: id => ({ pk: `task#${taskKey(id)}`, sk: "card" }),
  taskProgress: id => ({ pk: `task#${taskKey(id)}`, sk: "progress" }),
  lessonSearch: (lane, city, template) => ({ pk: "lesson#search", sk: `${laneKey(lane)}#${part(city, "city", 80)}#${part(template, "template")}` }),
  lessonCity: (lane, city) => ({ pk: "lesson#city", sk: `${laneKey(lane)}#${part(city, "city", 80)}` }),
  lessonSite: host => ({ pk: "lesson#site", sk: hostKey(host) }),
  brain: name => {
    if (!BRAIN_PARTS.test(String(name || ""))) throw new MemoryRefused("unknown brain part");
    return { pk: "brain", sk: name };
  },
  brainHistory: at => ({ pk: "brain#history", sk: iso(at) }),
  dayUsage: date => ({ pk: `day#${dateKey(date)}`, sk: "usage" }),
  runLog: at => ({ pk: `run#${iso(at).slice(0, 10)}`, sk: iso(at) }),
  settingsSwitch: () => ({ pk: "settings", sk: "switch" }),
  // settings / connector#<name>: one connector's switch (sigmund-connectors.mjs). Only the connectors on its list.
  settingsConnector: name => {
    if (!CONNECTOR_NAMES.includes(name)) throw new MemoryRefused("unknown connector");
    return connectorKey(name);
  },
  // reply / <fingerprint>: one reply to a DanzStak send, read from the inbox (sigmund-inbox.mjs). The fingerprint is
  // 16 hex characters of a hash of the mailbox's own message id, so a reply is read once.
  reply: fp => {
    if (!REPLY_FP.test(String(fp || ""))) throw new MemoryRefused("bad reply fingerprint");
    return { pk: "reply", sk: fp };
  },
  // site#<host> / now: one site DanzStak touched, as the watch last read it (sigmund-watch.mjs; finder.md Part 13).
  siteNow: host => ({ pk: `site#${hostKey(host)}`, sk: "now" }),
  // mention#<host> / path#<fingerprint>: one page on that site that names DanzStak or the owner. The fingerprint is 16
  // hex characters of a hash of the page's address, so a page is kept once.
  mention: (host, fp) => {
    if (!REPLY_FP.test(String(fp || ""))) throw new MemoryRefused("bad page fingerprint");
    return { pk: `mention#${hostKey(host)}`, sk: `path#${fp}` };
  }
});

// The shapes the guard lets in: only the spec's rows.
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const HOST = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
const REPLY_FP = /^[a-f0-9]{16}$/;
function keyShape(pk, sk) {
  if (typeof pk !== "string" || typeof sk !== "string" || !pk || !sk) return false;
  if (pk.startsWith("place#")) return HOST.test(pk.slice(6)) && (["now", "owner"].includes(sk) || (sk.startsWith("log#") && ISO.test(sk.slice(4))) || (sk.startsWith("tie#") && HOST.test(sk.slice(4))));
  if (pk.startsWith("task#")) return TASK_ID.test(pk.slice(5)) && ["card", "progress"].includes(sk);
  if (pk === "lesson#search") return /^[a-z_]+#[^#]{1,80}#[^#]{1,200}$/.test(sk) && LESSON_LANES.includes(sk.split("#")[0]);
  if (pk === "lesson#city") return /^[a-z_]+#[^#]{1,80}$/.test(sk) && LESSON_LANES.includes(sk.split("#")[0]);
  if (pk === "lesson#site") return HOST.test(sk);
  if (pk === "brain") return BRAIN_PARTS.test(sk);
  if (pk === "brain#history") return ISO.test(sk);
  if (/^day#\d{4}-\d{2}-\d{2}$/.test(pk)) return sk === "usage";
  if (/^run#\d{4}-\d{2}-\d{2}$/.test(pk)) return ISO.test(sk) && sk.startsWith(pk.slice(4));
  if (pk === "settings") return sk === "switch" || (sk.startsWith("connector#") && CONNECTOR_NAMES.includes(sk.slice(10)));
  if (pk === "reply") return REPLY_FP.test(sk);
  if (pk.startsWith("site#")) return HOST.test(pk.slice(5)) && sk === "now";
  if (pk.startsWith("mention#")) return HOST.test(pk.slice(8)) && sk.startsWith("path#") && REPLY_FP.test(sk.slice(5));
  return false;
}

// ---- The guard ---------------------------------------------------------------------------------------------------
// Fields made to hold a contact, a person or a page. The place's own name is not one of these (brain cities have a
// name), but nothing in the table holds a person's name: ties are host to host and editors are roles.
const CONTACT_FIELD = /^(?:e-?mails?|emailAddress|to|phones?|phoneNumber|tel|telephone|mobile|fax|whatsapp|contact(?:Email|Name|Phone|Person)|person|people|personName|firstName|lastName|fullName|text|html|body|snippet|pageText|content)$/i;
const EMAIL = /[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+\.[a-z]{2,}/i;
// Dates and times are not phone numbers ("2026-12-13", "2026-12-13T03:00:00.000Z"), nor are task ids in a key.
const STAMP = /\b\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?\b/g;
const TASK_REF = /\btask[#:][a-f0-9]{12}\b/g;
// 7 to 15 digits, with spaces, dots, dashes, slashes or brackets between them, not inside a word.
const PHONE = /(?<![\w+])\+?\d(?:[\s().\/-]{0,2}\d){6,14}(?!\w)/;
function textProblem(raw, field = "") {
  const value = String(raw);
  if (value.length > TEXT_MAX) return "page text";
  const plain = value
    .replace(/%40|&#0*64;|&#x0*40;|&commat;/gi, "@")
    .replace(/\s*[[({]\s*at\s*[\])}]\s*/gi, "@")
    .replace(/\s*[[({]\s*dot\s*[\])}]\s*/gi, ".");
  if (/mailto:/i.test(plain) || EMAIL.test(plain)) return "an email address";
  if (/\b(?:tel|callto|sms):/i.test(plain)) return "a phone number";
  if (/^https?:\/\//i.test(value.trim())) return ""; // a page address: its path may carry long numbers
  if (["id", "taskId", "foundForTask"].includes(field) && TASK_ID.test(value)) return "";
  return PHONE.test(plain.replace(TASK_REF, " ").replace(STAMP, " ")) ? "a phone number" : "";
}
function walk(value, where, depth) {
  if (depth > 8) throw new MemoryRefused("nested too deep", where);
  if (value === null || value === undefined || typeof value === "boolean") return;
  if (typeof value === "number") { if (!Number.isFinite(value)) throw new MemoryRefused("not a number", where); return; }
  if (typeof value === "string") { const problem = textProblem(value, where.split(".").at(-1)); if (problem) throw new MemoryRefused(problem, where); return; }
  if (Array.isArray(value)) { value.forEach((item, at) => walk(item, `${where}[${at}]`, depth + 1)); return; }
  if (typeof value === "object") {
    for (const [field, inner] of Object.entries(value)) {
      // A judge code (PERSON, OK…) names a count in a run's report, never a contact; what it holds is still checked.
      if (CONTACT_FIELD.test(field) && !JUDGE_CODES.includes(field)) throw new MemoryRefused("a contact, person or page field", `${where}.${field}`);
      if (textProblem(field)) throw new MemoryRefused(`${textProblem(field)} in a field name`, where);
      walk(inner, `${where}.${field}`, depth + 1);
    }
    return;
  }
  throw new MemoryRefused("not a value", where);
}
// Every write goes through this. Throws MemoryRefused; returns the item when it may be kept.
export function guardItem(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new MemoryRefused("not an item");
  if (!keyShape(item.pk, item.sk)) throw new MemoryRefused("not one of the table's rows");
  walk(item, "item", 0);
  if (item.sk.startsWith("tie#")) tieProblem(item.pk.slice(6), item.sk.slice(4), item.tie);
  return item;
}
// Organisations only: a tie is host to host, never to a person, a social profile, a listing site or itself.
function tieProblem(host, other, tie) {
  if (!TIES.includes(tie)) throw new MemoryRefused("unknown tie");
  if (other === host || baseDomain(other) === baseDomain(host)) throw new MemoryRefused("a tie to itself");
  if (notOwnSite(other) || notOwnSite(host)) throw new MemoryRefused("a tie to a person or a platform, not an organisation");
}

// ---- Items: one builder for each row ----------------------------------------------------------------------------
const ownPage = (url, ...hosts) => {
  if (!url) return "";
  const host = /^https?:\/\//i.test(String(url)) ? hostOf(url) : "";
  if (!host || !hosts.some(own => baseDomain(own) === baseDomain(host))) throw new MemoryRefused("a page that is not the place's own");
  return String(url).slice(0, 300);
};
const foundViaOk = via => /^(?:search|station|hand|directory|list|task:[a-f0-9]{12})$/.test(via) || (via.startsWith("link:") && hostOf(via.slice(5)) === via.slice(5));

// place#<host> / now: the latest look. Replaces sigmund#seen:<host> (3b).
export function placeNowItem({ host, kind = "", code = "", reason = "", at, foundBy = "sigmund", foundVia = "search", contactVerdict = "", contactCheckedAt = "", readOn = "", recheckAfter = "" }) {
  const key = keys.placeNow(host), own = key.pk.slice(6), atIso = iso(at);
  if (kind && !KINDS.includes(kind)) throw new MemoryRefused("unknown kind");
  if (code && !JUDGE_CODES.includes(code)) throw new MemoryRefused("unknown judge code");
  if (contactVerdict && !CONTACT_VERDICTS.includes(contactVerdict)) throw new MemoryRefused("unknown contact verdict");
  if (!FOUND_BY.test(foundBy)) throw new MemoryRefused("unknown finder");
  if (!foundViaOk(String(foundVia))) throw new MemoryRefused("unknown way it was found");
  return {
    ...key, host: own, kind, code, reason: String(reason || "").replace(/\s+/g, " ").trim().slice(0, REASON_MAX), at: atIso, foundBy, foundVia,
    contactVerdict, contactCheckedAt: contactCheckedAt ? iso(contactCheckedAt) : "", readOn: ownPage(readOn, own),
    recheckAfter: recheckAfter ? iso(recheckAfter) : addDays(atIso, CODE_RECHECK_DAYS[code] || RECHECK_DAYS)
  };
}
// place#<host> / log#<time>: each look, the code and the verdict only. Kept 2 years.
export function placeLogItem({ host, at, code = "", verdict = "" }) {
  if (code && !JUDGE_CODES.includes(code)) throw new MemoryRefused("unknown judge code");
  if (verdict && !CONTACT_VERDICTS.includes(verdict)) throw new MemoryRefused("unknown contact verdict");
  return { ...keys.placeLog(host, at), code, verdict, expiresAt: expiresAt(at, LOG_DAYS) };
}
// place#<host> / owner: the owner's correction.
export function ownerCorrectionItem({ host, correction, kind = "", city = "", at }) {
  if (!CORRECTIONS.includes(correction)) throw new MemoryRefused("unknown correction");
  const item = { ...keys.placeOwner(host), correction, at: iso(at), by: "owner" };
  if (correction === "wrong_kind") { if (!KINDS.includes(kind)) throw new MemoryRefused("the right kind is missing"); item.kind = kind; }
  if (correction === "wrong_city") item.city = part(city, "city", 80);
  return item;
}
// place#<host> / tie#<other host>: what ties two organisations, where he read it and when.
export function tieItem({ host, other, tie, readOn = "", at }) {
  const key = keys.placeTie(host, other), own = key.pk.slice(6), theirs = key.sk.slice(4);
  tieProblem(own, theirs, tie);
  return { ...key, tie, readOn: ownPage(readOn, own, theirs), at: iso(at) };
}
// task#<id> / card and / progress: a task from Admin → Sigmund (Part 4).
export const taskCardItem = (id, card, at) => ({ ...keys.taskCard(id), card: card || {}, at: iso(at) });
export const taskProgressItem = (id, progress, at) => ({ ...keys.taskProgress(id), progress: progress || {}, at: iso(at) });
// brain / cities, lanes, templates, cursor#<lane>, and each edit as brain#history / <time>, with who (a role) and when.
const editor = by => { if (!EDITORS.includes(by)) throw new MemoryRefused("unknown editor"); return by; };
export const brainItem = (name, value, at, by) => ({ ...keys.brain(name), value, at: iso(at), by: editor(by) });
export const brainHistoryItem = (name, value, at, by) => ({ ...keys.brainHistory(at), part: keys.brain(name).sk, value, by: editor(by) });
// day#<date> / usage: searches, model calls and US$ that day, as the run counts them: whole counts only, US$ to a tenth
// of a cent; anything that isn't a number is left out.
export function dayUsageItem(date, usage = {}) {
  const item = keys.dayUsage(date);
  for (const [field, value] of Object.entries(usage || {})) {
    if (field in item || !/^[a-z][A-Za-z]{0,30}$/.test(field) || typeof value !== "number" || !Number.isFinite(value)) continue;
    item[field] = field === "usd" ? Math.round(Math.max(0, value) * 1000) / 1000 : count(value);
  }
  return item;
}
// run#<date> / <time>: the run log, counts only. Kept 180 days.
export const runLogItem = (at, report) => ({ ...keys.runLog(at), report: report || {}, expiresAt: expiresAt(at, RUN_DAYS) });
// settings / switch: the kill switch (finderEnabled), moved from ops#sigmund in 3b. Missing means off.
export const switchItem = ({ enabled, at, by }) => ({ ...keys.settingsSwitch(), finderEnabled: enabled === true, at: iso(at), by: editor(by) });
// settings / connector#<name>: a connector's switch (finder.md Part 8): on or off, when, and who (a role). Never a key.
export const connectorItem = ({ name, on, at, by }) => ({ ...keys.settingsConnector(name), on: on === true, at: iso(at), by: editor(by) });
// reply / <fingerprint>: what he kept of one reply. When it came, the place's host when it is a place DanzStak has ("" when
// not), the kind of answer, what he did, and whether the sender was in a held country or looked like a person. Never the
// words, a name, a signature or an address (the guard refuses those anyway). Kept 2 years.
export function replyItem({ fp, at, place = "", answer, did = [], dach = false, personal = false }) {
  if (!ANSWERS.includes(answer)) throw new MemoryRefused("unknown answer");
  const done = [...new Set(Array.isArray(did) ? did : [did])];
  if (!done.length || done.some(value => !DID.includes(value))) throw new MemoryRefused("unknown action");
  const host = place ? hostOf(place) : "";
  if (place && (!host || host !== String(place).toLowerCase())) throw new MemoryRefused("not a host");
  return { ...keys.reply(fp), at: iso(at), place: host, answer, did: done, dach: dach === true, personal: personal === true, expiresAt: expiresAt(at, REPLY_DAYS) };
}

// ---- Rest ---------------------------------------------------------------------------------------------------------
// site#<host> / now: the kinds of touch, first and last dates, the last read, how it went (read, blocked, down, moved),
// the site it moved to, how many mentions he has kept there, and its desk-change flag (Part 13 point 3: moved, closed or
// desk, a reason word and the day first seen; sigmund-watch.mjs siteChange). No address, person or page text.
const WATCH_STATE = /^(?:read|blocked|down|moved)$/, TOUCH_KIND = /^[a-z]{1,20}$/;
const SITE_CHANGE = { moved: ["home"], closed: ["down-twice", "parked"], desk: ["gone", "moved", "no-address"] };
export function siteNowItem({ host, kinds = [], firstAt = "", lastAt = "", lastReadAt, state, movedTo = "", mentions = 0, change = "", changeWhy = "", changedAt = "" }) {
  if (!WATCH_STATE.test(String(state || ""))) throw new MemoryRefused("unknown watch state");
  const list = (Array.isArray(kinds) ? kinds : []).map(String);
  if (list.length > 10 || list.some(kind => !TOUCH_KIND.test(kind))) throw new MemoryRefused("bad touch kinds");
  const moved = movedTo ? hostOf(movedTo) : "";
  if (movedTo && !moved) throw new MemoryRefused("moved to something that is not a host");
  if (change && !(Object.hasOwn(SITE_CHANGE, change) && SITE_CHANGE[change].includes(changeWhy))) throw new MemoryRefused("unknown site change");
  return { ...keys.siteNow(host), host: hostOf(host), kinds: list, firstAt: firstAt ? iso(firstAt) : "", lastAt: lastAt ? iso(lastAt) : "", lastReadAt: iso(lastReadAt), state, movedTo: moved, mentions: count(mentions),
    change: change || "", changeWhy: change ? changeWhy : "", changedAt: change ? iso(changedAt || lastReadAt) : "" };
}
// mention#<host> / path#<fp>: the page (the site's own https address), its own title cut to 120 characters, which term
// matched and when he found it. No quote from the page.
export function mentionItem({ host, fp, page, title = "", term, foundAt }) {
  const site = hostKey(host);
  const own = String(page || "");
  if (!/^https:\/\//i.test(own) || !hostOf(own) || baseDomain(hostOf(own)) !== baseDomain(site)) throw new MemoryRefused("a page that is not the site's own");
  return { ...keys.mention(site, fp), host: site, page: own.slice(0, 400), title: String(title || "").replace(/\s+/g, " ").trim().slice(0, 120), term: part(term, "term", 80), foundAt: iso(foundAt) };
}

export const resting = (lesson, now) => Boolean(lesson?.restUntil) && Date.parse(lesson.restUntil) > toMs(now);
// lesson#search: how often a search was used, what it found and kept, when. 3 uses in a row with nothing new: 60 days off.
export function searchLesson(prev, { lane, city, template, at, found = 0, kept = 0 }) {
  const base = prev || {}, atIso = iso(at);
  let emptyInRow = count(found) ? 0 : count(base.emptyInRow) + 1, restUntil = base.restUntil || "";
  if (emptyInRow >= SEARCH_EMPTY_USES) { restUntil = addDays(atIso, SEARCH_REST_DAYS); emptyInRow = 0; }
  return { ...keys.lessonSearch(lane, city, template), uses: count(base.uses) + 1, found: count(base.found) + count(found), kept: count(base.kept) + count(kept), emptyInRow, lastUsedAt: atIso, restUntil };
}
// lesson#city: new places per search; restUntil once the city is used up for the lane.
export function cityLesson(prev, { lane, city, at, searches = 1, found = 0, usedUp = false }) {
  const base = prev || {}, atIso = iso(at);
  const total = count(base.searches) + count(searches), places = count(base.found) + count(found);
  return { ...keys.lessonCity(lane, city), searches: total, found: places, perSearch: total ? Math.round((places / total) * 100) / 100 : 0, lastUsedAt: atIso, restUntil: usedUp ? addDays(atIso, SEARCH_REST_DAYS) : base.restUntil || "" };
}
// A city is used up for a lane when it has searches and every one of them is resting.
export const cityUsedUp = (searchLessons, now) => Array.isArray(searchLessons) && searchLessons.length > 0 && searchLessons.every(lesson => resting(lesson, now));
// What a site's answer means for its lesson: 403 or 429 is a refusal, no answer or a 5xx is down.
export function siteOutcome(status) {
  const code = Number(status);
  if (REFUSED_STATUSES.includes(code)) return "refused";
  return !code || code >= 500 ? "down" : "";
}
// lesson#site: refused, robots or down, how often; a site that refused us (or whose robots.txt says no) rests 90 days.
export function siteLesson(prev, { host, at, outcome }) {
  if (!SITE_OUTCOMES.includes(outcome)) throw new MemoryRefused("unknown site outcome");
  const base = prev || {}, atIso = iso(at);
  const item = { ...keys.lessonSite(host), refused: count(base.refused), robots: count(base.robots), down: count(base.down), last: outcome, lastAt: atIso, restUntil: base.restUntil || "" };
  item[outcome] += 1;
  if (outcome !== "down") item.restUntil = addDays(atIso, SITE_REST_DAYS);
  return item;
}
// Whether a place may be read now: the owner's Closed or Never first, then a resting site, then its recheck date.
export function mayRead(now, { place = null, owner = null, site = null } = {}) {
  if (owner?.correction === "never" || owner?.correction === "closed") return { read: false, why: owner.correction };
  if (resting(site, now)) return { read: false, why: "site-rests" };
  if (place?.recheckAfter && Date.parse(place.recheckAfter) > toMs(now)) return { read: false, why: "recheck" };
  return { read: true, why: "" };
}

// ---- The owner's correction wins over the judge -----------------------------------------------------------------
// Closed and Never mean the judge is not asked at all.
export const skipsJudge = owner => owner?.correction === "closed" || owner?.correction === "never";
// Given the owner's correction (or none) and the judge's answer (or none), the outcome. The correction settles what it
// covers (closed, never, the kind, the city); the judge still decides the rest (a date, intake, the contact page).
export function applyCorrection(owner, judged) {
  if (!owner || !CORRECTIONS.includes(owner.correction)) return judged ? { ...judged, by: "judge" } : null;
  if (skipsJudge(owner)) return { code: owner.correction === "closed" ? "CLOSED" : "NEVER", keep: false, by: "owner", correction: owner.correction };
  const out = { ...(judged || { code: "" }), by: "owner", correction: owner.correction };
  if (owner.correction === "wrong_kind" && KINDS.includes(owner.kind)) out.kind = owner.kind;
  if (owner.correction === "wrong_city" && owner.city) out.city = owner.city;
  return out;
}

// ---- The memory, over an injected store --------------------------------------------------------------------------
const id = item => `${item.pk}\u0000${item.sk}`;
export function createSigmundMemory({ store, clock = Date.now }) {
  const write = async item => { guardItem(item); await store.put(item); return item; };
  async function place(host) {
    const wanted = [keys.placeNow(host), keys.placeOwner(host), keys.lessonSite(host)];
    const found = new Map((await store.getMany(wanted)).filter(Boolean).map(item => [id(item), item]));
    const [now, owner, site] = wanted.map(key => found.get(id(key)) || null);
    return { place: now, owner, site };
  }
  return {
    write,
    place,
    async mayRead(host) { return mayRead(clock(), await place(host)); },
    // The owner's correction is read first: Closed or Never and the judge is never called; otherwise his word wins.
    async judge(host, ask) {
      const owner = await store.get(keys.placeOwner(host));
      return applyCorrection(owner, skipsJudge(owner) ? null : await ask());
    },
    async rememberLook(look) {
      const now = placeNowItem({ ...look, at: look.at ?? clock() });
      await write(now);
      await write(placeLogItem({ host: now.host, at: now.at, code: now.code, verdict: now.contactVerdict }));
      return now;
    },
    correct: async (host, correction) => write(ownerCorrectionItem({ ...correction, host, at: clock() })),
    addTie: async tie => write(tieItem({ ...tie, at: tie.at ?? clock() })),
    async searchUsed(use) { const key = keys.lessonSearch(use.lane, use.city, use.template); return write(searchLesson(await store.get(key), { ...use, at: use.at ?? clock() })); },
    async cityUsed(use) { const key = keys.lessonCity(use.lane, use.city); return write(cityLesson(await store.get(key), { ...use, at: use.at ?? clock() })); },
    async siteAnswered(host, outcome) { return write(siteLesson(await store.get(keys.lessonSite(host)), { host, outcome, at: clock() })); },
    logRun: async (at, report) => write(runLogItem(at, report)),
    // The inbox (sigmund-inbox.mjs): a reply already read, and what he kept of one.
    replySeen: async fp => Boolean(await store.get(keys.reply(fp))),
    keepReply: async reply => write(replyItem({ ...reply, at: reply.at ?? clock() })),
    // The watch (sigmund-watch.mjs): a site as he last read it, and a mention: "new" when kept now, "known" when he had it.
    // A title his guard refuses (an address or a phone in it) is dropped and the mention kept without it.
    watchedSite: async site => write(siteNowItem(site)),
    async keepMention({ host, page, title = "", term, foundAt }) {
      const item = mentionItem({ host, fp: pathFingerprintOf(page), page, title, term, foundAt: foundAt ?? clock() });
      if (await store.get({ pk: item.pk, sk: item.sk })) return "known";
      try { await write(item); } catch (error) { if (!(error instanceof MemoryRefused) || !item.title) throw error; await write({ ...item, title: "" }); }
      return "new";
    },
    logs: (host, limit = 50) => store.query(keys.placeNow(host).pk, { prefix: "log#", limit }),
    ties: (host, limit = 100) => store.query(keys.placeNow(host).pk, { prefix: "tie#", limit })
  };
}

// ---- DynamoDB, injected ----------------------------------------------------------------------------------------
const toAttr = value => {
  if (value === null || value === undefined) return { NULL: true };
  if (typeof value === "string") return { S: value };
  if (typeof value === "number") return { N: String(value) };
  if (typeof value === "boolean") return { BOOL: value };
  if (Array.isArray(value)) return { L: value.map(toAttr) };
  return { M: toMap(value) };
};
const toMap = object => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined).map(([field, value]) => [field, toAttr(value)]));
const fromAttr = attr => ("S" in attr ? attr.S : "N" in attr ? Number(attr.N) : "BOOL" in attr ? attr.BOOL : "NULL" in attr ? null : "L" in attr ? attr.L.map(fromAttr) : "M" in attr ? fromMap(attr.M) : undefined);
const fromMap = map => Object.fromEntries(Object.entries(map || {}).map(([field, attr]) => [field, fromAttr(attr)]));
export const marshal = toMap;
export const unmarshal = fromMap;
// The store over DynamoDB: GetItem, BatchGetItem, PutItem and Query on this one table (the finder's role allows no
// more). put() runs the guard as well, so a caller that skips createSigmundMemory still can't write what is refused.
export function dynamoMemoryStore({ db, commands, tableName = MEMORY_TABLE }) {
  const { GetItemCommand, PutItemCommand, BatchGetItemCommand, QueryCommand } = commands;
  const keyOf = ({ pk, sk }) => ({ pk: { S: pk }, sk: { S: sk } });
  return {
    async get(key) { const item = (await db.send(new GetItemCommand({ TableName: tableName, Key: keyOf(key) }))).Item; return item ? fromMap(item) : null; },
    async getMany(list) {
      const out = [];
      for (let start = 0; start < list.length; start += 100) {
        let wanted = list.slice(start, start + 100).map(keyOf);
        for (let tries = 0; wanted.length && tries < 3; tries += 1) {
          const answer = await db.send(new BatchGetItemCommand({ RequestItems: { [tableName]: { Keys: wanted } } }));
          out.push(...(answer.Responses?.[tableName] || []).map(fromMap));
          wanted = answer.UnprocessedKeys?.[tableName]?.Keys || [];
        }
      }
      return out;
    },
    async put(item) { guardItem(item); await db.send(new PutItemCommand({ TableName: tableName, Item: toMap(item) })); },
    async query(pk, { prefix = "", limit = 50 } = {}) {
      const out = [];
      let from;
      do {
        const answer = await db.send(new QueryCommand({
          TableName: tableName, KeyConditionExpression: prefix ? "pk = :pk AND begins_with(sk, :prefix)" : "pk = :pk",
          ExpressionAttributeValues: prefix ? { ":pk": { S: pk }, ":prefix": { S: prefix } } : { ":pk": { S: pk } },
          Limit: Math.max(1, limit - out.length), ...(from ? { ExclusiveStartKey: from } : {})
        }));
        out.push(...(answer.Items || []).map(fromMap));
        from = answer.LastEvaluatedKey;
      } while (from && out.length < limit);
      return out;
    }
  };
}
