// Fan email lists (NEWS part 1; owner 7 Dec 2026: "yes artist get to send newsletters", then on 8 Dec: a fan joins with
// a "Get emails from <act>" button, confirmed by email; artists invite a label or manager by @username in part 3).
//
// - One list per artist account. A fan joins from the act's public EPK or the artist's profile.
// - A signed-in member joins in one tap with their account's email (it was confirmed when they signed up).
// - Anyone else types an email and gets one link to confirm it (double opt-in). Nothing is ever sent to an address that
//   hasn't confirmed, and the answer to the form is the same whether the address was new, pending or already on the list.
// - Every subscriber has their own unsubscribe link (/fans/u/<token>). A GET only shows the button; the POST records it,
//   because link scanners open every link in an email (the same rule as the mailer's pages).
// - The artist sees counts only (on the list, joined this week, waiting to confirm), never an address. Addresses are
//   kept only to send that artist's newsletters (part 2), never shown, exported or sold.
//
// Records (tours table):
//   fans#<artistId> / <emailKey>   one per address: email, status pending|yes|off, language, act, tokens, dates
//   fan-token / <token>             confirm (expires after 48 hours) and unsubscribe tokens, pointing back to the record
export const FAN_PARTITION = artistId => `fans#${artistId}`;
export const FAN_TOKEN_PARTITION = "fan-token";
export const FAN_SITE = "https://api.danzstak.com";
export const CONFIRM_HOURS = 48;
export const JOINS_PER_HOUR_PER_NETWORK = 10;
export const CONFIRM_MAILS_PER_DAY_PER_ADDRESS = 3;
export const validFanToken = token => /^[a-f0-9]{32}$/.test(String(token || ""));
export const confirmLink = token => `${FAN_SITE}/fans/confirm/${token}`;
export const fanUnsubscribeLink = token => `${FAN_SITE}/fans/u/${token}`;
// The same check the waitlist uses: one @, a dot in the domain, no spaces, at most 254 characters.
export const validFanEmail = email => typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
// An act's name goes into a subject line and a page: one line, no control characters, at most 80 characters.
export const cleanActName = name => String(name || "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

const WORDS = {
  en: {
    subject: "Confirm emails from {act}",
    text: "Hi,\n\nSomeone (we hope you) asked to get emails from {act} on DanzStak at this address.\n\nTo say yes, open this link:\n{link}\n\nIf it wasn't you, ignore this email. Nothing more will be sent.\n\nDanzStak",
    title: "Emails from {act}", askYes: "Get emails from {act} at this address?", yes: "Yes, send me emails", doneYes: "You're on {act}'s list. Every email has an unsubscribe link.",
    expired: "This link has expired. Join again from {act}'s page on DanzStak.", askOff: "Stop emails from {act} to this address?", off: "Unsubscribe", doneOff: "Done. {act} won't email this address again.", home: "Visit DanzStak"
  },
  it: {
    subject: "Conferma le email di {act}",
    text: "Ciao,\n\nqualcuno (speriamo tu) ha chiesto di ricevere le email di {act} su DanzStak a questo indirizzo.\n\nPer dire sì, apri questo link:\n{link}\n\nSe non sei stato tu, ignora questa email. Non riceverai altro.\n\nDanzStak",
    title: "Email di {act}", askYes: "Vuoi ricevere le email di {act} a questo indirizzo?", yes: "Sì, mandami le email", doneYes: "Sei nella lista di {act}. Ogni email ha un link per annullare l'iscrizione.",
    expired: "Questo link è scaduto. Iscriviti di nuovo dalla pagina di {act} su DanzStak.", askOff: "Vuoi fermare le email di {act} a questo indirizzo?", off: "Annulla l'iscrizione", doneOff: "Fatto. {act} non scriverà più a questo indirizzo.", home: "Visita DanzStak"
  },
  fr: {
    subject: "Confirmez les e-mails de {act}",
    text: "Bonjour,\n\nQuelqu'un (vous, nous l'espérons) a demandé à recevoir les e-mails de {act} sur DanzStak à cette adresse.\n\nPour dire oui, ouvrez ce lien :\n{link}\n\nSi ce n'était pas vous, ignorez cet e-mail. Rien d'autre ne sera envoyé.\n\nDanzStak",
    title: "E-mails de {act}", askYes: "Recevoir les e-mails de {act} à cette adresse ?", yes: "Oui, envoyez-moi les e-mails", doneYes: "Vous êtes sur la liste de {act}. Chaque e-mail a un lien de désabonnement.",
    expired: "Ce lien a expiré. Inscrivez-vous de nouveau depuis la page de {act} sur DanzStak.", askOff: "Arrêter les e-mails de {act} à cette adresse ?", off: "Se désabonner", doneOff: "C'est fait. {act} n'écrira plus à cette adresse.", home: "Visiter DanzStak"
  },
  es: {
    subject: "Confirma los correos de {act}",
    text: "Hola:\n\nAlguien (esperamos que tú) pidió recibir los correos de {act} en DanzStak en esta dirección.\n\nPara decir que sí, abre este enlace:\n{link}\n\nSi no fuiste tú, ignora este correo. No se enviará nada más.\n\nDanzStak",
    title: "Correos de {act}", askYes: "¿Recibir los correos de {act} en esta dirección?", yes: "Sí, envíame los correos", doneYes: "Estás en la lista de {act}. Cada correo tiene un enlace para darte de baja.",
    expired: "Este enlace ha caducado. Vuelve a apuntarte desde la página de {act} en DanzStak.", askOff: "¿Dejar de recibir correos de {act} en esta dirección?", off: "Darse de baja", doneOff: "Hecho. {act} no volverá a escribir a esta dirección.", home: "Visitar DanzStak"
  }
};
export const fanLanguage = value => { for (const part of String(value || "").toLowerCase().split(",")) { const code = part.trim().slice(0, 2); if (WORDS[code]) return code; } return "en"; };
const fill = (text, act, link = "") => text.replaceAll("{act}", act || "DanzStak").replace("{link}", link);

export function confirmEmail(language, act, token) {
  const w = WORDS[language] || WORDS.en;
  return { subject: fill(w.subject, cleanActName(act)), text: fill(w.text, cleanActName(act), confirmLink(token)) };
}

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);
// view: "ask-yes" | "done-yes" | "expired" | "ask-off" | "done-off"
export function fanPage({ path, view, language = "en", act = "" }) {
  const w = WORDS[language] || WORDS.en, name = cleanActName(act) || "DanzStak", say = text => escapeHtml(fill(text, name));
  const form = label => `<form method="post" action="${escapeHtml(path)}"><button class="go" type="submit">${escapeHtml(label)}</button></form>`;
  const home = `<p><a class="quiet" href="https://danzstak.com/">${escapeHtml(w.home)}</a></p>`;
  const parts = {
    "ask-yes": `<p>${say(w.askYes)}</p>${form(w.yes)}`,
    "done-yes": `<p>${say(w.doneYes)}</p>${home}`,
    expired: `<p>${say(w.expired)}</p>${home}`,
    "ask-off": `<p>${say(w.askOff)}</p>${form(w.off)}`,
    "done-off": `<p>${say(w.doneOff)}</p>${home}`
  };
  const style = "body{margin:0;background:#0b0b0c;color:#ededea;font:16px/1.5 Arial,Helvetica,sans-serif}main{max-width:420px;margin:0 auto;padding:48px 20px;text-align:center}h1{font-size:22px;margin:0 0 20px;color:#ff5a1f;overflow-wrap:anywhere}p{margin:0 0 20px}form{margin:0 0 14px}button,a{display:inline-block;min-height:44px;padding:12px 26px;border-radius:999px;border:0;font:700 16px Arial,Helvetica,sans-serif;cursor:pointer;text-decoration:none;box-sizing:border-box}.go{background:#15803d;color:#fff}.quiet{color:#c9ccd1;text-decoration:underline;font-weight:400}";
  return {
    statusCode: 200,
    headers: {
      "strict-transport-security": "max-age=63072000; includeSubDomains; preload", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer",
      "content-type": "text/html; charset=utf-8", "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
    },
    body: `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${say(w.title)}</title><style>${style}</style></head><body><main><h1>${escapeHtml(name)}</h1>${parts[view] || parts["ask-off"]}</main></body></html>`
  };
}

