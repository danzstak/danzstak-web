"use strict";
// Address shape, shared inboxes and free-mail domains. The washer already does the full offline clean; these are the
// few checks the verifier needs so it never opens a connection for an address that can't exist.
const { domainToASCII } = require("node:url");
const crypto = require("node:crypto");

// Shared inboxes (several people or a desk read them). Venues, labels and stations are reached this way, so a shared
// inbox is flagged, never rejected.
const SHARED = new Set([
  "info", "booking", "bookings", "sales", "support", "contact", "contacts", "hello", "hi", "office", "admin", "team",
  "press", "media", "pr", "management", "mgmt", "events", "event", "music", "label", "labels", "shop", "store", "orders",
  "help", "helpdesk", "enquiries", "enquiry", "inquiries", "inquiry", "mail", "marketing", "promo", "promotions", "radio",
  "studio", "tickets", "ticketing", "jobs", "careers", "hr", "accounts", "accounting", "billing", "finance", "newsletter",
  "demo", "demos", "submissions", "submit", "licensing", "sync", "agency", "artists", "service", "customerservice",
  "office", "reception", "general", "venue", "bar", "talent", "programming", "promoter", "promotion", "webmaster"
]);

const FREE = [
  /^gmail\.com$/, /^googlemail\.com$/, /^(yahoo|ymail|rocketmail)\.[a-z.]+$/, /^(hotmail|outlook|live|msn|windowslive)\.[a-z.]+$/,
  /^aol\.[a-z.]+$/, /^(icloud|me|mac)\.com$/, /^gmx\.[a-z.]+$/, /^web\.de$/, /^libero\.it$/, /^virgilio\.it$/, /^tiscali\.it$/,
  /^alice\.it$/, /^tin\.it$/, /^(orange|wanadoo|free|laposte|sfr)\.fr$/, /^(protonmail\.(com|ch)|proton\.me|pm\.me)$/,
  /^(mail|yandex|rambler)\.ru$/, /^yandex\.[a-z]+$/, /^zoho\.com$/, /^mail\.com$/, /^(comcast|verizon|att|sbcglobal|cox|charter)\.net$/,
  /^t-online\.de$/, /^seznam\.cz$/, /^wp\.pl$/, /^o2\.pl$/, /^interia\.pl$/, /^qq\.com$/, /^163\.com$/, /^naver\.com$/, /^hushmail\.com$/,
  /^fastmail\.[a-z]+$/, /^tutanota\.[a-z]+$/, /^bigpond\.com$/, /^shaw\.ca$/, /^rogers\.com$/, /^btinternet\.com$/, /^sky\.com$/, /^ziggo\.nl$/, /^planet\.nl$/
];

const LOCAL = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

// -> { ok, key, local, domain } ; key is the lower-cased address used for the cache.
function normalize(raw) {
  const text = String(raw || "").trim().replace(/^mailto:/i, "");
  const at = text.lastIndexOf("@");
  if (at < 1 || at === text.length - 1 || text.indexOf("@") !== at) return { ok: false, reason: "bad_syntax" };
  const local = text.slice(0, at);
  const domain = domainToASCII(text.slice(at + 1).toLowerCase().replace(/\.$/, ""));
  if (!domain || local.length > 64 || domain.length > 253 || !LOCAL.test(local)) return { ok: false, reason: "bad_syntax" };
  const labels = domain.split(".");
  if (labels.length < 2 || !labels.every(l => LABEL.test(l)) || !/^([a-z]{2,63}|xn--[a-z0-9-]+)$/.test(labels.at(-1))) return { ok: false, reason: "bad_syntax" };
  return { ok: true, key: `${local.toLowerCase()}@${domain}`, local, domain };
}

// "booking", "booking+eu", "info.paris", "customer.service" are shared; "mike.press" is a person.
function isShared(local) {
  const base = String(local).toLowerCase().replace(/\+.*$/, "");
  return SHARED.has(base.replace(/[._-]/g, "")) || SHARED.has(base.split(/[._-]/)[0]);
}
const isFree = domain => FREE.some(re => re.test(domain));

// A made-up mailbox nobody has, to see whether the domain says yes to everything.
const randomLocal = () => `x${crypto.randomBytes(9).toString("hex")}`;

module.exports = { normalize, isShared, isFree, randomLocal, SHARED };
