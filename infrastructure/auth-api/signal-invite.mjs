// The Signal: the outlet invite (spec 53 Part 2, queue SIGNAL-INVITE part 3). Owner 9 Dec 2026: "just click yes or no
// thats yes adds them to the agraggatioin no removes them from the list", "make a good invite to the aggregator" (the
// approved email is docs/tasks/53-signal-invite.html; built here as written).
//
// Rules this file keeps:
// - One invite per outlet, ever. The outlet record is marked invited before the email goes, with a condition, so two taps
//   (or two staff) can't send twice. A send that fails on our side gives the invite back.
// - Only to an address the outlet publishes on its own site (contactEmail, kept with the page it came from), only on the
//   email channel, never to an address on the suppression list (the one list shared with booking mail). Germany and
//   Austria got "Use their form" instead until the lawyer said yes (owner 19 Dec 2026); now only while DACH_HOLD is on.
// - Each email carries its own link token (48 random bytes as hex); only its hash is stored, 30 days.
// - Opening a link (a GET, as mail scanners do) changes nothing: it shows one button; the button's POST acts.
//   Yes: the outlet joins (weekly digest by default). No: the address goes on the suppression list for good and the
//   outlet leaves. "Changed your mind?" on the No page opens Yes, until Remove has been tapped.
// - List-Unsubscribe with a one-click HTTPS link (RFC 8058) that does what No does.
import { DACH_HOLD } from "./dach-hold.mjs";
import { createHash, randomBytes } from "node:crypto";

export const INVITE_SITE = "https://api.danzstak.com";
export const INVITE_DAYS = 30;
export const INVITE_FROM = "invites@signal.danzstak.com";
export const INVITE_FROM_NAME = "The Signal by DanzStak";
export const INVITE_REPLY_TO = "press@danzstak.com";
export const POSTAL_ADDRESS = "DanzStak LLC, 2063 Main St. #237, Oakley, CA 94561, USA";
// Germany and Austria: held for prior consent (spec 53 Part 2) until the lawyer said yes (owner 19 Dec 2026).
export const NO_EMAIL_TLDS = new Set(DACH_HOLD ? ["de", "at"] : []);

export const newInviteToken = () => randomBytes(48).toString("hex");
export const validInviteToken = token => /^[a-f0-9]{96}$/.test(String(token || ""));
export const inviteTokenHash = token => createHash("sha256").update(`signal-invite:${token}`).digest("hex");
export const inviteLink = (kind, token) => `${INVITE_SITE}/signal-invite/${kind}/${token}`;

// Why an outlet can't be invited now, or "" when it can. The text is what the owner reads on Admin → Outlets.
export function inviteBlocked(outlet = {}) {
  const host = String(outlet.host || "").toLowerCase();
  if (outlet.status !== "candidate") return outlet.status === "invited" ? "Already invited. One invite per outlet, ever." : "Only a candidate can be invited.";
  if (outlet.invitedAt) return "Already invited. One invite per outlet, ever.";
  if (NO_EMAIL_TLDS.has(host.split(".").pop())) return "No email to Germany or Austria. Use their form.";
  if (outlet.channel !== "email" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(outlet.contactEmail || ""))) return "No news address on their site. Use their form.";
  if (!/^https:\/\//.test(String(outlet.sourceUrl || ""))) return "Read their site first, so we know where the address came from.";
  return "";
}

