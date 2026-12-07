"use strict";
// GROWTH part 1 (owner 2026-12-06: "a plan to get users with out paying fb or google"): a public post, profile, EPK,
// event or shop item opened from a shared link shows the content to a visitor who isn't signed in, with one bar at the
// bottom: "Join DanzStak", or "Join the waitlist" while the 250 places are full. Members never see it.
// A page may hold it back (<html data-join-bar="hold">) and show it later with
// window.danzstakJoinBar.show(), e.g. while it decides whether the visitor is the page's owner. A page whose foot is
// taken (the EPK's Book bar on phones) puts it at the end of the page instead (<html data-join-bar="inline">).
(() => {
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: { line: "Il club digitale della musica: EPK, booking, chat e la tua scena.", join: "Unisciti a DanzStak", wait: "Mettiti in lista d'attesa", close: "Chiudi" },
    fr: { line: "Le club numérique de la musique : EPK, booking, messages et ta scène.", join: "Rejoins DanzStak", wait: "Rejoins la liste d'attente", close: "Fermer" },
    es: { line: "El club digital de la música: EPK, contratación, chat y tu escena.", join: "Únete a DanzStak", wait: "Únete a la lista de espera", close: "Cerrar" }
  };
  const EN = { line: "The digital clubhouse for music: EPKs, booking, chat and your scene.", join: "Join DanzStak", wait: "Join the waitlist", close: "Close" };
  const language = () => {
    const tags = [document.documentElement.lang, ...(navigator.languages || [navigator.language || ""])];
    for (const tag of tags) { const base = String(tag || "").slice(0, 2).toLowerCase(); if (WORDS[base]) return base; if (base === "en") return "en"; }
    return "en";
  };
  // Where the visitor came from travels on to sign-up (?src=, counted in GROWTH part 3); a shared link is "share".
  const source = () => { const tag = new URLSearchParams(location.search).get("src") || ""; return /^[a-z0-9-]{1,24}$/.test(tag) ? tag : "share"; };
  const timed = (path, ms) => { const controller = new AbortController(), timer = setTimeout(() => controller.abort(), ms); return fetch(API + path, { credentials: "include", cache: "no-store", signal: controller.signal }).finally(() => clearTimeout(timer)); };

  let state = null, shown = false;
  async function decide() {
    if (state) return state;
    state = (async () => {
      try {
        const session = await timed("/auth/session", 6000);
        if (session.ok && (await session.json().catch(() => ({})))?.authenticated) return { member: true };
      } catch { /* unknown: treat as a visitor */ }
      let full = false;
      try { const status = await (await timed("/signup/status", 6000)).json(); full = status?.open === false; } catch { /* unknown: offer Join */ }
      return { member: false, full };
    })();
    return state;
  }

  function render({ full }) {
    if (shown || document.querySelector(".ds-join-bar")) return;
    shown = true;
    const words = { ...EN, ...(WORDS[language()] || {}) };
    const bar = document.createElement("aside");
    const inline = document.documentElement.dataset.joinBar === "inline";
    bar.className = inline ? "ds-join-bar is-inline" : "ds-join-bar";
    bar.setAttribute("aria-label", "DanzStak");
    const logo = document.createElement("img");
    logo.src = "/assets/danzstak-d-icon.png"; logo.alt = ""; logo.width = 36; logo.height = 36;
    const line = document.createElement("p"); line.textContent = words.line;
    const go = document.createElement("a");
    go.className = "ds-join-go"; go.href = `/?src=${encodeURIComponent(source())}`; go.textContent = full ? words.wait : words.join;
    const close = document.createElement("button");
    close.type = "button"; close.className = "ds-join-close"; close.setAttribute("aria-label", words.close); close.textContent = "×";
    close.addEventListener("click", () => { bar.remove(); document.body.classList.remove("has-join-bar"); });
    bar.append(logo, line, go, close);
    document.body.append(bar);
    if (!inline) document.body.classList.add("has-join-bar");
    // The members' tab bar leads only to sign-in for a visitor: the Join bar takes its place.
    document.documentElement.classList.add("ds-visitor");
  }

  window.danzstakJoinBar = {
    // Is the visitor signed in? (one check, shared by the page and the bar)
    member: () => decide().then(result => result.member),
    show: () => decide().then(result => { if (!result.member) render(result); return !result.member; })
  };
  const start = () => { if (document.documentElement.dataset.joinBar !== "hold") window.danzstakJoinBar.show(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})();
