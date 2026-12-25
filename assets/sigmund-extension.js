"use strict";
// The way from DanzStak to Sigmund's browser extension (extensions/sigmund, docs/tasks/67-sigmund-browser.md). Shown only in
// a browser that has the extension: a tap hands over the member's own saved EPK, or one of their Signal stories. The
// extension holds no sign-in and asks DanzStak for nothing.
(() => {
  const API = "https://api.danzstak.com", WORDS = {"it": {"Send to the Sigmund extension": "Passa all'estensione Sigmund", "Sigmund's extension has it. Open the form you want to fill in, then tap Sigmund.": "L'estensione di Sigmund ce l'ha. Apri il modulo che vuoi compilare e tocca Sigmund.", "Save your EPK first, then try again.": "Salva prima il tuo EPK, poi riprova.", "That didn't work. Try again.": "Non ha funzionato. Riprova.", "Sigmund asks you first. Say yes in the tab that just opened, then come back and tap Send again.": "Sigmund prima chiede a te. Di' di sì nella scheda appena aperta, poi torna qui e tocca di nuovo Passa.", "The extension didn't answer. Reload this page and try again.": "L'estensione non ha risposto. Ricarica questa pagina e riprova."}, "fr": {"Send to the Sigmund extension": "Envoyer à l'extension Sigmund", "Sigmund's extension has it. Open the form you want to fill in, then tap Sigmund.": "L'extension de Sigmund l'a. Ouvre le formulaire à remplir et touche Sigmund.", "Save your EPK first, then try again.": "Enregistre d'abord ton EPK, puis réessaie.", "That didn't work. Try again.": "Ça n'a pas marché. Réessaie.", "Sigmund asks you first. Say yes in the tab that just opened, then come back and tap Send again.": "Sigmund te demande d'abord. Dis oui dans l'onglet qui vient de s'ouvrir, puis reviens et touche encore Envoyer.", "The extension didn't answer. Reload this page and try again.": "L'extension n'a pas répondu. Recharge cette page et réessaie."}, "es": {"Send to the Sigmund extension": "Enviar a la extensión Sigmund", "Sigmund's extension has it. Open the form you want to fill in, then tap Sigmund.": "La extensión de Sigmund ya lo tiene. Abre el formulario que quieras rellenar y toca Sigmund.", "Save your EPK first, then try again.": "Guarda primero tu EPK y vuelve a intentarlo.", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.", "Sigmund asks you first. Say yes in the tab that just opened, then come back and tap Send again.": "Sigmund te pregunta primero. Di que sí en la pestaña que se acaba de abrir, luego vuelve y toca Enviar otra vez.", "The extension didn't answer. Reload this page and try again.": "La extensión no respondió. Recarga esta página e inténtalo de nuevo."}};
  let saved = ""; try { saved = localStorage.getItem("danzstak_language") || ""; } catch { /* private mode */ }
  const language = String(window.danzstakLanguage?.current?.() || saved || document.documentElement.lang || navigator.language || "en").slice(0, 2);
  const t = text => WORDS[language]?.[text] || text, here = () => Boolean(document.documentElement.dataset.sigmundExtension);
  // Hands it over and waits for the extension's own answer: "" = it has it, else the sentence that says why not.
  const send = message => new Promise(done => {
    const finish = text => { clearTimeout(timer); window.removeEventListener("message", heard); done(text); }, late = t("The extension didn't answer. Reload this page and try again.");
    const heard = event => { if (event.source === window && event.origin === location.origin && event.data?.type === "danzstak:sigmund-answer") finish(event.data.ok === true ? "" : event.data.reason === "consent" ? t("Sigmund asks you first. Say yes in the tab that just opened, then come back and tap Send again.") : event.data.reason === "nothing" ? t("That didn't work. Try again.") : late); };
    const timer = setTimeout(() => finish(late), 4000);
    window.addEventListener("message", heard); window.postMessage(JSON.parse(JSON.stringify(message)), location.origin);
  });
  function button(className, message, tell) {
    const node = document.createElement("button"); node.type = "button"; node.className = className; node.textContent = t("Send to the Sigmund extension"); node.dataset.sigmundSend = "";
    node.addEventListener("click", async () => {
      node.disabled = true;
      try { const ready = await message(); if (ready) tell(await send(ready) || t("Sigmund's extension has it. Open the form you want to fill in, then tap Sigmund.")); else tell(t("Save your EPK first, then try again.")); }
      catch { tell(t("That didn't work. Try again.")); }
      finally { node.disabled = false; }
    });
    return node;
  }
  const release = (story, className, tell) => here() ? button(className, async () => ({ type: "danzstak:release", story }), tell) : null;
  async function savedEpk() {
    const path = window.danzstakEpkLibrary?.path("/epk") || "/epk", response = await fetch(`${API}${path}`, { credentials: "include", cache: "no-store" });
    if (!response.ok) throw new Error("EPK");
    const data = await response.json(), row = document.getElementById("publicLinkRow"), shared = document.getElementById("publicLink");
    return data?.kit?.artistName ? { type: "danzstak:act", kit: data.kit, epkUrl: data.published && row && !row.hidden ? shared?.href || "" : "" } : null;
  }
  function epk() {
    const row = document.getElementById("publicLinkRow");
    if (!row || !here() || document.body.classList.contains("public-mode") || document.getElementById("sigmundSendRow")) return;
    const line = document.createElement("p"), note = document.createElement("span"); line.id = "sigmundSendRow"; line.className = "epk-versions-row"; note.setAttribute("role", "status"); note.setAttribute("aria-live", "polite");
    line.append(button("epk-versions-open", savedEpk, text => { note.textContent = ` ${text}`; }), note); row.after(line);
  }
  window.danzstakSigmundExtension = { release, send };
  if (window.danzstakEpkBuilderLoaded) epk(); else window.addEventListener("danzstak:epk-builder-loaded", epk);
})();
