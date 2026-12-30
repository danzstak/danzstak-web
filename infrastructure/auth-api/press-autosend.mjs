// Sigmund sends the press release to every verified outlet (owner 25 Dec 2026: "Every time Sigmund verify a news out
// Sigmund needs to send a press release to that outlet", "The Dec 30 story", "Yes every outlet get the release",
// "So as soon as the outlet goes in the dbase a press release goes out to that outlet").
//
// This file holds the pure rules; press-autosend-lambda.mjs wires them to AWS. Rules it keeps:
// - One release at a time (RELEASE). It goes out only once its Signal story is published: before that, nothing sends.
// - Who: every address in the private contact store (contacts/outlets.json) whose verdict is "verified" and whose row in
//   the directory is still verified and not rejected or left (owner 25 Dec: "Deliver to all addresses"; the DACH
//   addresses go too). Only an address on the shared suppression list (unsubscribed, bounced, complained) never goes.
// - Each outlet gets each release once, ever: the send ledger is written (with a condition) before the email goes; a
//   send that SES refuses gives the slot back. Once SES has taken the email, the slot is never given back, even if
//   recording it fails (the claimed row keeps it out of every later run). An address listed under two sites gets it once.
// - Newly verified outlets go first, within the hour. Outlets verified before go BACKLOG_PER_DAY a San Francisco day.
// - Brakes: no send after any complaint on this release; no send once bounces pass BOUNCE_BRAKE of a batch of at least
//   BRAKE_MIN. A braked day waits for the next one; the owner hears about it in the report.
// - Every email: From press@danzstak.com, DanzStak's postal address, a one-click unsubscribe (press-unsub.mjs: an https link
//   first, as one-click asks for, and mailto second), "Precedence: bulk". No tracking pixels.

export const RELEASE = Object.freeze({
  id: "signal-2026-12-30",
  // The Signal story that is the release: published Wed 30 Dec 2026 9:25 a.m. PT (owner 24 Dec: "Publish on 30 Dec").
  // The sender reads the published story; while it isn't public, it sends nothing.
  storyId: "",
  notBefore: "2026-12-30T17:25:00.000Z"
});
export const FROM = "DanzStak Press <press@danzstak.com>";
export const REPLY_TO = "press@danzstak.com";
export const POSTAL_ADDRESS = "DanzStak LLC, 2063 Main St. #237, Oakley, CA 94561, USA";
export const BACKLOG_PER_DAY = 300;
export const BATCH = 100;
export const NEW_WINDOW_HOURS = 48;
export const BOUNCE_BRAKE = 0.08;
export const BRAKE_MIN = 20;

const VALID = /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]{1,64}@[a-z0-9.-]{1,253}\.[a-z]{2,24}$/;

export const sfDay = (ms = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));

// An address we may mail: any valid one (the verdict already says it's the outlet's own).
export function deskAddress(raw) {
  const email = String(raw || "").trim().toLowerCase();
  if (!VALID.test(email) || /[\r\n]/.test(email)) return "";
  return email;
}

// What Sigmund verifies each night is kept in contacts/sigmund-found.json (key "<kind>:<host>" -> {kind, to, verdict,
// checkedAt}), apart from the two older lists (owner 30 Dec 2026: "every news outlet and club in the dbase needs to get
// one"). Both senders read it too. An entry already on the older list keeps the older list's row (its held and removed
// marks); an address on both lists is still mailed once (the pickers skip a repeated address).
export function withFoundOutlets(outlets = {}, found = {}) {
  const all = { ...outlets };
  for (const [key, entry] of Object.entries(found || {})) {
    if (entry?.kind !== "outlet" || !key.startsWith("outlet:")) continue;
    const host = key.slice(7);
    if (!host || Object.hasOwn(all, host)) continue;
    all[host] = { to: entry.to, verdict: entry.verdict, checkedAt: entry.checkedAt, source: "sigmund-found" };
  }
  return all;
}
export function withFoundClubs(assets = {}, found = {}) {
  const all = { ...assets };
  for (const [key, entry] of Object.entries(found || {})) {
    if (entry?.kind !== "club" || Object.hasOwn(all, key)) continue;
    all[key] = { kind: "club", to: entry.to, verdict: entry.verdict, checkedAt: entry.checkedAt, host: key.includes(":") ? key.slice(key.indexOf(":") + 1) : key, source: "sigmund-found" };
  }
  return all;
}

