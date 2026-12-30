// DanzStak News for clubs: one email to each verified club, asking for its open calls and showing that DanzStak posts
// them (owner 26 Dec 2026: "the desk should send the newletter with the open calls request to every club that gets
// verified", "all 1800 previous clubs and newly verified clubs", "yes its ok to contact the clubs asking for open calls
// and send the news letter as well. showing that we are posting their open calls", then "yes you are approved to send"
// to the draft and to 10 a day; 30 Dec, asked "How fast should the clubs go: 50 or 100 a day?": "100").
//
// This file holds the pure rules; press-autosend-lambda.mjs wires them to AWS ({ clubNews: true } from its own daily rule).
// - Who: every club in the private contact store (contacts/assets.json) whose verdict is "verified", not removed and
//   not held. No country left out (owner 26 Dec; his lawyer's yes of 19 Dec). Newest checked first.
// - Each club gets it once, ever: the ledger is written (with a condition) before the email goes; a send SES refuses
//   gives the slot back; once SES has it, the slot is never given back. An address listed twice gets it once.
// - PER_DAY a San Francisco day. Brakes: no send after any complaint on this campaign; none once bounces pass
//   BOUNCE_BRAKE of at least BRAKE_MIN sent.
// - Never to an address on the shared suppression list, or one that pressed Unsubscribe on any DanzStak press email.
// - Every email: one-click unsubscribe (the press link: it stops this sender, the press sender and the shared list),
//   DanzStak's postal address, "Precedence: bulk", no tracking pixels. English, as the owner approved it.
import { BOUNCE_BRAKE, BRAKE_MIN, POSTAL_ADDRESS, REPLY_TO, deskAddress, sfDay } from "./press-autosend.mjs";

export const CLUB_NEWS = Object.freeze({ id: "club-news-2026-12" });
export const PER_DAY = 100;
// With 100 a day the brakes and the clock are checked again during the run, not only before it.
export const RECHECK_EVERY = 20;
export const RUN_BUDGET_MS = 240_000; // the Lambda has 300 s
export const CLUB_FROM = "DanzStak <press@danzstak.com>";
export const SUBJECT = "Are you booking bands or DJs?";
// Open calls DanzStak lists (owner-approved draft, 26 Dec). Named only as calls on the list, never as partners.
// Check each is still open before it goes out; take one off here when it closes.
// Calls named in the email, each with the day it closes (San Francisco day). A call past its day drops out by itself;
// the box shows only when at least one is still open. Each one read on the organiser's own page first: open, who may
// apply, no fee (26 Dec 2026). Mannheim (a youth coaching programme), Oslo Impro (comedy) and NBG SOUNDS (not read)
// were taken off on 26 Dec.
export const ON_THE_LIST = Object.freeze([
  { line: "NXNE 2027, Toronto · artist applications, no fee", until: "2026-12-31" },
]);
export const openCalls = (day = "") => ON_THE_LIST.filter(c => !day || c.until >= day).map(c => c.line);

// assets: contacts/assets.json (id -> {kind, verdict, to, host, checkedAt, toRemoved, heldWhy}).
export function pickClubs({ assets = {}, sent = new Set(), sentTo = new Set(), suppressed = new Set(), sentToday = 0 }) {
  const ready = [], skipped = {};
  const skip = why => { skipped[why] = (skipped[why] || 0) + 1; };
  const seenTo = new Set();
  // Newest checked first, so an address listed twice goes with its freshest check.
  const entries = Object.entries(assets).sort(([ia, a], [ib, b]) => String(b?.checkedAt || "").localeCompare(String(a?.checkedAt || "")) || ia.localeCompare(ib));
  for (const [id, entry] of entries) {
    if (entry?.kind !== "club") continue;
    if (sent.has(id)) { skip("sent"); continue; }
    if (entry.verdict !== "verified") { skip("notVerified"); continue; }
    if (entry.toRemoved || entry.heldWhy) { skip("held"); continue; }
    const to = deskAddress(entry.to);
    if (!to) { skip("noAddress"); continue; }
    if (suppressed.has(to)) { skip("suppressed"); continue; }
    if (seenTo.has(to) || sentTo.has(to)) { skip("sameAddress"); continue; }
    seenTo.add(to);
    ready.push({ id, to, host: String(entry.host || ""), checkedAt: String(entry.checkedAt || "") });
  }
  ready.sort((a, b) => b.checkedAt.localeCompare(a.checkedAt) || a.id.localeCompare(b.id));
  const room = Math.max(0, PER_DAY - sentToday);
  return { today: ready.slice(0, room), waiting: Math.max(0, ready.length - room), skipped };
}

