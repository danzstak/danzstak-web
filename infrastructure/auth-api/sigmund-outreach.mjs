// SIGMUND-BACKLINKS step 1 (docs/tasks/QUEUE.md; finder.md Part 22 and the `outreach-mail` row of Part 8's connector
// table; owner 18 Dec 2026: "Also need to get Sigmund to post on any site that backlinks", "Yes those 4 steps", "Get all
// the connectors so Sigmund can do this"): Sigmund's one-to-one email, behind his `outreach-mail` connector.
//
// Rules this file keeps:
// - Sigmund only writes drafts (addDraft, from the finder). A draft waits on Admin → Sigmund → Backlinks with its full
//   text. Nothing goes out before the owner's Yes; a No never sends. Yes (no sign-in-again, owner 18 Dec 2026)
//   writes one admin-log line. One email per Yes, through the Auth API's SES sender (us-east-1, ConfigurationSet
//   DanzStakTourManager), From DanzStak's own address, Reply-To support@, with DanzStak's postal address and a
//   one-click List-Unsubscribe (RFC 8058) that puts the address on the shared suppression list.
// - Refused, with the reason logged and shown: an address on the shared suppression list (the one booking mail and The
//   Signal use); Germany, Austria, Switzerland or Liechtenstein only while DACH_HOLD is on (the lawyer said yes, owner
//   19 Dec 2026); a person's own address, unless it is a writer's address the site itself gives for pitches (roundups only);
//   a site already asked once (missing link) or an article already pitched once (roundup); words that break the press
//   rules (no prices, no counts about DanzStak, no phone number, never "agency" or "agent").
// - Caps: SEND_CAPS a San Francisco day for each way. One follow-up for a roundup, only 14 days after its pitch, and
//   only when no answer came. Brakes (BRAKES): no send after any complaint, or once bounces pass 4% of 50 or more sent.
// - The connector starts off (sigmund-connectors.mjs); off, nothing sends.
import { addressHash, OFF_PREFIX, PRESS_TOKEN, readPressToken, UNSUB_KEY } from "./press-unsub.mjs";
import { DACH_HOLD } from "./dach-hold.mjs";
import { createHash, randomBytes } from "node:crypto";
import { connectorKey } from "./sigmund-connectors.mjs";

export const OUTREACH_PATH = "/sigmund/outreach";
export const UNSUBSCRIBE_PREFIX = "/outreach/unsubscribe/";
export const OUTREACH_CONNECTOR = "outreach-mail";
export const MEMORY_TABLE = "DANZSTAK-Sigmund";
export const PK = "outreach";
export const WAYS = Object.freeze(["missing-link", "roundup"]);
export const STATUSES = Object.freeze(["draft", "yes", "no", "sent", "bounced", "answered"]);
export const SEND_CAPS = Object.freeze({ "missing-link": 2, roundup: 2 });
export const FOLLOW_UP_DAYS = 14;
export const BRAKES = Object.freeze({ bounceShare: 0.04, after: 50 });
// Owner 18 Dec 2026: "support" ("unless its in a press release": press releases keep their own sender).
export const OUTREACH_FROM = "support@danzstak.com";
export const OUTREACH_FROM_NAME = "DanzStak";
export const OUTREACH_REPLY_TO = "support@danzstak.com";
export const OUTREACH_SITE = "https://api.danzstak.com";
export const POSTAL_ADDRESS = "DanzStak LLC, 2063 Main St. #237, Oakley, CA 94561, USA";
export const OUTREACH_TAG = "DanzStakOutreach";
export const LANGS = Object.freeze(["en", "it", "fr", "es", "de", "nl"]); // de and nl: owner 19 Dec 2026
const NO_EMAIL_TLDS = new Set(["de", "at", "ch", "li"]);
const NO_EMAIL_COUNTRIES = new Set(["DE", "AT", "CH", "LI"]);
// The local parts of role addresses: a desk, not a person.
const ROLE_LOCAL = /^(?:info|hello|hi|contact|contacts|press|news|newsroom|newsdesk|desk|editor|editors|editorial|redaction|redazione|redaccion|redaccio|submissions?|submit|tips|team|music|musica|musique|office|admin|media|pr|mail|general|enquiries|inquiries|letters|pitches|pitch|features|reviews|listings|events|community|hola|ciao|bonjour|contatti|contacto|contact-us|staff|story|stories|webmaster)$/i;
const ID = /^[a-z0-9]{6,24}-[a-f0-9]{8}$/;
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i;

