// Admin → Sigmund → Publicity (SIGNAL-OFFICIAL; spec 53 Parts 4d and 4e; owner 23 Dec 2026: "Sigmund should be doing
// danzstak publicity"; the server is infrastructure/auth-api/official-publicity.mjs). DanzStak's own last Signal update
// and newsletter: the date, the state, a link, and when the next may go out. Take down and Stop take two taps. Owner
// only, checked on the server. Times: San Francisco.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "A link isn't on danzstak.com.": "C'è un link fuori da danzstak.com.", "It gives a number of members or places.": "Dà un numero di iscritti o di posti.", "The last one is less than 6 days old.": "L'ultimo ha meno di 6 giorni.", "Something is missing.": "Manca qualcosa.", "It's too long.": "È troppo lungo.", "Publicity": "Pubblicità", "Sigmund publishes DanzStak's update on The Signal and sends DanzStak News. The newsletter goes only after your yes.": "Sigmund pubblica l'aggiornamento di DanzStak su The Signal e invia DanzStak News. La newsletter parte solo dopo il tuo sì.", "The Signal update": "Aggiornamento su The Signal", "DanzStak News": "DanzStak News", "Nothing yet.": "Ancora niente.", "Drafted": "Bozza pronta", "Waiting for you": "Aspetta te", "Published": "Pubblicato", "Sent": "Inviata", "Going out": "In invio", "Stopping": "Si sta fermando", "Carries on tomorrow": "Riprende domani", "Stopped": "Fermata", "Stopped by you": "Fermata da te", "Stopped: too many bounced": "Fermata: troppe email respinte", "Stopped: a complaint came in": "Fermata: è arrivato un reclamo", "Refused": "Rifiutato", "Taken down": "Rimosso", "{sent} of {total} sent": "{sent} di {total} inviate", "The next one can go out {date}.": "Il prossimo può uscire {date}.", "The next one can go out now.": "Il prossimo può uscire adesso.", "Open": "Apri", "Take down": "Rimuovi", "Tap again to take it down": "Tocca di nuovo per rimuovere", "Stop": "Ferma", "Tap again to stop": "Tocca di nuovo per fermare", "That didn't work. Try again.": "Non è riuscito. Riprova.", "Couldn't load. Try again.": "Impossibile caricare. Riprova.", "Published a DanzStak update": "Pubblicato un aggiornamento di DanzStak", "Loaded, not out yet": "Caricati, non ancora usciti", "Goes out {date}.": "Esce {date}.", "Sent DanzStak News": "Inviata DanzStak News", "Stopped DanzStak News": "Fermata DanzStak News", "Took down a DanzStak update": "Rimosso un aggiornamento di DanzStak", "open": "aperto", "closed": "chiuso" },
    fr: { "A link isn't on danzstak.com.": "Un lien n'est pas sur danzstak.com.", "It gives a number of members or places.": "Il donne un nombre de membres ou de lieux.", "The last one is less than 6 days old.": "Le dernier a moins de 6 jours.", "Something is missing.": "Il manque quelque chose.", "It's too long.": "C'est trop long.", "Publicity": "Publicité", "Sigmund publishes DanzStak's update on The Signal and sends DanzStak News. The newsletter goes only after your yes.": "Sigmund publie l'actualité de DanzStak sur The Signal et envoie DanzStak News. La newsletter ne part qu'après votre oui.", "The Signal update": "Actualité sur The Signal", "DanzStak News": "DanzStak News", "Nothing yet.": "Rien pour l'instant.", "Drafted": "Brouillon prêt", "Waiting for you": "En attente de votre accord", "Published": "Publié", "Sent": "Envoyée", "Going out": "Envoi en cours", "Stopping": "Arrêt en cours", "Carries on tomorrow": "Reprend demain", "Stopped": "Arrêtée", "Stopped by you": "Arrêtée par vous", "Stopped: too many bounced": "Arrêtée : trop d'e-mails rejetés", "Stopped: a complaint came in": "Arrêtée : une plainte est arrivée", "Refused": "Refusé", "Taken down": "Retiré", "{sent} of {total} sent": "{sent} sur {total} envoyés", "The next one can go out {date}.": "Le prochain peut partir {date}.", "The next one can go out now.": "Le prochain peut partir maintenant.", "Open": "Ouvrir", "Take down": "Retirer", "Tap again to take it down": "Touchez encore pour retirer", "Stop": "Arrêter", "Tap again to stop": "Touchez encore pour arrêter", "That didn't work. Try again.": "Ça n'a pas marché. Réessayez.", "Couldn't load. Try again.": "Chargement impossible. Réessayez.", "Published a DanzStak update": "Actualité DanzStak publiée", "Loaded, not out yet": "Chargés, pas encore parus", "Goes out {date}.": "Paraît {date}.", "Sent DanzStak News": "DanzStak News envoyée", "Stopped DanzStak News": "DanzStak News arrêtée", "Took down a DanzStak update": "Actualité DanzStak retirée", "open": "ouvert", "closed": "fermé" },
    es: { "A link isn't on danzstak.com.": "Un enlace no es de danzstak.com.", "It gives a number of members or places.": "Da un número de miembros o de lugares.", "The last one is less than 6 days old.": "El último tiene menos de 6 días.", "Something is missing.": "Falta algo.", "It's too long.": "Es demasiado largo.", "Publicity": "Publicidad", "Sigmund publishes DanzStak's update on The Signal and sends DanzStak News. The newsletter goes only after your yes.": "Sigmund publica las novedades de DanzStak en The Signal y envía DanzStak News. El boletín solo sale después de tu sí.", "The Signal update": "Novedades en The Signal", "DanzStak News": "DanzStak News", "Nothing yet.": "Nada todavía.", "Drafted": "Borrador listo", "Waiting for you": "Espera tu sí", "Published": "Publicado", "Sent": "Enviado", "Going out": "Enviando", "Stopping": "Deteniéndose", "Carries on tomorrow": "Sigue mañana", "Stopped": "Detenido", "Stopped by you": "Detenido por ti", "Stopped: too many bounced": "Detenido: demasiados rebotes", "Stopped: a complaint came in": "Detenido: llegó una queja", "Refused": "Rechazado", "Taken down": "Retirado", "{sent} of {total} sent": "{sent} de {total} enviados", "The next one can go out {date}.": "El próximo puede salir {date}.", "The next one can go out now.": "El próximo puede salir ahora.", "Open": "Abrir", "Take down": "Retirar", "Tap again to take it down": "Toca otra vez para retirarlo", "Stop": "Detener", "Tap again to stop": "Toca otra vez para detener", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "Published a DanzStak update": "Novedades de DanzStak publicadas", "Loaded, not out yet": "Cargados, aún sin salir", "Goes out {date}.": "Sale {date}.", "Sent DanzStak News": "DanzStak News enviado", "Stopped DanzStak News": "DanzStak News detenido", "Took down a DanzStak update": "Novedades de DanzStak retiradas", "open": "abierto", "closed": "cerrado" }
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const when = iso => new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" }).format(new Date(iso));
  const num = value => new Intl.NumberFormat(lang).format(Number(value) || 0);
  const FOLD_KEY = "danzstak_ops_publicity_open";
  const LOG = { publicity_update: "Published a DanzStak update", publicity_newsletter: "Sent DanzStak News", publicity_stop: "Stopped DanzStak News", publicity_take_down: "Took down a DanzStak update" };
  const ATTEMPT = { drafted: "Drafted", waiting: "Waiting for you", refused: "Refused" };
  // The server's reason is in English and names what it found; in another language the kind of reason is shown.
  const WHY = [[/isn't on https/, "A link isn't on danzstak.com."], [/number of members or places/, "It gives a number of members or places."], [/less than 6 days/, "The last one is less than 6 days old."], [/is missing|needs its words/, "Something is missing."], [/ characters\.$/, "It's too long."]];
  const why = text => lang === "en" ? text : t(WHY.find(([pattern]) => pattern.test(text))?.[1] || text);
  let state = null, built = false;

  function stateWords(last) {
    if (last.state === "stopped") return t(last.stoppedFor === "owner" ? "Stopped by you" : last.stoppedFor === "bounces" ? "Stopped: too many bounced" : last.stoppedFor === "complaints" ? "Stopped: a complaint came in" : "Stopped");
    return t({ published: "Published", down: "Taken down", sent: "Sent", sending: "Going out", stopping: "Stopping", waiting: "Carries on tomorrow" }[last.state] || "Sent");
  }
  // Two taps: the first asks, the second does it.
  function twoTaps(label, again, action, id, status) {
    const button = el("button", "ds-btn ds-btn--quiet", t(label));
    let armed = false;
    button.type = "button";
    button.addEventListener("click", async () => {
      if (!armed) { armed = true; button.textContent = t(again); return; }
      button.disabled = true;
      try {
        const response = await fetch(`${API}/ops/sigmund`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, id }) });
        if (!response.ok) throw new Error("publicity");
        state = await response.json(); show();
      } catch { status.textContent = t("That didn't work. Try again."); button.disabled = false; armed = false; button.textContent = t(label); }
    });
    return button;
  }
  function item(name, part) {
    const row = el("li", "ops-sig__out-item"), status = el("p", "ops-give__status"), actions = el("div", "ops-sig__out-actions"), last = part?.last, attempt = part?.attempt;
    status.setAttribute("aria-live", "polite");
    row.append(el("p", "ops-sig__out-head", t(name)));
    if (attempt) {
      row.append(el("p", "ops-sig__line", `${t(ATTEMPT[attempt.state] || "Refused")} · ${when(attempt.at)}`));
      if (attempt.title) row.append(el("p", "ops-sig__out-subject", attempt.title));
      if (attempt.state === "refused" && attempt.why) row.append(el("p", "ops-sig__line", why(attempt.why)));
    }
    if (last) {
      row.append(el("p", "ops-sig__line", [stateWords(last), when(last.at), Number.isFinite(last.total) ? t("{sent} of {total} sent", { sent: num(last.sent), total: num(last.total) }) : ""].filter(Boolean).join(" · ")), el("p", "ops-sig__out-subject", last.title));
      if (last.url && last.state !== "down") { const open = el("a", "ds-btn ds-btn--quiet", t("Open")); open.href = last.url; open.target = "_blank"; open.rel = "noopener"; actions.append(open); }
      if (last.state === "published") actions.append(twoTaps("Take down", "Tap again to take it down", "publicity-take-down", last.id, status));
      if (last.canStop && last.state !== "stopping") actions.append(twoTaps("Stop", "Tap again to stop", "publicity-stop", last.id, status));
    }
    if (!last && !attempt && !part?.waiting?.length) row.append(el("p", "ops-sig__line", t("Nothing yet.")));
    row.append(el("p", "ops-sig__line", part?.nextAt ? t("The next one can go out {date}.", { date: when(part.nextAt) }) : t("The next one can go out now.")));
    if (actions.childElementCount) row.append(actions);
    // Stories loaded ahead: each with its time, and a way to pull it before it goes out.
    if (part?.waiting?.length) {
      row.append(el("p", "ops-sig__out-head", t("Loaded, not out yet")));
      for (const ahead of part.waiting) {
        const pull = el("div", "ops-sig__out-actions");
        pull.append(twoTaps("Take down", "Tap again to take it down", "publicity-take-down", ahead.id, status));
        row.append(el("p", "ops-sig__out-subject", ahead.title), el("p", "ops-sig__line", t("Goes out {date}.", { date: when(ahead.at) })), pull);
      }
    }
    row.append(status);
    return row;
  }

  function fold(summary) {
    const toggle = byId("opsSigPubToggle"), body = byId("opsSigPubBody");
    byId("opsSigPub").hidden = false;
    byId("opsSigPubSummary").textContent = summary;
    const show = open => { toggle.setAttribute("aria-expanded", String(open)); body.hidden = !open; toggle.setAttribute("aria-label", `${t("Publicity")}: ${t(open ? "open" : "closed")}. ${summary}`); };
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
    byId("opsSigPubList").replaceChildren(item("The Signal update", state.update), item("DanzStak News", state.newsletter));
    const waiting = [state.update, state.newsletter].some(part => part?.attempt?.state === "waiting"), last = state.newsletter?.last;
    const ahead = state.update?.waiting?.length || 0;
    fold(waiting ? t("Waiting for you") : last?.canStop ? `${t("DanzStak News")}: ${stateWords(last)}` : ahead ? `${t("Loaded, not out yet")}: ${num(ahead)}` : state.update?.last ? `${stateWords(state.update.last)} · ${when(state.update.last.at)}` : t("Nothing yet."));
  }
  function build() {
    if (built) return; built = true;
    byId("opsSigPubTitle").textContent = t("Publicity");
    byId("opsSigPubNote").textContent = t("Sigmund publishes DanzStak's update on The Signal and sends DanzStak News. The newsletter goes only after your yes.");
  }
  async function load() {
    try {
      const response = await fetch(`${API}/ops/sigmund?view=publicity`, { credentials: "include", cache: "no-store" });
      if ([401, 403, 404].includes(response.status)) return; // not the owner: stays hidden
      if (!response.ok) throw new Error("publicity");
      const answer = await response.json();
      if (!answer.update || !answer.newsletter) return; // the server isn't updated yet
      state = answer; show();
    } catch { byId("opsSigPubList").replaceChildren(); fold(t("Couldn't load. Try again.")); }
  }
  window.danzstakOpsPublicity = { open() { build(); load(); }, logWords: action => LOG[action] ? t(LOG[action]) : "" };
})();
