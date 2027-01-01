// Sigmund knows what is true about himself, and Shawn's phone hears it from him (owner 27 Dec 2026: "Sigmund should send me to do in a
// notification that makes it to my device not just in danzstak"; "sigmund should have know that the ext went live today and i should have
// got a notification from it"; "sigmund needs to be aware of its surroundings"). Once an hour he looks at the real thing: the Chrome store's
// own version answer, his own server code, the deploys, the alarms, the morning security check, the lockdown switch and what waits in Admin.
// What changed since the last look goes to every owner's bell, and from there to their devices (notice-push.mjs). One notice per thing.
// Never in a notice: a member's name or words, an address, a key, what an alarm or a security line says. "Something is red", and where.
import { createHash } from "node:crypto";

export const TODO_TYPE = "sigmund_todo", NEWS_TYPE = "sigmund_news", STATE_ID = "ops#sigmund-surroundings";
export const EXTENSION_ID = "ceoclppblknajicldpimkajbgdodogon";
export const STORE_CHECK = `https://clients2.google.com/service/update2/crx?response=updatecheck&prodversion=140.0&acceptformat=crx3&x=id%3D${EXTENSION_ID}%26uc`;
export const STORE_PAGE = `https://chromewebstore.google.com/detail/sigmund-by-danzstak/${EXTENSION_ID}`;
export const MOST_NOTICES = 6;
const S = value => ({ S: String(value) }), HOUR = 3600000;

// What each notice says, in the owner's language. A to-do says what to do; news says what happened.
const SAYS = {
  store_live: { en: "I'm in the Chrome store now: version {v}.", it: "Ora sono nel Chrome Web Store: versione {v}.", fr: "Je suis dans le Chrome Web Store : version {v}.", es: "Ya estoy en la Chrome Web Store: versión {v}." },
  store_gone: { en: "I'm gone from the Chrome store. Check your email from Google.", it: "Non sono più nel Chrome Web Store. Controlla l'email di Google.", fr: "Je ne suis plus dans le Chrome Web Store. Regarde l'e-mail de Google.", es: "Ya no estoy en la Chrome Web Store. Mira el correo de Google." },
  server: { en: "The site's server update is live.", it: "L'aggiornamento del server del sito è attivo.", fr: "La mise à jour du serveur du site est en ligne.", es: "La actualización del servidor del sitio ya está activa." },
  approve: { en: "Update #{n} waits for your Approve in GitHub.", it: "L'aggiornamento #{n} aspetta il tuo Approve su GitHub.", fr: "La mise à jour #{n} attend ton Approve sur GitHub.", es: "La actualización #{n} espera tu Approve en GitHub." },
  deploy_failed: { en: "Update #{n} failed. Tell my builder.", it: "L'aggiornamento #{n} non è riuscito. Dillo a chi mi costruisce.", fr: "La mise à jour #{n} a échoué. Dis-le à celui qui me construit.", es: "La actualización #{n} falló. Díselo a quien me construye." },
  live_check: { en: "The check of the live site is red.", it: "Il controllo del sito è rosso.", fr: "Le contrôle du site est rouge.", es: "La revisión del sitio está en rojo." },
  alarm: { en: "An alarm is going off on the site. Look at Admin.", it: "C'è un allarme sul sito. Guarda Admin.", fr: "Une alarme sonne sur le site. Regarde Admin.", es: "Hay una alarma en el sitio. Mira Admin." },
  security: { en: "This morning's security check is red. Look at Admin.", it: "Il controllo di sicurezza di stamattina è rosso. Guarda Admin.", fr: "Le contrôle de sécurité de ce matin est rouge. Regarde Admin.", es: "La revisión de seguridad de esta mañana está en rojo. Mira Admin." },
  locked: { en: "The site is locked down.", it: "Il sito è bloccato.", fr: "Le site est verrouillé.", es: "El sitio está bloqueado." },
  opened: { en: "The site is open again.", it: "Il sito è di nuovo aperto.", fr: "Le site est de nouveau ouvert.", es: "El sitio está abierto otra vez." },
  reports: { en: "Members' reports waiting for you: {n}.", it: "Segnalazioni dei membri in attesa: {n}.", fr: "Signalements de membres en attente : {n}.", es: "Avisos de miembros que te esperan: {n}." },
  safety: { en: "Pictures or videos held for you to check: {n}.", it: "Foto o video in attesa del tuo controllo: {n}.", fr: "Photos ou vidéos à vérifier : {n}.", es: "Fotos o videos que tienes que revisar: {n}." },
  page_drafts: { en: "Sigmund wrote something for DanzStak's Page. Read it and say yes.", it: "Sigmund ha scritto qualcosa per la Pagina di DanzStak. Leggi e dai l'ok.", fr: "Sigmund a écrit quelque chose pour la Page de DanzStak. Lis et dis oui.", es: "Sigmund escribió algo para la Página de DanzStak. Léelo y da el sí." },
  page_comments: { en: "Comments on DanzStak's Facebook Page that need you: {n}.", it: "Commenti sulla Pagina Facebook di DanzStak che aspettano te: {n}.", fr: "Commentaires sur la Page Facebook de DanzStak qui t'attendent : {n}.", es: "Comentarios en la Página de Facebook de DanzStak que te necesitan: {n}." },
  not_band: { en: "A band says I'm not theirs. I've stopped. Look at Admin.", it: "Una band dice che non sono suo. Mi sono fermato. Guarda Admin.", fr: "Un groupe dit que je ne suis pas à lui. J'ai arrêté. Regarde Admin.", es: "Una banda dice que no soy suyo. Me detuve. Mira Admin." },
  band_stop: { en: "A band wrote back \"stop\". I've stopped. Look at Admin.", it: "Una band ha risposto \"stop\". Mi sono fermato. Guarda Admin.", fr: "Un groupe a répondu « stop ». J'ai arrêté. Regarde Admin.", es: "Una banda respondió \"stop\". Me detuve. Mira Admin." },
  laptop_quiet: { en: "My laptop has gone quiet. Check its power and wifi, or sign in to Windows.", it: "Il mio portatile non risponde. Controlla corrente e wifi, o accedi a Windows.", fr: "Mon PC ne répond plus. Vérifie la prise et le wifi, ou ouvre ta session Windows.", es: "Mi portátil no responde. Revisa la corriente y el wifi, o entra en Windows." },
  list_done: { en: "Your list is done. Ready for you: {n}.", it: "La tua lista è finita. Pronti per te: {n}.", fr: "Votre liste est finie. À regarder : {n}.", es: "Tu lista está lista. Para ti: {n}." },
  tickets: { en: "Support tickets waiting: {n}.", it: "Richieste di assistenza in attesa: {n}.", fr: "Demandes d'aide en attente : {n}.", es: "Solicitudes de ayuda pendientes: {n}." }
};
export const surroundingKinds = Object.keys(SAYS);
export const saySurrounding = (event, language) => { const words = SAYS[event.kind]; return (words[language] || words.en).replace("{v}", event.v || "").replace("{n}", String(event.n ?? "")); };

