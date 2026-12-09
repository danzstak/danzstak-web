"use strict";
// NEWS-MIX (owner 9 Dec 2026: "add publish newsletter to the mix as well"): a newsletter its writer put in Mix, opened
// from its Mix card (news.html?a=<artist>&n=<id>). The server gives the designed newsletter as a web copy (no fan's
// unsubscribe link or address); it is shown in a sandboxed frame that runs no scripts, and its links open in a new tab.
// A member gets "Back to Mix"; anyone else gets the Join bar. Taken off Mix (or unknown): one line, never a sign-in wall.
(() => {
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: { signin: "Accedi", back: "Torna al Mix", loading: "Apro la newsletter…", missing: "Questa newsletter non è pubblica.", error: "Non riesco ad aprire la newsletter ora. Riprova tra un minuto.", byline: "{act}: {subject}", frame: "Newsletter" },
    fr: { signin: "Se connecter", back: "Retour au Mix", loading: "Ouverture de la newsletter…", missing: "Cette newsletter n'est pas publique.", error: "Impossible d'ouvrir la newsletter pour le moment. Réessaie dans une minute.", byline: "{act} : {subject}", frame: "Newsletter" },
    es: { signin: "Iniciar sesión", back: "Volver al Mix", loading: "Abriendo el boletín…", missing: "Este boletín no es público.", error: "No se puede abrir el boletín ahora. Inténtalo en un minuto.", byline: "{act}: {subject}", frame: "Boletín" }
  };
  const EN = { back: "Back to Mix", missing: "This newsletter isn't public.", error: "Couldn't open the newsletter right now. Try again in a minute.", byline: "{act}: {subject}", frame: "Newsletter" };
  let language = "en";
  for (const tag of navigator.languages || [navigator.language || ""]) { const base = String(tag).slice(0, 2).toLowerCase(); if (WORDS[base]) { language = base; break; } if (base === "en") break; }
  const words = { ...EN, ...(WORDS[language] || {}) };
  if (WORDS[language]) {
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll("[data-t]")) if (words[node.dataset.t]) node.textContent = words[node.dataset.t];
  }
  const $ = id => document.getElementById(id);
  const query = new URLSearchParams(location.search), artist = query.get("a") || "", id = query.get("n") || "";
  const valid = /^[a-f0-9-]{36}$/.test(artist) && /^[a-z0-9-]{8,40}$/.test(id);
  const status = text => { $("nvStatus").textContent = text; $("nvStatus").hidden = false; };
  const frame = $("nvFrame");
  frame.title = words.frame;

  // The frame grows to the newsletter's own height, so the page scrolls as one.
  function fit() {
    try { const doc = frame.contentDocument; if (doc?.documentElement) frame.style.height = `${Math.ceil(doc.documentElement.scrollHeight) + 2}px`; } catch { /* the frame keeps its height */ }
  }
  frame.addEventListener("load", () => {
    try { for (const link of frame.contentDocument.querySelectorAll("a[href]")) { link.target = "_blank"; link.rel = "noopener noreferrer"; } } catch { /* links still open in the frame's new tab */ }
    fit();
    try { for (const image of frame.contentDocument.images) image.addEventListener("load", fit); } catch { /* fine */ }
  });
  addEventListener("resize", fit);

  async function load() {
    // A member goes back to Mix; anyone else sees the Join bar (join-bar.js decides).
    window.danzstakJoinBar?.member?.().then(member => { if (member) { $("nvBack").textContent = words.back; $("nvBack").href = "/feed.html"; } }).catch(() => {});
    if (!valid) return status(words.missing);
    let response;
    try { response = await fetch(`${API}/fans/view/${artist}/${id}?lang=${language}`, { cache: "no-store" }); }
    catch { return status(words.error); }
    if (response.status === 404) return status(words.missing);
    const news = response.ok ? (await response.json().catch(() => ({}))).news : null;
    if (!news || typeof news.html !== "string") return status(words.error);
    $("nvStatus").hidden = true;
    document.title = words.byline.replace("{act}", String(news.act || "DanzStak")).replace("{subject}", String(news.subject || ""));
    frame.srcdoc = news.html;
    frame.hidden = false;
  }
  load();
})();
