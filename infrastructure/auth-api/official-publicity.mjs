// SIGNAL-OFFICIAL (docs/tasks/53-signal.md Parts 4d and 4e; owner 23 Dec 2026: "Sigmund should be doing danzstak
// publicity"). Sigmund publishes DanzStak's own weekly update on The Signal and sends DanzStak News, as the official
// DanzStak account (the oldest member of the danzstak-owner group).
//
//   direct invoke { "source": "danzstak.signal-update", "story": { kind, headline, town, body, link, language } }
//                 "at": "2027-02-01T00:00:00-08:00" loads it ahead: nobody sees it before that moment, then it is in
//                 that month's issue by itself. "cover": true makes it that issue's cover. An issue's contents run newest
//                 first, so stories loaded for one midnight are ordered by their seconds.
//   direct invoke { "source": "danzstak.newsletter-send", "newsletter": { design, subject, preview, message,
//                   button: { text, url }, pictures? }, "approvedBy": "owner" }
//     → { id, url } or { refused: true, why }. IAM only: no HTTP route reaches either (isPublicityInvoke), like the
//       eraser schedule. "draft": true checks everything and keeps it as a draft: nothing is published or sent.
//   GET  /ops/sigmund?view=publicity     owner group only: the last update and newsletter, their state and next dates
//   POST /ops/sigmund { action: "publicity-stop", id }        stops a newsletter still going out
//   POST /ops/sigmund { action: "publicity-take-down", id }   takes an official update down
//
// Refused: a headline DanzStak already has on The Signal from the last 30 days, a newsletter within 6 days of the last, a link that isn't on https://danzstak.com in a newsletter or in a
// story's headline and town (a story's words and its link may be any whole https:// page: a source, an organiser), a missing or too long field, a number of members or places
// (public words never print one), and a newsletter without approvedBy "owner". Stories have no waiting time (owner 1 Jan
// 2027: "One story every 6 days I make the rules and get rid of that rule").
import { cleanStory, KINDS, LANGUAGES, validStoryId } from "./signal.mjs";
import { SUBJECT_MAX, TEXT_MAX } from "./newsletter.mjs";
import { LOOK_IDS, PREHEADER_MAX, BUTTON_LABEL_MAX } from "./newsletter-design.mjs";

export const SIGNAL_UPDATE = "danzstak.signal-update";
export const NEWSLETTER_SEND = "danzstak.newsletter-send";
export const PUBLICITY_PARTITION = "publicity";
export const GAP_MS = 6 * 86400000;
export const STORY_GAP_MS = 0;
export const STORY_MAX = 8000;
export const OFFICIAL_BYLINE = "Sigmund for DanzStak";
export const OFFICIAL_ACT = "DanzStak";
export const AHEAD_MAX_MS = 62 * 86400000;

// When a story is to go out. A time needs its zone, so "midnight" is never read as the server's midnight.
export function checkAt(value, now) {
  if (value === undefined || value === "") return { atMs: 0 };
  const atMs = typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(value) ? Date.parse(value) : NaN;
  if (!Number.isFinite(atMs)) return { why: "The time needs a date, a time and its zone, like 2027-02-01T00:00:00-08:00." };
  if (atMs <= now) return { why: "That time has passed. Leave it out to publish now." };
  if (atMs > now + AHEAD_MAX_MS) return { why: "A story can be loaded up to two months ahead." };
  return { atMs };
}

// Only a direct invoke: an API Gateway event always carries requestContext (and headers, a path, a version), an SNS or
// schedule event its own shape. Any of those means it isn't one, whatever its "source" says.
export const isPublicityInvoke = event => (event?.source === SIGNAL_UPDATE || event?.source === NEWSLETTER_SEND)
  && !["requestContext", "headers", "rawPath", "path", "routeKey", "httpMethod", "version", "body", "Records", "detail-type"].some(key => key in event);

