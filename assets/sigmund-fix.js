"use strict";
// Sigmund fixes the EPK (owner 23 Dec 2026: "It should know what epk to fix or at least open the building epks and do the
// fixes it suggests."). Ask Sigmund brings the member here with ?sigmund=fix and which EPK (assets/sigmund.js). The words in
// the builder's boxes go to POST /sigmund/chat { fix }; the checked fixes come back as a plan and he puts them in the boxes.
// Each change has its Undo, what he'd need to know he asks for, and saving stays the member's own tap.
(() => {
  if (window.danzstakSigmundFix) return;
  const API = "https://api.danzstak.com", KEY = "danzstakSigmundFix";
  const BOXES = ["artistName", "hometown", "genres", "openDates", "availableFor", "bookerStats", "fansOf", "shortPitch", "shortBio", "bio", "releases", "achievements", "notableShows", "upcomingShows", "pressQuotes", "liveFacts", "formats", "musicLinks", "videoLinks", "socialLinks"];
  const EN = { paid: "Making the fixes comes with the AI EPK, {price} once.", see: "See the AI EPK", cost: "Uses 1 AI redesign.", left: "{n} of 3 AI redesigns left.", reading: "Reading your EPK and fixing it. Give me about 20 seconds.", done: "The fixes are in. Read them over, then tap Save private draft.", none: "Your EPK is ready as it is. I'd only add what you can tell me.", clean: "I found nothing to fix. Tell me what you want changed.", changed: "What I changed", undo: "Undo", undone: "Back as it was", needs: "To go further I need", tell: "Tell me here", add: "Add it", failed: "I couldn't fix it just now. Nothing was changed. Try again in a minute.", again: "Try again", signin: "Sign in, then ask me again.", links: "A link with a typing mistake" };
  const WORDS = {
    it: { paid: "Le correzioni sono comprese nell'EPK IA, {price} una volta sola.", see: "Vedi l'EPK IA", cost: "Usa 1 restyling IA.", left: "Restyling IA rimasti: {n} su 3.", reading: "Leggo il tuo EPK e lo sistemo. Dammi circa 20 secondi.", done: "Le correzioni ci sono. Rileggile, poi tocca Salva bozza privata.", none: "Il tuo EPK va bene così. Aggiungerei solo quello che mi puoi dire tu.", clean: "Non ho trovato niente da sistemare. Dimmi cosa vuoi cambiare.", changed: "Cosa ho cambiato", undo: "Annulla", undone: "Tornato com'era", needs: "Per andare avanti mi serve", tell: "Dimmelo qui", add: "Aggiungilo", failed: "Ora non riesco a sistemarlo. Non è cambiato niente. Riprova tra un minuto.", again: "Riprova", signin: "Accedi, poi chiedimelo di nuovo.", links: "Un link con un errore di battitura" },
    fr: { paid: "Les corrections sont comprises avec l'EPK IA, {price} une seule fois.", see: "Voir l'EPK IA", cost: "Utilise 1 refonte IA.", left: "Refontes IA restantes : {n} sur 3.", reading: "Je lis ton EPK et je le corrige. Donne-moi environ 20 secondes.", done: "Les corrections sont là. Relis-les, puis touche Enregistrer le brouillon privé.", none: "Ton EPK est bien comme ça. J'ajouterais seulement ce que tu peux me dire.", clean: "Je n'ai rien trouvé à corriger. Dis-moi ce que tu veux changer.", changed: "Ce que j'ai changé", undo: "Annuler", undone: "Remis comme avant", needs: "Pour aller plus loin, il me faut", tell: "Dis-le-moi ici", add: "Ajouter", failed: "Je n'arrive pas à le corriger pour l'instant. Rien n'a changé. Réessaie dans une minute.", again: "Réessayer", signin: "Connecte-toi, puis redemande-moi.", links: "Un lien avec une faute de frappe" },
    es: { paid: "Los arreglos vienen con el EPK con IA, {price} una sola vez.", see: "Ver el EPK con IA", cost: "Usa 1 rediseño con IA.", left: "Rediseños con IA que te quedan: {n} de 3.", reading: "Leo tu EPK y lo arreglo. Dame unos 20 segundos.", done: "Los arreglos ya están. Léelos y luego toca Guardar borrador privado.", none: "Tu EPK está bien así. Solo añadiría lo que tú me puedas contar.", clean: "No he encontrado nada que arreglar. Dime qué quieres cambiar.", changed: "Lo que he cambiado", undo: "Deshacer", undone: "Como estaba antes", needs: "Para seguir necesito", tell: "Cuéntamelo aquí", add: "Añadirlo", failed: "Ahora no puedo arreglarlo. No ha cambiado nada. Prueba otra vez en un minuto.", again: "Probar otra vez", signin: "Inicia sesión y pídemelo otra vez.", links: "Un enlace con un error al escribir" }
  };
  // The same lines for the profile (owner 23 Dec 2026: "Same with profiles"); the rest are shared.
  const PROFILE = {
    en: { paid: "Fixing your profile comes with the AI profile, {price} once.", see: "See the AI profile", cost: "Uses 1 AI profile draft.", left: "{n} of 3 AI profile drafts left.", reading: "Reading your profile and fixing it. Give me about 20 seconds.", done: "The fixes are in. Read them over, then tap Save.", none: "Your profile is ready as it is. I'd only add what you can tell me." },
    it: { paid: "Le correzioni al profilo sono comprese nel profilo IA, {price} una volta sola.", see: "Vedi il profilo IA", cost: "Usa 1 bozza del profilo IA.", left: "Bozze del profilo IA rimaste: {n} su 3.", reading: "Leggo il tuo profilo e lo sistemo. Dammi circa 20 secondi.", done: "Le correzioni ci sono. Rileggile, poi tocca Salva.", none: "Il tuo profilo va bene così. Aggiungerei solo quello che mi puoi dire tu." },
    fr: { paid: "Les corrections du profil sont comprises avec le profil IA, {price} une seule fois.", see: "Voir le profil IA", cost: "Utilise 1 brouillon de profil IA.", left: "Brouillons de profil IA restants : {n} sur 3.", reading: "Je lis ton profil et je le corrige. Donne-moi environ 20 secondes.", done: "Les corrections sont là. Relis-les, puis touche Enregistrer.", none: "Ton profil est bien comme ça. J'ajouterais seulement ce que tu peux me dire." },
    es: { paid: "Los arreglos del perfil vienen con el perfil con IA, {price} una sola vez.", see: "Ver el perfil con IA", cost: "Usa 1 borrador del perfil con IA.", left: "Borradores del perfil con IA que te quedan: {n} de 3.", reading: "Leo tu perfil y lo arreglo. Dame unos 20 segundos.", done: "Los arreglos ya están. Léelos y luego toca Guardar.", none: "Tu perfil está bien así. Solo añadiría lo que tú me puedas contar." }
  };
  const lang = () => { const base = String(document.documentElement.lang || "").slice(0, 2).toLowerCase(); return WORDS[base] ? base : "en"; };
  const words = id => ({ ...(WORDS[lang()] || EN), ...(id === "profile" ? PROFILE[lang()] : {}) });
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const t = value => window.danzstakTranslate?.(value) || value;
  const driver = () => window.danzstakSigmundDriver;
  const button = (className, text, run) => { const node = el("button", className, text); node.type = "button"; node.addEventListener("click", run); return node; };
  let busy = false;

  // What he changed (each with Undo), then what he'd need to know, with a box to answer in.
  function results(id, changes, needs, left) {
    const w = words(id), box = el("div", "sigmund-fix"), slot = driver().slot(); if (!slot) return;
    const shown = changes.filter(change => driver().wrote(change.field));
    if (shown.length) {
      const list = el("ul", "sigmund-fix-list");
      for (const change of shown) {
        const row = el("li"), text = el("div"), name = driver().label(change.field);
        text.append(el("strong", "", name), el("span", "", change.why || w.links));
        const undo = button("sigmund-work-use", w.undo, () => { driver().putBack(change.field); undo.replaceWith(el("span", "sigmund-fix-undone", w.undone)); });
        undo.setAttribute("aria-label", `${w.undo}: ${name}`); row.append(text, undo); list.append(row);
      }
      box.append(el("h3", "", w.changed), list);
      if (Number.isInteger(left)) box.append(el("p", "sigmund-work-left", w.left.replace("{n}", left)));
    }
    if (needs.length) {
      const asks = el("ul", "sigmund-fix-needs"); for (const need of needs) asks.append(el("li", "", need));
      const label = el("label", "", w.tell), answer = el("textarea"); answer.rows = 2; answer.maxLength = 800; label.append(answer);
      for (const type of ["submit", "input", "change", "keydown"]) answer.addEventListener(type, event => event.stopPropagation());
      box.append(el("h3", "", w.needs), asks, label, button("sigmund-fix-go", w.add, () => { if (answer.value.trim()) void go(id, answer.value.trim()); else answer.focus(); }), el("p", "sigmund-work-left", w.cost));
    }
    slot.replaceChildren(box);
  }
  async function go(id, ask) {
    if (busy || !driver()) return; busy = true;
    const w = words(id), profile = id === "profile"; driver().open(); driver().slot().replaceChildren(); driver().say(w.reading);
    if (document.querySelector(".epk-guided")) document.getElementById("showAllFields")?.click(); // every box on screen, one step at a time or not
    const kit = {};
    if (profile) {
      await window.danzstakProfileAi?.openEditor(); const form = document.querySelector("[data-sigmund-zone=details]")?.closest("form");
      if (window.danzstakProfileAi?.editing()) for (const name of ["name", "bio", "story", "location", "work", "website"]) kit[name] = form?.elements[name]?.value || "";
    } else for (const name of BOXES) kit[name] = document.getElementById(name)?.value || "";
    if (!(profile ? kit.name : kit.artistName)) { busy = false; driver().say(w.failed); return; } // the EPK or Edit profile didn't open
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 45000); let status = 0, data = {};
    try {
      const response = await fetch(`${API}/sigmund/chat`, { method: "POST", credentials: "include", cache: "no-store", signal: stop.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ fix: id, ...(profile ? { profile: kit } : { kit }), question: ask, language: lang() }) });
      status = response.status; data = await response.json().catch(() => ({}));
    } catch { status = 0; } finally { clearTimeout(timer); busy = false; }
    if (!driver().slot()) return; // the member closed him while he was reading
    if (status === 402) { // owner 23 Dec 2026: "Only if the user has a paid ai EPK"
      driver().say(w.paid.replace("{price}", new Intl.NumberFormat(lang(), { style: "currency", currency: "USD" }).format((data.totalCents || 0) / 100)));
      driver().slot().replaceChildren(button("sigmund-fix-go", w.see, () => { driver().close(); if (profile) { if (!window.danzstakSigmundBuilds?.drive("profile")) location.assign("/profile.html?sigmund=drive"); return; } const offer = document.getElementById("epkAiStart"); if (offer?.offsetParent) offer.click(); else location.assign("/epk.html?sigmund=drive"); }));
      return;
    }
    if (status !== 200 || !Array.isArray(data.changes)) {
      driver().say(status === 401 ? w.signin : status === 429 && data.redesigns?.nextAt ? t(window.danzstakAiWait?.(data.redesigns.nextAt) || data.error) : status === 429 || (status === 503 && data.error) ? data.error : w.failed);
      if (status !== 401 && status !== 429) driver().slot().replaceChildren(button("sigmund-fix-go", w.again, () => void go(id, ask)));
      return;
    }
    if (data.changes.length) {
      const result = await driver().run(data.plan, { replace: true });
      if (!driver().slot() || result.undone || result.refused && !result.filled) { if (driver().slot() && !result.undone) driver().say(w.failed); return; }
      if (!result.stopped) driver().say(w.done);
    } else driver().say(data.needs?.length ? w.none : w.clean);
    results(id, data.changes, Array.isArray(data.needs) ? data.needs : [], data.redesignsLeft);
  }
  window.addEventListener("danzstak:sigmund-undone", () => document.querySelectorAll(".sigmund-fix-list .sigmund-work-use").forEach(node => node.replaceWith(el("span", "sigmund-fix-undone", words().undone))));
  const here = () => window.danzstakEpkLibrary?.id || new URLSearchParams(location.search).get("epk") || "main";
  // From Ask Sigmund: on this EPK already, or by its address.
  function start(id, ask = "") {
    const url = new URL(location.href);
    if (id === "profile") {
      if (window.danzstakProfileAi && !url.searchParams.get("member")) { void go(id, ask); return; } // your own profile is open already
      try { sessionStorage.setItem(KEY, JSON.stringify({ id, ask })); } catch { /* he fixes what the chat says */ }
      location.assign("/profile.html?sigmund=fix"); return;
    }
    if (/^\/epk(\.html)?\/?$/.test(url.pathname) && window.danzstakEpkBuilderLoaded && here() === id) { void go(id, ask); return; }
    try { sessionStorage.setItem(KEY, JSON.stringify({ id, ask })); } catch { /* he fixes what the chat says */ }
    location.assign(`/epk.html?epk=${encodeURIComponent(id)}&sigmund=fix`);
  }
  window.danzstakSigmundFix = { start };
  const query = new URLSearchParams(location.search);
  if (query.get("sigmund") !== "fix") return;
  let kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEY) || "null"); sessionStorage.removeItem(KEY); } catch { kept = null; }
  try { const url = new URL(location.href); url.searchParams.delete("sigmund"); history.replaceState(history.state, "", url.pathname + url.search + url.hash); } catch { /* the address keeps it */ }
  const onProfile = /^\/profile(\.html)?\/?$/.test(location.pathname), id = onProfile ? "profile" : query.get("epk") || "main", begin = () => setTimeout(() => void go(id, kept?.id === id ? String(kept.ask || "") : ""), 0);
  if (onProfile) { if (document.readyState === "complete") begin(); else window.addEventListener("load", begin, { once: true }); }
  else if (window.danzstakEpkBuilderLoaded) begin(); else window.addEventListener("danzstak:epk-builder-loaded", begin, { once: true });
})();
