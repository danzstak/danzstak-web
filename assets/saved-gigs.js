"use strict";
// The artist's own list of gigs to go after, on The Stage -> Open calls (owner 25 Dec 2026: "one tap on a club, festival or open-call
// page … The artist checks it and saves it to their own list. If something isn't on the page, write "not stated""). Typed in here, or
// read from a page by Sigmund's browser extension, which hands it over only to this page. The artist checks it and saves it with
// their own sign-in. Server: saved-gigs.mjs, POST /booking-pipeline { action: "saved_gig" }. Nothing is sent to anyone.
(() => {
  const API = "https://api.danzstak.com";
  const EN = { title: "My list", lead: "Gigs you want to go after. Only you see it.", add: "Add a gig", found: "Check this gig, then save it", foundLead: "Sigmund copied this from {site}. Change anything that's wrong.", fresh: "Add a gig", edit: "Change this gig", name: "Name", place: "Place", when: "Dates", by: "Apply by", fee: "Fee to apply", link: "Link", note: "Note to yourself", unsaid: "Not stated", says: "The page says: “{words}”", save: "Save to my list", cancel: "Cancel", saved: "Saved to your list.", known: "This page was already on your list. It's up to date now.", closes: "Apply by {date}", closed: "Closed {date}", today: "Closes today", none: "Apply by: not stated", feeline: "Fee to apply: {words}", open: "Open {site}", change: "Change", remove: "Delete", sure: "Tap again to delete", gone: "Deleted.", broke: "That didn't save. Check your connection and try again.", failed: "Your list didn't load.", again: "Try again",
    errors: { "Add the gig's name.": "Add the gig's name.", "The link must start with https://.": "The link must start with https://.", "Check the apply-by date.": "Check the apply-by date.", "Your list is full. Delete an old gig first.": "Your list is full. Delete an old gig first.", "That gig is already gone.": "That gig is already gone.", "Your list changed on another device. Reload, then try again.": "Your list changed on another device. Reload, then try again." } };
  const WORDS = {
    it: { title: "La mia lista", lead: "I concerti a cui vuoi candidarti. La vedi solo tu.", add: "Aggiungi un concerto", found: "Controlla questo concerto, poi salvalo", foundLead: "Sigmund l'ha copiato da {site}. Cambia quello che non va.", fresh: "Aggiungi un concerto", edit: "Modifica questo concerto", name: "Nome", place: "Luogo", when: "Date", by: "Candidati entro", fee: "Costo per candidarsi", link: "Link", note: "Nota per te", unsaid: "Non indicato", says: "La pagina dice: “{words}”", save: "Salva nella mia lista", cancel: "Annulla", saved: "Salvato nella tua lista.", known: "Questa pagina era già nella tua lista. Ora è aggiornata.", closes: "Candidati entro il {date}", closed: "Chiuso il {date}", today: "Chiude oggi", none: "Scadenza: non indicata", feeline: "Costo per candidarsi: {words}", open: "Apri {site}", change: "Modifica", remove: "Elimina", sure: "Tocca ancora per eliminare", gone: "Eliminato.", broke: "Non è stato salvato. Controlla la connessione e riprova.", failed: "La tua lista non si è caricata.", again: "Riprova",
      errors: { "Add the gig's name.": "Scrivi il nome del concerto.", "The link must start with https://.": "Il link deve iniziare con https://.", "Check the apply-by date.": "Controlla la data di scadenza.", "Your list is full. Delete an old gig first.": "La tua lista è piena. Elimina prima un vecchio concerto.", "That gig is already gone.": "Quel concerto non c'è già più.", "Your list changed on another device. Reload, then try again.": "La tua lista è cambiata su un altro dispositivo. Ricarica e riprova." } },
    fr: { title: "Ma liste", lead: "Les concerts que tu veux décrocher. Toi seul la vois.", add: "Ajouter un concert", found: "Vérifie ce concert, puis enregistre-le", foundLead: "Sigmund l'a copié depuis {site}. Change ce qui ne va pas.", fresh: "Ajouter un concert", edit: "Modifier ce concert", name: "Nom", place: "Lieu", when: "Dates", by: "Postuler avant le", fee: "Frais pour postuler", link: "Lien", note: "Note pour toi", unsaid: "Non précisé", says: "La page dit : « {words} »", save: "Enregistrer dans ma liste", cancel: "Annuler", saved: "Enregistré dans ta liste.", known: "Cette page était déjà dans ta liste. Elle est à jour maintenant.", closes: "Postuler avant le {date}", closed: "Clos le {date}", today: "Se termine aujourd'hui", none: "Date limite : non précisée", feeline: "Frais pour postuler : {words}", open: "Ouvrir {site}", change: "Modifier", remove: "Supprimer", sure: "Touche encore pour supprimer", gone: "Supprimé.", broke: "L'enregistrement a échoué. Vérifie ta connexion et réessaie.", failed: "Ta liste ne s'est pas chargée.", again: "Réessayer",
      errors: { "Add the gig's name.": "Écris le nom du concert.", "The link must start with https://.": "Le lien doit commencer par https://.", "Check the apply-by date.": "Vérifie la date limite.", "Your list is full. Delete an old gig first.": "Ta liste est pleine. Supprime d'abord un ancien concert.", "That gig is already gone.": "Ce concert n'est déjà plus là.", "Your list changed on another device. Reload, then try again.": "Ta liste a changé sur un autre appareil. Recharge et réessaie." } },
    es: { title: "Mi lista", lead: "Los conciertos que quieres conseguir. Solo la ves tú.", add: "Añadir un concierto", found: "Comprueba este concierto y guárdalo", foundLead: "Sigmund lo ha copiado de {site}. Cambia lo que esté mal.", fresh: "Añadir un concierto", edit: "Cambiar este concierto", name: "Nombre", place: "Lugar", when: "Fechas", by: "Inscríbete antes del", fee: "Coste de inscripción", link: "Enlace", note: "Nota para ti", unsaid: "No se indica", says: "La página dice: “{words}”", save: "Guardar en mi lista", cancel: "Cancelar", saved: "Guardado en tu lista.", known: "Esta página ya estaba en tu lista. Ahora está al día.", closes: "Inscríbete antes del {date}", closed: "Cerró el {date}", today: "Se cierra hoy", none: "Fecha límite: no se indica", feeline: "Coste de inscripción: {words}", open: "Abrir {site}", change: "Cambiar", remove: "Eliminar", sure: "Toca otra vez para eliminar", gone: "Eliminado.", broke: "No se ha guardado. Comprueba la conexión y prueba otra vez.", failed: "Tu lista no se ha cargado.", again: "Probar otra vez",
      errors: { "Add the gig's name.": "Escribe el nombre del concierto.", "The link must start with https://.": "El enlace debe empezar por https://.", "Check the apply-by date.": "Comprueba la fecha límite.", "Your list is full. Delete an old gig first.": "Tu lista está llena. Elimina antes un concierto antiguo.", "That gig is already gone.": "Ese concierto ya no está.", "Your list changed on another device. Reload, then try again.": "Tu lista ha cambiado en otro dispositivo. Recarga y prueba otra vez." } }
  };
  const say = () => WORDS[String(document.documentElement.lang || "").slice(0, 2).toLowerCase()] || EN, fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const button = (className, text, run) => { const node = el("button", className, text); node.type = "button"; node.addEventListener("click", () => run(node)); return node; };
  const siteOf = url => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } }, safe = url => { try { return new URL(url).protocol === "https:" ? url : ""; } catch { return ""; } };
  const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; }, dayWords = value => new Date(`${value}T12:00:00`).toLocaleDateString(document.documentElement.lang || "en", { day: "numeric", month: "short", year: "numeric" });
  let box = null, gigs = null, trouble = false, form = null, told = "", known = true;

  const ask = async body => {
    const response = await fetch(`${API}/booking-pipeline`, { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(15000), ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "saved_gig", ...body }) } : {}) });
    return { status: response.status, data: await response.json().catch(() => ({})) };
  };
  // The extension answers only here, only when a gig waits; nothing answers without it.
  const waiting = () => new Promise(done => {
    if (!document.documentElement.dataset.sigmundExtension) { done(null); return; }
    const heard = event => { if (event.source === window && event.origin === location.origin && event.data?.type === "danzstak:sigmund-gig") finish(event.data.gig); }, finish = gig => { clearTimeout(timer); window.removeEventListener("message", heard); done(gig && typeof gig === "object" && safe(gig.url) ? gig : null); }, timer = setTimeout(() => finish(null), 3000);
    window.addEventListener("message", heard); window.postMessage({ type: "danzstak:gig-ask" }, location.origin);
  });
  const letGo = () => window.postMessage({ type: "danzstak:gig-done" }, location.origin);

  function edit(gig, from) {
    const w = say(), id = gig?.id || "", node = el("form", "my-gig-form"), problem = el("p", "open-call__pay"); node.noValidate = true; problem.setAttribute("role", "alert");
    const fields = {}, add = (key, type, most) => { const label = el("label", "", w[key]), input = el("input"); input.type = type; if (most) input.maxLength = most; input.value = gig?.[{ by: "applyBy", link: "url" }[key] || key] || ""; if (type === "text" && key !== "name") input.placeholder = w.unsaid; if (type === "url") { input.placeholder = "https://"; input.inputMode = "url"; } label.append(input); fields[key] = input; node.append(label); return label; };
    const title = el("h3", "", from ? w.found : id ? w.edit : w.fresh); title.tabIndex = -1; node.append(title); if (from) node.append(el("p", "", fill(w.foundLead, { site: siteOf(gig.url) })));
    add("name", "text", 160); add("place", "text", 160); add("when", "text", 160); const by = add("by", "date"); by.append(el("span", "", gig?.applyByWords ? fill(w.says, { words: gig.applyByWords }) : from ? w.unsaid : "")); add("fee", "text", 200); add("link", "url", 600); add("note", "text", 500).lastChild.placeholder = "";
    const save = el("button", "open-call__apply", w.save), acts = el("div", "my-gig-acts"); save.type = "submit"; acts.append(save, button("open-calls__more", w.cancel, () => { if (from) letGo(); form = null; draw(); })); node.append(problem, acts);
    node.addEventListener("submit", async event => {
      event.preventDefault(); if (fields.by.validity.badInput) { problem.textContent = w.errors["Check the apply-by date."]; return; }
      save.disabled = true; problem.textContent = "";
      try {
        const { status, data } = await ask({ op: id ? "update" : "add", id, gig: { name: fields.name.value, place: fields.place.value, when: fields.when.value, applyBy: fields.by.value, applyByWords: gig?.applyByWords || "", fee: fields.fee.value, url: fields.link.value.trim(), note: fields.note.value } });
        if (status !== 200 || !Array.isArray(data.savedGigs)) { problem.textContent = w.errors[data.error] || w.broke; return; }
        gigs = data.savedGigs; form = null; told = data.known ? w.known : w.saved; if (from) letGo(); draw();
      } catch { problem.textContent = w.broke; } finally { save.disabled = false; }
    });
    form = { node, gig, from }; draw(); title.focus({ preventScroll: true }); node.scrollIntoView({ block: "nearest" });
  }
  function card(gig) {
    const w = say(), node = el("article", "open-call"), url = safe(gig.url), left = gig.applyBy ? gig.applyBy.localeCompare(today()) : 0;
    node.append(el("h3", "", gig.name), el("p", "open-call__place", [gig.place || `${w.place}: ${w.unsaid}`, gig.when || `${w.when}: ${w.unsaid}`].join(" · ")), el("p", left < 0 ? "open-call__pay" : "open-call__by", gig.applyBy ? left < 0 ? fill(w.closed, { date: dayWords(gig.applyBy) }) : left ? fill(w.closes, { date: dayWords(gig.applyBy) }) : w.today : gig.applyByWords ? fill(w.says, { words: gig.applyByWords }) : w.none), el("p", "", fill(w.feeline, { words: gig.fee || w.unsaid })));
    if (gig.note) node.append(el("p", "", gig.note));
    if (url) { const open = el("a", "open-call__apply", fill(w.open, { site: siteOf(url) })); open.href = url; open.target = "_blank"; open.rel = "noopener noreferrer"; node.append(open); }
    let sure = false; const acts = el("div", "my-gig-acts"), change = button("open-calls__more", w.change, () => edit(gig)), remove = button("open-calls__more", w.remove, async pressed => {
      if (!sure) { sure = true; pressed.textContent = w.sure; return; }
      pressed.disabled = true; try { const { status, data } = await ask({ op: "delete", id: gig.id }); if (status === 404) { await load(); return; } if (status !== 200) throw new Error("delete"); gigs = data.savedGigs; told = w.gone; draw(); } catch { pressed.disabled = false; told = w.broke; status.textContent = told; }
    });
    change.setAttribute("aria-label", `${w.change}: ${gig.name}`); remove.setAttribute("aria-label", `${w.remove}: ${gig.name}`); acts.append(change, remove); node.append(acts); return node;
  }
  const status = el("p", "open-calls__status"); status.setAttribute("role", "status");
  function draw() {
    if (!box) return; const w = say(); box.hidden = !known || !gigs && !trouble; if (box.hidden) return;
    status.textContent = told; const parts = [el("h2", "open-calls__title", w.title), el("p", "open-calls__lead", w.lead), status];
    if (trouble) parts.push(el("p", "", w.failed), button("open-calls__more", w.again, () => void load()));
    else {
      if (form) parts.push(form.node); else parts.push(button("open-calls__more", w.add, () => { told = ""; edit(null); }));
      // Still open first, by its closing date; then the ones without a date; closed ones last.
      const now = today(), rank = gig => gig.applyBy ? gig.applyBy >= now ? 0 : 2 : 1, list = el("div", "open-calls__list"); list.append(...gigs.filter(gig => gig.id !== form?.gig?.id).sort((a, b) => rank(a) - rank(b) || a.applyBy.localeCompare(b.applyBy) || a.name.localeCompare(b.name)).map(card)); if (list.childElementCount) parts.push(list);
    }
    box.replaceChildren(...parts);
  }
  async function load() {
    try { const { status: code, data } = await ask(); if (code === 401) { known = false; } else if (code !== 200) throw new Error("list"); else { known = Array.isArray(data.savedGigs); gigs = known ? data.savedGigs : null; trouble = false; } } // signed out, or a server that doesn't know the list yet: it stays away
    catch { trouble = true; }
    draw();
  }
  async function open(place) {
    if (box !== place) { box = place; box.classList.add("my-gigs"); new MutationObserver(() => { const kept = form; form = null; if (kept) edit(kept.gig, kept.from); else draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] }); }
    if (!gigs) await load(); if (!gigs || form) return;
    const gig = await waiting(); if (gig && !form) edit(gig, true);
  }
  window.danzstakSavedGigs = { open };
})();