export const RULE_WORDS = Object.freeze({
  suppressed: "That address asked not to be emailed, or bounced.",
  dach: "No email to Germany, Austria, Switzerland or Liechtenstein.",
  person: "That's a person's own address. Only a desk address, or a writer's address the site gives for pitches.",
  asked: "Already asked once. One ask per site, one pitch per article.",
  price: "The words name a price. Take it out.",
  count: "The words give a count about DanzStak. Take it out.",
  phone: "The words have a phone number. Take it out.",
  agency: "The words say agency or agent. DanzStak is neither.",
  capped: "Today's emails of this kind are sent. Say yes again tomorrow.",
  braked: "Sending is stopped: a complaint came in, or too many bounced.",
  off: "Outreach mail is switched off. Allow it under Connectors.",
  "follow-up": "A follow-up goes only to a roundup pitch, once, 14 days after it, when no answer came."
});

// Why these words can't go out, or "". Links are read out first: a number in an address is not a count.
export function wordsProblem(text) {
  const plain = String(text || "").replace(/https?:\/\/\S+/gi, " ");
  if (/\bagen(?:cy|cies|ts?)\b|\bagenzi[ae]\b|\bagences?\b|\bagencias?\b|\bagentes?\b|\bagenti\b/i.test(plain)) return "agency";
  if (/[$€£¥]|\bUS\s?D\b|\bEUR\b|\bprice[sd]?\b|\bpricing\b|\bprezz[oi]\b|\bprix\b|\bprecios?\b|\bper\s+month\b|\/\s?mo(?:nth)?\b|\bal\s+mese\b|\bpar\s+mois\b|\bal\s+mes\b/i.test(plain)) return "price";
  if (/(?:\+\s?\d[\d\s().-]{6,}\d)|\(\d{2,4}\)\s?\d{3}[\s.-]?\d{3,4}|\b\d{3}[.\s-]\d{3}[.\s-]\d{4}\b/.test(plain)) return "phone";
  if (/\b\d[\d,.\s]*\+?\s*(?:k\s+)?(?:members?|artists?|users?|accounts?|bands?|fans?|outlets?|clubs?|venues?|subscribers?|countries|cities|downloads?|sign-?ups?|people|musicians?|djs?|membri|artisti|utenti|membres|artistes|utilisateurs|miembros|artistas|usuarios)\b|\b(?:thousands|hundreds|millions|dozens)\s+of\b|\b\d+(?:[.,]\d+)?\s?%/i.test(plain)) return "count";
  return "";
}

// Why this draft can't go out (besides the switch, the caps and the brakes), or "".
export function draftProblem(draft = {}, { suppressed = false } = {}) {
  const to = String(draft.to || "").toLowerCase(), local = to.split("@")[0], toHost = to.split("@")[1] || "";
  const host = String(draft.host || "").toLowerCase();
  if (suppressed) return "suppressed";
  if (DACH_HOLD && ([host, toHost].some(name => NO_EMAIL_TLDS.has(name.split(".").pop())) || NO_EMAIL_COUNTRIES.has(String(draft.country || "").toUpperCase()))) return "dach";
  if (!ROLE_LOCAL.test(local) && !(draft.way === "roundup" && draft.toKind === "named-pitch")) return "person";
  return wordsProblem(`${draft.subject || ""}\n${draft.body || ""}`);
}

