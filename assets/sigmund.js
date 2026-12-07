"use strict";
// Ask Sigmund (spec 51 part 1, owner 2026-12-03: "to the right of the search have a ask sigmund music related").
// Sigmund's face right of the search in the top bar (owner 2026-12-07: "it could just be sigmunds face and opens to a
// text box saying ask sigmund") opens a panel: beside the page on a computer, the whole screen on a phone. One question at a time to
// POST /sigmund/chat; the answer comes with its sources as links. Esc, the ✕, device Back or a swipe down closes it.
// A visitor who isn't signed in gets "Sign up free to ask Sigmund". The conversation lives only in this tab.
(() => {
  if (window.danzstakSigmund) return;
  const API = "https://api.danzstak.com";
  const EN = {
    ask: "Ask Sigmund", title: "Sigmund", role: "Your music-industry guide", close: "Close", send: "Send",
     note: "Sigmund can be wrong. Check prices, dates and deals.", thinking: "Sigmund is thinking…", sources: "Sources", onDanzStak: "On DanzStak",
    kinds: { club: "Club", promoter: "Promoter", epk: "EPK", shop: "For sale" },
    left: n => (n === 1 ? "1 question left today" : `${n} questions left today`),
    soon: "Sigmund is coming soon.", down: "Sigmund isn't available right now. Try again later.", offline: "No connection. Try again when you're online.",
    teaser: "Sigmund knows the music business: booking, touring, releases, press and more.", signup: "Sign up free to ask Sigmund"
  };
  const WORDS = {
    it: {
      ask: "Chiedi a Sigmund", title: "Sigmund", role: "La tua guida all'industria musicale", close: "Chiudi", send: "Invia",
       note: "Sigmund può sbagliare. Controlla prezzi, date e accordi.", thinking: "Sigmund sta pensando…", sources: "Fonti", onDanzStak: "Su DanzStak",
      kinds: { club: "Locale", promoter: "Promoter", epk: "EPK", shop: "In vendita" },
      left: n => (n === 1 ? "1 domanda rimasta oggi" : `${n} domande rimaste oggi`),
      soon: "Sigmund arriva presto.", down: "Sigmund non è disponibile ora. Riprova più tardi.", offline: "Nessuna connessione. Riprova quando sei online.",
      teaser: "Sigmund conosce il mondo della musica: booking, tour, uscite, stampa e altro.", signup: "Iscriviti gratis per chiedere a Sigmund"
    },
    fr: {
      ask: "Demande à Sigmund", title: "Sigmund", role: "Ton guide de l'industrie musicale", close: "Fermer", send: "Envoyer",
       note: "Sigmund peut se tromper. Vérifie les prix, les dates et les accords.", thinking: "Sigmund réfléchit…", sources: "Sources", onDanzStak: "Sur DanzStak",
      kinds: { club: "Club", promoter: "Promoteur", epk: "EPK", shop: "À vendre" },
      left: n => (n === 1 ? "1 question restante aujourd'hui" : `${n} questions restantes aujourd'hui`),
      soon: "Sigmund arrive bientôt.", down: "Sigmund n'est pas disponible pour le moment. Réessaie plus tard.", offline: "Pas de connexion. Réessaie une fois en ligne.",
      teaser: "Sigmund connaît le business de la musique : booking, tournées, sorties, presse et plus.", signup: "Inscris-toi gratuitement pour demander à Sigmund"
    },
    es: {
      ask: "Pregunta a Sigmund", title: "Sigmund", role: "Tu guía de la industria musical", close: "Cerrar", send: "Enviar",
       note: "Sigmund puede equivocarse. Comprueba precios, fechas y acuerdos.", thinking: "Sigmund está pensando…", sources: "Fuentes", onDanzStak: "En DanzStak",
      kinds: { club: "Sala", promoter: "Promotor", epk: "EPK", shop: "En venta" },
      left: n => (n === 1 ? "Te queda 1 pregunta hoy" : `Te quedan ${n} preguntas hoy`),
      soon: "Sigmund llega pronto.", down: "Sigmund no está disponible ahora. Inténtalo más tarde.", offline: "Sin conexión. Inténtalo cuando tengas conexión.",
      teaser: "Sigmund conoce el negocio de la música: contratación, giras, lanzamientos, prensa y más.", signup: "Regístrate gratis para preguntar a Sigmund"
    }
  };
  const language = () => {
    const tags = [document.documentElement.lang, ...(navigator.languages || [navigator.language || ""])];
    for (const tag of tags) { const base = String(tag || "").slice(0, 2).toLowerCase(); if (WORDS[base]) return base; if (base === "en") return "en"; }
    return "en";
  };
  const say = () => WORDS[language()] || EN;
  // Sigmund's face is one picture file, so it can be swapped for the owner's own picture without touching this code.
  const FACE = '<img class="sigmund-face" src="/assets/sigmund-face.jpg" alt="" width="44" height="44" decoding="async">';
  const CLOSE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7l-1.4-1.4L9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z"/></svg>';
  const SEND = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 20.5 21.5 12 3 3.5 3 10l13 2-13 2z"/></svg>';

  const history = []; // { role: "member" | "sigmund", text } for this tab only
  let dialog = null, list = null, input = null, sendButton = null, status = null, state = null, busy = false, pushed = false;

  async function call(path, options = {}) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), options.timeout || 45000);
    try {
      const response = await fetch(API + path, { credentials: "include", cache: "no-store", signal: controller.signal, ...options, headers: { "content-type": "application/json", ...(options.headers || {}) } });
      return { status: response.status, data: await response.json().catch(() => ({})) };
    } catch { return { status: 0, data: {} }; }
    finally { clearTimeout(timer); }
  }

  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  // Part 2: the DanzStak listings he named (clubs, promoters, EPKs, shop items) as cards under his answer. DanzStak's own
  // pages open here; a club's own website opens in a new tab.
  function cardList(cards) {
    const words = say(), box = el("div", "sigmund-cards");
    box.append(el("p", "sigmund-sources-title", words.onDanzStak));
    const rows = el("ul");
    for (const card of cards) {
      if (!card?.title) continue;
      const url = /^https:\/\//.test(card.url || "") ? card.url : "";
      const own = url && new URL(url).hostname === "danzstak.com";
      const node = el(url ? "a" : "div", "sigmund-card");
      if (url) { node.href = own ? new URL(url).pathname + new URL(url).search : url; if (!own) { node.target = "_blank"; node.rel = "noopener noreferrer"; } }
      const art = el("span", "sigmund-card-art");
      if (/^https:\/\//.test(card.picture || "")) {
        const img = el("img"); img.src = card.picture; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
        img.addEventListener("error", () => { img.remove(); art.textContent = card.title.slice(0, 1).toUpperCase(); });
        art.append(img);
      } else art.textContent = card.title.slice(0, 1).toUpperCase();
      const body = el("span", "sigmund-card-body");
      body.append(el("span", "sigmund-card-kind", (words.kinds || EN.kinds)[card.kind] || ""), el("span", "sigmund-card-title", card.title));
      if (card.subtitle) body.append(el("span", "sigmund-card-sub", card.subtitle));
      node.append(art, body);
      const row = el("li"); row.append(node); rows.append(row);
    }
    box.append(rows);
    return box;
  }
  function bubble(role, text, sources, cards) {
    const item = el("li", `sigmund-msg sigmund-msg-${role}`);
    item.append(el("p", "sigmund-text", text));
    if (cards?.length) item.append(cardList(cards));
    if (sources?.length) {
      const box = el("div", "sigmund-sources");
      box.append(el("p", "sigmund-sources-title", say().sources));
      const links = el("ul");
      for (const source of sources) {
        if (!/^https:\/\//.test(source?.url || "")) continue;
        const row = el("li"), link = el("a", "", source.title || new URL(source.url).hostname);
        link.href = source.url; link.target = "_blank"; link.rel = "noopener noreferrer";
        row.append(link); links.append(row);
      }
      box.append(links); item.append(box);
    }
    list.append(item);
    item.scrollIntoView({ block: "end", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    return item;
  }
  const setStatus = text => { status.textContent = text || ""; };

  function renderStart() {
    const words = say();
    list.replaceChildren();
    if (state?.signedOut) {
      bubble("sigmund", words.teaser);
      const join = el("a", "sigmund-join", words.signup); join.href = "/?src=sigmund";
      const row = el("li", "sigmund-join-row"); row.append(join); list.append(row);
      input.disabled = true; sendButton.disabled = true; return;
    }
    for (const turn of history) bubble(turn.role, turn.text, turn.sources, turn.cards);
    const off = state && (!state.enabled || !state.available);
    input.disabled = Boolean(off); sendButton.disabled = Boolean(off);
    setStatus(off ? (state.enabled ? words.down : words.soon) : state?.asksLeftToday != null ? words.left(state.asksLeftToday) : "");
  }

  async function loadState() {
    const { status: code, data } = await call("/sigmund", { timeout: 8000 });
    if (code === 401) state = { signedOut: true };
    else if (code === 200) state = data;
    else state = { enabled: true, available: false };
    renderStart();
  }

  async function ask() {
    const question = input.value.trim();
    if (!question || busy) return;
    const words = say();
    busy = true; input.value = ""; sendButton.disabled = true; resize();
    bubble("member", question);
    const thinking = bubble("sigmund", words.thinking); thinking.classList.add("sigmund-thinking"); thinking.setAttribute("aria-busy", "true");
    setStatus("");
    const { status: code, data } = await call("/sigmund/chat", { method: "POST", body: JSON.stringify({ question, history: history.slice(-8).map(({ role, text }) => ({ role, text })), language: language() }) });
    thinking.remove();
    busy = false; sendButton.disabled = false;
    if (code === 200 && data.answer) {
      history.push({ role: "member", text: question }, { role: "sigmund", text: data.answer, sources: data.sources || [], cards: data.cards || [] });
      bubble("sigmund", data.answer, data.sources, data.cards);
      if (state) state.asksLeftToday = data.asksLeftToday;
      setStatus(Number.isFinite(data.asksLeftToday) ? words.left(data.asksLeftToday) : "");
    } else {
      if (code === 401) { state = { signedOut: true }; renderStart(); return; }
      bubble("sigmund", data.error || (code === 0 ? words.offline : words.down)).classList.add("sigmund-error");
      if (code === 429) { input.disabled = true; sendButton.disabled = true; setStatus(words.left(0)); }
      else input.value = question;
    }
    if (!input.disabled) input.focus();
  }

  function resize() { input.style.height = "auto"; input.style.height = `${Math.min(input.scrollHeight, 140)}px`; }

  function build() {
    const words = say();
    dialog = el("dialog", "sigmund-panel");
    dialog.setAttribute("aria-labelledby", "sigmundTitle");
    dialog.innerHTML = `<div class="sigmund-head"><span class="sigmund-avatar">${FACE}</span><div class="sigmund-who"><h2 id="sigmundTitle"></h2><p></p></div><button type="button" class="sigmund-close">${CLOSE}</button></div><ol class="sigmund-list" aria-live="polite"></ol><form class="sigmund-form"><label class="sigmund-hidden" for="sigmundInput"></label><textarea id="sigmundInput" rows="1" maxlength="1000" enterkeyhint="send"></textarea><button type="submit" class="sigmund-send">${SEND}</button></form><p class="sigmund-status" role="status"></p><p class="sigmund-note"></p>`;
    dialog.querySelector("h2").textContent = words.title;
    dialog.querySelector(".sigmund-who p").textContent = words.role;
    const close = dialog.querySelector(".sigmund-close"); close.setAttribute("aria-label", words.close); close.title = words.close;
    list = dialog.querySelector(".sigmund-list"); input = dialog.querySelector("textarea"); sendButton = dialog.querySelector(".sigmund-send"); status = dialog.querySelector(".sigmund-status");
    input.placeholder = words.ask; dialog.querySelector("label").textContent = words.ask;
    sendButton.setAttribute("aria-label", words.send); sendButton.title = words.send;
    dialog.querySelector(".sigmund-note").textContent = words.note;
    dialog.querySelector("form").addEventListener("submit", event => { event.preventDefault(); void ask(); });
    input.addEventListener("input", resize);
    input.addEventListener("keydown", event => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing && matchMedia("(hover: hover)").matches) { event.preventDefault(); void ask(); } });
    close.addEventListener("click", () => shut(false));
    dialog.addEventListener("cancel", event => { event.preventDefault(); shut(false); });
    dialog.addEventListener("click", event => { if (event.target === dialog) shut(false); }); // the dimmed page beside the panel
    // A swipe down from the panel's head closes it on a phone.
    const head = dialog.querySelector(".sigmund-head");
    let startY = null;
    head.addEventListener("touchstart", event => { startY = event.touches[0].clientY; }, { passive: true });
    head.addEventListener("touchend", event => { if (startY != null && event.changedTouches[0].clientY - startY > 70) shut(false); startY = null; }, { passive: true });
    window.addEventListener("popstate", () => shut(true));
    document.body.append(dialog);
  }

  let opener = null;
  function open(from) {
    if (!dialog) build();
    if (dialog.open) return;
    opener = from || document.activeElement;
    dialog.showModal();
    document.documentElement.classList.add("sigmund-open");
    renderStart();
    void loadState();
    if (!input.disabled) input.focus();
    try { window.history.pushState({ dsSigmund: true }, ""); pushed = true; } catch { pushed = false; }
  }
  function shut(fromHistory) {
    if (!dialog?.open) return;
    dialog.close();
    document.documentElement.classList.remove("sigmund-open");
    opener?.focus?.();
    if (!fromHistory && pushed) { pushed = false; window.history.back(); }
    pushed = false;
  }

  function button() {
    const words = say(), node = el("button", "sigmund-button");
    node.type = "button";
    node.innerHTML = FACE;
    node.setAttribute("aria-label", words.ask); node.title = words.ask;
    node.addEventListener("click", () => open(node));
    return node;
  }

  // Right of the search: Mix's box, the profile's box, or the search every other bar gets (top-search.js).
  // Where his face goes: just before the top bar's SYNC (phones hide that SYNC, the bottom tabs hold it: sigmund.css);
  // on the profile after the search box (on phones sigmund.css moves him to the far right, after the bell). Anywhere else, after the search box.
  function place() {
    if (document.querySelector(".sigmund-button")) return true;
    const mark = () => { document.body.classList.add("ds-has-sigmund"); return true; };
    const sync = document.querySelector("header.topbar > .ds-app-bar-sync, body > header.ds-app-bar .ds-app-bar-sync");
    if (sync) { sync.before(button()); return mark(); }
    const profile = document.querySelector("header.profile-app-header");
    const profileSearch = profile?.querySelector(":scope > .profile-header-search");
    if (profileSearch) { profileSearch.after(button()); return mark(); }
    return false;
  }
  const start = () => {
    if (place()) return;
    const observer = new MutationObserver(() => { if (place()) observer.disconnect(); });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 15000);
  };
  window.danzstakSigmund = { open: () => open(), close: () => shut(false) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})();