// The first link in the words that isn't on https://danzstak.com, or "". Bare addresses count (a mail app links them).
const TLD = "com|net|org|io|co|uk|eu|app|dev|fm|tv|info|biz|shop|store|music|link|live|club|events|page|site|online|xyz";
const LINKISH = new RegExp(`[a-z][a-z0-9+.-]*:\\/\\/[^\\s<>"']+|\\bmailto:[^\\s<>"']+|\\bwww\\.[^\\s<>"']+|[^\\s<>"'@/]+@[a-z0-9.-]+\\.[a-z]{2,}|\\b(?:[a-z0-9-]+\\.)+(?:${TLD})\\b(?:\\/[^\\s<>"']*)?|\\b(?:[a-z0-9-]+\\.)+[a-z]{2,}\\/[^\\s<>"']*`, "gi");
export function onDanzstak(link) {
  try {
    const url = new URL(String(link || ""));
    return url.protocol === "https:" && url.hostname === "danzstak.com" && !url.port && !url.username && !url.password;
  } catch { return false; }
}
// A whole https:// address with a real host: a story credits a source or an organiser with one. Never http, a bare
// address, a password in the address or a port.
function fullHttps(link) {
  try { const url = new URL(link); return url.protocol === "https:" && /\./.test(url.hostname) && !url.port && !url.username && !url.password; } catch { return false; }
}
export function outsideLink(text, { https = false } = {}) {
  for (const [found] of String(text || "").matchAll(LINKISH)) {
    const link = found.replace(/[.,;:!?)\]]+$/, "");
    if (/^(mailto:)?support@danzstak\.com$/i.test(link)) continue;
    if (https && fullHttps(link)) continue;
    if (onDanzstak(/^[a-z][a-z0-9+.-]*:/i.test(link) ? link : `https://${link}`)) continue;
    return link.slice(0, 120);
  }
  return "";
}

// A number of members or places, in the languages The Signal is written in: "1,200 members", "over two thousand clubs",
// "members: 900". A price, a date or a time before the word isn't a count.
const NUMBER = "(?:\\d[\\d.,\\u00a0\\u202f' ]*\\d|\\d+)\\s?(?:k|m|\\+)?|(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|dozens?|hundreds?|thousands?|millions?|due|tre|dieci|cento|centinaia|mille|mila|migliaia|milioni|deux|trois|dix|cent|centaines|milliers|millions?|dos|tres|diez|cien|cientos|mil|miles|millones|hundert|hunderte|tausend|tausende|centenas|milhares|milh[õo]es)";
const COUNTED = "members?|users?|accounts?|artists?|musicians?|bands?|djs?|people|fans|subscribers?|sign-?ups?|places?|venues?|clubs?|promoters?|record shops?|radio stations?|outlets?|cities|towns|countries|membri|iscritti|utenti|artisti|musicisti|persone|posti|locali|luoghi|citt[àa]|membres|inscrits|utilisateurs|artistes|musiciens|personnes|lieux|salles|villes|pays|miembros|usuarios|cuentas|artistas|m[úu]sicos|personas|lugares|salas|ciudades|pa[íi]ses|mitglieder|nutzer|k[üu]nstler|orte|st[äa]dte|l[äa]nder|membros|usu[áa]rios|pessoas|cidades";
const NOT_COUNTED = /^(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre|enero|febrero|abril|mayo|junio|julio|septiembre|octubre|noviembre|diciembre|am|pm|a\.m\.|p\.m\.|minutes?|hours?|days?|weeks?|months?|years?|seconds?|miles?|kilomet(?:er|re)s?|percent|dollars?|euros?)$/i;
// "Two ways artists can book" isn't a count: a small number in words counts only right before the word.
const SMALL = /^(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|due|tre|dieci|deux|trois|dix|dos|tres|diez)$/i;
const A_NUMBER = new RegExp(`^(?:${NUMBER})$`, "iu");
const BEFORE = new RegExp(`(^|[^\\p{L}\\p{N}$€£.,/])(${NUMBER})((?:[ \\u00a0-]+[\\p{L}'’-]+){0,3}?)[ \\u00a0-]+(?:${COUNTED})(?![\\p{L}])`, "giu");
const AFTER = new RegExp(`(?:^|[.;•\\-–]\\s*)(?:${COUNTED})\\s*[:=]\\s*\\d[\\d.,]*`, "imu");
export function memberCount(text) {
  const words = String(text || "").replace(LINKISH, " ");
  for (const match of words.matchAll(BEFORE)) {
    const between = match[3].trim().split(/[\s\u00a0]+/).filter(Boolean);
    if (between.some(word => NOT_COUNTED.test(word)) || (between.length && SMALL.test(match[2].trim()) && !between.some(word => A_NUMBER.test(word)))) continue;
    return match[0].trim().slice(0, 80);
  }
  return AFTER.exec(words)?.[0].slice(0, 80) || "";
}

const text = value => typeof value === "string" ? value.trim() : "";
const no = why => ({ why });
function wordsRefused(parts) {
  for (const [name, value, links] of parts) {
    const link = outsideLink(value, links);
    if (link) return `The ${name} has a link that isn't on https://danzstak.com: ${link}`;
    const count = memberCount(value);
    if (count) return `The ${name} gives a number of members or places ("${count}"). Public words never print one.`;
  }
  return "";
}