// Where a tap ends up: one of our own pages, the store page, or our own GitHub runs. Anything else is dropped.
const OUR_RUN = /^https:\/\/github\.com\/danzstak\/danzstak-web\/actions\/runs\/\d{1,20}$/;
export const LIST_PLACE = "sigmund-server.html#jobs"; // the list of jobs, on the page where they talk to him
export const safePlace = value => { const url = String(value || ""); return url === STORE_PAGE || OUR_RUN.test(url) || /^ops\.html(?:#(?:reports|sigmund|lockdown))?$/.test(url) || ["facebook-page.html#week", LIST_PLACE].includes(url) ? url : "ops.html"; };

// Google's own answer. null: not a clear answer, so nothing is concluded from it.
export function storeAnswer(xml) {
  const app = String(xml || "").match(new RegExp(`<app\\s[^>]*appid="${EXTENSION_ID}"[^>]*>`))?.[0]; if (!app) return null;
  if (/\sstatus="error-unknownApplication"/.test(app)) return { live: false, version: "" };
  const version = String(xml).match(/<updatecheck\s[^>]*\sversion="(\d+(?:\.\d+){0,3})"/)?.[1];
  return / status="ok"/.test(app) && version ? { live: true, version } : null;
}

// What changed between two looks. `before` null is the first look: it learns the facts, and only speaks of what waits for the owner.
export function whatChanged(before, now) {
  const old = before || {}, first = !before, events = [], day = now.at.slice(0, 10), add = (type, kind, key, url, more = {}) => events.push({ type, kind, key: String(key), url, ...more });
  if (now.lock !== null) { if ((now.lock > 0) !== (Number(old.lock) > 0)) if (now.lock > 0 || !first) add(NEWS_TYPE, now.lock > 0 ? "locked" : "opened", now.at.slice(0, 13), "ops.html#lockdown"); }
  if (now.security?.red > 0 && old.security?.date !== now.security.date) add(TODO_TYPE, "security", now.security.date, "ops.html#sigmund");
  if (now.alarms) { const fresh = now.alarms.filter(name => !(old.alarms || []).includes(name)); if (fresh.length) add(TODO_TYPE, "alarm", day, "ops.html"); }
  if (now.store) {
    if (now.store.live && !first && (now.store.version !== old.store?.version || old.store?.told === false)) add(NEWS_TYPE, "store_live", `${now.store.version}#${old.store?.told === false ? day : ""}`, STORE_PAGE, { v: now.store.version });
    if (!now.store.live && now.store.told === false && old.store?.told !== false) add(TODO_TYPE, "store_gone", day, STORE_PAGE);
  }
  if (now.deploy?.number && now.deploy.number !== old.deploy?.number || now.deploy?.number && now.deploy.state !== old.deploy?.state) {
    if (now.deploy.state === "waiting") add(TODO_TYPE, "approve", now.deploy.number, now.deploy.url, { n: now.deploy.number });
    if (now.deploy.state === "failed" && !first) add(TODO_TYPE, "deploy_failed", now.deploy.number, now.deploy.url, { n: now.deploy.number });
  }
  if (now.server && !first && old.server && now.server !== old.server) add(NEWS_TYPE, "server", now.server, "ops.html");
  if (now.liveCheck?.state === "failed" && old.liveCheck?.state !== "failed") add(TODO_TYPE, "live_check", day, now.liveCheck.url);
  // Something waiting is told when there is more of it than at the last look, once a day for each kind.
  for (const [kind, url] of [["reports", "ops.html#reports"], ["safety", "ops.html#reports"], ["tickets", "ops.html"]]) if (Number.isInteger(now.waiting?.[kind]) && now.waiting[kind] > (old.waiting?.[kind] || 0)) add(TODO_TYPE, kind, day, url, { n: now.waiting[kind] });
  return events;
}

export function surroundingNotice({ tableName, email, language, event, at }) {
  const address = String(email || "").trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return null;
  return {
    TableName: tableName,
    Item: { userEmail: S(address), eventId: S(`${event.type}#${event.kind}#${createHash("sha256").update(event.key).digest("hex").slice(0, 16)}`), type: S(event.type), title: S(saySurrounding(event, language)), place: S(safePlace(event.url)), createdAt: S(at), read: { BOOL: false }, expiresAt: { N: String(Math.floor(Date.parse(at) / 1000) + 30 * 86400) } },
    ConditionExpression: "attribute_not_exists(eventId)"
  };
}
export const surroundingFields = item => [TODO_TYPE, NEWS_TYPE].includes(item?.type?.S) ? { title: item.title?.S || "", place: safePlace(item.place?.S), name: "Sigmund", memberId: "", picture: "" } : {};

const runState = run => !run?.status ? null : run.status === "waiting" ? "waiting" : run.status !== "completed" ? "running" : run.conclusion === "success" ? "ok" : ["failure", "timed_out", "startup_failure"].includes(run.conclusion) ? "failed" : "stopped";

// Every reader may fail: then that fact stays as it was last seen, with nothing said about it.
export function createSurroundings({ db, commands, tableName, noticesTable, ownerSubs, emailForUser, languageOf = async () => "en", store, serverCode, deploy, liveCheck, alarms, security, lockLevel, reports, safety, tickets, clock = Date.now, log = () => {} }) {
  const { GetItemCommand, PutItemCommand } = commands;
  async function read() {
    const found = (await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: S(STATE_ID) }, ConsistentRead: true }))).Item;
    if (!found) return null;
    const facts = JSON.parse(found.facts?.S || "null"); if (!facts?.at) throw Object.assign(new Error("record unreadable"), { name: "SurroundingsUnreadable" });
    return facts;
  }
  const look = async (name, load) => { try { return await load() ?? null; } catch (error) { log("sigmund couldn't look", { part: name, reason: error?.name || "error" }); return null; } };
  // Each owner's bell, and from there their devices, once for each event.
  async function tell(events, at) {
    let sent = 0;
    const owners = await ownerSubs(); // unread owners stop the run before the record moves on: the next hour tells it
    for (const owner of owners) {
      const email = await emailForUser(owner), language = await languageOf(email).catch(() => "en");
      for (const event of events) {
        const notice = surroundingNotice({ tableName: noticesTable, email, language, event, at }); if (!notice) continue;
        try { await db.send(new PutItemCommand(notice)); sent += 1; } catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; }
      }
    }
    return sent;
  }
  // Something another job of his passes to the owner (house-page.mjs).
  const todo = (kind, key, url, more = {}) => tell([{ type: TODO_TYPE, kind, key: String(key), url, ...more }], new Date(clock()).toISOString());
  async function run() {
    const before = await read(), at = new Date(clock()).toISOString(); // a failed read stops here: it never tells everything again as if it were new
    const [shop, server, ship, live, rings, safe, lock, told, held, asked] = await Promise.all([look("store", store), look("server", serverCode), look("deploy", deploy), look("live check", liveCheck), look("alarms", alarms), look("security", security), look("lockdown", lockLevel), look("reports", reports), look("safety", safety), look("tickets", tickets)]);
    const answer = shop && (typeof shop === "string" ? storeAnswer(shop) : shop), run_ = (row, old) => runState(row) ? { number: row.number, state: runState(row), at: row.at, url: safePlace(row.url) } : old || null, was = before || {};
    const count = (value, old) => Number.isInteger(value) ? value : old ?? null;
    const now = {
      at, server: server || was.server || null, serverSince: server && server !== was.server ? (was.server ? at : null) : was.serverSince || null,
      // One look without it can be Google's hiccup: he says it is gone only when two looks in a row say so (`told: false`).
      store: !answer ? was.store || null : answer.live ? { live: true, version: answer.version, since: was.store?.live && was.store.version === answer.version ? was.store.since : at } : { live: false, version: was.store?.version || "", since: was.store?.live === false ? was.store.since : at, ...(was.store?.live === false ? { told: false } : {}) },
      deploy: run_(ship, was.deploy), liveCheck: run_(live, was.liveCheck),
      alarms: Array.isArray(rings) ? rings.filter(row => row.state === "ALARM").map(row => String(row.name).slice(0, 120)).slice(0, 50) : was.alarms || null,
      security: safe?.date ? { date: safe.date, red: Number(safe.red) || 0 } : was.security || null,
      lock: Number.isInteger(lock) ? lock : was.lock ?? null,
      waiting: { reports: count(told, was.waiting?.reports), safety: count(held, was.waiting?.safety), tickets: count(asked, was.waiting?.tickets) }
    };
    const events = whatChanged(before, now).slice(0, MOST_NOTICES), sent = events.length ? await tell(events, at) : 0;
    await db.send(new PutItemCommand({ TableName: tableName, Item: { sessionId: S(STATE_ID), type: S("ops_sigmund_surroundings"), facts: S(JSON.stringify(now)) } }));
    return { events: events.length, sent };
  }
  return { run, read, todo };
}

