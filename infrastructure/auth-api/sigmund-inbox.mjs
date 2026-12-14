// Sigmund reads the replies to DanzStak's releases (docs/sigmund-training/finder.md Part 8, points 1-8; owner 14 Dec
// 2026: "sigmund needs permissions to go through my inbox and keep the emails and assets straight and verified",
// "sigmund should know to ask permission to the inbox to see the replies from the press and other releases").
//
// The `inbox` connector (sigmund-connectors.mjs) starts off; nothing here runs until the owner allows it on Admin →
// Sigmund → Connectors. Then, once a finder run, he reads the Zoho mailbox that press@ and support@ land in:
// - only mail that answers a DanzStak send (its In-Reply-To or References names an Amazon SES message id: every
//   release, card and campaign goes out through SES, and nothing else sent from DanzStak does). Anything else (a
//   support question, anything personal) is skipped after its header, and nothing about it is kept;
// - read-only: GET calls with Zoho's READ scopes. He never sends, replies, forwards, deletes, moves, labels or marks
//   anything read. The one POST is to Zoho's accounts server, to swap the saved refresh token for an hour's access
//   token. The Zoho MX is never touched;
// - what a reply asks is done by the standing rules: "remove me" puts the sender on DanzStak's SES suppression list;
//   "this address is no longer in use" does too, and is flagged; everything else (interested, published, a new desk,
//   closed, a person, Germany, Austria, Switzerland or Liechtenstein) is flagged for the owner, who answers every reply
//   himself. A new address in a reply is never stored here: the owner checks it on the place's own site first;
// - what he keeps of each reply is its date, the place's host, the kind of answer and what he did: never the words, a
//   name, a signature or an address. Addresses stay only in the private contact store, and the sender's address is
//   held in memory for the length of one reply.
// No AWS imports: the finder function (sigmund-finder-lambda.mjs) builds the reader, the suppression call and the store.

import { FREE_MAIL, baseDomain, classifyAddress, coldEmailBlocked, hostOf } from "./sigmund-finder.mjs";

export const INBOX_SECRET = "danzstak/zoho/sigmund-read";
// Per run: pages listed (newest first, 50 a page), headers read, replies read (their words), time, and how far back the
// first run looks.
export const INBOX_CAPS = Object.freeze({ page: 50, pages: 20, headers: 150, read: 60, ms: 60000, days: 30 });
export const INBOX_UA = "DanzStakSigmund/1.0 (+https://danzstak.com)";
// Zoho's data centres: accounts.zoho.<dc> for the token, mail.zoho.<dc> for the mail API.
export const ZOHO_DCS = Object.freeze(["com", "eu", "in", "com.au", "jp", "ca", "sa", "uk", "com.cn"]);
// The kinds of answer, in the order they are tested.
export const ANSWERS = Object.freeze(["bounce", "unsubscribe", "gone", "auto-reply", "closed", "new-desk", "published", "interested", "other"]);
// What he did with one: suppressed (SES suppression list), flagged (for the owner), counted (nothing more).
export const DID = Object.freeze(["suppressed", "flagged", "counted"]);
export const FLAG_ANSWERS = Object.freeze(["gone", "closed", "new-desk", "published", "interested", "other", "bounce"]);
export const FLAGGED_SHOWN = 20; // the places Admin lists by name for a run

// A reply to a DanzStak send: an SES message id in In-Reply-To or References ("<0100…@email.amazonses.com>").
const SES_ID = /<[^<>@\s]+@(?:[a-z0-9-]+\.)?amazonses\.com>/i;
export function answersOurSend(headers = {}) {
  const value = name => [].concat(headerValues(headers, name)).join(" ");
  return SES_ID.test(value("In-Reply-To")) || SES_ID.test(value("References"));
}
// Zoho's JSON headers: { Name: [values] }, any case.
export function headerValues(headers, name) {
  const key = Object.keys(headers || {}).find(field => field.toLowerCase() === name.toLowerCase());
  const values = key ? headers[key] : [];
  return (Array.isArray(values) ? values : [values]).map(value => String(value ?? ""));
}

