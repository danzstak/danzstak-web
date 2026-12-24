// Admin → Reports, what the automatic check found (MEDIA-SAFETY; owner 24 Dec 2026: "incase someone is sending porn or
// something through the site", "Check everything", "or selling drugs or somethin"; the server is
// infrastructure/auth-api/safety-desk.mjs). assets/ops.js asks for the rows and puts them above the members' reports.
// A picture never opens by itself: Show it, then it. One where someone may be under 18 has no picture and no way to one.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: {"Safety check": "Controllo di sicurezza", "Couldn't read the safety check. Try again.": "Non riesco a leggere il controllo di sicurezza. Riprova.", "Looks like porn": "Sembra porno", "Drugs or pills": "Droga o pillole", "Selling drugs?": "Vende droga?", "Selling sex?": "Vende sesso?", "Link to a porn site": "Link a un sito porno", "May be under 18": "Forse ha meno di 18 anni", "{n}% sure": "Sicuro al {n}%", "Private message": "Messaggio privato", "Daily": "Daily", "EPK": "EPK", "Profile or post": "Profilo o post", "Sigmund's picture": "Immagine di Sigmund", "Post": "Post", "Comment": "Commento", "Thing for sale": "Cosa in vendita", "Hidden from everyone.": "Nascosto a tutti.", "Still showing.": "Ancora visibile.", "Show it": "Mostra", "Hide it": "Nascondi", "It couldn't be shown.": "Non si può mostrare.", "Put it back": "Rimettilo", "It's fine": "Va bene", "Take it down": "Rimuovi", "Tap again to take it down": "Tocca di nuovo per rimuovere", "Pause account": "Metti in pausa l'account", "Take down and pause account": "Rimuovi e metti in pausa l'account", "Tap again to pause": "Tocca di nuovo per la pausa", "Reported to NCMEC": "Segnalato al NCMEC", "Tap again: it's reported": "Tocca di nuovo: è segnalato", "Someone here may be under 18. It's hidden and locked, and nobody can open it here. Don't save it or send it to anyone. Call your lawyer about reporting it.": "Qualcuno qui potrebbe avere meno di 18 anni. È nascosto e bloccato e qui nessuno può aprirlo. Non salvarlo e non mandarlo a nessuno. Chiama il tuo avvocato per segnalarlo.", "NCMEC report page": "Pagina di segnalazione NCMEC", "Working…": "Un attimo…", "Put back.": "Rimesso.", "Taken down.": "Rimosso.", "Account paused.": "Account in pausa.", "Marked as reported. The copy stays locked.": "Segnato come segnalato. La copia resta bloccata.", "Closed.": "Chiuso.", "That didn't save. Try again.": "Non salvato. Riprova.", "Already done.": "Già fatto.", "Open post": "Apri il post", "Open profile": "Apri il profilo", "No account found.": "Nessun account trovato.", "This one stays locked. Talk to your lawyer first.": "Questo resta bloccato. Parla prima con il tuo avvocato.", "The post is still being removed. Try again.": "Il post si sta ancora rimuovendo. Riprova.", "An owner account can't be paused or signed out from here.": "Un account proprietario non si può mettere in pausa da qui.", "Put back after the safety check": "Rimesso dopo il controllo di sicurezza", "Taken down after the safety check": "Rimosso dopo il controllo di sicurezza", "Reported to NCMEC after the safety check": "Segnalato al NCMEC dopo il controllo di sicurezza"},
    fr: {"Safety check": "Contrôle de sécurité", "Couldn't read the safety check. Try again.": "Impossible de lire le contrôle de sécurité. Réessaie.", "Looks like porn": "On dirait du porno", "Drugs or pills": "Drogue ou pilules", "Selling drugs?": "Vend de la drogue ?", "Selling sex?": "Vend du sexe ?", "Link to a porn site": "Lien vers un site porno", "May be under 18": "A peut-être moins de 18 ans", "{n}% sure": "Sûr à {n} %", "Private message": "Message privé", "Daily": "Daily", "EPK": "EPK", "Profile or post": "Profil ou post", "Sigmund's picture": "Image de Sigmund", "Post": "Post", "Comment": "Commentaire", "Thing for sale": "Objet en vente", "Hidden from everyone.": "Caché à tout le monde.", "Still showing.": "Encore visible.", "Show it": "Afficher", "Hide it": "Cacher", "It couldn't be shown.": "Impossible de l'afficher.", "Put it back": "Le remettre", "It's fine": "C'est bon", "Take it down": "Retirer", "Tap again to take it down": "Touche encore pour retirer", "Pause account": "Mettre le compte en pause", "Take down and pause account": "Retirer et mettre le compte en pause", "Tap again to pause": "Touche encore pour la pause", "Reported to NCMEC": "Signalé au NCMEC", "Tap again: it's reported": "Touche encore : c'est signalé", "Someone here may be under 18. It's hidden and locked, and nobody can open it here. Don't save it or send it to anyone. Call your lawyer about reporting it.": "Quelqu'un ici a peut-être moins de 18 ans. C'est caché et verrouillé, et personne ne peut l'ouvrir ici. Ne l'enregistre pas et ne l'envoie à personne. Appelle ton avocat pour le signaler.", "NCMEC report page": "Page de signalement du NCMEC", "Working…": "Un instant…", "Put back.": "Remis.", "Taken down.": "Retiré.", "Account paused.": "Compte en pause.", "Marked as reported. The copy stays locked.": "Marqué comme signalé. La copie reste verrouillée.", "Closed.": "Fermé.", "That didn't save. Try again.": "Pas enregistré. Réessaie.", "Already done.": "Déjà fait.", "Open post": "Ouvrir le post", "Open profile": "Ouvrir le profil", "No account found.": "Aucun compte trouvé.", "This one stays locked. Talk to your lawyer first.": "Celui-ci reste verrouillé. Parle d'abord à ton avocat.", "The post is still being removed. Try again.": "Le post est encore en train d'être retiré. Réessaie.", "An owner account can't be paused or signed out from here.": "Un compte propriétaire ne peut pas être mis en pause d'ici.", "Put back after the safety check": "Remis après le contrôle de sécurité", "Taken down after the safety check": "Retiré après le contrôle de sécurité", "Reported to NCMEC after the safety check": "Signalé au NCMEC après le contrôle de sécurité"},
    es: {"Safety check": "Control de seguridad", "Couldn't read the safety check. Try again.": "No se pudo leer el control de seguridad. Inténtalo otra vez.", "Looks like porn": "Parece porno", "Drugs or pills": "Drogas o pastillas", "Selling drugs?": "¿Vende drogas?", "Selling sex?": "¿Vende sexo?", "Link to a porn site": "Enlace a un sitio porno", "May be under 18": "Puede ser menor de 18", "{n}% sure": "{n} % seguro", "Private message": "Mensaje privado", "Daily": "Daily", "EPK": "EPK", "Profile or post": "Perfil o publicación", "Sigmund's picture": "Imagen de Sigmund", "Post": "Publicación", "Comment": "Comentario", "Thing for sale": "Cosa en venta", "Hidden from everyone.": "Oculto para todos.", "Still showing.": "Todavía visible.", "Show it": "Mostrar", "Hide it": "Ocultar", "It couldn't be shown.": "No se puede mostrar.", "Put it back": "Devolverlo", "It's fine": "Está bien", "Take it down": "Quitar", "Tap again to take it down": "Toca otra vez para quitarlo", "Pause account": "Pausar la cuenta", "Take down and pause account": "Quitar y pausar la cuenta", "Tap again to pause": "Toca otra vez para pausar", "Reported to NCMEC": "Denunciado al NCMEC", "Tap again: it's reported": "Toca otra vez: está denunciado", "Someone here may be under 18. It's hidden and locked, and nobody can open it here. Don't save it or send it to anyone. Call your lawyer about reporting it.": "Alguien aquí puede ser menor de 18. Está oculto y bloqueado, y nadie puede abrirlo aquí. No lo guardes ni se lo mandes a nadie. Llama a tu abogado para denunciarlo.", "NCMEC report page": "Página de denuncia del NCMEC", "Working…": "Un momento…", "Put back.": "Devuelto.", "Taken down.": "Quitado.", "Account paused.": "Cuenta en pausa.", "Marked as reported. The copy stays locked.": "Marcado como denunciado. La copia sigue bloqueada.", "Closed.": "Cerrado.", "That didn't save. Try again.": "No se guardó. Inténtalo otra vez.", "Already done.": "Ya está hecho.", "Open post": "Abrir la publicación", "Open profile": "Abrir el perfil", "No account found.": "No se encontró la cuenta.", "This one stays locked. Talk to your lawyer first.": "Este sigue bloqueado. Habla primero con tu abogado.", "The post is still being removed. Try again.": "La publicación todavía se está quitando. Inténtalo otra vez.", "An owner account can't be paused or signed out from here.": "Una cuenta de propietario no se puede pausar desde aquí.", "Put back after the safety check": "Devuelto tras el control de seguridad", "Taken down after the safety check": "Quitado tras el control de seguridad", "Reported to NCMEC after the safety check": "Denunciado al NCMEC tras el control de seguridad"}
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    return [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2)).find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const PLACES = { sync: "Private message", daily: "Daily", epk: "EPK", profile: "Profile or post", sigmund: "Sigmund's picture", post: "Post", comment: "Comment", item: "Thing for sale" };
  const WHAT = { drugs: "Selling drugs?", sex: "Selling sex?", "porn-link": "Link to a porn site" };
  const DONE = { back: "Put back.", removed: "Taken down.", reported: "Marked as reported. The copy stays locked." };
  const LOG = { safety_ok: "Put back after the safety check", safety_remove: "Taken down after the safety check", safety_reported: "Reported to NCMEC after the safety check" };
  let busy = false;

  function row(found, { reauth, changed }) {
    const open = found.status === "waiting", item = el("li", `ops-report ops-safety${open ? " is-overdue" : " is-closed"}`), head = el("div", "ops-report__head");
    head.append(el("span", "ops-report__reason", t(found.minor ? "May be under 18" : found.kind === "words" ? WHAT[found.label] || "Safety check" : found.hidden ? "Looks like porn" : "Drugs or pills")));
    const who = found.member ? found.member.name || (found.member.handle ? `@${found.member.handle}` : "") : "";
    const at = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(found.at));
    head.append([t(PLACES[found.place] || "Safety check"), who, at, found.sure ? t("{n}% sure", { n: found.sure }) : "", open ? "" : t(DONE[found.status] || "Closed.")].filter(Boolean).join(" · "));
    item.append(head);
    if (!open) return item;
    if (found.text) item.append(el("p", "ops-report__words", found.text));
    item.append(el("p", "ops-report__words is-quiet", t(found.minor ? "Someone here may be under 18. It's hidden and locked, and nobody can open it here. Don't save it or send it to anyone. Call your lawyer about reporting it." : found.hidden ? "Hidden from everyone." : "Still showing.")));
    const box = el("div", "ops-safety__view"), actions = el("div", "ops-report__actions"), status = el("p", "ops-report__status");
    box.hidden = true; status.setAttribute("aria-live", "polite");
    const button = (label, look, act) => { const node = el("button", `ds-btn ${look}`, t(label)); node.type = "button"; node.addEventListener("click", () => act(node)); actions.append(node); return node; };
    const link = (label, href) => { const node = el("a", "ds-btn ops-report__close ops-safety__link", t(label)); node.href = href; if (/^https:/.test(href)) { node.target = "_blank"; node.rel = "noopener noreferrer"; } actions.append(node); };
    async function send(action) {
      if (busy) return;
      busy = true; status.textContent = t("Working…");
      actions.querySelectorAll("button").forEach(node => { node.disabled = true; });
      try {
        const response = await fetch(`${API}/ops/report`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ safetyId: found.id, action, requestId: crypto.randomUUID() }) });
        const data = await response.json().catch(() => ({}));
        if (data.reauthenticationRequired) return reauth(status);
        if (!response.ok) { status.textContent = t(data.error || "That didn't save. Try again."); return; }
        status.textContent = t(action === "pause" ? "Account paused." : action === "reported" ? DONE.reported : action === "remove" ? "Taken down." : found.hidden ? "Put back." : "Closed.");
        box.replaceChildren(); box.hidden = true; actions.hidden = true;
        setTimeout(changed, 1200);
      } catch { status.textContent = t("That didn't save. Try again."); }
      finally { busy = false; actions.querySelectorAll("button").forEach(node => { node.disabled = false; }); }
    }
    // Two taps for anything that takes something away.
    const twice = (label, again, look, action) => { let armed = false; button(label, look, node => { if (armed) return send(action); armed = true; node.textContent = t(again); }); };
    if (found.view) button("Show it", "ops-report__close", node => {
      if (!box.hidden) { box.replaceChildren(); box.hidden = true; node.textContent = t("Show it"); return; }
      const picture = el(found.video ? "video" : "img");
      picture.addEventListener("error", () => { box.replaceChildren(el("p", "ops-report__words is-quiet", t("It couldn't be shown."))); });
      if (found.video) { picture.controls = true; picture.playsInline = true; picture.preload = "metadata"; } else picture.alt = "";
      picture.referrerPolicy = "no-referrer"; picture.src = found.view;
      box.replaceChildren(picture); box.hidden = false; node.textContent = t("Hide it");
    });
    if (found.postId) link("Open post", `feed.html#post-${encodeURIComponent(found.postId)}`);
    else if (found.member && found.kind === "words") link("Open profile", `profile.html?member=${encodeURIComponent(found.member.id)}`);
    if (found.minor) { link("NCMEC report page", "https://report.cybertip.org/"); twice("Reported to NCMEC", "Tap again: it's reported", "ops-report__close", "reported"); }
    else {
      button(found.hidden ? "Put it back" : "It's fine", "ops-report__close", () => send("ok"));
      if (found.place !== "item") twice("Take it down", "Tap again to take it down", "ops-report__down", "remove");
    }
    if (found.member) twice(found.minor || found.place === "item" ? "Pause account" : "Take down and pause account", "Tap again to pause", "ops-report__down", "pause");
    item.append(box, actions, status);
    return item;
  }
  window.danzstakOpsSafety = { row, unread: () => t("Couldn't read the safety check. Try again."), logWords: action => LOG[action] ? t(LOG[action]) : "" };
})();