// The record as Sigmund's own knowledge. Members: only what the store page shows anyone. An owner: the rest too, as counts and states.
const ago = (iso, now) => { const hours = Math.max(0, Math.round((now - Date.parse(iso)) / HOUR)); return hours < 1 ? "less than an hour ago" : hours < 48 ? `${hours} ${hours === 1 ? "hour" : "hours"} ago` : `${Math.round(hours / 24)} days ago`; };
export const surroundingsFresh = (facts, now) => Boolean(facts?.at) && now - Date.parse(facts.at) < 3 * HOUR;
export function publicSurroundings(facts, now) {
  if (!surroundingsFresh(facts, now) || !facts.store) return "";
  return facts.store.live ? `Sigmund's Chrome extension is in the Chrome Web Store now, version ${facts.store.version}.` : facts.store.told === false ? "Sigmund's Chrome extension is not in the Chrome Web Store right now." : "";
}
export function ownerSurroundings(facts, now) {
  if (!surroundingsFresh(facts, now)) return ["What Sigmund last saw about himself is too old to use. Say you don't know the live state right now."];
  const lines = [`You looked at your own surroundings ${ago(facts.at, now)}.`], shop = publicSurroundings(facts, now); if (shop) lines.push(shop);
  if (facts.serverSince) lines.push(`Your server's code last changed ${ago(facts.serverSince, now)}.`);
  if (facts.deploy?.state) lines.push(`Server update #${facts.deploy.number}: ${{ waiting: "waiting for the owner's Approve in GitHub", running: "running", ok: "finished", failed: "failed", stopped: "stopped" }[facts.deploy.state]}. It may be a practice run.`);
  if (facts.lock !== null) lines.push(facts.lock > 0 ? "The site is locked down." : "The site is open, not locked.");
  if (facts.security) lines.push(`Security check of ${facts.security.date}: ${facts.security.red ? `${facts.security.red} red. The lines are in Admin, Sigmund.` : "nothing red."}`);
  return lines;
}
