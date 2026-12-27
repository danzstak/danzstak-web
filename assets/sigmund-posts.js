"use strict";
// Sigmund Posts (docs/tasks/85-sigmund-posts-extension.md): the side panel of the "Sigmund Posts by DanzStak" extension asks here, because this page is
// signed in and the extension never is. It passes one question on to DanzStak and the answer back; the page itself keeps and shows nothing of it.
// Its message names are its own, so the other extension, Sigmund by DanzStak (sigmund-works.html), never answers here.
(() => {
  const API = "https://api.danzstak.com", WORDS = {
    it: { "Sigmund Posts": "Sigmund Posts", "Back": "Indietro", "Sigmund Posts opened this tab to reach your DanzStak account. Leave it open. It closes with his panel.": "Sigmund Posts ha aperto questa scheda per usare il tuo account DanzStak. Lasciala aperta. Si chiude con il suo pannello.", "Log in, then go back to Sigmund Posts at the side of Chrome and tap Try again.": "Accedi, poi torna a Sigmund Posts al lato di Chrome e tocca Riprova.", "Log In": "Accedi", "This page works with the Sigmund Posts extension. Your posts are on Your Facebook Page.": "Questa pagina funziona con l'estensione Sigmund Posts. I tuoi post sono in La tua Pagina Facebook.", "Your Facebook Page": "La tua Pagina Facebook" },
    fr: { "Sigmund Posts": "Sigmund Posts", "Back": "Retour", "Sigmund Posts opened this tab to reach your DanzStak account. Leave it open. It closes with his panel.": "Sigmund Posts a ouvert cet onglet pour utiliser ton compte DanzStak. Laisse-le ouvert. Il se ferme avec son panneau.", "Log in, then go back to Sigmund Posts at the side of Chrome and tap Try again.": "Connecte-toi, puis reviens à Sigmund Posts sur le côté de Chrome et touche Réessayer.", "Log In": "Se connecter", "This page works with the Sigmund Posts extension. Your posts are on Your Facebook Page.": "Cette page fonctionne avec l'extension Sigmund Posts. Tes posts sont dans Ta Page Facebook.", "Your Facebook Page": "Ta Page Facebook" },
    es: { "Sigmund Posts": "Sigmund Posts", "Back": "Atrás", "Sigmund Posts opened this tab to reach your DanzStak account. Leave it open. It closes with his panel.": "Sigmund Posts abrió esta pestaña para usar tu cuenta de DanzStak. Déjala abierta. Se cierra con su panel.", "Log in, then go back to Sigmund Posts at the side of Chrome and tap Try again.": "Inicia sesión, vuelve a Sigmund Posts al lado de Chrome y toca Reintentar.", "Log In": "Iniciar sesión", "This page works with the Sigmund Posts extension. Your posts are on Your Facebook Page.": "Esta página funciona con la extensión Sigmund Posts. Tus publicaciones están en Tu página de Facebook.", "Your Facebook Page": "Tu página de Facebook" }
  };
  let saved = ""; try { saved = localStorage.getItem("danzstak_language") || ""; } catch { /* private window */ }
  const lang = [saved, ...(navigator.languages || [])].map(tag => String(tag || "").toLowerCase().slice(0, 2)).find(code => code === "en" || WORDS[code]) || "en", t = text => WORDS[lang]?.[text] || text; document.documentElement.lang = lang;
  const main = document.getElementById("postsMain"), el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const link = (text, href) => { const node = el("a", "ds-btn ds-btn--go", t(text)); node.href = href; return node; }, show = (text, ...more) => main.replaceChildren(el("p", "num-note", t(text)), ...more);
  const call = (path, options = {}) => fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...options }).then(async response => ({ status: response.status, data: await response.json().catch(() => ({})) }), () => ({ status: 0, data: {} }));
  const post = (path, body) => call(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  // Only what Sigmund Posts does: no replies to other people's posts and no private messages (facebook-connect.mjs has those for DanzStak's own Page).
  const ACTIONS = ["status", "plan", "schedule", "coming", "move", "cancel", "voice", "look", "apply", "undo"];
  // The pictures go to the member's private folder first, then the question with their names.
  async function forward(ask, pictures, language) {
    if (ask.action === "status") { // with it, whether this account may add pictures (sigmund-docs.mjs), so the panel never offers what would be refused
      const [page, account] = await Promise.all([post("/sigmund/chat", { facebook: ask, language }), call("/sigmund")]); return page.status === 200 ? { status: 200, data: { ...page.data, pictures: Boolean(account.data.files) } } : page;
    }
    const shots = (Array.isArray(pictures) ? pictures : []).slice(0, 3).map(shot => new Blob([Uint8Array.from(atob(String(shot).split(",")[1] || ""), letter => letter.charCodeAt(0))], { type: "image/jpeg" })); if (!shots.length) return post("/sigmund/chat", { facebook: ask, language });
    const signed = await post("/sigmund/upload", { language, files: shots.map(shot => ({ type: shot.type, size: shot.size })) }); if (signed.status !== 200 || signed.data.uploads?.length !== shots.length) return signed.status === 200 ? { status: 0, data: {} } : signed;
    const sent = await Promise.all(signed.data.uploads.map((target, at) => fetch(target.url, { method: "PUT", body: shots[at], headers: { "content-type": shots[at].type } }).then(answer => answer.ok, () => false)));
    return sent.every(Boolean) ? post("/sigmund/chat", { facebook: { ...ask, files: signed.data.uploads.map(target => target.key) }, language }) : { status: 0, data: {} };
  }
  window.addEventListener("message", async event => {
    const { type, id, ask, pictures, language } = event.data || {}; if (event.source !== window || event.origin !== location.origin || type !== "danzstak:sigmund-posts-ask" || !ACTIONS.includes(ask?.action)) return;
    show("Sigmund Posts opened this tab to reach your DanzStak account. Leave it open. It closes with his panel.");
    const { status, data } = await forward(ask, pictures, language).catch(() => ({ status: 0, data: {} }));
    // The sign-in comes back to Your Facebook Page, where the Page is connected too.
    if (status === 401) show("Log in, then go back to Sigmund Posts at the side of Chrome and tap Try again.", link("Log In", `${API}/auth/login?next=${encodeURIComponent("/facebook-page.html")}`));
    window.postMessage({ type: "danzstak:sigmund-posts-answer", id, status, data }, location.origin);
  });
  document.getElementById("postsTitle").textContent = t("Sigmund Posts"); document.title = `${t("Sigmund Posts")} | DanzStak`; document.getElementById("postsBack").setAttribute("aria-label", t("Back"));
  show("This page works with the Sigmund Posts extension. Your posts are on Your Facebook Page.", link("Your Facebook Page", "facebook-page.html"));
  window.postMessage({ type: "danzstak:sigmund-posts-ready" }, location.origin);
})();