// The words of a reply, as plain text: tags and entities out, the quoted send cut off, at most 4,000 characters.
export function replyText(html) {
  const text = String(html || "")
    .replace(/<(?:script|style)\b[\s\S]*?<\/(?:script|style)>/gi, " ")
    .replace(/<blockquote\b[\s\S]*$/i, " ")
    .replace(/<br\s*\/?>|<\/(?:p|div|li|tr|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#0*39;|&apos;/gi, "'");
  // Stop at the usual "On … wrote:" line or a forwarded or original-message marker, in any of the four languages.
  const cut = text.search(/\n\s*(?:On .{4,200}wrote:|Il giorno .{4,200}ha scritto:|Le .{4,200}a écrit\s?:|El .{4,200}escribió:|Am .{4,200}schrieb .{0,80}:|-{2,}\s*(?:Original Message|Messaggio originale|Message d'origine|Mensaje original|Ursprüngliche Nachricht)|From:\s.{1,200}\nSent:)/i);
  return (cut > 0 ? text.slice(0, cut) : text).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 4000);
}

// Whole words in any language: a letter or digit (any script, accents included) may not touch the match. JavaScript's
// \b counts "è" and "é" as non-letters, so it can't be used for Italian, French or Spanish.
const words = (body, end = true) => new RegExp(`(?<![\\p{L}\\p{N}_])(?:${body})${end ? "(?![\\p{L}\\p{N}_])" : ""}`, "iu");
const UNSUBSCRIBE = words(String.raw`unsubscribe|unsub|remove (?:me|us|this address|my (?:e-?mail|address))|take (?:me|us) off|stop (?:sending|emailing|e-?mailing|writing)|(?:don'?t|do not|please do not) (?:send|e-?mail|contact)|no more (?:e-?mails?|mails?|messages)|opt(?:[- ])?out|d[ée]sabonn|d[ée]sinscri|ne plus (?:recevoir|m'envoyer)|cancellami|cancellatemi|disiscriv|rimuovete|rimuovimi|non (?:inviate|mandate) più|dar(?:me)? de baja|no (?:me )?env[ií]e(?:n|s)? m[aá]s|abmelden|austragen|keine (?:weiteren )?(?:e-?mails|mails|nachrichten)`, false);
const ONLY_STOP = /^\W*(?:stop|unsubscribe|remove|basta|stopp|arr[eê]t(?:ez)?)\W*$/i;
const BOUNCE_SUBJECT = words(String.raw`undeliver(?:ed|able)|delivery (?:status notification|has failed|failure)|mail delivery (?:failed|subsystem)|returned mail|failure notice|non remis|non recapitabil\p{L}*|nicht zustellbar|no se pudo entregar`);
const BOUNCE_SENDER = /^(?:mailer-daemon|postmaster|mail-daemon)$/i;
const AUTO_SUBJECT = words(String.raw`out of (?:the )?office|automatic reply|auto(?:matic)?[- ]?(?:reply|response|antwort)|absence|abwesen\p{L}*|fuori sede|assente|risposta automatica|r[ée]ponse automatique|respuesta autom[aá]tica|fuera de la oficina|on (?:holiday|vacation|leave)`);
const GONE = words(String.raw`no longer (?:in use|monitored|active|valid|with|at|working|works)|(?:this|the) (?:address|mailbox|inbox|account|e-?mail) is (?:no longer|not) (?:monitored|in use|active|checked)|has left (?:the|our)|left the company|non (?:è più|più) (?:attiv|in uso|monitorat)\p{L}*|n'est plus (?:utilis|actif|consult)\p{L}*|ya no (?:est[aá] (?:en uso|activ\p{L}*)|se usa|se revisa|trabaja)`);
const CLOSED = words(String.raw`(?:we|the (?:magazine|blog|station|club|venue|site|paper|zine|shop|store)) (?:have|has|had) (?:closed|shut|stopped|ceased)|(?:we are|we're) (?:closing|shutting down|no longer publishing)|ceased (?:publication|publishing|operations)|(?:no longer|stopped) publish\p{L}*|closed (?:its|our) doors|shut(?:ting)? down|cessato le pubblicazioni|abbiamo chiuso|nous avons ferm\p{L}*|hemos cerrado`);
const NEW_DESK = words(String.raw`send (?:it|this|them|future|press|releases?|music|submissions?|everything) (?:\p{L}+ )?to|please (?:use|contact|write to|email)|(?:contact|write to|reach out to|e-?mail) (?:our|my colleague|the editor|the desk)|the (?:right|correct|best) (?:person|address|e-?mail|contact)|instead (?:write|send|contact)|scrivi(?:ete)? a|écrivez à|escribe a`);
const PUBLISHED = words(String.raw`we (?:published|ran|posted|featured|shared|covered)|(?:it|the (?:piece|story|article|post|release)) (?:is|went) (?:now )?(?:live|up|published|online)|here(?:'s| is) the link|you can (?:find|read) it (?:here|at)|abbiamo pubblicato|nous avons publi\p{L}*|hemos publicado|pubblicato`);
const INTERESTED = words(String.raw`interested|tell (?:me|us) more|more (?:info|information|details)|send (?:me|us) (?:more|the|an?|some)|can you send|could you send|would (?:love|like) to|happy to|an interview|press kit|epk|hi-?res|high[- ]res(?:olution)?|photos?|images?|let'?s talk|call me|interessat\p{L}*|int[ée]ress\p{L}*|interesad\p{L}*|mi piacerebbe|nous aimerions|nos gustar[ií]a`);

// One reply's kind of answer (ANSWERS). Bounces and auto-replies first, from their headers or subject; then the words.
export function classifyReply({ subject = "", text = "", headers = {}, fromLocal = "" }) {
  const auto = headerValues(headers, "Auto-Submitted").join(" ");
  const type = headerValues(headers, "Content-Type").join(" ");
  if (/multipart\/report/i.test(type) || /delivery-status/i.test(type) || BOUNCE_SENDER.test(fromLocal) || BOUNCE_SUBJECT.test(subject)) return "bounce";
  const words = String(text || "");
  if (UNSUBSCRIBE.test(words) || ONLY_STOP.test(words) || UNSUBSCRIBE.test(subject)) return "unsubscribe";
  if (GONE.test(words) || GONE.test(subject)) return "gone";
  if (/auto-(?:replied|generated|notified)/i.test(auto) || headerValues(headers, "X-Autoreply").length || headerValues(headers, "X-Autorespond").length || AUTO_SUBJECT.test(subject)) return "auto-reply";
  if (CLOSED.test(words)) return "closed";
  if (NEW_DESK.test(words) && /@/.test(words.replace(/\S+@(?:[a-z0-9-]+\.)?danzstak\.com/gi, ""))) return "new-desk";
  if (PUBLISHED.test(words)) return "published";
  if (INTERESTED.test(words)) return "interested";
  return "other";
}

// What he does with a kind of answer: unsubscribe and gone suppress the address; the owner sees all but an auto-reply.
export function actionFor(answer) {
  return {
    suppress: answer === "unsubscribe" || answer === "gone",
    reason: answer === "gone" ? "BOUNCE" : "COMPLAINT",
    flag: FLAG_ANSWERS.includes(answer)
  };
}

const ADDRESS = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
export const plainAddress = raw => {
  const value = String(raw || "").replace(/&lt;|&gt;|&quot;/gi, " ").match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0]?.toLowerCase() || "";
  return ADDRESS.test(value) && value.length <= 254 ? value : "";
};
// A 16-hex fingerprint, so a reply is read once: never the message id itself in a log.
export async function fingerprint(value) {
  const bytes = new TextEncoder().encode(String(value));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].slice(0, 8).map(byte => byte.toString(16).padStart(2, "0")).join("");
}

// Zoho Mail, read-only (Self Client, scopes ZohoMail.accounts.READ, ZohoMail.folders.READ, ZohoMail.messages.READ).
// secret: { clientId, clientSecret, refreshToken, dc, accountId? } from Secrets Manager (INBOX_SECRET). No key: null.
export function zohoReader({ secret, fetch = globalThis.fetch, clock = Date.now }) {
  const clientId = String(secret?.clientId || "").trim(), clientSecret = String(secret?.clientSecret || "").trim(), refreshToken = String(secret?.refreshToken || "").trim();
  if (!clientId || !clientSecret || !refreshToken || typeof fetch !== "function") return null;
  const dc = ZOHO_DCS.includes(String(secret?.dc || "").trim()) ? String(secret.dc).trim() : "com";
  const accountsHost = `https://accounts.zoho.${dc}`, mailHost = `https://mail.zoho.${dc}`;
  let token = "", tokenUntil = 0, accountId = /^\d{1,30}$/.test(String(secret?.accountId || "")) ? String(secret.accountId) : "", inboxId = "";
  // Ids are long numbers: kept as strings (Zoho sends them quoted; a bare one is quoted before parsing).
  const parse = text => JSON.parse(String(text).replace(/"(messageId|folderId|accountId|threadId|receivedTime)"\s*:\s*(\d{12,})/g, '"$1":"$2"'));
  async function auth() {
    if (token && clock() < tokenUntil) return token;
    const body = new URLSearchParams({ grant_type: "refresh_token", client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken });
    const response = await fetch(`${accountsHost}/oauth/v2/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": INBOX_UA }, body: body.toString() });
    const data = response.ok ? parse(await response.text()) : null;
    if (!data?.access_token) { const error = new Error("Zoho token refused"); error.name = "ZohoAuth"; throw error; }
    token = String(data.access_token);
    tokenUntil = clock() + Math.max(60, Number(data.expires_in) || 3600) * 1000 - 60000;
    return token;
  }
  async function get(path, query = {}) {
    const search = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== undefined && value !== "").map(([name, value]) => [name, String(value)])).toString();
    const response = await fetch(`${mailHost}/api${path}${search ? `?${search}` : ""}`, { method: "GET", headers: { authorization: `Zoho-oauthtoken ${await auth()}`, accept: "application/json", "user-agent": INBOX_UA } });
    if (!response.ok) { const error = new Error(`Zoho answered ${response.status}`); error.name = "ZohoRead"; error.status = response.status; throw error; }
    return parse(await response.text())?.data;
  }
  async function account() {
    if (!accountId) accountId = String((await get("/accounts"))?.[0]?.accountId || "");
    if (!/^\d{1,30}$/.test(accountId)) { const error = new Error("No Zoho account"); error.name = "ZohoRead"; throw error; }
    return accountId;
  }
  return {
    // The Inbox's newest messages, from `start` (1 is the newest): { id, folderId, receivedMs, from, subject }.
    async list({ start = 1, limit = INBOX_CAPS.page } = {}) {
      const id = await account();
      if (!inboxId) inboxId = String(((await get(`/accounts/${id}/folders`)) || []).find(folder => folder.folderType === "Inbox")?.folderId || "");
      if (!/^\d{1,30}$/.test(inboxId)) { const error = new Error("No Zoho inbox"); error.name = "ZohoRead"; throw error; }
      const data = await get(`/accounts/${id}/messages/view`, { folderId: inboxId, start, limit, sortorder: "false" });
      return (Array.isArray(data) ? data : []).map(item => ({ id: String(item.messageId || ""), folderId: String(item.folderId || inboxId), receivedMs: Number(item.receivedTime) || 0, from: String(item.fromAddress || ""), subject: String(item.subject || "") })).filter(item => /^\d{1,30}$/.test(item.id) && /^\d{1,30}$/.test(item.folderId));
    },
    // One message's headers as { Name: [values] }.
    async header(message) { return (await get(`/accounts/${await account()}/folders/${message.folderId}/messages/${message.id}/header`, { raw: "false" }))?.headerContent || {}; },
    // One message's own words (HTML), without the quoted thread.
    async content(message) { return String((await get(`/accounts/${await account()}/folders/${message.folderId}/messages/${message.id}/content`))?.content || ""); }
  };
}

// The inbox step of a finder run. reader: zohoReader(); suppress(address, reason) → SES suppression; knownHost(host) →
// true when the host is a place DanzStak has; store: { inboxCursor() → { since, low, top }, saveInboxCursor(cursor),
// replySeen(fp) → bool, keepReply(item) } (sigmund-finder-lambda.mjs). Returns counts and the flagged places DanzStak
// has, by host: never an address, and never the domain of a sender who isn't a place on the list.
//
// The cursor, in received times (ms): everything up to `since` is done, and so is everything in (low, top], what a run
// that stopped early got through. The Inbox is read newest first, so a run that stops on a cap or the clock leaves the
// older mail for the next run, which skips (low, top] without reading it. The first run looks back INBOX_CAPS.days.
export function createInboxStep({ reader, suppress, knownHost = async () => false, store, clock = Date.now, caps = INBOX_CAPS, log = () => {} }) {
  return async function run({ dryRun = true, endMs = Infinity } = {}) {
    const report = { stopped: "", listed: 0, headers: 0, ours: 0, read: 0, skipped: 0, answers: {}, suppressed: 0, flagged: 0, places: [], unmatched: 0, dach: 0, personal: 0 };
    if (!reader) return { ...report, stopped: "NO_INBOX_KEY" };
    const stopAt = Math.min(endMs, clock() + caps.ms);
    const saved = await store.inboxCursor().catch(() => null) || {};
    const number = value => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : 0);
    const was = { since: number(saved.since), low: number(saved.low), top: number(saved.top) };
    const since = Math.max(was.since, clock() - caps.days * 86400000);
    const done = ms => was.top > 0 && ms > was.low && ms <= was.top;
    let newest = 0, lowest = Infinity, intoDone = false, reachedEnd = false;
    try {
      for (let start = 1, pages = 0; ; start += caps.page) {
        if (pages >= caps.pages) { report.stopped = "CAP"; break; }
        if (clock() >= stopAt) { report.stopped = "TIME"; break; }
        const page = await reader.list({ start, limit: caps.page });
        pages += 1;
        for (const message of page) {
          if (message.receivedMs <= since) { reachedEnd = true; break; }
          report.listed += 1;
          if (done(message.receivedMs)) { intoDone = true; newest = Math.max(newest, message.receivedMs); lowest = Math.min(lowest, message.receivedMs); continue; }
          if (report.headers >= caps.headers || report.read >= caps.read) { report.stopped = "CAP"; break; }
          if (clock() >= stopAt) { report.stopped = "TIME"; break; }
          const seenAs = await fingerprint(`zoho:${message.folderId}:${message.id}`);
          if (await store.replySeen(seenAs).catch(() => false)) { newest = Math.max(newest, message.receivedMs); lowest = Math.min(lowest, message.receivedMs); continue; }
          report.headers += 1;
          const headers = await reader.header(message);
          if (!answersOurSend(headers)) { report.skipped += 1; newest = Math.max(newest, message.receivedMs); lowest = Math.min(lowest, message.receivedMs); continue; } // not about a DanzStak send: nothing kept
          report.ours += 1;
          const address = plainAddress(message.from), [fromLocal = "", fromDomain = ""] = address.split("@");
          const answer = classifyReply({ subject: message.subject, text: replyText(await reader.content(message)), headers, fromLocal });
          report.read += 1;
          report.answers[answer] = (report.answers[answer] || 0) + 1;
          // The place: the sender's own domain when it is a place DanzStak has (never a free-mail domain).
          const host = fromDomain && !FREE_MAIL.includes(fromDomain) ? hostOf(fromDomain) : "";
          const place = host && ((await knownHost(host).catch(() => false)) || (await knownHost(baseDomain(host)).catch(() => false))) ? baseDomain(host) : "";
          if (!place) report.unmatched += 1;
          const dach = coldEmailBlocked(fromDomain), personal = Boolean(address) && classifyAddress(address, fromDomain, "outlet") === "maybe-person";
          if (dach) report.dach += 1;
          if (personal) report.personal += 1;
          const action = actionFor(answer), did = [];
          // An opt-out is honoured for anyone, a person or a held country included: it only stops mail.
          if (action.suppress && address) {
            if (!dryRun) await suppress(address, action.reason);
            report.suppressed += 1;
            did.push("suppressed");
          }
          if (action.flag || dach || personal) {
            report.flagged += 1;
            did.push("flagged");
            if (place && report.places.length < FLAGGED_SHOWN) report.places.push({ place, answer });
          }
          if (!did.length) did.push("counted");
          if (!dryRun) await store.keepReply({ fp: seenAs, at: new Date(message.receivedMs || clock()).toISOString(), place, answer, did, dach, personal });
          newest = Math.max(newest, message.receivedMs);
          lowest = Math.min(lowest, message.receivedMs);
        }
        if (reachedEnd || report.stopped) break;
        if (page.length < caps.page) { reachedEnd = true; break; }
      }
      if (!report.stopped) report.stopped = "DONE";
    } catch (error) {
      report.stopped = error?.name === "ZohoAuth" ? "INBOX_AUTH" : "INBOX_ERROR";
      log("Inbox step stopped", error?.name || "Error");
    }
    if (!dryRun && Number.isFinite(lowest)) {
      // Through to old mail: all of it is done up to the newest. Stopped early: (lowest, newest] is done, joined to the
      // last stretch when this run went into it (a stretch it never reached is read again, replies once each).
      const cursor = report.stopped === "DONE"
        ? { since: Math.max(was.since, newest, was.top), low: 0, top: 0 }
        : { since: was.since, low: intoDone ? Math.min(lowest - 1, was.low) : lowest - 1, top: Math.max(newest, intoDone ? was.top : 0) };
      await store.saveInboxCursor(cursor).catch(() => {});
    } else if (!dryRun && report.stopped === "DONE" && was.top) {
      await store.saveInboxCursor({ since: Math.max(was.since, was.top), low: 0, top: 0 }).catch(() => {});
    }
    return report;
  };
}
