// Admin → Sigmund → Sigmund's profile (SIGMUND-OWN-PROFILE; owner 24 Dec 2026: "Let him post himself", "and have sigmund
// friend every user"; the server is infrastructure/auth-api/sigmund-profile.mjs). Which account is his (one tap, once), his
// last and next post, how many friend requests he has sent, Pause and Start, and Remove (two taps). Owner only, checked on
// the server. Times: San Francisco.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Sigmund's profile": "Il profilo di Sigmund", "Sigmund posts on his own profile, at most every 2 days, and sends every member one friend request.": "Sigmund pubblica sul proprio profilo, al massimo ogni 2 giorni, e manda a ogni membro una sola richiesta di amicizia.", "No account yet": "Ancora nessun account", "Nobody has the username sigmund yet. Sign him up, then load this page again.": "Nessuno ha ancora il nome utente sigmund. Iscrivilo, poi ricarica questa pagina.", "Is this Sigmund's account?": "È questo l'account di Sigmund?", "Joined {date}": "Iscritto il {date}", "Tap only if you signed it up yourself. He starts posting and sending friend requests right away.": "Tocca solo se l'hai iscritto tu. Comincia subito a pubblicare e a mandare richieste di amicizia.", "Yes, this is Sigmund": "Sì, è Sigmund", "On": "Attivo", "Paused": "In pausa", "Friend requests sent: {n}": "Richieste di amicizia inviate: {n}", "Last post: {date}": "Ultimo post: {date}", "Next post, from {date}:": "Prossimo post, dal {date}:", "He has nothing new to post.": "Non ha niente di nuovo da pubblicare.", "Open profile": "Apri il profilo", "Open post": "Apri il post", "Remove post": "Rimuovi il post", "Tap again to remove it": "Tocca di nuovo per rimuoverlo", "Pause": "Pausa", "Start": "Avvia", "That didn't work. Try again.": "Non ha funzionato. Riprova.", "Couldn't load. Try again.": "Caricamento non riuscito. Riprova.", "open": "aperto", "closed": "chiuso", "Set up Sigmund's profile": "Configurato il profilo di Sigmund", "Started Sigmund's profile": "Avviato il profilo di Sigmund", "Paused Sigmund's profile": "Messo in pausa il profilo di Sigmund", "Removed a post by Sigmund": "Rimosso un post di Sigmund" },
    fr: { "Sigmund's profile": "Le profil de Sigmund", "Sigmund posts on his own profile, at most every 2 days, and sends every member one friend request.": "Sigmund publie sur son propre profil, au plus tous les 2 jours, et envoie à chaque membre une seule demande d'ami.", "No account yet": "Pas encore de compte", "Nobody has the username sigmund yet. Sign him up, then load this page again.": "Personne n'a encore le nom d'utilisateur sigmund. Inscrivez-le, puis rechargez cette page.", "Is this Sigmund's account?": "Est-ce le compte de Sigmund ?", "Joined {date}": "Inscrit le {date}", "Tap only if you signed it up yourself. He starts posting and sending friend requests right away.": "Touchez seulement si vous l'avez inscrit vous-même. Il commence aussitôt à publier et à envoyer des demandes d'ami.", "Yes, this is Sigmund": "Oui, c'est Sigmund", "On": "Actif", "Paused": "En pause", "Friend requests sent: {n}": "Demandes d'ami envoyées : {n}", "Last post: {date}": "Dernier post : {date}", "Next post, from {date}:": "Prochain post, à partir du {date} :", "He has nothing new to post.": "Il n'a rien de nouveau à publier.", "Open profile": "Ouvrir le profil", "Open post": "Ouvrir le post", "Remove post": "Supprimer le post", "Tap again to remove it": "Touchez encore pour le supprimer", "Pause": "Pause", "Start": "Démarrer", "That didn't work. Try again.": "Ça n'a pas marché. Réessayez.", "Couldn't load. Try again.": "Chargement impossible. Réessayez.", "open": "ouvert", "closed": "fermé", "Set up Sigmund's profile": "Profil de Sigmund configuré", "Started Sigmund's profile": "Profil de Sigmund démarré", "Paused Sigmund's profile": "Profil de Sigmund mis en pause", "Removed a post by Sigmund": "Post de Sigmund supprimé" },
    es: { "Sigmund's profile": "El perfil de Sigmund", "Sigmund posts on his own profile, at most every 2 days, and sends every member one friend request.": "Sigmund publica en su propio perfil, como mucho cada 2 días, y envía a cada miembro una sola solicitud de amistad.", "No account yet": "Aún sin cuenta", "Nobody has the username sigmund yet. Sign him up, then load this page again.": "Nadie tiene aún el nombre de usuario sigmund. Regístralo y vuelve a cargar esta página.", "Is this Sigmund's account?": "¿Es esta la cuenta de Sigmund?", "Joined {date}": "Se unió el {date}", "Tap only if you signed it up yourself. He starts posting and sending friend requests right away.": "Toca solo si lo registraste tú. Empieza enseguida a publicar y a enviar solicitudes de amistad.", "Yes, this is Sigmund": "Sí, es Sigmund", "On": "Activo", "Paused": "En pausa", "Friend requests sent: {n}": "Solicitudes de amistad enviadas: {n}", "Last post: {date}": "Última publicación: {date}", "Next post, from {date}:": "Próxima publicación, desde el {date}:", "He has nothing new to post.": "No tiene nada nuevo que publicar.", "Open profile": "Abrir el perfil", "Open post": "Abrir la publicación", "Remove post": "Eliminar la publicación", "Tap again to remove it": "Toca otra vez para eliminarla", "Pause": "Pausar", "Start": "Iniciar", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "open": "abierto", "closed": "cerrado", "Set up Sigmund's profile": "Perfil de Sigmund configurado", "Started Sigmund's profile": "Perfil de Sigmund iniciado", "Paused Sigmund's profile": "Perfil de Sigmund en pausa", "Removed a post by Sigmund": "Publicación de Sigmund eliminada" }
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
  const FOLD_KEY = "danzstak_ops_sigmund_profile_open";
  const LOG = { sigmund_profile_connect: "Set up Sigmund's profile", sigmund_profile_on: "Started Sigmund's profile", sigmund_profile_off: "Paused Sigmund's profile", sigmund_profile_remove: "Removed a post by Sigmund" };
  let state = null;

  function button(label, action, given, status, again) {
    const node = el("button", "ds-btn ds-btn--quiet", t(label));
    let armed = !again;
    node.type = "button";
    node.addEventListener("click", async () => {
      if (!armed) { armed = true; node.textContent = t(again); return; }
      node.disabled = true; status.textContent = "";
      try {
        const response = await fetch(`${API}/ops/sigmund`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...given }) });
        if (!response.ok) throw new Error("own-profile");
        state = await response.json(); show();
      } catch { status.textContent = t("That didn't work. Try again."); node.disabled = false; armed = !again; node.textContent = t(label); }
    });
    return node;
  }
  function link(label, href) { const node = el("a", "ds-btn ds-btn--quiet", t(label)); node.href = href; node.target = "_blank"; node.rel = "noopener"; return node; }

  function fold(summary) {
    const toggle = byId("opsSigOwnToggle"), body = byId("opsSigOwnBody");
    byId("opsSigOwn").hidden = false;
    byId("opsSigOwnTitle").textContent = t("Sigmund's profile");
    byId("opsSigOwnNote").textContent = t("Sigmund posts on his own profile, at most every 2 days, and sends every member one friend request.");
    byId("opsSigOwnSummary").textContent = summary;
    const set = open => { toggle.setAttribute("aria-expanded", String(open)); body.hidden = !open; toggle.setAttribute("aria-label", `${t("Sigmund's profile")}: ${t(open ? "open" : "closed")}. ${summary}`); };
    let open = false;
    try { open = localStorage.getItem(FOLD_KEY) === "1"; } catch {}
    set(open);
    toggle.onclick = () => { const next = toggle.getAttribute("aria-expanded") !== "true"; try { localStorage.setItem(FOLD_KEY, next ? "1" : "0"); } catch {} set(next); };
  }
  function show() {
    const box = byId("opsSigOwnBox"), status = el("p", "ops-give__status"), actions = el("div", "ops-sig__out-actions");
    status.setAttribute("aria-live", "polite");
    const parts = [], line = (text, className = "ops-sig__line") => { const node = el("p", className, text); parts.push(node); return node; };
    if (!state.connected) {
      const found = state.candidate;
      if (!found) line(t("Nobody has the username sigmund yet. Sign him up, then load this page again."));
      else {
        line(t("Is this Sigmund's account?"), "ops-sig__out-head");
        line(`@sigmund · ${found.email}`, "ops-sig__out-subject").style.overflowWrap = "anywhere";
        if (found.joined) line(t("Joined {date}", { date: when(found.joined) }));
        line(t("Tap only if you signed it up yourself. He starts posting and sending friend requests right away."));
        actions.append(button("Yes, this is Sigmund", "own-profile-connect", { accountId: found.id }, status));
      }
      fold(t(found ? "Is this Sigmund's account?" : "No account yet"));
    } else {
      line(`${t(state.on ? "On" : "Paused")} · ${t("Friend requests sent: {n}", { n: new Intl.NumberFormat(lang).format(state.asked) })}`, "ops-sig__out-head");
      if (state.last) line(t("Last post: {date}", { date: when(state.last.at) }));
      if (state.next) { line(t("Next post, from {date}:", { date: when(state.next.at) })); const words = line(state.next.text, "ops-sig__out-subject"); words.lang = "en"; words.style.whiteSpace = "pre-line"; words.style.overflowWrap = "anywhere"; }
      else line(t("He has nothing new to post."));
      actions.append(link("Open profile", `/profile.html?member=${encodeURIComponent(state.accountId)}`));
      if (state.last?.postId) actions.append(link("Open post", state.last.url), button("Remove post", "own-profile-remove", { postId: state.last.postId }, status, "Tap again to remove it"));
      actions.append(state.on ? button("Pause", "own-profile-off", {}, status) : button("Start", "own-profile-on", {}, status));
      fold(t(state.on ? "On" : "Paused"));
    }
    box.replaceChildren(...parts, ...(actions.childElementCount ? [actions] : []), status);
  }
  async function load() {
    try {
      const response = await fetch(`${API}/ops/sigmund?view=own-profile`, { credentials: "include", cache: "no-store" });
      if ([401, 403, 404].includes(response.status)) return; // not the owner: stays hidden
      if (!response.ok) throw new Error("own-profile");
      const answer = await response.json();
      if (typeof answer.connected !== "boolean") return; // the server isn't updated yet
      state = answer; show();
    } catch { byId("opsSigOwnBox").replaceChildren(); fold(t("Couldn't load. Try again.")); }
  }
  window.danzstakOpsSigmundProfile = { open: load, logWords: action => LOG[action] ? t(LOG[action]) : "" };
})();