export const askedKey = draft => draft.followUpOf
  ? `asked#follow-up#${createHash("sha256").update(String(draft.article || "")).digest("hex").slice(0, 40)}`
  : draft.way === "missing-link" ? `asked#missing-link#${String(draft.host || "").toLowerCase()}` : `asked#roundup#${createHash("sha256").update(String(draft.article || "")).digest("hex").slice(0, 40)}`;

export function braked(totals = {}) {
  const sent = Number(totals.sent || 0), bounced = Number(totals.bounced || 0), complained = Number(totals.complained || 0);
  if (complained > 0) return "complaint";
  if (sent >= BRAKES.after && bounced / sent > BRAKES.bounceShare) return "bounces";
  return "";
}

export function sfDay(ms) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms)).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// The footer every email carries, and the unsubscribe page, in the draft's language.
export const FOOTER = Object.freeze({
  en: { sent: "Sent by DanzStak, once, by hand.", stop: "Don't want email from DanzStak? One tap:", follow: "Following up once on my note of {date} about “{article}”. If it isn't a fit, no reply is needed and I won't write again." },
  it: { sent: "Inviato da DanzStak, una volta, a mano.", stop: "Non vuoi email da DanzStak? Un tocco:", follow: "Riprendo una sola volta la mia nota del {date} su “{article}”. Se non fa per voi, non serve rispondere e non scriverò più." },
  fr: { sent: "Envoyé par DanzStak, une fois, à la main.", stop: "Pas d'email de DanzStak ? Un clic :", follow: "Je reviens une seule fois sur mon message du {date} à propos de « {article} ». Si ce n'est pas pour vous, inutile de répondre, je n'écrirai plus." },
  es: { sent: "Enviado por DanzStak, una vez, a mano.", stop: "¿No quieres emails de DanzStak? Un toque:", follow: "Retomo una sola vez mi nota del {date} sobre “{article}”. Si no encaja, no hace falta responder y no volveré a escribir." },
  de: { sent: "Von DanzStak gesendet, einmal, von Hand.", stop: "Keine E-Mails mehr von DanzStak? Ein Klick:", follow: "Ich melde mich ein einziges Mal zu meiner Nachricht vom {date} über „{article}“. Wenn es nicht passt, ist keine Antwort nötig und ich schreibe nicht wieder." },
  nl: { sent: "Verstuurd door DanzStak, één keer, met de hand.", stop: "Geen e-mail meer van DanzStak? Eén klik:", follow: "Ik kom één keer terug op mijn bericht van {date} over “{article}”. Als het niet past, hoeft u niet te antwoorden en schrijf ik niet opnieuw." },
});
const PAGE = Object.freeze({
  en: { title: "DanzStak", ask: "Stop email from DanzStak to this address?", stop: "Stop", done: "Done. DanzStak won't write to this address again.", gone: "This link has expired." },
  it: { title: "DanzStak", ask: "Fermare le email di DanzStak a questo indirizzo?", stop: "Ferma", done: "Fatto. DanzStak non scriverà più a questo indirizzo.", gone: "Questo link è scaduto." },
  fr: { title: "DanzStak", ask: "Arrêter les emails de DanzStak à cette adresse ?", stop: "Arrêter", done: "C'est fait. DanzStak n'écrira plus à cette adresse.", gone: "Ce lien a expiré." },
  es: { title: "DanzStak", ask: "¿Dejar de recibir emails de DanzStak en esta dirección?", stop: "Dejar", done: "Hecho. DanzStak no volverá a escribir a esta dirección.", gone: "Este enlace ha caducado." },
  de: { title: "DanzStak", ask: "E-Mails von DanzStak an diese Adresse stoppen?", stop: "Stoppen", done: "Erledigt. DanzStak schreibt dieser Adresse nicht wieder.", gone: "Dieser Link ist abgelaufen." },
  nl: { title: "DanzStak", ask: "E-mails van DanzStak naar dit adres stoppen?", stop: "Stoppen", done: "Klaar. DanzStak schrijft dit adres niet meer.", gone: "Deze link is verlopen." }
});
const langOf = lang => LANGS.includes(lang) ? lang : "en";
export function mailText(draft, unsubscribeLink) {
  const words = FOOTER[langOf(draft.lang)];
  return `${String(draft.body || "").trim()}\n\n--\nDanzStak · https://danzstak.com\n${words.sent}\n${POSTAL_ADDRESS}\n${words.stop} ${unsubscribeLink}\n`;
}
const escapeHtml = text => String(text).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
export function unsubscribePage(lang, state, action = "") {
  const words = PAGE[langOf(lang)];
  const body = state === "ask" ? `<p>${escapeHtml(words.ask)}</p><form method="post" action="${escapeHtml(action)}"><button type="submit">${escapeHtml(words.stop)}</button></form>` : `<p>${escapeHtml(state === "done" ? words.done : words.gone)}</p>`;
  return `<!DOCTYPE html><html lang="${langOf(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${words.title}</title><style>body{font:18px/1.5 system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;color:#111}button{font:inherit;min-height:44px;min-width:44px;padding:0 1.25rem;border-radius:22px;border:0;background:#111;color:#fff}</style></head><body><h1>${words.title}</h1>${body}</body></html>`;
}