export function clubBrake({ complaints = 0, bounces = 0, sent = 0 } = {}) {
  if (complaints > 0) return "COMPLAINT";
  if (sent >= BRAKE_MIN && bounces / sent > BOUNCE_BRAKE) return "BOUNCES";
  return "";
}

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);
const b64 = text => Buffer.from(text, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n").trimEnd();

// The approved draft. No logo picture (no remote image in a first email), so nothing is fetched when it opens.
export function clubMail({ to, unsubscribeLink = "", boundary = "danzstak-club-news", day = "" }) {
  const calls = openCalls(day);
  const unsubscribe = String(unsubscribeLink);
  if (!/^https:\/\/api\.danzstak\.com\/outreach\/unsubscribe\/p\.[A-Za-z0-9_-]+$/.test(unsubscribe)) throw new Error("no unsubscribe link");
  const why = "You're getting this one email because your club's booking address is on its own website. We won't write again unless you reply.";
  const intro = "I'm writing from DanzStak, where independent bands and DJs find places to play. We keep a free, public list of open calls: support slots, open mics, residencies and festival applications. Every night we read organisers' own pages, so artists see the closing date and whether there's a fee.";
  const post = "If you're looking for acts, post your call and bands pitch you directly. It's free.";
  const reply = "Rather just tell us? Reply with the link or the dates and the closing day, and we'll add it for you.";
  const text = ["DANZSTAK NEWS · FOR CLUBS", "", "Got an open call? We'll post it free.", "", "Hi,", "", intro, "", post, "",
    "Post your open call, free: https://danzstak.com/post-gig.html", "", ...(calls.length ? ["On the list now:", ...calls] : []), "See every open call: https://danzstak.com/gigs.html", "",
    reply, "", "Shawn Finkelstein", "DanzStak", "", why, `Unsubscribe: ${unsubscribe}`, POSTAL_ADDRESS].join("\n");
  const p = s => `<p style="font:16px/1.5 Arial,sans-serif;margin:0 0 14px">${s}</p>`;
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f2;font-family:Arial,Helvetica,sans-serif;color:#0b0b0c"><div style="max-width:600px;margin:0 auto;background:#fff">`
    + `<div style="background:#0b0b0c;padding:22px 28px;text-align:center"><div style="color:#ededea;font:900 26px Arial,sans-serif;letter-spacing:1px">DANZ<span style="color:#ff5a1f">STAK</span></div><div style="color:#ff5a1f;font:700 12px 'Courier New',monospace;letter-spacing:3px;margin-top:6px">DANZSTAK NEWS · FOR CLUBS</div></div>`
    + `<div style="padding:28px"><h1 style="font:900 30px/1.05 Arial,sans-serif;text-transform:uppercase;margin:0 0 14px">Got an open call?<br>We'll post it free.</h1>`
    + p("Hi,") + p(esc(intro)) + `<p style="font:16px/1.5 Arial,sans-serif;margin:0 0 22px">${esc(post)}</p>`
    + `<p style="text-align:center;margin:0 0 26px"><a href="https://danzstak.com/post-gig.html" style="display:inline-block;background:#15803d;color:#fff;font:700 17px Arial,sans-serif;text-decoration:none;padding:15px 30px;border-radius:999px">Post your open call, free</a></p>`
    + `<div style="border:2px dashed #c9ccd1;border-radius:14px;padding:16px 18px;margin:0 0 22px"><p style="font:700 12px 'Courier New',monospace;letter-spacing:2px;color:#ff5a1f;margin:0 0 8px">${calls.length ? "ON THE LIST NOW" : "OPEN CALLS"}</p>`
    + (calls.length ? `<p style="font:15px/1.6 Arial,sans-serif;margin:0">${calls.map(esc).join("<br>")}</p>` : "") + `<p style="font:14px Arial,sans-serif;margin:10px 0 0"><a href="https://danzstak.com/gigs.html" style="color:#0b0b0c">See every open call &rarr;</a></p></div>`
    + p(esc(reply)) + `<p style="font:16px/1.5 Arial,sans-serif;margin:0 0 22px">Shawn Finkelstein<br>DanzStak</p></div>`
    + `<div style="border-top:1px solid #e4e4e0;padding:18px 28px;font:12px/1.5 Arial,sans-serif;color:#666">${esc(why)}<br><a href="${esc(unsubscribe)}" style="color:#666">Unsubscribe</a> · ${esc(POSTAL_ADDRESS)}</div></div></body></html>`;
  const lines = [`From: ${CLUB_FROM}`, `To: ${to}`, `Reply-To: ${REPLY_TO}`, `Subject: ${SUBJECT}`, "MIME-Version: 1.0", "Precedence: bulk",
    `List-Unsubscribe: <${unsubscribe}>, <mailto:${REPLY_TO}?subject=unsubscribe>`, "List-Unsubscribe-Post: List-Unsubscribe=One-Click",
    `Content-Type: multipart/alternative; boundary="${boundary}"`, "", `--${boundary}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64(text),
    `--${boundary}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64(html), `--${boundary}--`, ""];
  return { subject: SUBJECT, text, html, raw: lines.join("\r\n") };
}

// One daily pass. store and send are injected. countOnly (the dry run) counts and sends nothing.
export async function runClubNews({ store, send, now = () => Date.now(), log = () => {}, countOnly = false }) {
  const report = { campaign: CLUB_NEWS.id, at: new Date(now()).toISOString(), stopped: "", sent: 0, failed: 0, unrecorded: 0, waiting: 0, skipped: {} };
  if (!(await store.clubNewsOn())) { report.stopped = "OFF"; return report; }
  const brake = clubBrake(await store.counts());
  if (brake && !countOnly) { report.stopped = brake; return report; }
  const assets = await store.assets();
  const addresses = Object.values(assets).filter(a => a?.kind === "club").map(a => a.to).filter(Boolean);
  const day = sfDay(now());
  const picked = pickClubs({ assets, sent: await store.sent(), sentTo: await store.sentTo(), suppressed: await store.suppressed(addresses), sentToday: await store.sentToday(day) });
  Object.assign(report, { waiting: picked.waiting, skipped: picked.skipped });
  if (countOnly) { Object.assign(report, { stopped: brake || "COUNT_ONLY", wouldSendToday: picked.today.length }); return report; }
  const started = now();
  for (const club of picked.today) {
    if (report.sent && report.sent % RECHECK_EVERY === 0) {
      const mid = clubBrake(await store.counts());
      if (mid) { report.stopped = mid; return report; }
    }
    if (now() - started > RUN_BUDGET_MS) { report.stopped = "OUT_OF_TIME"; return report; }
    if (!(await store.claim(club.id, club.to, day))) continue;
    try {
      const mail = clubMail({ to: club.to, unsubscribeLink: await store.unsubscribeLink(club.to), day });
      await send(mail.raw, { release: CLUB_NEWS.id });
    } catch (error) { await store.release(club.id); report.failed++; log("club news send failed", club.host, error?.name || "error"); continue; }
    report.sent++;
    try { await store.sentOk(club.id, day); } catch (error) { report.unrecorded++; log("club news sent, not recorded", club.host, error?.name || "error"); }
  }
  report.stopped = picked.today.length ? "DONE" : "NOTHING_TO_SEND";
  return report;
}
