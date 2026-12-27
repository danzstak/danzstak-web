"use strict";
// The way from DanzStak to Sigmund's browser extension (extensions/sigmund, docs/tasks/67-sigmund-browser.md). Shown only in
// a browser that has the extension: a tap hands over the member's own saved EPK, or one of their Signal stories. The
// extension holds no sign-in and asks DanzStak for nothing.
(() => {
  const API = "https://api.danzstak.com", WORDS = {"it": {"Send to the Sigmund extension": "Passa all'estensione Sigmund", "Sigmund's extension has it. Open the form you want to fill in, then tap Sigmund.": "L'estensione di Sigmund ce l'ha. Apri il modulo che vuoi compilare e tocca Sigmund.", "Save your EPK first, then try again.": "Salva prima il tuo EPK, poi riprova.", "That didn't work. Try again.": "Non ha funzionato. Riprova.", "Sigmund asks you first. Say yes in the tab that just opened, then come back and tap the button again.": "Sigmund prima chiede a te. Di' di sì nella scheda appena aperta, poi torna qui e tocca di nuovo il pulsante.", "The extension didn't answer. Reload this page and try again.": "L'estensione non ha risposto. Ricarica questa pagina e riprova.", "Choose photos": "Scegli le foto", "Tick up to 3 photos to bring along, then send.": "Seleziona fino a 3 foto da portare, poi invia.", "No photos in this EPK yet. Add some under Press files.": "Ancora nessuna foto in questo EPK. Aggiungine tra i file stampa.", "A photo couldn't be read, so it stayed behind.": "Una foto non si è potuta leggere, quindi è rimasta qui."}, "fr": {"Send to the Sigmund extension": "Envoyer à l'extension Sigmund", "Sigmund's extension has it. Open the form you want to fill in, then tap Sigmund.": "L'extension de Sigmund l'a. Ouvre le formulaire à remplir et touche Sigmund.", "Save your EPK first, then try again.": "Enregistre d'abord ton EPK, puis réessaie.", "That didn't work. Try again.": "Ça n'a pas marché. Réessaie.", "Sigmund asks you first. Say yes in the tab that just opened, then come back and tap the button again.": "Sigmund te demande d'abord. Dis oui dans l'onglet qui vient de s'ouvrir, puis reviens et touche encore le bouton.", "The extension didn't answer. Reload this page and try again.": "L'extension n'a pas répondu. Recharge cette page et réessaie.", "Choose photos": "Choisir des photos", "Tick up to 3 photos to bring along, then send.": "Coche jusqu'à 3 photos à emporter, puis envoie.", "No photos in this EPK yet. Add some under Press files.": "Pas encore de photos dans cet EPK. Ajoutes-en dans les fichiers presse.", "A photo couldn't be read, so it stayed behind.": "Une photo n'a pas pu être lue, elle est restée ici."}, "es": {"Send to the Sigmund extension": "Enviar a la extensión Sigmund", "Sigmund's extension has it. Open the form you want to fill in, then tap Sigmund.": "La extensión de Sigmund ya lo tiene. Abre el formulario que quieras rellenar y toca Sigmund.", "Save your EPK first, then try again.": "Guarda primero tu EPK y vuelve a intentarlo.", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.", "Sigmund asks you first. Say yes in the tab that just opened, then come back and tap the button again.": "Sigmund te pregunta primero. Di que sí en la pestaña que se acaba de abrir, luego vuelve y toca otra vez el botón.", "The extension didn't answer. Reload this page and try again.": "La extensión no respondió. Recarga esta página e inténtalo de nuevo.", "Choose photos": "Elegir fotos", "Tick up to 3 photos to bring along, then send.": "Marca hasta 3 fotos para llevar y luego envía.", "No photos in this EPK yet. Add some under Press files.": "Este EPK aún no tiene fotos. Añade algunas en los archivos de prensa.", "A photo couldn't be read, so it stayed behind.": "Una foto no se pudo leer, así que se quedó aquí."}};
  let saved = ""; try { saved = localStorage.getItem("danzstak_language") || ""; } catch { /* private mode */ }
  const language = String(window.danzstakLanguage?.current?.() || saved || document.documentElement.lang || navigator.language || "en").slice(0, 2);
  const t = text => WORDS[language]?.[text] || text, here = () => Boolean(document.documentElement.dataset.sigmundExtension);
  // Hands it over and waits for the extension's own answer: "" = it has it, else the sentence that says why not.
  const send = message => new Promise(done => {
    const finish = text => { clearTimeout(timer); window.removeEventListener("message", heard); done(text); }, late = t("The extension didn't answer. Reload this page and try again.");
    const heard = event => { if (event.source === window && event.origin === location.origin && event.data?.type === "danzstak:sigmund-answer") finish(event.data.ok === true ? "" : event.data.reason === "consent" ? t("Sigmund asks you first. Say yes in the tab that just opened, then come back and tap the button again.") : event.data.reason === "nothing" ? t("That didn't work. Try again.") : late); };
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
  // Remembered in this browser, so nobody who has the extension is told to get it (sigmund-store.js).
  if (here()) try { localStorage.setItem("danzstak_sigmund_here", "1"); } catch { /* private mode */ }
  let missed = false;
  const release = (story, className, tell) => here() ? button(className, async () => ({ type: "danzstak:release", story }), tell) : null;
  async function savedEpk() {
    const path = window.danzstakEpkLibrary?.path("/epk") || "/epk", response = await fetch(`${API}${path}`, { credentials: "include", cache: "no-store" });
    if (!response.ok) throw new Error("EPK");
    const data = await response.json(), row = document.getElementById("publicLinkRow"), shared = document.getElementById("publicLink");
    if (!data?.kit?.artistName) return null;
    const wanted = pictures().filter(item => picked.has(item.key)), photos = (await Promise.all(wanted.map(item => packed(item).catch(() => null)))).filter(Boolean); missed = photos.length < wanted.length;
    return { type: "danzstak:act", photos, kit: data.kit, epkUrl: data.published && row && !row.hidden ? shared?.href || "" : "" };
  }
  // The photos the member ticks travel with the EPK, small enough for the extension's memory: 2,400 pixels at most.
  const picked = new Set(), MOST = 3, BYTES = 2200000;
  const base64 = blob => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] || ""); reader.onerror = reject; reader.readAsDataURL(blob); });
  async function packed(item) {
    const response = await fetch(item.url, { credentials: "omit" }); if (!response.ok) throw new Error("photo");
    let blob = await response.blob(); const png = blob.type === "image/png";
    if (blob.size > BYTES || !/^image\/(jpeg|png)$/.test(blob.type)) {
      const image = await createImageBitmap(blob); blob = null;
      for (const [side, type] of [...(png ? [[1600, "image/png"]] : []), [2400, "image/jpeg"], [1600, "image/jpeg"], [1000, "image/jpeg"]]) {
        const scale = Math.min(1, side / Math.max(image.width, image.height)), canvas = document.createElement("canvas"); canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
        const draw = canvas.getContext("2d"); if (type === "image/jpeg") { draw.fillStyle = "#fff"; draw.fillRect(0, 0, canvas.width, canvas.height); } draw.drawImage(image, 0, 0, canvas.width, canvas.height);
        const made = await new Promise(done => canvas.toBlob(done, type, 0.9)); if (made && made.size <= BYTES) { blob = made; break; }
      }
      if (!blob) throw new Error("photo");
    }
    return { name: item.name || "photo", type: blob.type, data: await base64(blob) };
  }
  const pictures = () => (window.danzstakEpkBuilder?.media() || []).filter(item => item.url && /\.(jpe?g|png|webp)$/i.test(item.key || ""));
  function photoRow() {
    const open = document.createElement("button"), box = document.createElement("div"); open.type = "button"; open.className = "epk-versions-open"; open.textContent = t("Choose photos"); open.setAttribute("aria-expanded", "false"); box.className = "sigmund-photos"; box.hidden = true;
    open.addEventListener("click", () => {
      box.hidden = !box.hidden; open.setAttribute("aria-expanded", String(!box.hidden)); if (box.hidden) return;
      const items = pictures(), line = document.createElement("p"); for (const key of [...picked]) if (!items.some(item => item.key === key)) picked.delete(key);
      line.textContent = t(items.length ? "Tick up to 3 photos to bring along, then send." : "No photos in this EPK yet. Add some under Press files."); box.replaceChildren(line);
      const boxes = items.map(item => {
        const label = document.createElement("label"), tick = document.createElement("input"), image = document.createElement("img"); tick.type = "checkbox"; tick.checked = picked.has(item.key); tick.setAttribute("aria-label", item.name || "photo"); image.src = item.displayUrl || item.url; image.alt = ""; image.loading = "lazy";
        tick.addEventListener("change", () => { if (tick.checked) picked.add(item.key); else picked.delete(item.key); full(); }); label.append(tick, image); box.append(label); return tick;
      });
      function full() { for (const tick of boxes) tick.disabled = !tick.checked && picked.size >= MOST; } full();
    });
    return { open, box };
  }
  function epk() {
    const row = document.getElementById("publicLinkRow");
    if (!row || !here() || document.body.classList.contains("public-mode") || document.getElementById("sigmundSendRow")) return;
    const line = document.createElement("p"), note = document.createElement("span"); line.id = "sigmundSendRow"; line.className = "epk-versions-row epk-to-sigmund"; note.setAttribute("role", "status"); note.setAttribute("aria-live", "polite");
    const photos = photoRow();
    line.append(photos.open, " ", button("epk-versions-open", savedEpk, text => { note.textContent = ` ${text}${missed ? ` ${t("A photo couldn't be read, so it stayed behind.")}` : ""}`; }), note); row.after(line); line.after(photos.box);
  }
  window.danzstakSigmundExtension = { release, send };
  if (window.danzstakEpkBuilderLoaded) epk(); else window.addEventListener("danzstak:epk-builder-loaded", epk);
})();
