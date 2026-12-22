"use strict";
// SYNC → Press (queue PRESS-REPLIES; owner 2026-12-11: "And the replies come back to the account sync module").
// Only the official DanzStak account (the danzstak-owner group, checked by the server on every call) sees this tab: the
// outlets that answered DanzStak's own press releases, one thread per outlet, and a box to answer them by email from the
// same reply address. The outlet's address shows only inside its open thread, never in the list.
(() => {
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: { "Press": "Stampa", "Replies from outlets to DanzStak's press releases.": "Risposte delle testate ai comunicati stampa di DanzStak.", "No replies from outlets yet.": "Ancora nessuna risposta dalle testate.", "No replies match your search.": "Nessuna risposta corrisponde alla ricerca.", "Loading press replies…": "Caricamento delle risposte…", "Press replies are unavailable right now.": "Le risposte della stampa non sono disponibili ora.", "Writing to {address}": "Scrivi a {address}", "Reply to this outlet by email": "Rispondi a questa testata per email", "Send": "Invia", "Send the reply by email": "Invia la risposta per email", "Sending…": "Invio…", "Sent by email from The Signal.": "Inviata per email da The Signal.", "Your reply couldn't be sent.": "Non è stato possibile inviare la risposta.", "This outlet asked not to be emailed. It's off the list.": "Questa testata ha chiesto di non ricevere email. È fuori dalla lista.", "You": "Tu", "Asked to be taken off the list": "Ha chiesto di essere tolta dalla lista", "Not sent": "Non inviata" },
    fr: { "Press": "Presse", "Replies from outlets to DanzStak's press releases.": "Réponses des médias aux communiqués de DanzStak.", "No replies from outlets yet.": "Aucune réponse des médias pour l'instant.", "No replies match your search.": "Aucune réponse ne correspond à ta recherche.", "Loading press replies…": "Chargement des réponses…", "Press replies are unavailable right now.": "Les réponses de la presse sont indisponibles pour le moment.", "Writing to {address}": "Tu écris à {address}", "Reply to this outlet by email": "Répondre à ce média par e-mail", "Send": "Envoyer", "Send the reply by email": "Envoyer la réponse par e-mail", "Sending…": "Envoi…", "Sent by email from The Signal.": "Envoyée par e-mail depuis The Signal.", "Your reply couldn't be sent.": "Ta réponse n'a pas pu être envoyée.", "This outlet asked not to be emailed. It's off the list.": "Ce média a demandé à ne plus recevoir d'e-mails. Il est retiré de la liste.", "You": "Toi", "Asked to be taken off the list": "A demandé à être retiré de la liste", "Not sent": "Non envoyée" },
    es: { "Press": "Prensa", "Replies from outlets to DanzStak's press releases.": "Respuestas de los medios a los comunicados de DanzStak.", "No replies from outlets yet.": "Aún no hay respuestas de los medios.", "No replies match your search.": "Ninguna respuesta coincide con tu búsqueda.", "Loading press replies…": "Cargando respuestas…", "Press replies are unavailable right now.": "Las respuestas de prensa no están disponibles ahora.", "Writing to {address}": "Escribes a {address}", "Reply to this outlet by email": "Responder a este medio por correo", "Send": "Enviar", "Send the reply by email": "Enviar la respuesta por correo", "Sending…": "Enviando…", "Sent by email from The Signal.": "Enviada por correo desde The Signal.", "Your reply couldn't be sent.": "No se pudo enviar tu respuesta.", "This outlet asked not to be emailed. It's off the list.": "Este medio pidió no recibir correos. Está fuera de la lista.", "You": "Tú", "Asked to be taken off the list": "Pidió que lo quitaran de la lista", "Not sent": "No enviada" }
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, document.documentElement.lang, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const t = (text, values = {}) => String(WORDS[language()]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const list = document.getElementById("conversationUsers"), search = document.getElementById("chatSearch"), messageList = document.getElementById("messageList");
  const header = document.getElementById("conversationHeader"), name = document.getElementById("conversationName"), avatar = document.getElementById("conversationAvatar");
  const presence = document.getElementById("conversationPresence"), callStatus = document.getElementById("callStatus"), form = document.getElementById("messageForm");
  const tab = document.querySelector('[data-chat-filter="press"]');
  if (!list || !tab) return;
  tab.textContent = t("Press");

  const composer = el("form", "booking-reply-composer press-reply-composer"), input = el("textarea"), send = el("button", "message-send", t("Send")), status = el("p", "booking-reply-status");
  composer.id = "pressReplyForm"; composer.hidden = true;
  input.id = "pressReplyInput"; input.maxLength = 4000; input.rows = 2; input.required = true; input.placeholder = t("Reply to this outlet by email"); input.setAttribute("aria-label", t("Reply to this outlet by email"));
  send.type = "submit"; send.setAttribute("aria-label", t("Send the reply by email"));
  status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
  composer.append(input, send, status);
  form?.before(composer);
  let current = null, loading = false, cached = [];

  const formatDate = value => { const date = new Date(value || 0); return Number.isNaN(date.getTime()) ? "" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" }); };
  const api = (path, options = {}) => fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...options });
  const note = text => { const p = el("p", "chat-note", text); list.replaceChildren(p); };

  function renderList() {
    const query = String(search?.value || "").trim().toLowerCase();
    const rows = cached.filter(item => !query || `${item.outletName} ${item.releaseTitle} ${item.lastPreview}`.toLowerCase().includes(query));
    if (!rows.length) return note(t(query ? "No replies match your search." : "No replies from outlets yet."));
    list.replaceChildren(...rows.map(item => {
      const row = el("div", "conversation-row"), button = el("button", `conversation-user${item.unread ? " is-unread" : ""}`);
      row.dataset.syncSection = "press"; button.type = "button"; button.dataset.outletKey = item.outletKey;
      const wrap = el("span", "conversation-avatar-wrap"), mark = el("span", "conversation-list-avatar", (item.outletName || "?").charAt(0).toUpperCase());
      wrap.append(mark);
      const copy = el("span", "conversation-copy"), title = el("strong", "", item.outletName || item.outletKey.slice(7)), preview = el("small", "", item.lastPreview || "");
      const release = el("small", "press-release-line", item.releaseTitle || "");
      copy.append(title, release, preview);
      const meta = el("span", "conversation-list-meta"), time = el("time", "", formatDate(item.lastAt));
      meta.append(time);
      if (item.unread) meta.append(el("span", "conversation-unread", String(item.unread)));
      button.append(wrap, copy, meta);
      button.addEventListener("click", () => open(item.outletKey));
      row.append(button);
      return row;
    }));
  }

  async function load() {
    if (loading || document.body.dataset.syncScreen !== "press") return;
    loading = true; list.setAttribute("aria-busy", "true");
    if (!cached.length) note(t("Loading press replies…"));
    try {
      const response = await api("/ops/press/replies"), data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error("unavailable");
      cached = Array.isArray(data.threads) ? data.threads : [];
      renderList();
    } catch { note(t("Press replies are unavailable right now.")); }
    finally { loading = false; list.setAttribute("aria-busy", "false"); }
  }

  function renderThread(data) {
    current = data.thread;
    document.body.classList.add("is-conversation-open", "is-booking-thread", "is-press-thread");
    document.body.dataset.syncScreen = "press";
    header.hidden = false;
    name.removeAttribute("href"); name.textContent = current.outletName || current.outletKey.slice(7);
    avatar.removeAttribute("href"); avatar.textContent = (current.outletName || "?").charAt(0).toUpperCase();
    if (presence) presence.hidden = true;
    if (callStatus) callStatus.hidden = true;
    if (form) form.hidden = true;
    messageList.replaceChildren();
    const top = el("p", "press-thread-to");
    top.append(el("span", "press-thread-release", current.releaseTitle || ""), el("span", "press-thread-address", t("Writing to {address}", { address: current.address })));
    messageList.append(top);
    for (const message of data.messages || []) {
      const bubble = el("article", `message booking-message press-message${message.direction === "outbound" ? " mine" : ""}`);
      bubble.append(el("strong", "", message.direction === "outbound" ? t("You") : (message.from || current.outletName)));
      if (message.releaseTitle && message.releaseTitle !== current.releaseTitle) bubble.append(el("small", "press-message-release", message.releaseTitle));
      bubble.append(el("p", "", message.content));
      if (message.unsubscribe) bubble.append(el("p", "booking-date-offer", t("Asked to be taken off the list")));
      if (message.direction === "outbound" && message.status !== "sent") bubble.append(el("p", "booking-date-offer", t("Not sent")));
      bubble.append(el("time", "", formatDate(message.at)));
      messageList.append(bubble);
    }
    composer.hidden = false;
    const closed = !current.canReply;
    input.disabled = closed; send.disabled = closed;
    status.textContent = current.unsubscribed ? t("This outlet asked not to be emailed. It's off the list.") : "";
    messageList.scrollTop = messageList.scrollHeight;
  }

  async function open(outletKey) {
    try {
      const response = await api(`/ops/press/replies?outlet=${encodeURIComponent(outletKey)}`), data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error("unavailable");
      const item = cached.find(row => row.outletKey === outletKey); if (item) item.unread = 0;
      renderThread(data);
    } catch { note(t("Press replies are unavailable right now.")); }
  }

  composer.addEventListener("submit", async event => {
    event.preventDefault();
    const content = input.value.trim();
    if (!current || !content) return;
    input.disabled = true; send.disabled = true; status.textContent = t("Sending…");
    try {
      const response = await api("/ops/press/replies", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ outletKey: current.outletKey, content, clientMessageId: crypto.randomUUID().replaceAll("-", "") }) });
      if (!response.ok) throw new Error("not sent");
      input.value = "";
      await open(current.outletKey);
      status.textContent = t("Sent by email from The Signal.");
    } catch { status.textContent = t("Your reply couldn't be sent."); }
    finally { if (current?.canReply) { input.disabled = false; send.disabled = false; } }
  });

  window.danzstakLoadPressThreads = load;
  window.danzstakSearchPressThreads = renderList;
  window.danzstakLeavePressThreads = () => {
    current = null; composer.hidden = true;
    document.body.classList.remove("is-press-thread", "is-booking-thread");
    if (form) form.hidden = false;
    if (callStatus) callStatus.hidden = false;
    name.setAttribute("href", "profile.html"); avatar.setAttribute("href", "profile.html");
  };

  // The tab shows only for the official account; the server still checks every call.
  api("/ops/me").then(response => response.ok ? response.json() : {}).then(data => {
    if (data?.owner !== true) return;
    tab.hidden = false;
    if (new URLSearchParams(location.search).get("section") === "press") tab.click();
  }).catch(() => {});
})();