// store: { get(artistId, emailKey), put(record), setStatus(artistId, emailKey, fields), getToken(token), putToken(row), counts(artistId, sinceIso) }
// target({ epk, member }) → { artistId, act } | null     the list a button belongs to (a published EPK or a member's profile)
// keyOf(email) → hex                                      keyed hash of the address (the record's sort key)
// countJoin(event, emailKey) → true | false               the signed-out limits; false means "too many"
export function createFanList({ onUnsubscribe = async () => {}, authenticate, accountEmail, corsHeaders, allowedOrigins, target, store, keyOf, sendConfirm, randomToken, countJoin, clock = Date.now, log = () => {} }) {
  const reply = (event, statusCode, body) => ({ statusCode, headers: { ...corsHeaders(event), "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(body) });
  const readBody = event => { try { return JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return null; } };
  const busy = event => reply(event, 503, { error: "That didn't work just now. Try again in a minute." });
  const whoFrom = source => ({ epk: String(source?.epk || "").slice(0, 80), member: String(source?.member || "").slice(0, 80) });
  const iso = () => new Date(clock()).toISOString();
  const newRecord = (artistId, emailKey, email, language, act) => ({ artistId, emailKey, email, language, act, unsubToken: randomToken(), createdAt: iso() });

  async function join(event) {
    const body = readBody(event);
    if (!body) return reply(event, 400, { error: "Bad request." });
    const list = await target(whoFrom(body));
    if (!list) return reply(event, 404, { error: "That page isn't on DanzStak any more." });
    const session = await authenticate(event);
    const language = fanLanguage(body.language || event.headers?.["accept-language"]);
    if (session?.userId) {
      if (session.userId === list.artistId) return reply(event, 400, { error: "This is your own list." });
      const email = String(await accountEmail(session.userId) || "").trim().toLowerCase();
      if (!validFanEmail(email)) return reply(event, 409, { error: "Your account has no email we can use." });
      const emailKey = await keyOf(email), found = await store.get(list.artistId, emailKey);
      // NEWS-ALL (owner 9 Dec: "every member receives DanzStak's"): DanzStak News is on by default. The automatic join
      // only adds a member who was never on DanzStak's list; anyone who stopped (Edit profile or the email's link) stays off.
      if (body.auto === true) {
        if (whoFrom(body).member !== "danzstak") return reply(event, 400, { error: "Bad request." });
        if (found) return reply(event, 200, { joined: found.status === "yes", off: found.status === "off", act: list.act });
      }
      const record = found || newRecord(list.artistId, emailKey, email, language, list.act);
      // A member's account email was confirmed at sign-up: one tap is their yes.
      await store.put({ ...record, email, language, act: list.act, status: "yes", memberId: session.userId, confirmedAt: iso(), confirmToken: "" });
      if (!found) await store.putToken({ token: record.unsubToken, kind: "u", artistId: list.artistId, emailKey });
      return reply(event, 200, { joined: true, act: list.act });
    }
    const email = String(body.email || "").trim().toLowerCase();
    if (!validFanEmail(email)) return reply(event, 400, { error: "Enter a valid email address." });
    const emailKey = await keyOf(email);
    if (!await countJoin(event, emailKey)) return reply(event, 429, { error: "Too many tries. Wait an hour and try again." });
    const found = await store.get(list.artistId, emailKey);
    // Already on the list: the same answer as a new address, and no email (nobody learns who is on whose list).
    if (found?.status === "yes") return reply(event, 200, { pending: true, act: list.act });
    const record = found || newRecord(list.artistId, emailKey, email, language, list.act);
    const confirmToken = randomToken(), expiresAt = Math.floor(clock() / 1000) + CONFIRM_HOURS * 3600;
    await store.putToken({ token: confirmToken, kind: "confirm", artistId: list.artistId, emailKey, expiresAt });
    await store.put({ ...record, email, language, act: list.act, status: "pending", confirmToken });
    if (!found) await store.putToken({ token: record.unsubToken, kind: "u", artistId: list.artistId, emailKey });
    try { await sendConfirm({ to: email, language, act: list.act, token: confirmToken }); }
    catch (error) { log("Fan confirm email not sent", error?.name || "Error"); return busy(event); }
    return reply(event, 200, { pending: true, act: list.act });
  }

  async function mine(event, method) {
    const session = await authenticate(event);
    if (!session?.userId) return reply(event, 401, { error: "Sign in first." });
    const params = method === "GET" ? event.queryStringParameters || {} : readBody(event);
    if (!params) return reply(event, 400, { error: "Bad request." });
    const list = await target(whoFrom(params));
    if (!list) return reply(event, 404, { error: "That page isn't on DanzStak any more." });
    if (session.userId === list.artistId) return reply(event, 200, { own: true, joined: false, act: list.act });
    const email = String(await accountEmail(session.userId) || "").trim().toLowerCase();
    if (!validFanEmail(email)) return reply(event, 200, { joined: false, act: list.act });
    const emailKey = await keyOf(email), found = await store.get(list.artistId, emailKey);
    if (method === "POST") {
      if (found && found.status !== "off") await store.setStatus(list.artistId, emailKey, { status: "off", offAt: iso() });
      return reply(event, 200, { joined: false, act: list.act });
    }
    return reply(event, 200, { joined: found?.status === "yes", off: found?.status === "off", act: list.act });
  }

  async function counts(event) {
    const session = await authenticate(event);
    if (!session?.userId) return reply(event, 401, { error: "Sign in first." });
    const since = new Date(clock() - 7 * 86400000).toISOString();
    return reply(event, 200, await store.counts(session.userId, since));
  }

  // The links in emails: /fans/confirm/<token> and /fans/u/<token>.
  async function page(event, method, kind, token) {
    // NEWS-DASHBOARD: an unsubscribe link from a newsletter names it (?n=), and the form keeps it for the POST.
    const newsId = kind === "u" && /^[a-z0-9-]{8,40}$/.test(String(event.queryStringParameters?.n || "")) ? event.queryStringParameters.n : "";
    const language = fanLanguage(event.headers?.["accept-language"]), path = `/fans/${kind}/${token}${newsId ? `?n=${newsId}` : ""}`;
    const row = validFanToken(token) ? await store.getToken(token) : null;
    const wanted = kind === "confirm" ? "confirm" : "u";
    const record = row && row.kind === wanted ? await store.get(row.artistId, row.emailKey) : null;
    const act = record?.act || "";
    if (kind === "confirm") {
      // An unknown, used or expired link: the same "expired" page, nothing changed.
      const live = record && row.expiresAt > clock() / 1000 && record.confirmToken === token;
      if (!live) return fanPage({ path, view: record?.status === "yes" ? "done-yes" : "expired", language, act });
      if (method !== "POST") return fanPage({ path, view: "ask-yes", language, act });
      await store.setStatus(row.artistId, row.emailKey, { status: "yes", confirmedAt: iso(), confirmToken: "" });
      return fanPage({ path, view: "done-yes", language, act });
    }
    if (method !== "POST") return fanPage({ path, view: "ask-off", language, act });
    if (record && record.status !== "off") {
      await store.setStatus(row.artistId, row.emailKey, { status: "off", offAt: iso() });
      if (newsId) await Promise.resolve().then(() => onUnsubscribe(row.artistId, newsId)).catch(() => {}); // a count never stops the unsubscribe
    }
    return fanPage({ path, view: "done-off", language, act });
  }

  // A signed-in member's own yes given somewhere else in DanzStak (a ticket checkout, SYNC's My tickets). Same record and
  // same unsubscribe link as the button; only ever called with a yes the member tapped, never from a purchase alone.
  async function forMember(artistId, memberId, { join: yes = false, language = "" } = {}) {
    const list = await target({ epk: "", member: artistId });
    if (!list || list.artistId === memberId) return null;
    const email = String(await accountEmail(memberId) || "").trim().toLowerCase();
    if (!validFanEmail(email)) return null;
    const emailKey = await keyOf(email), found = await store.get(list.artistId, emailKey);
    if (!yes || found?.status === "yes") return { act: list.act, joined: found?.status === "yes" };
    const record = found || newRecord(list.artistId, emailKey, email, fanLanguage(language), list.act);
    await store.put({ ...record, email, act: list.act, status: "yes", memberId, confirmedAt: iso(), confirmToken: "" });
    if (!found) await store.putToken({ token: record.unsubToken, kind: "u", artistId: list.artistId, emailKey });
    return { act: list.act, joined: true };
  }

  const handler = async function handle(event, method, path) {
    if (!path?.startsWith("/fans/")) return null;
    const link = path.match(/^\/fans\/(confirm|u)\/([^/]+)$/);
    try {
      if (link) {
        if (method !== "GET" && method !== "POST") return reply(event, 405, { error: "Method not allowed." });
        return await page(event, method, link[1], link[2]);
      }
      const origin = event.headers?.origin || event.headers?.Origin || "";
      if (method !== "GET" && !allowedOrigins.has(origin)) return reply(event, 403, { error: "Forbidden." });
      if (path === "/fans/join") return method === "POST" ? await join(event) : reply(event, 405, { error: "Method not allowed." });
      if (path === "/fans/me") return method === "GET" || method === "POST" ? await mine(event, method) : reply(event, 405, { error: "Method not allowed." });
      if (path === "/fans/count") return method === "GET" ? await counts(event) : reply(event, 405, { error: "Method not allowed." });
      return null;
    } catch (error) {
      log("Fan list unavailable", error?.name || "Error");
      return busy(event);
    }
  };
  return Object.assign(handler, { forMember });
}