// The story as it will be published, or why not.
export function checkUpdate(input) {
  for (const field of ["kind", "headline", "town", "body", "link", "language"]) if (!text(input?.[field])) return no(`The story's ${field} is missing.`);
  if (!KINDS.includes(text(input.kind))) return no(`The story's kind has to be one of: ${KINDS.join(", ")}.`);
  if (!LANGUAGES.includes(text(input.language))) return no(`The story's language has to be one of: ${LANGUAGES.join(", ")}.`);
  // Owner 1 Jan 2027: "Links only to danzstak.com I gave many sources to pull from": a story's link may be any whole
  // https:// page (its source, an organiser). The newsletter's button stays on danzstak.com.
  if (!fullHttps(text(input.link))) return no("The story's link has to be a whole https:// address.");
  const { story, error } = cleanStory({ ...input, city: input.town }, { bodyMax: STORY_MAX });
  if (error) return no(error);
  // logo: "on" (the default) or "off". Off leaves the DanzStak logo out of the top of the page (beside the byline and over
  // the headline), for an outlet that doesn't run pictures (owner 24 Dec: "make it so the logo can be removed incase the
  // publisher does not publisg fotos"). The small product marks at the end of the article stay.
  if (input.logo !== undefined && !["on", "off"].includes(text(input.logo))) return no("The story's logo has to be on or off.");
  if (text(input.logo) === "off") story.noLogo = true;
  const why = wordsRefused([["headline", story.headline], ["town", story.city], ["story", story.body, { https: true }]]);
  return why ? no(why) : { story };
}

// The newsletter in the shape newsletter.mjs sends, or why not. Nothing is cut short: too long is refused.
export function checkNewsletter(input) {
  for (const field of ["design", "subject", "preview", "message"]) if (!text(input?.[field])) return no(`The newsletter's ${field} is missing.`);
  if (!text(input.button?.text) || !text(input.button?.url)) return no("The newsletter's button needs its words and its link.");
  if (!LOOK_IDS.includes(text(input.design))) return no(`The newsletter's design has to be one of: ${LOOK_IDS.join(", ")}.`);
  for (const [name, value, max] of [["subject", input.subject, SUBJECT_MAX], ["preview", input.preview, PREHEADER_MAX], ["message", input.message, TEXT_MAX], ["button's words", input.button.text, BUTTON_LABEL_MAX]]) {
    if (text(value).length > max) return no(`Keep the newsletter's ${name} to ${max} characters.`);
  }
  if (!onDanzstak(text(input.button.url))) return no("The newsletter's button link isn't on https://danzstak.com.");
  if (input.pictures !== undefined && !Array.isArray(input.pictures)) return no("The newsletter's pictures have to be a list.");
  const images = (input.pictures || []).map(picture => ({ key: String(picture?.key || ""), caption: text(picture?.caption) }));
  const why = wordsRefused([["subject", input.subject], ["preview", input.preview], ["message", input.message], ["button", input.button.text], ...images.map(image => ["picture's caption", image.caption])]);
  if (why) return no(why);
  return { letter: { subject: input.subject, text: input.message, preheader: input.preview, look: text(input.design), button: { label: text(input.button.text), url: text(input.button.url) }, ...(images.length ? { images } : {}) } };
}