const WORDS = {
  en: {
    subject: "Want news from independent artists, {outlet}?", preheader: "Releases, tours and shows from DanzStak's artists, free. One tap, yes or no.",
    line: "New releases, tours and shows, with press kit, photos and links. Free for outlets. You pick the genres and how often.",
    yes: "Yes, send us news", no: "No thanks", once: "One email, once. No reply means we won't write again.",
    about: "The Signal by DanzStak: news from independent artists, free for outlets. We found this address on {page}, where {outlet} asks for news and submissions.",
    unsubscribe: "Unsubscribe", privacy: "Privacy",
    title: "The Signal by DanzStak", askYes: "One tap to start {outlet}'s channel. Nothing is sent until you do.", start: "Start my channel",
    doneYes: "{outlet}'s channel is on. You'll get a weekly digest of news from independent artists. Every email has a link to change it or leave.",
    askNo: "Remove {outlet} from The Signal? We won't write to this address again.", remove: "Remove", changed: "Changed your mind? Yes, send us news",
    doneNo: "Done. We won't write to this address again.", expired: "This link has expired.", home: "Visit DanzStak"
  },
  it: {
    subject: "Volete notizie da artisti indipendenti, {outlet}?", preheader: "Uscite, tour e concerti degli artisti di DanzStak, gratis. Un tocco, sì o no.",
    line: "Nuove uscite, tour e concerti, con cartella stampa, foto e link. Gratis per le testate. Scegliete voi i generi e la frequenza.",
    yes: "Sì, mandateci notizie", no: "No, grazie", once: "Una sola email, una volta. Se non rispondete, non scriveremo più.",
    about: "The Signal by DanzStak: notizie da artisti indipendenti, gratis per le testate. Abbiamo trovato questo indirizzo su {page}, dove {outlet} chiede notizie e proposte.",
    unsubscribe: "Annulla l'iscrizione", privacy: "Privacy",
    title: "The Signal by DanzStak", askYes: "Un tocco per avviare il canale di {outlet}. Non inviamo nulla finché non lo fate.", start: "Avvia il mio canale",
    doneYes: "Il canale di {outlet} è attivo. Riceverete un riepilogo settimanale di notizie da artisti indipendenti. Ogni email ha un link per cambiarlo o uscire.",
    askNo: "Rimuovere {outlet} da The Signal? Non scriveremo più a questo indirizzo.", remove: "Rimuovi", changed: "Avete cambiato idea? Sì, mandateci notizie",
    doneNo: "Fatto. Non scriveremo più a questo indirizzo.", expired: "Questo link è scaduto.", home: "Visita DanzStak"
  },
  fr: {
    subject: "Des nouvelles d'artistes indépendants, {outlet} ?", preheader: "Sorties, tournées et concerts des artistes de DanzStak, gratuit. Un clic, oui ou non.",
    line: "Nouvelles sorties, tournées et concerts, avec dossier de presse, photos et liens. Gratuit pour les médias. Vous choisissez les genres et la fréquence.",
    yes: "Oui, envoyez-nous des nouvelles", no: "Non merci", once: "Un seul e-mail, une seule fois. Sans réponse, nous n'écrirons plus.",
    about: "The Signal by DanzStak : des nouvelles d'artistes indépendants, gratuit pour les médias. Nous avons trouvé cette adresse sur {page}, où {outlet} demande des nouvelles et des propositions.",
    unsubscribe: "Se désabonner", privacy: "Confidentialité",
    title: "The Signal by DanzStak", askYes: "Un clic pour lancer le canal de {outlet}. Rien n'est envoyé avant.", start: "Lancer mon canal",
    doneYes: "Le canal de {outlet} est lancé. Vous recevrez un résumé hebdomadaire de nouvelles d'artistes indépendants. Chaque e-mail a un lien pour le modifier ou partir.",
    askNo: "Retirer {outlet} de The Signal ? Nous n'écrirons plus à cette adresse.", remove: "Retirer", changed: "Vous avez changé d'avis ? Oui, envoyez-nous des nouvelles",
    doneNo: "C'est fait. Nous n'écrirons plus à cette adresse.", expired: "Ce lien a expiré.", home: "Visiter DanzStak"
  },
  es: {
    subject: "¿Queréis noticias de artistas independientes, {outlet}?", preheader: "Lanzamientos, giras y conciertos de los artistas de DanzStak, gratis. Un toque, sí o no.",
    line: "Nuevos lanzamientos, giras y conciertos, con dossier de prensa, fotos y enlaces. Gratis para los medios. Vosotros elegís los géneros y la frecuencia.",
    yes: "Sí, enviadnos noticias", no: "No, gracias", once: "Un solo correo, una vez. Si no respondéis, no volveremos a escribir.",
    about: "The Signal by DanzStak: noticias de artistas independientes, gratis para los medios. Encontramos esta dirección en {page}, donde {outlet} pide noticias y propuestas.",
    unsubscribe: "Darse de baja", privacy: "Privacidad",
    title: "The Signal by DanzStak", askYes: "Un toque para poner en marcha el canal de {outlet}. No se envía nada hasta entonces.", start: "Poner en marcha mi canal",
    doneYes: "El canal de {outlet} está en marcha. Recibiréis un resumen semanal de noticias de artistas independientes. Cada correo tiene un enlace para cambiarlo o salir.",
    askNo: "¿Quitar a {outlet} de The Signal? No volveremos a escribir a esta dirección.", remove: "Quitar", changed: "¿Habéis cambiado de idea? Sí, enviadnos noticias",
    doneNo: "Hecho. No volveremos a escribir a esta dirección.", expired: "Este enlace ha caducado.", home: "Visitar DanzStak"
  },
  de: {
    subject: "News von unabhängigen Künstlern für {outlet}?", preheader: "Neuerscheinungen, Tourneen und Shows der Künstler von DanzStak, kostenlos. Ein Klick, ja oder nein.",
    line: "Neue Veröffentlichungen, Tourneen und Shows, mit Pressemappe, Fotos und Links. Kostenlos für Redaktionen. Sie wählen die Genres und wie oft.",
    yes: "Ja, schicken Sie uns News", no: "Nein, danke", once: "Eine E-Mail, einmal. Ohne Antwort schreiben wir nicht wieder.",
    about: "The Signal by DanzStak: News von unabhängigen Künstlern, kostenlos für Redaktionen. Wir haben diese Adresse auf {page} gefunden, wo {outlet} um News und Einsendungen bittet.",
    unsubscribe: "Abmelden", privacy: "Datenschutz",
    title: "The Signal by DanzStak", askYes: "Ein Klick startet den Kanal von {outlet}. Bis dahin wird nichts gesendet.", start: "Meinen Kanal starten",
    doneYes: "Der Kanal von {outlet} ist aktiv. Sie erhalten wöchentlich News von unabhängigen Künstlern. Jede E-Mail hat einen Link zum Ändern oder Abmelden.",
    askNo: "{outlet} von The Signal entfernen? Wir schreiben dieser Adresse nicht wieder.", remove: "Entfernen", changed: "Doch anders entschieden? Ja, schicken Sie uns News",
    doneNo: "Erledigt. Wir schreiben dieser Adresse nicht wieder.", expired: "Dieser Link ist abgelaufen.", home: "DanzStak besuchen"
  },
  nl: {
    subject: "Nieuws van onafhankelijke artiesten voor {outlet}?", preheader: "Releases, tours en shows van de artiesten van DanzStak, gratis. Eén klik, ja of nee.",
    line: "Nieuwe releases, tours en shows, met perskit, foto's en links. Gratis voor media. U kiest de genres en hoe vaak.",
    yes: "Ja, stuur ons nieuws", no: "Nee, bedankt", once: "Eén e-mail, één keer. Zonder antwoord schrijven we niet opnieuw.",
    about: "The Signal by DanzStak: nieuws van onafhankelijke artiesten, gratis voor media. We vonden dit adres op {page}, waar {outlet} om nieuws en inzendingen vraagt.",
    unsubscribe: "Afmelden", privacy: "Privacy",
    title: "The Signal by DanzStak", askYes: "Eén klik start het kanaal van {outlet}. Tot dan wordt er niets verstuurd.", start: "Mijn kanaal starten",
    doneYes: "Het kanaal van {outlet} staat aan. U krijgt wekelijks nieuws van onafhankelijke artiesten. Elke e-mail heeft een link om het te wijzigen of af te melden.",
    askNo: "{outlet} uit The Signal halen? We schrijven dit adres niet meer.", remove: "Verwijderen", changed: "Toch van gedachten veranderd? Ja, stuur ons nieuws",
    doneNo: "Klaar. We schrijven dit adres niet meer.", expired: "Deze link is verlopen.", home: "DanzStak bezoeken"
  }
};
export const INVITE_LANGUAGES = Object.keys(WORDS);
// The outlet's language: the first it lists, else its site's country, else English.
export function inviteLanguage(outlet = {}) {
  for (const code of outlet.languages || []) { const two = String(code).toLowerCase().slice(0, 2); if (WORDS[two]) return two; }
  const tld = String(outlet.host || "").toLowerCase().split(".").pop();
  // Belgium and the Netherlands in Dutch, Germany, Austria and Switzerland in German (owner 19 Dec 2026: "and dutch for
  // holland and belgium"); a Belgian outlet that lists French gets French from its languages above.
  return { it: "it", fr: "fr", be: "nl", nl: "nl", de: "de", at: "de", ch: "de", li: "de", es: "es", mx: "es", ar: "es", cl: "es", co: "es" }[tld] || "en";
}
export const browserLanguage = value => { for (const part of String(value || "").toLowerCase().split(",")) { const two = part.trim().slice(0, 2); if (WORDS[two]) return two; } return "en"; };

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);
export const cleanOutletName = value => String(value || "").replace(/[\r\n<>"]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "your outlet";
const shortPage = url => String(url || "").replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "").slice(0, 60);

// The invite email: the approved design, the outlet's name, the page its address came from and its own token.
export function inviteMail({ outlet, token, language = "en" }) {
  const w = WORDS[language] || WORDS.en, name = cleanOutletName(outlet.name), page = String(outlet.sourceUrl || "");
  const yes = inviteLink("yes", token), no = inviteLink("no", token), fill = text => text.replaceAll("{outlet}", name);
  const subject = fill(w.subject);
  const aboutHtml = escapeHtml(fill(w.about)).replace("{page}", `<a href="${escapeHtml(page)}" style="color:#C2410C;">${escapeHtml(shortPage(page))}</a>`);
  const html = `<!DOCTYPE html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#F4F4F2;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(w.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F4F2;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:#FFFFFF;border-radius:14px;overflow:hidden;">
<tr><td style="background:#0B0B0C;padding:18px 16px 18px 24px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td valign="middle">
<div style="font-family:'Arial Black',Arial,Helvetica,sans-serif;font-size:21px;line-height:1;letter-spacing:1px;color:#EDEDEA;white-space:nowrap;">THE SIGNAL</div>
<div style="margin-top:8px;height:3px;width:44px;background:#FF5A1F;"></div>
<div style="margin-top:8px;font-family:'Courier New',Courier,monospace;font-size:11px;letter-spacing:2px;color:#C9CCD1;text-transform:uppercase;">by DanzStak</div>
</td><td valign="middle" align="right" width="90" style="width:90px;padding-left:6px;"><a href="https://danzstak.com/" style="text-decoration:none;"><img src="https://danzstak.com/assets/email/danzstak-logo-email.png" width="90" height="60" alt="DanzStak" style="display:block;border:0;width:90px;height:60px;"></a></td></tr></table></td></tr>
<tr><td style="padding:30px 28px 8px 28px;font-family:Arial,Helvetica,sans-serif;"><h1 style="margin:0;font-family:'Arial Black',Arial,Helvetica,sans-serif;font-size:24px;line-height:1.2;color:#0B0B0C;">${escapeHtml(subject)}</h1>
<p style="margin:14px 0 0 0;font-size:16px;line-height:1.5;color:#3A3D42;">${escapeHtml(w.line)}</p></td></tr>
<tr><td style="padding:24px 28px 4px 28px;"><a href="${yes}" style="display:block;background:#15803D;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;font-weight:bold;line-height:54px;text-align:center;border-radius:27px;text-decoration:none;">${escapeHtml(w.yes)}</a></td></tr>
<tr><td style="padding:10px 28px 4px 28px;"><a href="${no}" style="display:block;background:#FFFFFF;color:#0B0B0C;font-family:Arial,Helvetica,sans-serif;font-size:17px;font-weight:bold;line-height:52px;text-align:center;border-radius:27px;border:1px solid #C9CCD1;text-decoration:none;">${escapeHtml(w.no)}</a></td></tr>
<tr><td align="center" style="padding:10px 28px 28px 28px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#55585E;">${escapeHtml(w.once)}</td></tr>
<tr><td style="border-top:1px solid #E4E4E0;padding:18px 28px 22px 28px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.55;color:#55585E;">${aboutHtml}<br><br>${escapeHtml(POSTAL_ADDRESS)} · <a href="${no}" style="color:#C2410C;">${escapeHtml(w.unsubscribe)}</a> · <a href="https://danzstak.com/privacy.html" style="color:#C2410C;">${escapeHtml(w.privacy)}</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = `${subject}\n\n${w.line}\n\n${w.yes}: ${yes}\n${w.no}: ${no}\n\n${w.once}\n\n${fill(w.about).replace("{page}", page)}\n\n${POSTAL_ADDRESS}\n${w.unsubscribe}: ${no}\n`;
  return { subject, html, text, unsubscribeLink: no };
}

// view: "ask-yes" | "done-yes" | "ask-no" | "done-no" | "expired"
export function invitePage({ path, yesPath = "", view, language = "en", outlet = "" }) {
  const w = WORDS[language] || WORDS.en, say = text => escapeHtml(text.replaceAll("{outlet}", cleanOutletName(outlet)));
  const form = (label, kind) => `<form method="post" action="${escapeHtml(path)}"><button class="${kind}" type="submit">${escapeHtml(label)}</button></form>`;
  const home = `<p><a class="quiet" href="https://danzstak.com/">${escapeHtml(w.home)}</a></p>`;
  const parts = {
    "ask-yes": `<p>${say(w.askYes)}</p>${form(w.start, "go")}`,
    "done-yes": `<p>${say(w.doneYes)}</p>${home}`,
    "ask-no": `<p>${say(w.askNo)}</p>${form(w.remove, "stop")}${yesPath ? `<p><a class="quiet" href="${escapeHtml(yesPath)}">${escapeHtml(w.changed)}</a></p>` : ""}`,
    "done-no": `<p>${say(w.doneNo)}</p>${home}`,
    expired: `<p>${say(w.expired)}</p>${home}`
  };
  const style = "body{margin:0;background:#0b0b0c;color:#ededea;font:16px/1.5 Arial,Helvetica,sans-serif}main{max-width:440px;margin:0 auto;padding:48px 20px;text-align:center}h1{font:900 22px 'Arial Black',Arial,sans-serif;letter-spacing:1px;margin:0 0 22px;color:#ff5a1f}p{margin:0 0 20px;overflow-wrap:anywhere}form{margin:0 0 14px}button,a{display:inline-block;min-height:44px;padding:12px 26px;border-radius:999px;border:0;font:700 16px Arial,Helvetica,sans-serif;cursor:pointer;text-decoration:none;box-sizing:border-box}.go{background:#15803d;color:#fff}.stop{background:#fff;color:#0b0b0c}.quiet{color:#c9ccd1;text-decoration:underline;font-weight:400;padding:12px 4px}";
  return {
    statusCode: 200,
    headers: {
      "strict-transport-security": "max-age=63072000; includeSubDomains; preload", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer",
      "content-type": "text/html; charset=utf-8", "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
    },
    body: `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(w.title)}</title><style>${style}</style></head><body><main><h1>THE SIGNAL</h1>${parts[view] || parts.expired}</main></body></html>`
  };
}

// store: { getOutlet(key), markInvited(key, at, by, tokenHash) → bool, unmarkInvited(key), getToken(hash), putToken(row),
//          setToken(hash, state), join(key, at), leave(key, at), suppressed(email) → bool, suppress(email, at) }
// send({ to, language, subject, html, text, unsubscribeLink, outletKey })
export function createSignalInvite({ store, send, clock = Date.now, randomToken = newInviteToken, log = () => {} }) {
  const iso = () => new Date(clock()).toISOString();

  // Owner only (checked by the caller): one invite to one outlet.
  async function invite(key, by) {
    const outlet = await store.getOutlet(key);
    if (!outlet) return { status: 404, error: "That outlet isn't in the directory." };
    const blocked = inviteBlocked(outlet);
    if (blocked) return { status: 409, error: blocked };
    if (await store.suppressed(outlet.contactEmail)) return { status: 409, error: "That address asked not to be emailed. Use their form." };
    const token = randomToken(), hash = inviteTokenHash(token), at = iso();
    if (!(await store.markInvited(key, at, by, hash))) return { status: 409, error: "Already invited. One invite per outlet, ever." };
    await store.putToken({ hash, outletKey: key, state: "open", expiresAt: Math.floor(clock() / 1000) + INVITE_DAYS * 86400 });
    const language = inviteLanguage(outlet);
    try {
      await send({ to: outlet.contactEmail, language, outletKey: key, ...inviteMail({ outlet, token, language }) });
    } catch (error) {
      // Our side failed: the outlet was never written to, so the invite isn't used up.
      log("Signal invite not sent", error?.name || "Error");
      await store.unmarkInvited(key).catch(() => {});
      await store.setToken(hash, "void").catch(() => {});
      return { status: 503, error: "The invite didn't send. Try again in a minute." };
    }
    return { status: 200, invited: true, invitedAt: at, language };
  }

  // The links: GET shows one button and changes nothing; POST acts. A one-click unsubscribe (RFC 8058) is a POST to No.
  async function page(event, method, kind, token) {
    const language = browserLanguage(event.headers?.["accept-language"]);
    const path = `/signal-invite/${kind}/${token}`, yesPath = `/signal-invite/yes/${token}`;
    const row = validInviteToken(token) ? await store.getToken(inviteTokenHash(token)) : null;
    const live = row && row.state !== "void" && row.expiresAt > clock() / 1000;
    const outlet = live ? await store.getOutlet(row.outletKey) : null;
    if (!outlet) return invitePage({ path, view: "expired", language });
    const name = outlet.name, hash = inviteTokenHash(token);
    if (kind === "yes") {
      if (row.state === "removed" || outlet.status === "left") return invitePage({ path, view: "done-no", language, outlet: name });
      if (row.state === "joined" || outlet.status === "joined") return invitePage({ path, view: "done-yes", language, outlet: name });
      if (method !== "POST") return invitePage({ path, view: "ask-yes", language, outlet: name });
      await store.join(row.outletKey, iso());
      await store.setToken(hash, "joined");
      return invitePage({ path, view: "done-yes", language, outlet: name });
    }
    if (row.state === "removed") return invitePage({ path, view: "done-no", language, outlet: name });
    if (method !== "POST") return invitePage({ path, yesPath: row.state === "open" ? yesPath : "", view: "ask-no", language, outlet: name });
    await store.suppress(outlet.contactEmail, iso());
    await store.leave(row.outletKey, iso());
    await store.setToken(hash, "removed");
    return invitePage({ path, view: "done-no", language, outlet: name });
  }

  async function handle(event, method, path) {
    const link = String(path || "").match(/^\/signal-invite\/(yes|no)\/([^/]+)$/);
    if (!link) return null;
    if (method !== "GET" && method !== "POST") return { statusCode: 405, headers: { "content-type": "text/plain" }, body: "Method not allowed." };
    try { return await page(event, method, link[1], link[2]); }
    catch (error) { log("Signal invite link unavailable", error?.name || "Error"); return { statusCode: 503, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }, body: "That didn't work just now. Try again in a minute." }; }
  }

  return { invite, handle };
}