export function createSigmundOutreach({ db, commands, memoryTable = MEMORY_TABLE, toursTable, authenticate, isOwner, corsHeaders, allowedOrigins, sendMail, closed = async () => "", clock = Date.now, randomHex = bytes => randomBytes(bytes).toString("hex"), log = () => {} }) {
  const { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand } = commands;
  const S = value => ({ S: String(value) });
  const N = value => ({ N: String(value) });
  const key = sk => ({ pk: S(PK), sk: S(sk) });
  const iso = () => new Date(clock()).toISOString();
  const suppressionKey = email => ({ userId: S("TOUR_MANAGER#GLOBAL_SUPPRESSION"), tourId: S(createHash("sha256").update(String(email || "").trim().toLowerCase()).digest("hex")) });
  const FIELDS = ["way", "host", "page", "reason", "to", "toPage", "toKind", "subject", "body", "lang", "status", "country", "article", "articleTitle", "followUpOf", "createdAt", "decidedAt", "sentAt", "messageId", "refused", "answeredAt"];
  const view = item => Object.fromEntries([["id", item.id?.S || ""], ...FIELDS.map(name => [name, item[name]?.S || ""])]);

  async function connectorOn() {
    const k = connectorKey(OUTREACH_CONNECTOR);
    const item = (await db.send(new GetItemCommand({ TableName: memoryTable, Key: { pk: S(k.pk), sk: S(k.sk) }, ConsistentRead: true }))).Item;
    return item?.on?.BOOL === true;
  }
  const getItem = async sk => (await db.send(new GetItemCommand({ TableName: memoryTable, Key: key(sk), ConsistentRead: true }))).Item || null;
  async function totals() {
    const item = await getItem("totals");
    return { sent: Number(item?.sent?.N || 0), bounced: Number(item?.bounced?.N || 0), complained: Number(item?.complained?.N || 0) };
  }
  async function suppressed(email) {
    return Boolean((await db.send(new GetItemCommand({ TableName: toursTable, Key: suppressionKey(email), ConsistentRead: true }))).Item);
  }
  async function suppress(email, reason, source) {
    try { await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...suppressionKey(email), reason: S(reason), source: S(source), optedOutAt: S(iso()) }, ConditionExpression: "attribute_not_exists(userId) OR reason = :bounce", ExpressionAttributeValues: { ":bounce": S("permanent_bounce") } })); }
    catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; }
  }
  async function drafts() {
    const items = [];
    let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: memoryTable, KeyConditionExpression: "pk = :pk AND begins_with(sk, :d)", ExpressionAttributeValues: { ":pk": S(PK), ":d": S("draft#") }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      items.push(...(page.Items || []));
      start = page.LastEvaluatedKey;
    } while (start && items.length < 500);
    return items.map(view).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const counts = list => ({ submitted: 0, live: 0, asked: list.filter(d => ["sent", "bounced", "answered"].includes(d.status)).length, added: 0, declined: list.filter(d => d.status === "no").length });
  const logLine = ({ requestId, action, note, by, at }) => ({ Put: { TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: S("ops-log"), tourId: S(`sigmund#${requestId}`), action: S(action), accountId: S(""), reason: S(""), note: S(String(note || "").slice(0, 200)), product: S(""), by: S(by), createdAt: S(at) } } });

  // Sigmund writes a draft (the finder, ways 2 and 4). Bad drafts are refused here, before the owner ever sees them.
  async function addDraft(input = {}) {
    const draft = {
      way: String(input.way || ""), host: String(input.host || "").toLowerCase().replace(/^www\./, ""), page: String(input.page || ""), reason: String(input.reason || "").slice(0, 300),
      to: String(input.to || "").trim().toLowerCase(), toPage: String(input.toPage || ""), toKind: input.toKind === "named-pitch" ? "named-pitch" : "role",
      subject: String(input.subject || "").replace(/[\r\n]+/g, " ").trim().slice(0, 150), body: String(input.body || "").trim().slice(0, 3000), lang: langOf(input.lang),
      country: String(input.country || "").toUpperCase().slice(0, 2), article: String(input.article || ""), articleTitle: String(input.articleTitle || "").slice(0, 200), followUpOf: String(input.followUpOf || "")
    };
    if (!WAYS.includes(draft.way) || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(draft.host) || !/^https:\/\//.test(draft.page) || !EMAIL.test(draft.to) || !/^https?:\/\//.test(draft.toPage) || !draft.subject || !draft.body) return { error: "bad" };
    if (draft.way === "roundup" && !/^https?:\/\//.test(draft.article)) return { error: "bad" };
    const problem = draftProblem(draft, { suppressed: await suppressed(draft.to) });
    if (problem) return { error: problem };
    if (!draft.followUpOf && await getItem(askedKey(draft))) return { error: "asked" };
    const id = `${clock().toString(36)}-${randomHex(4)}`, at = iso();
    await db.send(new PutItemCommand({ TableName: memoryTable, ConditionExpression: "attribute_not_exists(sk)", Item: { ...key(`draft#${id}`), id: S(id), type: S("sigmund_outreach"), ...Object.fromEntries(Object.entries({ ...draft, status: "draft", createdAt: at }).filter(([, value]) => value !== "").map(([name, value]) => [name, S(value)])) } }));
    return { id };
  }

  // The one follow-up a roundup pitch may have: 14 days after it, no answer, never twice.
  async function followUp(original) {
    if (original.way !== "roundup" || original.followUpOf || original.status !== "sent" || original.answeredAt) return { error: "follow-up" };
    if (clock() - Date.parse(original.sentAt) < FOLLOW_UP_DAYS * 86400000) return { error: "follow-up" };
    if (await getItem(askedKey({ ...original, followUpOf: original.id }))) return { error: "follow-up" };
    const words = FOOTER[langOf(original.lang)];
    const date = new Intl.DateTimeFormat(original.lang || "en", { timeZone: "America/Los_Angeles", day: "numeric", month: "long" }).format(new Date(original.sentAt));
    const body = `${words.follow.replace("{date}", date).replace("{article}", original.articleTitle || original.article)}\n\n${original.body}`;
    return addDraft({ ...original, subject: original.subject.startsWith("Re: ") ? original.subject : `Re: ${original.subject}`, body, followUpOf: original.id });
  }

  async function send(draft, requestId, by) {
    const at = iso(), day = sfDay(clock()), cap = SEND_CAPS[draft.way];
    const unsubscribe = randomHex(48), unsubscribeHash = createHash("sha256").update(`outreach-unsubscribe:${unsubscribe}`).digest("hex");
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: memoryTable, Item: { ...key(askedKey(draft)), draft: S(draft.id), at: S(at) }, ConditionExpression: "attribute_not_exists(sk)" } },
        { Update: { TableName: memoryTable, Key: key(`sent#${draft.way}#${day}`), UpdateExpression: "ADD n :one", ConditionExpression: "attribute_not_exists(n) OR n < :cap", ExpressionAttributeValues: { ":one": N(1), ":cap": N(cap) } } },
        { Update: { TableName: memoryTable, Key: key(`draft#${draft.id}`), UpdateExpression: "SET #status = :yes, decidedAt = :at REMOVE refused", ConditionExpression: "#status = :draft", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":yes": S("yes"), ":draft": S("draft"), ":at": S(at) } } },
        logLine({ requestId, action: "sigmund_outreach_yes", note: `${draft.way} ${draft.host}`, by, at })
      ] }));
    } catch (error) {
      const reasons = (error?.CancellationReasons || []).map(reason => reason?.Code);
      if (reasons[0] === "ConditionalCheckFailed") return { refused: "asked" };
      if (reasons[1] === "ConditionalCheckFailed") return { refused: "capped" };
      if (reasons[2] === "ConditionalCheckFailed" || reasons[3] === "ConditionalCheckFailed") return { done: true };
      throw error;
    }
    const link = `${OUTREACH_SITE}${UNSUBSCRIBE_PREFIX}${unsubscribe}`;
    let messageId = "";
    try {
      await db.send(new PutItemCommand({ TableName: memoryTable, Item: { ...key(`unsub#${unsubscribeHash}`), to: S(draft.to), lang: S(draft.lang || "en"), draft: S(draft.id) } }));
      messageId = String(await sendMail({ from: OUTREACH_FROM, fromName: OUTREACH_FROM_NAME, replyTo: OUTREACH_REPLY_TO, to: draft.to, subject: draft.subject, text: mailText(draft, link), unsubscribeLink: link, tag: draft.id }) || "");
    } catch (error) {
      log("Sigmund outreach: not sent", error?.name || "Error");
      // Nothing went out: the ask, the day's count and the draft go back as they were.
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Delete: { TableName: memoryTable, Key: key(askedKey(draft)) } },
        { Update: { TableName: memoryTable, Key: key(`sent#${draft.way}#${day}`), UpdateExpression: "ADD n :minus", ExpressionAttributeValues: { ":minus": N(-1) } } },
        { Update: { TableName: memoryTable, Key: key(`draft#${draft.id}`), UpdateExpression: "SET #status = :draft REMOVE decidedAt", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":draft": S("draft") } } }
      ] })).catch(back => log("Sigmund outreach: not given back", back?.name || "Error"));
      return { failed: true };
    }
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Update: { TableName: memoryTable, Key: key(`draft#${draft.id}`), UpdateExpression: "SET #status = :sent, sentAt = :at, messageId = :m", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":sent": S("sent"), ":at": S(iso()), ":m": S(messageId) } } },
      { Update: { TableName: memoryTable, Key: key("totals"), UpdateExpression: "ADD sent :one", ExpressionAttributeValues: { ":one": N(1) } } }
    ] }));
    return { sent: true };
  }

  async function refuse(draft, why, requestId, by) {
    const at = iso();
    log("Sigmund outreach: refused", why);
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Update: { TableName: memoryTable, Key: key(`draft#${draft.id}`), UpdateExpression: "SET refused = :why", ConditionExpression: "attribute_exists(sk)", ExpressionAttributeValues: { ":why": S(why) } } },
      logLine({ requestId, action: "sigmund_outreach_refused", note: `${why} ${draft.way} ${draft.host}`, by, at })
    ] }));
  }

  async function unsubscribeRoute(event, method, path) {
    const token = path.slice(UNSUBSCRIBE_PREFIX.length);
    const html = (statusCode, body) => ({ statusCode, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" }, body });
    if (!["GET", "POST"].includes(method)) return { statusCode: 405, headers: { "content-type": "text/plain" }, body: "Method not allowed." };
    // A press release Sigmund sent by himself (press-unsub.mjs): the address is sealed in the link.
    if (PRESS_TOKEN.test(token)) {
      const kept = (await db.send(new GetItemCommand({ TableName: memoryTable, Key: { pk: S("settings"), sk: S(UNSUB_KEY) }, ConsistentRead: true }))).Item, to = readPressToken(token, kept?.key?.S);
      if (!to) return html(404, unsubscribePage("en", "gone"));
      if (method === "GET") return html(200, unsubscribePage("en", "ask", `${OUTREACH_SITE}${path}`));
      await db.send(new PutItemCommand({ TableName: memoryTable, Item: { pk: S("settings"), sk: S(`${OFF_PREFIX}${addressHash(to)}`), at: S(iso()) } }));
      await suppress(to, "recipient_opt_out", "press_release");
      return html(200, unsubscribePage("en", "done"));
    }
    if (!/^[a-f0-9]{96}$/.test(token)) return html(404, unsubscribePage("en", "gone"));
    const item = await getItem(`unsub#${createHash("sha256").update(`outreach-unsubscribe:${token}`).digest("hex")}`);
    if (!item?.to?.S) return html(404, unsubscribePage("en", "gone"));
    const lang = item.lang?.S || "en";
    // Opening the link (a GET, as mail scanners do) changes nothing; the button's POST (and List-Unsubscribe-Post) acts.
    if (method === "GET") return html(200, unsubscribePage(lang, "ask", `${OUTREACH_SITE}${path}`));
    await suppress(item.to.S, "recipient_opt_out", "sigmund_outreach");
    return html(200, unsubscribePage(lang, "done"));
  }

  async function handle(event, method, path) {
    if (path?.startsWith(UNSUBSCRIBE_PREFIX)) return unsubscribeRoute(event, method, path);
    if (path !== OUTREACH_PATH) return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (!["GET", "POST"].includes(method)) return reply(405, { error: "Method not allowed." });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
    try {
      if (!await isOwner(session.userId)) return reply(403, { error: "Not found" });
      const on = await connectorOn();
      if (method === "GET") {
        const list = await drafts(), sums = await totals(), day = sfDay(clock());
        const today = Object.fromEntries(await Promise.all(WAYS.map(async way => [way, Number((await getItem(`sent#${way}#${day}`))?.n?.N || 0)])));
        return reply(200, { on, drafts: list.slice(0, 200), counts: counts(list), totals: sums, brake: braked(sums), caps: SEND_CAPS, today, rules: RULE_WORDS });
      }
      let body = null;
      try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { body = null; }
      if (!body || typeof body !== "object") return reply(400, { error: "Bad request." });
      const action = String(body.action || ""), id = String(body.id || ""), requestId = String(body.requestId || "");
      if (!REQUEST_ID.test(requestId) || !ID.test(id) || !["yes", "no", "follow-up"].includes(action)) return reply(400, { error: "Bad request." });
      const item = await getItem(`draft#${id}`);
      if (!item) return reply(404, { error: "No such draft." });
      const draft = view(item);
      if (action === "no") {
        try {
          await db.send(new TransactWriteItemsCommand({ TransactItems: [
            { Update: { TableName: memoryTable, Key: key(`draft#${id}`), UpdateExpression: "SET #status = :no, decidedAt = :at", ConditionExpression: "#status = :draft", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":no": S("no"), ":draft": S("draft"), ":at": S(iso()) } } },
            logLine({ requestId, action: "sigmund_outreach_no", note: `${draft.way} ${draft.host}`, by: session.userId, at: iso() })
          ] }));
        } catch (error) { if (error?.name === "TransactionCanceledException") return reply(409, { error: "Already decided." }); throw error; }
        return reply(200, { draft: { ...draft, status: "no" } });
      }
      if (action === "follow-up") {
        const made = await followUp(draft);
        return made.error ? reply(409, { rule: made.error, words: RULE_WORDS[made.error] || "Bad request." }) : reply(200, { id: made.id });
      }
      if (draft.status !== "draft") return reply(409, { error: "Already decided." });
      const shut = await closed(); if (shut) return reply(503, { error: shut, code: "LOCKDOWN" }); // the owner's lockdown switch: the draft stays a draft
      const stop = !on ? "off" : braked(await totals()) ? "braked" : draftProblem(draft, { suppressed: await suppressed(draft.to) });
      if (stop) { await refuse(draft, stop, requestId, session.userId); return reply(409, { rule: stop, words: RULE_WORDS[stop] }); }
      const result = await send(draft, requestId, session.userId);
      if (result.refused) { await refuse(draft, result.refused, requestId, session.userId); return reply(409, { rule: result.refused, words: RULE_WORDS[result.refused] }); }
      if (result.done) return reply(409, { error: "Already decided." });
      if (result.failed) return reply(502, { error: "It didn't go. Nothing was sent; try again." });
      return reply(200, { draft: { ...draft, status: "sent" } });
    } catch (error) {
      log("Sigmund outreach failed", error?.name || "Error");
      return reply(503, { error: "That didn't work. Try again." });
    }
  }

  // Mail events (SES through SNS) tagged DanzStakOutreach: a hard bounce or a complaint puts the address on the shared
  // suppression list and counts toward the brakes.
  const isOutreachRecord = record => { try { return Boolean(JSON.parse(record?.Sns?.Message || "")?.mail?.tags?.[OUTREACH_TAG]?.[0]); } catch { return false; } };
  async function events(records) {
    let handled = 0;
    for (const record of records) {
      let note;
      try { note = JSON.parse(record?.Sns?.Message || ""); } catch { continue; }
      const id = String(note?.mail?.tags?.[OUTREACH_TAG]?.[0] || ""), type = String(note?.eventType || note?.notificationType || "").toLowerCase();
      if (!ID.test(id)) continue;
      const item = await getItem(`draft#${id}`);
      if (!item?.to?.S) continue;
      handled += 1;
      if (type === "bounce" && String(note?.bounce?.bounceType || "").toLowerCase() === "permanent") {
        await suppress(item.to.S, "permanent_bounce", "sigmund_outreach");
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Update: { TableName: memoryTable, Key: key(`draft#${id}`), UpdateExpression: "SET #status = :b", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":b": S("bounced") } } },
          { Update: { TableName: memoryTable, Key: key("totals"), UpdateExpression: "ADD bounced :one", ExpressionAttributeValues: { ":one": N(1) } } }
        ] }));
      } else if (type === "complaint") {
        await suppress(item.to.S, "provider_complaint", "sigmund_outreach");
        await db.send(new UpdateItemCommand({ TableName: memoryTable, Key: key("totals"), UpdateExpression: "ADD complained :one", ExpressionAttributeValues: { ":one": N(1) } }));
      }
    }
    return handled;
  }

  // An answer the inbox connector finds (finder.md Part 8): the draft shows it, and a roundup gets no follow-up.
  async function answered(id) {
    if (!ID.test(String(id || ""))) return false;
    await db.send(new UpdateItemCommand({ TableName: memoryTable, Key: key(`draft#${id}`), UpdateExpression: "SET #status = :a, answeredAt = :at", ConditionExpression: "attribute_exists(sk)", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":a": S("answered"), ":at": S(iso()) } }));
    return true;
  }

  return { handle, addDraft, events, isOutreachRecord, answered };
}
