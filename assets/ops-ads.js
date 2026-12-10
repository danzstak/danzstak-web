// Admin → Ads (spec 59): the owner's tool to fill the ad spaces in The Signal and the Bazaar. Make an ad (advertiser,
// picture, headline, line, button, https link, where, section or crate, dates, on/off), switch one on or off, and
// see its shown and tapped counts by day. House ads are ads with advertiser "DanzStak". Every save asks the server,
// which checks the owner group and a fresh sign-in and writes an admin-log line with it.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "1 ad": "1 annuncio", "Ads": "Pubblicità", "Make an ad": "Crea un annuncio", "Edit the ad": "Modifica l'annuncio", "Advertiser": "Inserzionista", "Headline (40 characters)": "Titolo (40 caratteri)", "Line (120 characters)": "Riga (120 caratteri)", "Button words (20 characters)": "Testo del pulsante (20 caratteri)", "Link (https://)": "Link (https://)", "Picture (JPEG, PNG or WebP)": "Immagine (JPEG, PNG o WebP)", "Choose a picture": "Scegli un'immagine", "No picture": "Nessuna immagine", "Where it shows": "Dove appare", "Section or crate": "Sezione o cassa", "Everywhere in its place": "Ovunque nel suo spazio", "Starts": "Inizia", "Ends": "Finisce", "Switched on": "Acceso", "Save the ad": "Salva l'annuncio", "Cancel": "Annulla",
      "The Signal front page": "Prima pagina di The Signal", "The Signal articles": "Articoli di The Signal", "The Signal monthly email": "Email mensile di The Signal", "Bazaar banner": "Banner del Bazaar", "Bazaar Sponsored tile": "Riquadro sponsorizzato del Bazaar",
      "{n} ads": "{n} annunci", "No ads yet. House ads fill every space.": "Ancora nessun annuncio. Gli annunci di DanzStak riempiono ogni spazio.", "Live": "Attivo", "Off": "Spento", "Starts {date}": "Inizia il {date}", "Ended": "Finito", "Edit": "Modifica", "Switch off": "Spegni", "Switch on": "Accendi", "{shown} shown · {tapped} tapped, last 14 days": "{shown} viste · {tapped} tocchi, ultimi 14 giorni", "By day": "Per giorno", "{shown} shown · {tapped} tapped": "{shown} viste · {tapped} tocchi", "Saving…": "Salvo…", "Saved.": "Salvato.", "Uploading the picture…": "Carico l'immagine…", "The picture didn't upload. Try again.": "L'immagine non si è caricata. Riprova.", "Pictures can be JPEG, PNG or WebP.": "Le immagini possono essere JPEG, PNG o WebP.", "That picture is over 10 MB. Pick a smaller one.": "Quell'immagine supera i 10 MB. Scegline una più piccola.", "Couldn't load. Try again.": "Impossibile caricare. Riprova.", "That didn't save. Try again.": "Non è stato salvato. Riprova.", "House ad": "Annuncio DanzStak",
      "Made an ad": "Ha creato un annuncio", "Changed an ad": "Ha modificato un annuncio", "Switched an ad on": "Ha acceso un annuncio", "Switched an ad off": "Ha spento un annuncio" },
    fr: { "1 ad": "1 pub", "Ads": "Pubs", "Make an ad": "Créer une pub", "Edit the ad": "Modifier la pub", "Advertiser": "Annonceur", "Headline (40 characters)": "Titre (40 caractères)", "Line (120 characters)": "Phrase (120 caractères)", "Button words (20 characters)": "Texte du bouton (20 caractères)", "Link (https://)": "Lien (https://)", "Picture (JPEG, PNG or WebP)": "Image (JPEG, PNG ou WebP)", "Choose a picture": "Choisir une image", "No picture": "Pas d'image", "Where it shows": "Où elle apparaît", "Section or crate": "Rubrique ou bac", "Everywhere in its place": "Partout dans son espace", "Starts": "Début", "Ends": "Fin", "Switched on": "Activée", "Save the ad": "Enregistrer la pub", "Cancel": "Annuler",
      "The Signal front page": "Une de The Signal", "The Signal articles": "Articles de The Signal", "The Signal monthly email": "E-mail mensuel de The Signal", "Bazaar banner": "Bannière du Bazaar", "Bazaar Sponsored tile": "Vignette sponsorisée du Bazaar",
      "{n} ads": "{n} pubs", "No ads yet. House ads fill every space.": "Pas encore de pub. Les pubs DanzStak remplissent chaque espace.", "Live": "En ligne", "Off": "Désactivée", "Starts {date}": "Commence le {date}", "Ended": "Terminée", "Edit": "Modifier", "Switch off": "Désactiver", "Switch on": "Activer", "{shown} shown · {tapped} tapped, last 14 days": "{shown} vues · {tapped} clics, 14 derniers jours", "By day": "Par jour", "{shown} shown · {tapped} tapped": "{shown} vues · {tapped} clics", "Saving…": "Enregistrement…", "Saved.": "Enregistré.", "Uploading the picture…": "Envoi de l'image…", "The picture didn't upload. Try again.": "L'image ne s'est pas envoyée. Réessaie.", "Pictures can be JPEG, PNG or WebP.": "Les images peuvent être en JPEG, PNG ou WebP.", "That picture is over 10 MB. Pick a smaller one.": "Cette image dépasse 10 Mo. Choisis-en une plus petite.", "Couldn't load. Try again.": "Chargement impossible. Réessaie.", "That didn't save. Try again.": "Ce n'est pas enregistré. Réessaie.", "House ad": "Pub DanzStak",
      "Made an ad": "A créé une pub", "Changed an ad": "A modifié une pub", "Switched an ad on": "A activé une pub", "Switched an ad off": "A désactivé une pub" },
    es: { "1 ad": "1 anuncio", "Ads": "Anuncios", "Make an ad": "Crear un anuncio", "Edit the ad": "Editar el anuncio", "Advertiser": "Anunciante", "Headline (40 characters)": "Titular (40 caracteres)", "Line (120 characters)": "Frase (120 caracteres)", "Button words (20 characters)": "Texto del botón (20 caracteres)", "Link (https://)": "Enlace (https://)", "Picture (JPEG, PNG or WebP)": "Imagen (JPEG, PNG o WebP)", "Choose a picture": "Elegir una imagen", "No picture": "Sin imagen", "Where it shows": "Dónde aparece", "Section or crate": "Sección o caja", "Everywhere in its place": "En todo su espacio", "Starts": "Empieza", "Ends": "Termina", "Switched on": "Encendido", "Save the ad": "Guardar el anuncio", "Cancel": "Cancelar",
      "The Signal front page": "Portada de The Signal", "The Signal articles": "Artículos de The Signal", "The Signal monthly email": "Email mensual de The Signal", "Bazaar banner": "Banner del Bazaar", "Bazaar Sponsored tile": "Recuadro patrocinado del Bazaar",
      "{n} ads": "{n} anuncios", "No ads yet. House ads fill every space.": "Aún no hay anuncios. Los anuncios de DanzStak llenan cada espacio.", "Live": "Activo", "Off": "Apagado", "Starts {date}": "Empieza el {date}", "Ended": "Terminado", "Edit": "Editar", "Switch off": "Apagar", "Switch on": "Encender", "{shown} shown · {tapped} tapped, last 14 days": "{shown} vistas · {tapped} toques, últimos 14 días", "By day": "Por día", "{shown} shown · {tapped} tapped": "{shown} vistas · {tapped} toques", "Saving…": "Guardando…", "Saved.": "Guardado.", "Uploading the picture…": "Subiendo la imagen…", "The picture didn't upload. Try again.": "La imagen no se subió. Inténtalo de nuevo.", "Pictures can be JPEG, PNG or WebP.": "Las imágenes pueden ser JPEG, PNG o WebP.", "That picture is over 10 MB. Pick a smaller one.": "Esa imagen pasa de 10 MB. Elige una más pequeña.", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "That didn't save. Try again.": "No se guardó. Inténtalo de nuevo.", "House ad": "Anuncio de DanzStak",
      "Made an ad": "Creó un anuncio", "Changed an ad": "Cambió un anuncio", "Switched an ad on": "Encendió un anuncio", "Switched an ad off": "Apagó un anuncio" }
  };
  const PLACES = [["signal-front", "The Signal front page"], ["signal-article", "The Signal articles"], ["signal-email", "The Signal monthly email"], ["bazaar-banner", "Bazaar banner"], ["bazaar-tile", "Bazaar Sponsored tile"]];
  const CRATES = [["vinyl", "Vinyl"], ["tape", "Tapes"], ["cd", "CDs"], ["tee", "Tees"], ["poster", "Posters"], ["patch", "Patches"], ["gear", "Gear"]];
  const SECTIONS = [["release", "Release"], ["tour", "Tour and shows"], ["video", "Video"], ["signing", "Signing"], ["news", "News"]];
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const api = (path, options = {}) => fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...options });
  const requestId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
  const day = iso => iso ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)) : "";
  const today = () => new Date().toISOString().slice(0, 10);
  const inDays = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  let ads = null, editing = null, imageKey = "", askReauth = status => { status.textContent = t("That didn't save. Try again."); }, built = false, busy = false;

  function build() {
    if (built) return; built = true;
    const words = { opsAdFormTitle: "Make an ad", opsAdAdvertiserLabel: "Advertiser", opsAdHeadlineLabel: "Headline (40 characters)", opsAdLineLabel: "Line (120 characters)", opsAdButtonLabel: "Button words (20 characters)", opsAdLinkLabel: "Link (https://)", opsAdPictureLabel: "Picture (JPEG, PNG or WebP)", opsAdPick: "Choose a picture", opsAdNoPicture: "No picture", opsAdPlacesLegend: "Where it shows", opsAdSectionLabel: "Section or crate", opsAdStartLabel: "Starts", opsAdEndLabel: "Ends", opsAdOnLabel: "Switched on", opsAdSave: "Save the ad", opsAdCancel: "Cancel" };
    for (const [id, text] of Object.entries(words)) byId(id).textContent = t(text);
    byId("opsAdPlaces").replaceChildren(...PLACES.map(([key, label]) => {
      const row = el("label", "ops-product"), box = el("input"), text = el("span", "ops-product__text");
      box.type = "checkbox"; box.value = key; box.name = "opsAdPlace";
      text.append(el("span", "ops-product__name", t(label)));
      row.append(box, text);
      return row;
    }));
    const select = byId("opsAdSection");
    const option = (value, label) => { const node = el("option", "", label); node.value = value; return node; };
    const crates = el("optgroup"); crates.label = "Bazaar";
    crates.append(...CRATES.map(([key, label]) => option(key, label)));
    const sections = el("optgroup"); sections.label = "The Signal";
    sections.append(...SECTIONS.map(([key, label]) => option(key, label)));
    select.replaceChildren(option("", t("Everywhere in its place")), crates, sections);
    byId("opsAdPick").addEventListener("click", () => byId("opsAdFile").click());
    byId("opsAdFile").addEventListener("change", upload);
    byId("opsAdNoPicture").addEventListener("click", () => setPicture("", ""));
    byId("opsAdForm").addEventListener("submit", save);
    byId("opsAdCancel").addEventListener("click", () => fillForm(null));
    fillForm(null);
  }

  function setPicture(key, url) {
    imageKey = key;
    const preview = byId("opsAdPreview");
    preview.hidden = !url; if (url) preview.src = url; else preview.removeAttribute("src");
    byId("opsAdNoPicture").hidden = !key;
  }

  function fillForm(ad) {
    editing = ad;
    byId("opsAdFormTitle").textContent = t(ad ? "Edit the ad" : "Make an ad");
    byId("opsAdAdvertiser").value = ad?.advertiser || "";
    byId("opsAdHeadline").value = ad?.headline || "";
    byId("opsAdLine").value = ad?.line || "";
    byId("opsAdButton").value = ad?.button || "";
    byId("opsAdLink").value = ad?.link || "";
    byId("opsAdSection").value = ad?.section || "";
    byId("opsAdStart").value = ad?.startDay || today();
    byId("opsAdEnd").value = ad?.endDay || inDays(30);
    byId("opsAdOn").checked = ad ? ad.on : true;
    for (const box of document.querySelectorAll('input[name="opsAdPlace"]')) box.checked = Boolean(ad?.places?.includes(box.value));
    setPicture(ad?.imageKey || "", ad?.imageUrl || "");
    byId("opsAdCancel").hidden = !ad;
    byId("opsAdStatus").textContent = "";
  }

  async function upload() {
    const file = byId("opsAdFile").files?.[0], status = byId("opsAdStatus");
    byId("opsAdFile").value = "";
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { status.textContent = t("Pictures can be JPEG, PNG or WebP."); return; }
    if (file.size > 10 * 1024 * 1024) { status.textContent = t("That picture is over 10 MB. Pick a smaller one."); return; }
    status.textContent = t("Uploading the picture…");
    try {
      // The owner's own media (the same upload as an EPK or newsletter picture); the server checks the key is theirs.
      const ticketResponse = await api("/stories", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contentType: file.type, purpose: "epk" }) });
      const ticket = await ticketResponse.json().catch(() => ({}));
      if (!ticketResponse.ok || !ticket.uploadUrl || !ticket.mediaKey) throw new Error("ticket");
      const put = await fetch(ticket.uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file });
      if (!put.ok) throw new Error("put");
      setPicture(ticket.mediaKey, URL.createObjectURL(file));
      status.textContent = "";
    } catch { status.textContent = t("The picture didn't upload. Try again."); }
  }

  async function post(body, status) {
    const response = await api("/ops/ads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, requestId: requestId() }) });
    const data = await response.json().catch(() => ({}));
    if (data.reauthenticationRequired) { askReauth(status); return null; }
    if (!response.ok) { status.textContent = data.error || t("That didn't save. Try again."); return null; }
    return data;
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const status = byId("opsAdStatus");
    const ad = {
      advertiser: byId("opsAdAdvertiser").value, headline: byId("opsAdHeadline").value, line: byId("opsAdLine").value, button: byId("opsAdButton").value,
      link: byId("opsAdLink").value.trim(), section: byId("opsAdSection").value, startDay: byId("opsAdStart").value, endDay: byId("opsAdEnd").value, on: byId("opsAdOn").checked,
      places: [...document.querySelectorAll('input[name="opsAdPlace"]:checked')].map(box => box.value), imageKey
    };
    busy = true; byId("opsAdSave").disabled = true; status.textContent = t("Saving…");
    try {
      const data = await post({ action: "save", ...(editing ? { id: editing.id } : {}), ad }, status);
      if (!data) return;
      fillForm(null);
      status.textContent = t("Saved.");
      await load();
    } catch { status.textContent = t("That didn't save. Try again."); }
    finally { busy = false; byId("opsAdSave").disabled = false; }
  }

  function stateOf(ad) {
    if (!ad.on) return ["Off", "is-closed"];
    const now = today();
    if (ad.startDay > now) return [t("Starts {date}", { date: day(ad.startDay) }), ""];
    if (ad.endDay < now) return ["Ended", ""];
    return ["Live", "is-joined"];
  }

  function row(ad) {
    const item = el("li", "ops-outlet ops-ad");
    const text = el("div", "ops-outlet__text");
    if (ad.imageUrl) { const pic = el("img", "ops-ad__thumb"); pic.src = ad.imageUrl; pic.alt = ""; text.append(pic); }
    text.append(el("strong", "ops-outlet__name", `${ad.advertiser}: ${ad.headline}`));
    const [state, stateClass] = stateOf(ad);
    text.append(el("span", `ops-outlet__status ${stateClass}`.trim(), t(state)));
    if (ad.advertiser === "DanzStak") text.append(el("span", "ops-outlet__status", t("House ad")));
    const where = ad.places.map(place => t(PLACES.find(([key]) => key === place)?.[1] || place)).join(", ");
    const section = ad.section ? ` · ${(CRATES.find(([key]) => key === ad.section) || SECTIONS.find(([key]) => key === ad.section) || [, ad.section])[1]}` : "";
    text.append(el("span", "ops-outlet__meta", `${where}${section} · ${day(ad.startDay)} – ${day(ad.endDay)}`));
    text.append(el("span", "ops-outlet__meta", t("{shown} shown · {tapped} tapped, last 14 days", { shown: ad.shown || 0, tapped: ad.tapped || 0 })));
    if (ad.days?.length) {
      const more = el("details", "ops-ad__days"), summary = el("summary", "", t("By day")), list = el("ul", "ops-ad__daylist");
      list.append(...ad.days.slice().reverse().map(entry => el("li", "", `${day(entry.day)}: ${t("{shown} shown · {tapped} tapped", { shown: entry.shown, tapped: entry.tapped })}`)));
      more.append(summary, list);
      text.append(more);
    }
    const actions = el("div", "ops-wait__actions");
    const edit = el("button", "ds-btn ds-btn--quiet", t("Edit"));
    edit.type = "button"; edit.addEventListener("click", () => { fillForm(ad); byId("opsAdForm").scrollIntoView({ block: "start" }); });
    const toggle = el("button", ad.on ? "ds-btn ds-btn--quiet" : "ds-btn ds-btn--go", t(ad.on ? "Switch off" : "Switch on"));
    toggle.type = "button";
    const status = el("p", "ops-wait__status");
    status.setAttribute("aria-live", "polite");
    toggle.addEventListener("click", async () => {
      toggle.disabled = true;
      try { if (await post({ action: "switch", id: ad.id, on: !ad.on }, status)) await load(); }
      catch { status.textContent = t("That didn't save. Try again."); }
      finally { toggle.disabled = false; }
    });
    actions.append(edit, toggle);
    item.append(text, actions, status);
    return item;
  }

  async function load() {
    const count = byId("opsAdCount");
    try {
      const response = await api("/ops/ads");
      if (!response.ok) throw new Error("ads");
      ads = (await response.json()).ads || [];
      count.textContent = ads.length ? t(ads.length === 1 ? "1 ad" : "{n} ads", { n: ads.length }) : t("No ads yet. House ads fill every space.");
      byId("opsAdList").replaceChildren(...ads.map(row));
    } catch { count.textContent = t("Couldn't load. Try again."); }
  }

  const LOG = { ad_make: "Made an ad", ad_edit: "Changed an ad", ad_on: "Switched an ad on", ad_off: "Switched an ad off" };
  window.danzstakOpsAds = {
    t,
    logWords: action => LOG[action] ? t(LOG[action]) : "",
    open(reauth) { if (typeof reauth === "function") askReauth = reauth; build(); load(); }
  };
})();