// officialAccount() → the account's id or ""        paused(userId) → boolean
// signal: publishOfficial(ownerId, story, { byline, gapMs, atMs, cover }) → { id, url, goesOut? } | { nextAt },
//         officialState(), removeOfficial(id), waiting() → [{ id, headline, at, url }], officialNamed(headline) → url or ""
// newsletter: official(artistId, act, letter, { gapMs, beforeSend }) → { job } | { error } | { nextAt }, stop(artistId, id), latestOf(artistId)
// store: readAttempt(kind), saveAttempt(kind, { state, title, why, at }), clearAttempt(kind), log({ action, note, by, at })
export function createPublicity({ officialAccount, paused = async () => false, signal, newsletter, store, authenticate, isOwner, corsHeaders, allowedOrigins, clock = Date.now, log = () => {} }) {
  const iso = () => new Date(clock()).toISOString();
  const day = at => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" }).format(new Date(at));
  const newsUrl = (artistId, id) => `https://danzstak.com/news.html?a=${artistId}&n=${id}`;
  const quietly = work => Promise.resolve().then(work).catch(error => log("Publicity record not written", error?.name || "Error"));

  async function invoke(event) {
    const update = event.source === SIGNAL_UPDATE, kind = update ? "update" : "newsletter";
    const input = (update ? event.story : event.newsletter) || {};
    const title = text(update ? input.headline : input.subject).slice(0, 160);
    const held = async (state, why) => { await quietly(() => store.saveAttempt(kind, { state, title, why, at: iso() })); return state === "drafted" ? { drafted: true } : { refused: true, why }; };
    try {
      const checked = update ? checkUpdate(input) : checkNewsletter(input);
      if (checked.why) return await held("refused", checked.why);
      const timed = checkAt(event.at, clock());
      if (timed.why) return await held("refused", timed.why);
      if (!update && timed.atMs) return await held("refused", "A newsletter can't be loaded ahead: it goes when it is sent.");
      const already = update ? await signal.officialNamed(checked.story.headline) : "";
      if (already) return await held("refused", `That headline is already on The Signal: ${already}`);
      if (event.draft === true) return await held("drafted", "");
      if (!update && event.approvedBy !== "owner") return await held("waiting", "The owner hasn't said yes to this newsletter: it needs approvedBy \"owner\".");
      const account = await officialAccount();
      if (!account) return await held("refused", "The official DanzStak account wasn't found.");
      if (await paused(account)) return await held("refused", "The official DanzStak account is paused.");
      let made;
      if (update) {
        made = await signal.publishOfficial(account, checked.story, { byline: OFFICIAL_BYLINE, gapMs: STORY_GAP_MS, atMs: timed.atMs, cover: event.cover === true });
        if (made.nextAt) return await held("refused", `DanzStak's last update is less than 6 days old. The next one can go out ${day(made.nextAt)}, San Francisco time.`);
      } else {
        const sent = await newsletter.official(account, OFFICIAL_ACT, checked.letter, { gapMs: GAP_MS, beforeSend: job => quietly(() => store.log({ action: "publicity_newsletter", note: job.subject, by: "sigmund", at: iso() })) });
        if (sent.nextAt) return await held("refused", `DanzStak News went out less than 6 days ago. The next one can go out ${day(sent.nextAt)}, San Francisco time.`);
        if (sent.error) return await held("refused", sent.error);
        made = { id: sent.job.id, url: newsUrl(account, sent.job.id), status: sent.job.status, sentTo: sent.job.sent, total: sent.job.total };
      }
      await quietly(() => store.clearAttempt(kind));
      return made;
    } catch (error) {
      log("Publicity failed", error?.name || "Error");
      return { refused: true, why: "That didn't work just now. Look at Admin, Sigmund, Publicity before trying again: it may have gone out." };
    }
  }

  async function view() {
    const account = await officialAccount();
    const [story, letter, updateTry, letterTry, ahead] = await Promise.all([signal.officialState(), account ? newsletter.latestOf(account) : null, store.readAttempt("update"), store.readAttempt("newsletter"), signal.waiting()]);
    const next = (at, gap) => at && Date.parse(at) + gap > clock() ? new Date(Date.parse(at) + gap).toISOString() : "";
    const newer = (attempt, last) => attempt && (!last || attempt.at > last.at) ? attempt : null;
    const update = story ? { id: story.id, title: story.headline, at: story.at, url: story.url, state: story.down ? "down" : "published" } : null;
    const news = letter ? { id: letter.id, title: letter.subject, at: letter.createdAt, url: letter.mix ? newsUrl(account, letter.id) : "", state: letter.status, sent: letter.sent, total: letter.total, stoppedFor: letter.stoppedFor, canStop: ["sending", "waiting"].includes(letter.status) } : null;
    return {
      update: { last: update, attempt: newer(updateTry, update), nextAt: next(update?.at, STORY_GAP_MS), waiting: ahead.map(entry => ({ id: entry.id, title: entry.headline, at: entry.at })) },
      newsletter: { last: news, attempt: newer(letterTry, news), nextAt: next(news?.at, GAP_MS) }
    };
  }

  // Answers only its own part of /ops/sigmund; null hands the request on to Sigmund's tasks.
  async function handle(event, method, path) {
    if (path !== "/ops/sigmund") return null;
    let body = null;
    if (method === "POST") { try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { return null; } }
    const action = String(body?.action || "");
    if (!(method === "GET" && event.queryStringParameters?.view === "publicity") && !["publicity-stop", "publicity-take-down"].includes(action)) return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
    if (!await isOwner(session.userId)) return reply(403, { error: "Not found" });
    try {
      if (method === "GET") return reply(200, await view());
      const id = String(body.id || "");
      if (action === "publicity-take-down") {
        const gone = validStoryId(id) ? await signal.removeOfficial(id) : null;
        if (!gone) return reply(404, { error: "That update isn't here." });
        await quietly(() => store.log({ action: "publicity_take_down", note: gone.headline, by: session.userId, at: iso() }));
        return reply(200, await view());
      }
      const account = await officialAccount();
      const stopped = account && /^[a-z0-9-]{8,40}$/.test(id) ? await newsletter.stop(account, id) : null;
      if (!stopped) return reply(409, { error: "That newsletter isn't going out now." });
      await quietly(() => store.log({ action: "publicity_stop", note: stopped.subject, by: session.userId, at: iso() }));
      return reply(200, await view());
    } catch (error) {
      log("Publicity could not be read", error?.name || "Error");
      return reply(503, { error: "Couldn't load. Try again." });
    }
  }

  return { invoke, handle };
}