// Who gets the release now. outlets: contacts/outlets.json (host -> {to, verdict}); rows: host -> {verdict, status,
// outletStatus, verifiedAt}; sent: hosts already sent this release; sentTo: addresses already sent this release (an
// address listed under two sites gets it once, even when the two come up on different runs).
export function pickRecipients({ outlets = {}, rows = new Map(), sent = new Set(), sentTo = new Set(), suppressed = new Set(), sentToday = 0, now = Date.now() }) {
  const fresh = [], backlog = [], skipped = {};
  const skip = why => { skipped[why] = (skipped[why] || 0) + 1; };
  const seenTo = new Set();
  for (const [host, entry] of Object.entries(outlets)) {
    if (sent.has(host)) { skip("sent"); continue; }
    if (entry?.verdict !== "verified") { skip("notVerified"); continue; }
    const row = rows.get(host);
    if (!row || row.verdict !== "verified") { skip("rowNotVerified"); continue; }
    if (row.status === "rejected" || row.outletStatus === "left" || row.outletStatus === "rejected") { skip("rowOut"); continue; }
    const to = deskAddress(entry.to);
    if (!to) { skip("notDesk"); continue; }
    if (suppressed.has(to)) { skip("suppressed"); continue; }
    if (seenTo.has(to) || sentTo.has(to)) { skip("sameAddress"); continue; }
    seenTo.add(to);
    const since = Date.parse(row.verifiedAt || entry.checkedAt || "");
    const item = { host, to, name: row.name || host, verifiedAt: row.verifiedAt || entry.checkedAt || "" };
    // New = verified after the release opened, in the last NEW_WINDOW_HOURS. Everything verified before the story was out
    // (even if a recheck refreshed its date) is backlog, BACKLOG_PER_DAY a day.
    const isNew = Number.isFinite(since) && since >= Date.parse(RELEASE.notBefore) && now - since <= NEW_WINDOW_HOURS * 3600000;
    (isNew ? fresh : backlog).push(item);
  }
  backlog.sort((a, b) => String(b.verifiedAt).localeCompare(String(a.verifiedAt)) || a.host.localeCompare(b.host));
  const room = Math.max(0, BACKLOG_PER_DAY - sentToday);
  return { fresh, backlog: backlog.slice(0, room), waiting: Math.max(0, backlog.length - room), skipped };
}

// Brakes for this release, from its ledger counts.
export function brakeReason({ complaints = 0, bounces = 0, sent = 0 } = {}) {
  if (complaints > 0) return "COMPLAINT";
  if (sent >= BRAKE_MIN && bounces / sent > BOUNCE_BRAKE) return "BOUNCES";
  return "";
}

