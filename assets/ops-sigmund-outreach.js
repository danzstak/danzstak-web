// Admin → Sigmund → Backlinks (SIGMUND-BACKLINKS step 1; finder.md Part 22; owner 18 Dec 2026; the server is
// infrastructure/auth-api/sigmund-outreach.mjs). Sigmund's drafts behind his `outreach-mail` connector, newest first,
// each with its full text, the site, the page that gave the reason and the page the address came from. Yes sends that
// one email (after a sign-in in the last 15 minutes); No never sends. A folder closed on load, like Saved media.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Backlinks": "Backlink", "Sigmund's drafts: asks to add a link to danzstak.com, and pitches to roundups. Each goes only after your Yes, one at a time.": "Le bozze di Sigmund: richieste di aggiungere un link a danzstak.com e proposte per le liste. Ognuna parte solo dopo il tuo Sì, una alla volta.", "Submitted {submitted} · live {live} · asked {asked} · added {added} · declined {declined}": "Inviati {submitted} · attivi {live} · chiesti {asked} · aggiunti {added} · rifiutati {declined}", "Outreach mail is on. Today: {missing} of {missingCap} link asks, {roundup} of {roundupCap} roundup pitches.": "La posta per i contatti è attiva. Oggi: {missing} di {missingCap} richieste di link, {roundup} di {roundupCap} proposte.", "Outreach mail is off. Allow it under Connectors to send.": "La posta per i contatti è spenta. Attivala in Connettori per inviare.", "Sending is stopped: a complaint came in.": "Invio fermo: è arrivato un reclamo.", "Sending is stopped: too many bounced.": "Invio fermo: troppi rimbalzi.", "No drafts yet.": "Ancora nessuna bozza.", "1 waiting": "1 in attesa", "{n} waiting": "{n} in attesa", "Nothing waiting.": "Niente in attesa.", "Missing link": "Link mancante", "Roundup pitch": "Proposta per una lista", "Follow-up": "Seguito", "Why": "Perché", "To": "A", "address from": "indirizzo da", "Yes, send it": "Sì, invia", "No": "No", "Make the follow-up": "Prepara il seguito", "Draft": "Bozza", "Sent {date}": "Inviata il {date}", "Said no": "Detto no", "Bounced": "Rimbalzata", "Answered {date}": "Risposta il {date}", "Sending…": "Invio…", "Sent.": "Inviata.", "Won't send.": "Non verrà inviata.", "The follow-up waits above.": "Il seguito ti aspetta sopra.", "Not sent: {why}": "Non inviata: {why}", "That didn't work. Try again.": "Non è andata. Riprova.", "Couldn't load. Try again.": "Impossibile caricare. Riprova.", "It didn't go. Nothing was sent; try again.": "Non è partita. Non è stato inviato niente; riprova.", "Already decided.": "Già deciso.", "No such draft.": "Bozza non trovata.", "Sign in again to do this.": "Accedi di nuovo per farlo.", "open": "aperto", "closed": "chiuso",
      "That address asked not to be emailed, or bounced.": "Quell'indirizzo ha chiesto di non ricevere email, o è rimbalzato.", "No email to Germany, Austria, Switzerland or Liechtenstein.": "Nessuna email verso Germania, Austria, Svizzera o Liechtenstein.", "That's a person's own address. Only a desk address, or a writer's address the site gives for pitches.": "È l'indirizzo personale di qualcuno. Solo un indirizzo di redazione, o quello di un autore che il sito indica per le proposte.", "Already asked once. One ask per site, one pitch per article.": "Già chiesto una volta. Una richiesta per sito, una proposta per articolo.", "The words name a price. Take it out.": "Il testo indica un prezzo. Toglilo.", "The words give a count about DanzStak. Take it out.": "Il testo dà un numero su DanzStak. Toglilo.", "The words have a phone number. Take it out.": "Il testo ha un numero di telefono. Toglilo.", "The words say agency or agent. DanzStak is neither.": "Il testo dice agenzia o agente. DanzStak non è né l'una né l'altro.", "Today's emails of this kind are sent. Say yes again tomorrow.": "Le email di oggi di questo tipo sono partite. Di' di nuovo sì domani.", "Sending is stopped: a complaint came in, or too many bounced.": "Invio fermo: è arrivato un reclamo, o troppi rimbalzi.", "Outreach mail is switched off. Allow it under Connectors.": "La posta per i contatti è spenta. Attivala in Connettori.", "A follow-up goes only to a roundup pitch, once, 14 days after it, when no answer came.": "Un seguito va solo a una proposta per una lista, una volta, 14 giorni dopo, se non è arrivata risposta." },
    fr: { "Backlinks": "Backlinks", "Sigmund's drafts: asks to add a link to danzstak.com, and pitches to roundups. Each goes only after your Yes, one at a time.": "Les brouillons de Sigmund : demandes d'ajouter un lien vers danzstak.com et propositions pour des sélections. Chacun part seulement après ton Oui, un à la fois.", "Submitted {submitted} · live {live} · asked {asked} · added {added} · declined {declined}": "Soumis {submitted} · en ligne {live} · demandés {asked} · ajoutés {added} · refusés {declined}", "Outreach mail is on. Today: {missing} of {missingCap} link asks, {roundup} of {roundupCap} roundup pitches.": "Les emails de contact sont activés. Aujourd'hui : {missing} sur {missingCap} demandes de lien, {roundup} sur {roundupCap} propositions.", "Outreach mail is off. Allow it under Connectors to send.": "Les emails de contact sont désactivés. Active-les dans Connecteurs pour envoyer.", "Sending is stopped: a complaint came in.": "Envoi arrêté : une plainte est arrivée.", "Sending is stopped: too many bounced.": "Envoi arrêté : trop de rebonds.", "No drafts yet.": "Pas encore de brouillon.", "1 waiting": "1 en attente", "{n} waiting": "{n} en attente", "Nothing waiting.": "Rien en attente.", "Missing link": "Lien manquant", "Roundup pitch": "Proposition pour une sélection", "Follow-up": "Relance", "Why": "Pourquoi", "To": "À", "address from": "adresse trouvée sur", "Yes, send it": "Oui, envoyer", "No": "Non", "Make the follow-up": "Préparer la relance", "Draft": "Brouillon", "Sent {date}": "Envoyé le {date}", "Said no": "Refusé", "Bounced": "Rebond", "Answered {date}": "Réponse le {date}", "Sending…": "Envoi…", "Sent.": "Envoyé.", "Won't send.": "Ne sera pas envoyé.", "The follow-up waits above.": "La relance t'attend plus haut.", "Not sent: {why}": "Pas envoyé : {why}", "That didn't work. Try again.": "Ça n'a pas marché. Réessaie.", "Couldn't load. Try again.": "Impossible de charger. Réessaie.", "It didn't go. Nothing was sent; try again.": "Ce n'est pas parti. Rien n'a été envoyé ; réessaie.", "Already decided.": "Déjà décidé.", "No such draft.": "Brouillon introuvable.", "Sign in again to do this.": "Reconnecte-toi pour faire ça.", "open": "ouvert", "closed": "fermé",
      "That address asked not to be emailed, or bounced.": "Cette adresse a demandé à ne plus recevoir d'emails, ou a rebondi.", "No email to Germany, Austria, Switzerland or Liechtenstein.": "Aucun email vers l'Allemagne, l'Autriche, la Suisse ou le Liechtenstein.", "That's a person's own address. Only a desk address, or a writer's address the site gives for pitches.": "C'est l'adresse personnelle de quelqu'un. Seulement une adresse de rédaction, ou celle d'un auteur que le site donne pour les propositions.", "Already asked once. One ask per site, one pitch per article.": "Déjà demandé une fois. Une demande par site, une proposition par article.", "The words name a price. Take it out.": "Le texte cite un prix. Retire-le.", "The words give a count about DanzStak. Take it out.": "Le texte donne un chiffre sur DanzStak. Retire-le.", "The words have a phone number. Take it out.": "Le texte contient un numéro de téléphone. Retire-le.", "The words say agency or agent. DanzStak is neither.": "Le texte dit agence ou agent. DanzStak n'est ni l'un ni l'autre.", "Today's emails of this kind are sent. Say yes again tomorrow.": "Les emails de ce type pour aujourd'hui sont partis. Redis oui demain.", "Sending is stopped: a complaint came in, or too many bounced.": "Envoi arrêté : une plainte est arrivée, ou trop de rebonds.", "Outreach mail is switched off. Allow it under Connectors.": "Les emails de contact sont désactivés. Active-les dans Connecteurs.", "A follow-up goes only to a roundup pitch, once, 14 days after it, when no answer came.": "Une relance ne va qu'à une proposition pour une sélection, une fois, 14 jours après, sans réponse." },
    es: { "Backlinks": "Backlinks", "Sigmund's drafts: asks to add a link to danzstak.com, and pitches to roundups. Each goes only after your Yes, one at a time.": "Los borradores de Sigmund: peticiones de añadir un enlace a danzstak.com y propuestas para listas. Cada uno sale solo después de tu Sí, uno a uno.", "Submitted {submitted} · live {live} · asked {asked} · added {added} · declined {declined}": "Enviados {submitted} · en línea {live} · pedidos {asked} · añadidos {added} · rechazados {declined}", "Outreach mail is on. Today: {missing} of {missingCap} link asks, {roundup} of {roundupCap} roundup pitches.": "El correo de contacto está activado. Hoy: {missing} de {missingCap} peticiones de enlace, {roundup} de {roundupCap} propuestas.", "Outreach mail is off. Allow it under Connectors to send.": "El correo de contacto está desactivado. Actívalo en Conectores para enviar.", "Sending is stopped: a complaint came in.": "Envío detenido: llegó una queja.", "Sending is stopped: too many bounced.": "Envío detenido: demasiados rebotes.", "No drafts yet.": "Aún no hay borradores.", "1 waiting": "1 esperando", "{n} waiting": "{n} esperando", "Nothing waiting.": "Nada esperando.", "Missing link": "Enlace que falta", "Roundup pitch": "Propuesta para una lista", "Follow-up": "Seguimiento", "Why": "Por qué", "To": "Para", "address from": "dirección tomada de", "Yes, send it": "Sí, enviar", "No": "No", "Make the follow-up": "Preparar el seguimiento", "Draft": "Borrador", "Sent {date}": "Enviado el {date}", "Said no": "Dijiste no", "Bounced": "Rebotado", "Answered {date}": "Respondido el {date}", "Sending…": "Enviando…", "Sent.": "Enviado.", "Won't send.": "No se enviará.", "The follow-up waits above.": "El seguimiento te espera arriba.", "Not sent: {why}": "No enviado: {why}", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "It didn't go. Nothing was sent; try again.": "No salió. No se envió nada; inténtalo de nuevo.", "Already decided.": "Ya decidido.", "No such draft.": "No existe ese borrador.", "Sign in again to do this.": "Vuelve a iniciar sesión para hacerlo.", "open": "abierto", "closed": "cerrado",
      "That address asked not to be emailed, or bounced.": "Esa dirección pidió no recibir correos, o rebotó.", "No email to Germany, Austria, Switzerland or Liechtenstein.": "Ningún correo a Alemania, Austria, Suiza o Liechtenstein.", "That's a person's own address. Only a desk address, or a writer's address the site gives for pitches.": "Es la dirección personal de alguien. Solo una dirección de redacción, o la de un autor que el sitio da para propuestas.", "Already asked once. One ask per site, one pitch per article.": "Ya se pidió una vez. Una petición por sitio, una propuesta por artículo.", "The words name a price. Take it out.": "El texto nombra un precio. Quítalo.", "The words give a count about DanzStak. Take it out.": "El texto da una cifra sobre DanzStak. Quítala.", "The words have a phone number. Take it out.": "El texto tiene un número de teléfono. Quítalo.", "The words say agency or agent. DanzStak is neither.": "El texto dice agencia o agente. DanzStak no es ninguna de las dos cosas.", "Today's emails of this kind are sent. Say yes again tomorrow.": "Los correos de hoy de este tipo ya salieron. Vuelve a decir sí mañana.", "Sending is stopped: a complaint came in, or too many bounced.": "Envío detenido: llegó una queja, o demasiados rebotes.", "Outreach mail is switched off. Allow it under Connectors.": "El correo de contacto está desactivado. Actívalo en Conectores.", "A follow-up goes only to a roundup pitch, once, 14 days after it, when no answer came.": "Un seguimiento va solo a una propuesta para una lista, una vez, 14 días después, si no hubo respuesta." }
  };
  const WAY_WORDS = { "missing-link": "Missing link", roundup: "Roundup pitch" };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const when = iso => iso ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" }).format(new Date(iso)) : "";
  const num = value => new Intl.NumberFormat(lang).format(Number(value) || 0);
  const requestId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
  const link = (href, text) => { const a = el("a", "ops-sig__out-link", text); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; return a; };
  let state = null, built = false, busy = false, askReauth = status => { status.textContent = t("Sign in again to do this."); };
  const FOLD_KEY = "danzstak_ops_backlinks_open";

  async function post(body, status) {
    const response = await fetch(`${API}/sigmund/outreach`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, requestId: requestId() }) });
    const data = await response.json().catch(() => ({}));
    if (data.reauthenticationRequired) { askReauth(status); return null; }
    if (data.rule && data.words) { status.textContent = t("Not sent: {why}", { why: t(data.words) }); return null; }
    if (!response.ok) { status.textContent = t(data.error || "That didn't work. Try again."); return null; }
    return data;
  }

  async function act(draft, action, button, status) {
    if (busy) return;
    busy = true; button.disabled = true;
    status.textContent = action === "yes" ? t("Sending…") : "";
    try {
      const data = await post({ action, id: draft.id }, status);
      if (data) { status.textContent = action === "yes" ? t("Sent.") : action === "no" ? t("Won't send.") : t("The follow-up waits above."); await load(); }
    } catch { status.textContent = t("That didn't work. Try again."); }
    finally { busy = false; button.disabled = false; }
  }

  function statusWords(draft) {
    if (draft.status === "sent") return t("Sent {date}", { date: when(draft.sentAt) });
    if (draft.status === "no") return t("Said no");
    if (draft.status === "bounced") return t("Bounced");
    if (draft.status === "answered") return t("Answered {date}", { date: when(draft.answeredAt) });
    return t("Draft");
  }

  function item(draft) {
    const row = el("li", "ops-sig__out-item"), status = el("p", "ops-give__status");
    status.setAttribute("aria-live", "polite");
    row.append(el("p", "ops-sig__out-head", [t(draft.followUpOf ? "Follow-up" : WAY_WORDS[draft.way] || draft.way), draft.host, statusWords(draft)].join(" · ")));
    const why = el("p", "ops-sig__line"); why.append(`${t("Why")}: ${draft.reason || ""} `, link(draft.page, draft.page.replace(/^https?:\/\//, "")));
    const to = el("p", "ops-sig__line"); to.append(`${t("To")}: ${draft.to} · ${t("address from")} `, link(draft.toPage, draft.toPage.replace(/^https?:\/\//, "")));
    row.append(why, to, el("p", "ops-sig__out-subject", draft.subject), el("p", "ops-sig__out-body", draft.body));
    if (draft.refused && draft.status === "draft") status.textContent = t("Not sent: {why}", { why: t(state.rules?.[draft.refused] || draft.refused) });
    const buttons = el("div", "ops-sig__out-actions");
    if (draft.status === "draft") {
      const yes = el("button", "ds-btn ds-btn--go", t("Yes, send it")), no = el("button", "ds-btn ds-btn--quiet", t("No"));
      yes.type = no.type = "button";
      yes.addEventListener("click", () => act(draft, "yes", yes, status));
      no.addEventListener("click", () => act(draft, "no", no, status));
      buttons.append(yes, no);
    } else if (draft.way === "roundup" && !draft.followUpOf && draft.status === "sent" && Date.now() - Date.parse(draft.sentAt) >= 14 * 86400000) {
      const again = el("button", "ds-btn ds-btn--quiet", t("Make the follow-up"));
      again.type = "button";
      again.addEventListener("click", () => act(draft, "follow-up", again, status));
      buttons.append(again);
    }
    if (buttons.childElementCount) row.append(buttons);
    row.append(status);
    return row;
  }

  function fold(waiting) {
    const card = byId("opsSigOut"), toggle = byId("opsSigOutToggle"), body = byId("opsSigOutBody");
    card.hidden = false;
    const summary = waiting ? t(waiting === 1 ? "1 waiting" : "{n} waiting", { n: num(waiting) }) : t("Nothing waiting.");
    byId("opsSigOutSummary").textContent = summary;
    const show = open => { toggle.setAttribute("aria-expanded", String(open)); body.hidden = !open; toggle.setAttribute("aria-label", `${t("Backlinks")}: ${t(open ? "open" : "closed")}. ${summary}`); };
    let open = false;
    try { open = localStorage.getItem(FOLD_KEY) === "1"; } catch {}
    show(open);
    toggle.onclick = () => {
      const next = toggle.getAttribute("aria-expanded") !== "true";
      try { localStorage.setItem(FOLD_KEY, next ? "1" : "0"); } catch {}
      show(next);
    };
  }

  function show() {
    const counts = state.counts || {}, today = state.today || {}, caps = state.caps || {};
    byId("opsSigOutCounts").textContent = t("Submitted {submitted} · live {live} · asked {asked} · added {added} · declined {declined}", Object.fromEntries(["submitted", "live", "asked", "added", "declined"].map(name => [name, num(counts[name])])));
    byId("opsSigOutState").textContent = state.brake === "complaint" ? t("Sending is stopped: a complaint came in.") : state.brake === "bounces" ? t("Sending is stopped: too many bounced.")
      : state.on ? t("Outreach mail is on. Today: {missing} of {missingCap} link asks, {roundup} of {roundupCap} roundup pitches.", { missing: num(today["missing-link"]), missingCap: num(caps["missing-link"]), roundup: num(today.roundup), roundupCap: num(caps.roundup) })
      : t("Outreach mail is off. Allow it under Connectors to send.");
    const drafts = state.drafts || [];
    byId("opsSigOutList").replaceChildren(...(drafts.length ? drafts.map(item) : [el("li", "ops-sig__line", t("No drafts yet."))]));
    fold(drafts.filter(draft => draft.status === "draft").length);
  }

  function build() {
    if (built) return; built = true;
    byId("opsSigOutTitle").textContent = t("Backlinks");
    byId("opsSigOutNote").textContent = t("Sigmund's drafts: asks to add a link to danzstak.com, and pitches to roundups. Each goes only after your Yes, one at a time.");
  }

  async function load() {
    try {
      const response = await fetch(`${API}/sigmund/outreach`, { credentials: "include", cache: "no-store" });
      if (response.status === 401 || response.status === 403 || response.status === 404) return; // not the owner, or not deployed yet: stays hidden
      if (!response.ok) throw new Error("outreach");
      state = await response.json();
      show();
    } catch {
      fold(0);
      byId("opsSigOutSummary").textContent = t("Couldn't load. Try again.");
      byId("opsSigOutState").textContent = t("Couldn't load. Try again.");
    }
  }

  window.danzstakOpsSigmundOutreach = {
    open(reauth) { if (typeof reauth === "function") askReauth = reauth; build(); load(); }
  };
})();
