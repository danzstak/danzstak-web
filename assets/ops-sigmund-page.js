// Admin → Sigmund → DanzStak's Facebook Page (owner 27 Dec 2026: "yes sigmund can post on the danzstak page", "yes sigmund can answer comments on
// the page too"; 1 Jan 2027: "Ask me for both", so each post and answer waits here for a yes; the server is infrastructure/auth-api/house-page.mjs, the plan docs/tasks/86-sigmund-runs-the-page.md). One button makes it his. A post
// to look at first, what he put up with Take it down (two taps), and the comments that wait for the owner. Owner only, checked on the server.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Stopped: his work for DanzStak is stopped under Sigmund Server.": "Fermo: il suo lavoro per DanzStak è fermato in Sigmund Server.", "DanzStak's Facebook Page": "La Pagina Facebook di DanzStak", "Sigmund writes one post a day at most and answers to comments. Nothing goes up until you say yes. Only on DanzStak's own Page. Messages, deleting comments and the Page's details stay with you.": "Sigmund scrive al massimo un post al giorno e le risposte ai commenti. Niente esce finché non dici sì. Solo sulla Pagina di DanzStak. Messaggi, commenti da eliminare e dati della Pagina restano a te.", "Ready for your yes: {n}": "Pronti per il tuo sì: {n}", "Put it up": "Pubblicalo", "Send the answer": "Invia la risposta", "Don't use it": "Non usarlo", "They wrote:": "Hanno scritto:", "His answer": "La sua risposta", "His post": "Il suo post", "That comment is gone or already answered.": "Quel commento non c'è più o ha già una risposta.", "That open call has closed.": "Quella open call è chiusa.", "There is already a post on the Page today. Try tomorrow.": "Oggi c'è già un post sulla Pagina. Riprova domani.", "Facebook didn't say if it went up. Look at the Page before you try again.": "Facebook non ha detto se è uscito. Guarda la Pagina prima di riprovare.", "Those words are empty or too long.": "Il testo è vuoto o troppo lungo.", "Said yes to something on DanzStak's Page": "Sì a qualcosa sulla Pagina di DanzStak", "Not connected": "Non collegata", "Connect DanzStak's Facebook Page first.": "Collega prima la Pagina Facebook di DanzStak.", "Connect socials": "Collega i social", "Not started": "Non avviato", "On": "Attivo", "Paused": "In pausa", "Page: {name}": "Pagina: {name}", "Show me a post first": "Prima mostrami un post", "Writing…": "Sto scrivendo…", "A post he would write. It isn't on Facebook:": "Un post che scriverebbe. Non è su Facebook:", "Make this Sigmund's Page": "Affida la Pagina a Sigmund", "Pause": "Pausa", "Start again": "Riavvia", "Waiting for you: {n}": "In attesa di te: {n}", "He didn't answer these comments. They need you.": "A questi commenti non ha risposto. Servi tu.", "Open the comment": "Apri il commento", "Done": "Fatto", "What he put up": "Cosa ha pubblicato", "Nothing yet.": "Ancora niente.", "Post": "Post", "Answer to a comment": "Risposta a un commento", "Open on Facebook": "Apri su Facebook", "Take it down": "Rimuovi", "I couldn't read what Facebook still has planned here.": "Non riesco a leggere cosa ha ancora in programma Facebook qui.", "Still planned on this Page: {n}": "Ancora in programma su questa Pagina: {n}", "Straight from Facebook, whoever put them there. Take off what shouldn't go up.": "Direttamente da Facebook, chiunque li abbia messi. Togli quelli che non devono uscire.", "Take it off": "Toglilo", "Tap again. It's gone for good": "Tocca di nuovo. Sparisce per sempre", "Planned post taken off the Page": "Post programmato tolto dalla Pagina", "Tap again to take it down": "Tocca di nuovo per rimuovere", "Show all": "Mostra tutto", "Stopped: connect Facebook again.": "Fermo: collega di nuovo Facebook.", "Stopped: this morning's security check is red.": "Fermo: il controllo di sicurezza di stamattina è rosso.", "Resting: today's money for his answers is used up.": "A riposo: il budget di oggi per le risposte è finito.", "Stopped: Facebook doesn't allow this yet.": "Fermo: Facebook non lo permette ancora.", "The site is locked, so he can't start now.": "Il sito è bloccato, quindi ora non può iniziare.", "That didn't work. Try again.": "Non ha funzionato. Riprova.", "Couldn't load. Try again.": "Caricamento non riuscito. Riprova.", "open": "aperto", "closed": "chiuso", "Gave DanzStak's Page to Sigmund": "Pagina di DanzStak affidata a Sigmund", "Paused Sigmund on DanzStak's Page": "Sigmund in pausa sulla Pagina di DanzStak", "Took down something on DanzStak's Page": "Rimosso qualcosa dalla Pagina di DanzStak" },
    fr: { "Stopped: his work for DanzStak is stopped under Sigmund Server.": "Arrêté : son travail pour DanzStak est arrêté dans Sigmund Server.", "DanzStak's Facebook Page": "La Page Facebook de DanzStak", "Sigmund writes one post a day at most and answers to comments. Nothing goes up until you say yes. Only on DanzStak's own Page. Messages, deleting comments and the Page's details stay with you.": "Sigmund écrit au plus un post par jour et les réponses aux commentaires. Rien ne sort avant votre oui. Seulement sur la Page de DanzStak. Les messages, la suppression de commentaires et les infos de la Page restent à vous.", "Ready for your yes: {n}": "Prêts pour votre oui : {n}", "Put it up": "Le publier", "Send the answer": "Envoyer la réponse", "Don't use it": "Ne pas l'utiliser", "They wrote:": "Ils ont écrit :", "His answer": "Sa réponse", "His post": "Son post", "That comment is gone or already answered.": "Ce commentaire n'existe plus ou a déjà une réponse.", "That open call has closed.": "Cet appel est fermé.", "There is already a post on the Page today. Try tomorrow.": "Il y a déjà un post sur la Page aujourd'hui. Réessayez demain.", "Facebook didn't say if it went up. Look at the Page before you try again.": "Facebook n'a pas dit si c'est sorti. Regardez la Page avant de réessayer.", "Those words are empty or too long.": "Le texte est vide ou trop long.", "Said yes to something on DanzStak's Page": "Oui donné pour la Page de DanzStak", "Not connected": "Pas connectée", "Connect DanzStak's Facebook Page first.": "Connectez d'abord la Page Facebook de DanzStak.", "Connect socials": "Connecter les réseaux", "Not started": "Pas commencé", "On": "Actif", "Paused": "En pause", "Page: {name}": "Page : {name}", "Show me a post first": "Montre-moi d'abord un post", "Writing…": "J'écris…", "A post he would write. It isn't on Facebook:": "Un post qu'il écrirait. Il n'est pas sur Facebook :", "Make this Sigmund's Page": "Confier la Page à Sigmund", "Pause": "Pause", "Start again": "Relancer", "Waiting for you: {n}": "En attente de vous : {n}", "He didn't answer these comments. They need you.": "Il n'a pas répondu à ces commentaires. C'est à vous.", "Open the comment": "Ouvrir le commentaire", "Done": "Fait", "What he put up": "Ce qu'il a publié", "Nothing yet.": "Rien pour l'instant.", "Post": "Post", "Answer to a comment": "Réponse à un commentaire", "Open on Facebook": "Ouvrir sur Facebook", "Take it down": "Retirer", "I couldn't read what Facebook still has planned here.": "Je n'ai pas pu lire ce que Facebook a encore de prévu ici.", "Still planned on this Page: {n}": "Encore prévu sur cette Page : {n}", "Straight from Facebook, whoever put them there. Take off what shouldn't go up.": "Directement de Facebook, peu importe qui les a mis. Retirez ceux qui ne doivent pas sortir.", "Take it off": "L'enlever", "Tap again. It's gone for good": "Touchez encore. Il disparaît pour de bon", "Planned post taken off the Page": "Post prévu retiré de la Page", "Tap again to take it down": "Touchez encore pour retirer", "Show all": "Tout afficher", "Stopped: connect Facebook again.": "Arrêté : reconnectez Facebook.", "Stopped: this morning's security check is red.": "Arrêté : le contrôle de sécurité de ce matin est rouge.", "Resting: today's money for his answers is used up.": "Au repos : le budget du jour pour ses réponses est épuisé.", "Stopped: Facebook doesn't allow this yet.": "Arrêté : Facebook ne le permet pas encore.", "The site is locked, so he can't start now.": "Le site est verrouillé, il ne peut pas commencer maintenant.", "That didn't work. Try again.": "Ça n'a pas marché. Réessayez.", "Couldn't load. Try again.": "Chargement impossible. Réessayez.", "open": "ouvert", "closed": "fermé", "Gave DanzStak's Page to Sigmund": "Page de DanzStak confiée à Sigmund", "Paused Sigmund on DanzStak's Page": "Sigmund en pause sur la Page de DanzStak", "Took down something on DanzStak's Page": "Retiré quelque chose de la Page de DanzStak" },
    es: { "Stopped: his work for DanzStak is stopped under Sigmund Server.": "Parado: su trabajo para DanzStak está parado en Sigmund Server.", "DanzStak's Facebook Page": "La Página de Facebook de DanzStak", "Sigmund writes one post a day at most and answers to comments. Nothing goes up until you say yes. Only on DanzStak's own Page. Messages, deleting comments and the Page's details stay with you.": "Sigmund escribe como mucho un post al día y las respuestas a los comentarios. Nada sale hasta que digas que sí. Solo en la Página de DanzStak. Los mensajes, borrar comentarios y los datos de la Página siguen siendo tuyos.", "Ready for your yes: {n}": "Listos para tu sí: {n}", "Put it up": "Publicarlo", "Send the answer": "Enviar la respuesta", "Don't use it": "No usarlo", "They wrote:": "Escribieron:", "His answer": "Su respuesta", "His post": "Su post", "That comment is gone or already answered.": "Ese comentario ya no está o ya tiene respuesta.", "That open call has closed.": "Esa convocatoria ya cerró.", "There is already a post on the Page today. Try tomorrow.": "Hoy ya hay un post en la Página. Prueba mañana.", "Facebook didn't say if it went up. Look at the Page before you try again.": "Facebook no dijo si salió. Mira la Página antes de volver a intentarlo.", "Those words are empty or too long.": "El texto está vacío o es demasiado largo.", "Said yes to something on DanzStak's Page": "Sí a algo en la Página de DanzStak", "Not connected": "Sin conectar", "Connect DanzStak's Facebook Page first.": "Conecta primero la Página de Facebook de DanzStak.", "Connect socials": "Conectar redes", "Not started": "Sin empezar", "On": "Activo", "Paused": "En pausa", "Page: {name}": "Página: {name}", "Show me a post first": "Primero muéstrame un post", "Writing…": "Escribiendo…", "A post he would write. It isn't on Facebook:": "Un post que él escribiría. No está en Facebook:", "Make this Sigmund's Page": "Darle la Página a Sigmund", "Pause": "Pausar", "Start again": "Empezar de nuevo", "Waiting for you: {n}": "Te esperan: {n}", "He didn't answer these comments. They need you.": "No respondió a estos comentarios. Te necesitan a ti.", "Open the comment": "Abrir el comentario", "Done": "Hecho", "What he put up": "Lo que publicó", "Nothing yet.": "Nada todavía.", "Post": "Post", "Answer to a comment": "Respuesta a un comentario", "Open on Facebook": "Abrir en Facebook", "Take it down": "Quitar", "I couldn't read what Facebook still has planned here.": "No pude leer lo que Facebook aún tiene programado aquí.", "Still planned on this Page: {n}": "Aún programado en esta página: {n}", "Straight from Facebook, whoever put them there. Take off what shouldn't go up.": "Directo de Facebook, lo haya puesto quien lo haya puesto. Quita lo que no deba salir.", "Take it off": "Quitarla", "Tap again. It's gone for good": "Toca otra vez. Desaparece para siempre", "Planned post taken off the Page": "Publicación programada quitada de la página", "Tap again to take it down": "Toca otra vez para quitarlo", "Show all": "Ver todo", "Stopped: connect Facebook again.": "Detenido: conecta Facebook otra vez.", "Stopped: this morning's security check is red.": "Detenido: la revisión de seguridad de esta mañana está en rojo.", "Resting: today's money for his answers is used up.": "En descanso: se acabó el dinero de hoy para sus respuestas.", "Stopped: Facebook doesn't allow this yet.": "Detenido: Facebook todavía no lo permite.", "The site is locked, so he can't start now.": "El sitio está bloqueado, así que ahora no puede empezar.", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "open": "abierto", "closed": "cerrado", "Gave DanzStak's Page to Sigmund": "Página de DanzStak en manos de Sigmund", "Paused Sigmund on DanzStak's Page": "Sigmund en pausa en la Página de DanzStak", "Took down something on DanzStak's Page": "Se quitó algo de la Página de DanzStak" }
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    return [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2)).find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const when = iso => new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" }).format(new Date(iso));
  const LOG = { sigmund_page_ok: "Said yes to something on DanzStak's Page", sigmund_page_on: "Gave DanzStak's Page to Sigmund", sigmund_page_off: "Paused Sigmund on DanzStak's Page", sigmund_page_remove: "Took down something on DanzStak's Page", sigmund_page_drop: "Planned post taken off the Page" };
  const PROBLEMS = { connect: "Stopped: connect Facebook again.", security: "Stopped: this morning's security check is red.", money: "Resting: today's money for his answers is used up.", meta: "Stopped: Facebook doesn't allow this yet.", held: "Stopped: his work for DanzStak is stopped under Sigmund Server." };
  // Why a yes didn't go out, by the server's word for it.
  const NOT_SENT = { COMMENT_GONE: "That comment is gone or already answered.", CALL_GONE: "That open call has closed.", TODAY: "There is already a post on the Page today. Try tomorrow.", UNCLEAR: "Facebook didn't say if it went up. Look at the Page before you try again.", WORDS: "Those words are empty or too long.", RED: PROBLEMS.security, HELD: PROBLEMS.held };
  const FOLD_KEY = "danzstak_ops_sigmund_page_open", FIRST = 5;
  let state = null, all = false;

  function button(label, action, given, status, { again = "", busy = "", main = false } = {}) {
    const node = el("button", main ? "ds-btn ds-btn--go" : "ds-btn ds-btn--quiet", t(label));
    let armed = !again;
    node.type = "button";
    node.addEventListener("click", async () => {
      if (!armed) { armed = true; node.textContent = t(again); return; }
      node.disabled = true; status.textContent = busy ? t(busy) : "";
      let words = "That didn't work. Try again.";
      try {
        const response = await fetch(`${API}/ops/sigmund`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...(typeof given === "function" ? given() : given) }) });
        const answer = await response.json().catch(() => ({}));
        if (answer.code === "LOCKDOWN") words = "The site is locked, so he can't start now.";
        if (NOT_SENT[answer.code]) words = NOT_SENT[answer.code];
        if (!response.ok || !Array.isArray(answer.done)) throw new Error("page");
        state = answer; show();
      } catch { status.textContent = t(words); node.disabled = false; armed = !again; node.textContent = t(label); }
    });
    return node;
  }
  function link(label, href) { const node = el("a", "ds-btn ds-btn--quiet", t(label)); node.href = href; if (/^https:/.test(href)) { node.target = "_blank"; node.rel = "noopener noreferrer"; } return node; }
  // Only Facebook's own pages open from here.
  const facebook = url => /^https:\/\/(?:www\.|m\.)?facebook\.com\//.test(String(url || "")) ? url : "https://www.facebook.com/";
  function words(text) { const node = el("p", "ops-sig__out-subject", text); node.style.whiteSpace = "pre-line"; node.style.overflowWrap = "anywhere"; return node; }
  function title(text) { const node = el("h3", "ops-sig__out-head", text); node.style.marginTop = "20px"; return node; }
  // One that waits: the comment it answers, his words to read or change, and the yes.
  function draft(item, status) {
    const box = el("textarea", "ops-sig__out-subject"), name = t(item.reply ? "His answer" : "His post");
    box.value = item.text; box.maxLength = item.reply ? 500 : 900; box.rows = item.reply ? 4 : 8; box.setAttribute("aria-label", name);
    box.style.cssText = "display:block;box-sizing:border-box;width:100%;min-height:96px;padding:10px 12px;border:1px solid #b9bcc2;border-radius:12px;background:#fff;color:#0b0b0c;font-family:inherit;font-size:16px;line-height:22px;resize:vertical";
    return [box, row([button(item.reply ? "Send the answer" : "Put it up", "page-ok", () => ({ id: item.id, text: box.value }), status, { main: true }), button("Don't use it", "page-skip", { id: item.id }, status)])];
  }
  function row(children) { const node = el("div", "ops-sig__out-actions"); node.append(...children); return node; }

  function fold(summary) {
    const toggle = byId("opsSigPageToggle"), body = byId("opsSigPageBody");
    byId("opsSigPage").hidden = false;
    byId("opsSigPageTitle").textContent = t("DanzStak's Facebook Page");
    byId("opsSigPageNote").textContent = t("Sigmund writes one post a day at most and answers to comments. Nothing goes up until you say yes. Only on DanzStak's own Page. Messages, deleting comments and the Page's details stay with you.");
    byId("opsSigPageSummary").textContent = summary;
    const set = open => { toggle.setAttribute("aria-expanded", String(open)); body.hidden = !open; toggle.setAttribute("aria-label", `${t("DanzStak's Facebook Page")}: ${t(open ? "open" : "closed")}. ${summary}`); };
    let open = false;
    try { open = localStorage.getItem(FOLD_KEY) === "1"; } catch {}
    set(open);
    toggle.onclick = () => { const next = toggle.getAttribute("aria-expanded") !== "true"; try { localStorage.setItem(FOLD_KEY, next ? "1" : "0"); } catch {} set(next); };
  }
  function show() {
    const box = byId("opsSigPageBox"), status = el("p", "ops-give__status"), parts = [], line = (text, className = "ops-sig__line") => { const node = el("p", className, text); parts.push(node); return node; };
    status.setAttribute("aria-live", "polite");
    const mode = !state.page ? "Not connected" : state.on ? "On" : state.started ? "Paused" : "Not started", waiting = state.waiting || [], ready = state.drafts || [];
    if (state.page) line(`${t(mode)} · ${t("Page: {name}", { name: state.page.name })}`, "ops-sig__out-head").style.overflowWrap = "anywhere";
    if (state.problem && PROBLEMS[state.problem]) line(t(PROBLEMS[state.problem]));
    if (!state.page) { line(t("Connect DanzStak's Facebook Page first.")); parts.push(row([link("Connect socials", "/social-pages.html")])); }
    else {
      if (state.problem === "connect") parts.push(row([link("Connect socials", "/social-pages.html")]));
      if (state.example) { line(t("A post he would write. It isn't on Facebook:")); const post = words(state.example); post.lang = "en"; parts.push(post); }
      const example = button("Show me a post first", "page-try", {}, status, { busy: "Writing…" });
      parts.push(row(state.on ? [button("Pause", "page-off", {}, status)] : [example, button(state.started ? "Start again" : "Make this Sigmund's Page", "page-on", {}, status, { main: true })]));
    }
    parts.push(status);
    if (ready.length) {
      parts.push(title(t("Ready for your yes: {n}", { n: ready.length })));
      for (const item of ready) {
        line(`${t(item.reply ? "Answer to a comment" : "Post")} · ${when(item.at)}`).style.marginTop = "18px"; const near = el("p", "ops-give__status"); near.setAttribute("aria-live", "polite");
        if (item.reply) { if (item.comment) { line(t("They wrote:")); parts.push(words(item.comment)); } parts.push(row([link("Open the comment", facebook(item.url))])); }
        parts.push(...draft(item, near), near);
      }
    }
    if (waiting.length) {
      parts.push(title(t("Waiting for you: {n}", { n: waiting.length }))); line(t("He didn't answer these comments. They need you."));
      for (const item of waiting) { line(when(item.at)); parts.push(row([link("Open the comment", facebook(item.url)), button("Done", "page-done", { id: item.id }, status)])); }
    }
    if (state.planned === null) line(t("I couldn't read what Facebook still has planned here."));
    if (state.planned?.length) {
      parts.push(title(t("Still planned on this Page: {n}", { n: state.planned.length }))); line(t("Straight from Facebook, whoever put them there. Take off what shouldn't go up."));
      for (const item of state.planned) { line(when(item.at)); parts.push(words(item.text), row([button("Take it off", "page-drop", { id: item.id }, status, { again: "Tap again. It's gone for good" })])); }
    }
    if (state.started || state.done.length) {
      parts.push(title(t("What he put up")));
      if (!state.done.length) line(t("Nothing yet."));
      for (const item of all ? state.done : state.done.slice(0, FIRST)) { line(`${t(item.reply ? "Answer to a comment" : "Post")} · ${when(item.at)}`); parts.push(words(item.text), row([link("Open on Facebook", facebook(item.url)), button("Take it down", "page-remove", { id: item.id }, status, { again: "Tap again to take it down" })])); }
      if (!all && state.done.length > FIRST) { const more = el("button", "ds-btn ds-btn--quiet", t("Show all")); more.type = "button"; more.addEventListener("click", () => { all = true; show(); }); parts.push(row([more])); }
    }
    box.replaceChildren(...parts);
    fold(`${t(mode)}${ready.length ? ` · ${t("Ready for your yes: {n}", { n: ready.length })}` : ""}${waiting.length ? ` · ${t("Waiting for you: {n}", { n: waiting.length })}` : ""}`);
  }
  async function load() {
    try {
      const response = await fetch(`${API}/ops/sigmund?view=page`, { credentials: "include", cache: "no-store" });
      if ([401, 403, 404].includes(response.status)) return; // not the owner: stays hidden
      if (!response.ok) throw new Error("page");
      const answer = await response.json();
      if (!Array.isArray(answer.done)) return; // the server isn't updated yet
      state = answer; show();
    } catch { byId("opsSigPageBox").replaceChildren(); fold(t("Couldn't load. Try again.")); }
  }
  window.danzstakOpsSigmundPage = { open: load, logWords: action => LOG[action] ? t(LOG[action]) : "" };
})();