// The release may go out only after its story is published and not before notBefore.
export function releaseOpen(story, now = Date.now()) {
  if (!story || !story.headline || !story.body || story.status && story.status !== "published") return false;
  return now >= Date.parse(RELEASE.notBefore);
}

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);
const headerText = value => String(value ?? "").replace(/[\r\n]+/g, " ").trim();
const word = value => /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
const b64 = text => Buffer.from(text, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n").trimEnd();

// Each email carries the date it is sent (owner 30 Dec 2026: "for immeadiate release on each on with the correct date"):
// a dateline such as "SAN FRANCISCO, CA – December 30, 2026 –" at the start of the story takes the San Francisco date of
// the send. The story on The Signal keeps its own date. A story without that dateline is sent as written.
const DATELINE = /^([A-Z][A-Z .'-]*(?:, [A-Z][A-Za-z.]*)?\s*[–—-]\s*)([A-Z][a-z]+ \d{1,2}, \d{4})(\s*[–—-])/;
export const sendDate = (ms = Date.now()) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "long", day: "numeric", year: "numeric" }).format(new Date(ms));
export const datedForSend = (paragraph, ms = Date.now()) => String(paragraph).replace(DATELINE, (_, place, _old, dash) => `${place}${sendDate(ms)}${dash}`);

// The email: the story as written, its link, contact lines and the unsubscribe. Raw MIME for SES.
export function releaseMail({ story, link, to, outletName = "", unsubscribeLink = "", boundary = "danzstak-press", sentAt = Date.now() }) {
  const subject = headerText(story.headline).slice(0, 180);
  const paras = String(story.body).split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  if (paras.length) paras[0] = datedForSend(paras[0], sentAt);
  const unsubscribe = String(unsubscribeLink); if (!/^https:\/\/api\.danzstak\.com\/outreach\/unsubscribe\/p\.[A-Za-z0-9_-]+$/.test(unsubscribe)) throw new Error("no unsubscribe link"); // no email goes without a working one
  const why = `You are getting this because ${outletName ? headerText(outletName) + " lists" : "your outlet lists"} this address for news on its own website. Reply "unsubscribe" or use the link below and we will not write again.`;
  const text = ["FOR IMMEDIATE RELEASE", "", subject, "", ...paras.flatMap(p => [p, ""]), `Read it on The Signal: ${link}`, "", "Media contact:", "DanzStak", REPLY_TO, "https://danzstak.com", "", "###", "", why, `Unsubscribe: ${unsubscribe}`, POSTAL_ADDRESS].join("\n");
  const html = `<!doctype html><html><body style="margin:0;padding:24px;font:15px/1.55 Georgia,'Times New Roman',serif;color:#111">`
    + `<p style="font:12px Arial,sans-serif;letter-spacing:.08em">FOR IMMEDIATE RELEASE</p><h1 style="font-size:22px;line-height:1.3">${esc(subject)}</h1>`
    + paras.map(p => `<p>${esc(p)}</p>`).join("")
    + `<p><a href="${esc(link)}">Read it on The Signal</a></p><p style="font:13px Arial,sans-serif">Media contact:<br>DanzStak<br>${esc(REPLY_TO)}<br><a href="https://danzstak.com">danzstak.com</a></p><p>###</p>`
    + `<p style="font:12px Arial,sans-serif;color:#555">${esc(why)}<br><a href="${esc(unsubscribe)}">Unsubscribe</a><br>${esc(POSTAL_ADDRESS)}</p></body></html>`;
  const lines = [`From: ${FROM}`, `To: ${to}`, `Reply-To: ${REPLY_TO}`, `Subject: ${word(subject)}`, "MIME-Version: 1.0", "Precedence: bulk",
    `List-Unsubscribe: <${unsubscribe}>, <mailto:${REPLY_TO}?subject=unsubscribe>`, "List-Unsubscribe-Post: List-Unsubscribe=One-Click",
    `Content-Type: multipart/alternative; boundary="${boundary}"`, "", `--${boundary}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64(text),
    `--${boundary}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64(html), `--${boundary}--`, ""];
  return { subject, text, html, raw: lines.join("\r\n") };
}

// One test email to DanzStak's own press mailbox and nobody else, built like the real ones, so the Unsubscribe in it can be
// pressed for real before a release goes out. It touches no ledger. Once that address has unsubscribed it is refused, as an outlet is.
export const TEST_TO = /^press\+unsub-test[a-z0-9-]{0,20}@danzstak\.com$/;
export const TEST_STORY = Object.freeze({ headline: "TEST: press email from Sigmund", body: "This is a test of DanzStak's press emails. It went only to DanzStak's own mailbox.\n\nPress Unsubscribe below to check that it works." });
export async function runPressTest({ store, send, to }) {
  const report = { test: true, sent: 0, stopped: "" };
  if (!TEST_TO.test(String(to || ""))) return { ...report, stopped: "NOT_OUR_ADDRESS" };
  if ((await store.suppressed([to])).has(to)) return { ...report, stopped: "UNSUBSCRIBED" };
  const mail = releaseMail({ story: TEST_STORY, link: "https://danzstak.com/signal.html", to, outletName: "DanzStak", unsubscribeLink: await store.unsubscribeLink(to) });
  await send(mail.raw, { release: "test" });
  return { ...report, sent: 1, stopped: "DONE" };
}

// One pass: pick, brake-check, claim each slot, send, record. store and send are injected (tests use fakes).
// countOnly (the dry run): picks and counts who would get it, even before the story is out, and sends nothing.
export async function runPress({ store, send, now = () => Date.now(), log = () => {}, countOnly = false }) {
  const report = { release: RELEASE.id, at: new Date(now()).toISOString(), stopped: "", sent: 0, fresh: 0, backlog: 0, failed: 0, unrecorded: 0, waiting: 0, skipped: {} };
  const story = await store.story();
  const open = releaseOpen(story, now());
  if (!open && !countOnly) { report.stopped = "NOT_PUBLISHED"; return report; }
  const counts = await store.counts();
  const brake = brakeReason(counts);
  if (brake && !countOnly) { report.stopped = brake; return report; }
  const picked = pickRecipients({ outlets: await store.outlets(), rows: await store.rows(), sent: await store.sent(), sentTo: store.sentTo ? await store.sentTo() : new Set(), suppressed: await store.suppressed(), sentToday: await store.sentToday(sfDay(now())), now: now() });
  Object.assign(report, { waiting: picked.waiting, skipped: picked.skipped });
  if (countOnly) {
    Object.assign(report, { stopped: open ? (brake || "COUNT_ONLY") : "NOT_PUBLISHED", wouldSendNow: Math.min(BATCH, picked.fresh.length + picked.backlog.length), freshReady: picked.fresh.length, backlogToday: picked.backlog.length, eligible: picked.fresh.length + picked.backlog.length + picked.waiting });
    return report;
  }
  const queue = [...picked.fresh.map(o => ({ ...o, lane: "fresh" })), ...picked.backlog.map(o => ({ ...o, lane: "backlog" }))].slice(0, BATCH);
  for (const outlet of queue) {
    if (!(await store.claim(outlet.host, outlet.lane, sfDay(now())))) continue;
    try {
      const mail = releaseMail({ story, link: story.link, to: outlet.to, outletName: outlet.name, unsubscribeLink: await store.unsubscribeLink(outlet.to), sentAt: now() });
      await send(mail.raw, { host: outlet.host, release: RELEASE.id });
    } catch (error) {
      await store.release(outlet.host);
      report.failed++; log("press send failed", outlet.host, error?.name || "error");
      continue;
    }
    // SES has the email now: whatever happens next, the slot stays taken so the outlet never gets it twice.
    report.sent++; report[outlet.lane]++;
    try { await store.sentOk(outlet.host); } catch (error) { report.unrecorded++; log("press sent, not recorded", outlet.host, error?.name || "error"); }
  }
  report.stopped = queue.length ? "DONE" : "NOTHING_TO_SEND";
  return report;
}
