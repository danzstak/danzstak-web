"use strict";
// "when a user signs up sigmund should tell the user get the extentoin for chrome" (owner 26 Dec 2026; "Yes, tell new members", 27 Dec 2026).
// Once per account, after sign-up's own steps: on a computer with Chrome or Edge a button to the store page; on a phone one line for later, and the
// first computer they sign in on tells them. Whether to, and what they answered, is the server's (sigmund-store.mjs). The store's address is this one.
(() => {
  const API = "https://api.danzstak.com", STORE = "https://chromewebstore.google.com/detail/sigmund-by-danzstak/ceoclppblknajicldpimkajbgdodogon", KEY = "danzstak_sigmund_store";
  const WORDS = {"it": {"Add Sigmund to Chrome": "Aggiungi Sigmund a Chrome", "Add me to Chrome and I can fill in forms with you and help on other websites. You check everything before it's sent.": "Aggiungimi a Chrome: compilo i moduli con te e ti aiuto su altri siti. Controlli tutto tu prima dell'invio.", "Next time you're on a computer, add Sigmund to Chrome.": "La prossima volta che sei al computer, aggiungi Sigmund a Chrome.", "Add to Chrome": "Aggiungi a Chrome", "Not now": "Non ora", "OK": "OK"}, "fr": {"Add Sigmund to Chrome": "Ajoute Sigmund à Chrome", "Add me to Chrome and I can fill in forms with you and help on other websites. You check everything before it's sent.": "Ajoute-moi à Chrome : je remplis les formulaires avec toi et je t'aide sur d'autres sites. Tu vérifies tout avant l'envoi.", "Next time you're on a computer, add Sigmund to Chrome.": "La prochaine fois que tu es sur un ordinateur, ajoute Sigmund à Chrome.", "Add to Chrome": "Ajouter à Chrome", "Not now": "Pas maintenant", "OK": "OK"}, "es": {"Add Sigmund to Chrome": "Añade a Sigmund a Chrome", "Add me to Chrome and I can fill in forms with you and help on other websites. You check everything before it's sent.": "Añádeme a Chrome y relleno formularios contigo y te ayudo en otros sitios. Tú lo revisas todo antes de enviarlo.", "Next time you're on a computer, add Sigmund to Chrome.": "La próxima vez que estés en un ordenador, añade a Sigmund a Chrome.", "Add to Chrome": "Añadir a Chrome", "Not now": "Ahora no", "OK": "OK"}};
  const kept = key => { try { return localStorage.getItem(key) || ""; } catch { return ""; } }, keep = value => { try { localStorage.setItem(KEY, value); } catch { /* the account knows too */ } };
  const language = () => String(window.danzstakLanguage?.current?.() || kept("danzstak_language") || document.documentElement.lang || navigator.language || "en").slice(0, 2);
  const agent = navigator.userAgent || "", phone = /Mobi|Android|iPhone|iPad|iPod/i.test(agent) || /Macintosh/.test(agent) && navigator.maxTouchPoints > 1, chrome = !phone && /Chrome\//.test(agent);
  const has = () => Boolean(document.documentElement.dataset.sigmundExtension || document.documentElement.dataset.sigmundOpens || kept("danzstak_sigmund_here"));
  const answer = value => fetch(`${API}/sigmund/store`, { method: "POST", credentials: "include", cache: "no-store", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answer: value }) }).catch(() => {});
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  function show() {
    const t = text => WORDS[language()]?.[text] || text, box = el("dialog", "ds-onboard ds-onboard--store"), row = el("div", "ds-row"), title = el("h2", "", t("Add Sigmund to Chrome")), logo = el("img");
    const done = value => { keep(value); void answer(value); box.close(); box.remove(); };
    title.id = "dsStoreTitle"; box.setAttribute("aria-labelledby", title.id); logo.src = "/assets/danzstak-logo-192.png"; logo.alt = "DanzStak"; logo.width = 48; logo.height = 48;
    const button = (className, text, run) => { const node = el("button", className, t(text)); node.type = "button"; node.addEventListener("click", run); return node; };
    if (phone) row.append(button("ds-go", "OK", () => done("phone")));
    else row.append(button("", "Not now", () => done("no")), button("ds-go", "Add to Chrome", () => { window.open(STORE, "_blank", "noopener"); done("added"); }));
    box.addEventListener("cancel", event => { event.preventDefault(); done(phone ? "phone" : "no"); });
    box.append(logo, title, el("p", "", t(phone ? "Next time you're on a computer, add Sigmund to Chrome." : "Add me to Chrome and I can fill in forms with you and help on other websites. You check everything before it's sent.")), row);
    document.body.append(box); box.showModal();
  }
  // Never over another window, and never for someone who is in the middle of a call or came to answer one.
  const free = () => !document.querySelector("dialog[open]") && document.visibilityState === "visible";
  async function offer() {
    if (!phone && !chrome || kept(KEY) || /[?&](invite|invited)=/.test(location.search)) return false;
    if (has()) { keep("here"); return false; }
    try {
      const response = await fetch(`${API}/sigmund?store=${phone ? "phone" : "computer"}`, { credentials: "include", cache: "no-store" }); if (!response.ok) return false;
      const data = await response.json(); if (typeof data.offer !== "boolean" || data.later) return false; // an older server, or not known now: ask again next time
      if (!data.offer) { keep("done"); return false; }
      while (!free()) await new Promise(next => setTimeout(next, 700));
      show(); return true;
    } catch { return false; }
  }
  window.danzstakSigmundStore = Object.freeze({ offer, address: STORE });
})();
