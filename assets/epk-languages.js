"use strict";
// A press kit in the club's own language (owner, 31 Dec 2026: "can you see if it is in Italian on their side when opened", then "Build it"; docs/tasks/107-press-kit-languages.md).
// On the open page: asks for the reader's language and says "Translated from English" with "Read the original". In the builder: the act reads every translated line, changes what it
// likes and says yes. Nothing is shown to a club before that. The act's own words are never put through the page's word list (data-no-translate).
(() => {
  const CODES = ["en", "it", "fr", "es"];
  const WORDS = {
    it: { "Listen": "Ascolta", "Watch": "Guarda", "Achievements": "Traguardi", "Lineup": "Formazione", "Press materials": "Materiale stampa", "Load {provider} player": "Carica il player {provider}", "Load {label} from {provider}": "Carica {label} da {provider}", "Email {name}": "Scrivi a {name}", "booking contact": "chi segue il booking", "{act} portrait": "Ritratto di {act}", "{title} record jacket": "Copertina di {title}", "{act} press photo": "Foto stampa di {act}",
      "Read the original": "Leggi l'originale", "Your press kit in their language": "Il tuo press kit nella loro lingua", "I translate your words. You read them and say yes. Only then do clubs see them.": "Traduco le tue parole. Tu le leggi e dici di sì. Solo dopo i club le vedono.", "Clubs see it": "I club la vedono", "Waiting for your yes": "Aspetta il tuo sì", "New words to read": "Parole nuove da leggere", "Yours to publish": "Da pubblicare", "Not made yet": "Non ancora fatta", "Save your EPK first.": "Prima salva il tuo EPK.",
      "Translate it": "Traduci", "Translating… this takes about half a minute.": "Traduco… ci vuole circa mezzo minuto.", "It uses the words you saved last.": "Usa le ultime parole che hai salvato.", "Read every line. Change what you like.": "Leggi ogni riga. Cambia quello che vuoi.", "This one is missing. Write it, or let me try again.": "Questa manca. Scrivila, oppure riprovo io.", "Try the missing ones again": "Riprova quelle che mancano", "I read every line. These words are right.": "Ho letto ogni riga. Queste parole vanno bene.", "Show it to clubs": "Mostrala ai club", "Stop showing it": "Non mostrarla più", "Clubs who read {language} see these words now.": "I club che leggono in {language} ora vedono queste parole.", "Publish your EPK and clubs see these words.": "Pubblica il tuo EPK e i club vedranno queste parole.", "Clubs see your own words again.": "I club vedono di nuovo le tue parole.", "Close": "Chiudi", "That didn't work. Try again.": "Non ha funzionato. Riprova.",
      "That's enough translating for today. Try again tomorrow.": "Per oggi basta traduzioni. Riprova domani.", "The translation didn't work. It wasn't counted. Try again.": "La traduzione non ha funzionato. Non è stata contata. Riprova.", "Sigmund can't translate just now. Try again later.": "Sigmund ora non può tradurre. Riprova più tardi.", "Every box needs words. Open it again and read it.": "Ogni casella ha bisogno di parole. Riaprila e leggila." },
    fr: { "Listen": "À écouter", "Watch": "À regarder", "Achievements": "Temps forts", "Lineup": "Formation", "Press materials": "Dossier de presse", "Load {provider} player": "Charger le lecteur {provider}", "Load {label} from {provider}": "Charger {label} depuis {provider}", "Email {name}": "Écrire à {name}", "booking contact": "la personne du booking", "{act} portrait": "Portrait de {act}", "{title} record jacket": "Pochette de {title}", "{act} press photo": "Photo de presse de {act}",
      "Read the original": "Lire l'original", "Your press kit in their language": "Ton press kit dans leur langue", "I translate your words. You read them and say yes. Only then do clubs see them.": "Je traduis tes mots. Tu les lis et tu dis oui. Les clubs ne les voient qu'après.", "Clubs see it": "Les clubs la voient", "Waiting for your yes": "Attend ton oui", "New words to read": "Nouveaux mots à lire", "Yours to publish": "À publier", "Not made yet": "Pas encore faite", "Save your EPK first.": "Enregistre d'abord ton EPK.",
      "Translate it": "Traduire", "Translating… this takes about half a minute.": "Je traduis… ça prend environ une demi-minute.", "It uses the words you saved last.": "J'utilise les derniers mots que tu as enregistrés.", "Read every line. Change what you like.": "Lis chaque ligne. Change ce que tu veux.", "This one is missing. Write it, or let me try again.": "Celle-ci manque. Écris-la, ou je réessaie.", "Try the missing ones again": "Réessayer celles qui manquent", "I read every line. These words are right.": "J'ai lu chaque ligne. Ces mots sont bons.", "Show it to clubs": "Montrer aux clubs", "Stop showing it": "Ne plus la montrer", "Clubs who read {language} see these words now.": "Les clubs qui lisent en {language} voient maintenant ces mots.", "Publish your EPK and clubs see these words.": "Publie ton EPK et les clubs verront ces mots.", "Clubs see your own words again.": "Les clubs voient à nouveau tes propres mots.", "Close": "Fermer", "That didn't work. Try again.": "Ça n'a pas marché. Réessaie.",
      "That's enough translating for today. Try again tomorrow.": "Assez traduit pour aujourd'hui. Réessaie demain.", "The translation didn't work. It wasn't counted. Try again.": "La traduction n'a pas marché. Elle n'est pas comptée. Réessaie.", "Sigmund can't translate just now. Try again later.": "Sigmund ne peut pas traduire pour l'instant. Réessaie plus tard.", "Every box needs words. Open it again and read it.": "Chaque case doit être remplie. Rouvre-la et lis-la." },
    es: { "Listen": "Escucha", "Watch": "Mira", "Achievements": "Logros", "Lineup": "Formación", "Press materials": "Material de prensa", "Load {provider} player": "Cargar el reproductor de {provider}", "Load {label} from {provider}": "Cargar {label} de {provider}", "Email {name}": "Escribe a {name}", "booking contact": "quien lleva el booking", "{act} portrait": "Retrato de {act}", "{title} record jacket": "Portada de {title}", "{act} press photo": "Foto de prensa de {act}",
      "Read the original": "Leer el original", "Your press kit in their language": "Tu press kit en su idioma", "I translate your words. You read them and say yes. Only then do clubs see them.": "Traduzco tus palabras. Las lees y dices que sí. Solo entonces las ven los clubes.", "Clubs see it": "Los clubes la ven", "Waiting for your yes": "Espera tu sí", "New words to read": "Palabras nuevas por leer", "Yours to publish": "Por publicar", "Not made yet": "Sin hacer", "Save your EPK first.": "Primero guarda tu EPK.",
      "Translate it": "Traducir", "Translating… this takes about half a minute.": "Traduciendo… tarda medio minuto más o menos.", "It uses the words you saved last.": "Usa las últimas palabras que guardaste.", "Read every line. Change what you like.": "Lee cada línea. Cambia lo que quieras.", "This one is missing. Write it, or let me try again.": "Falta esta. Escríbela, o lo intento otra vez.", "Try the missing ones again": "Probar otra vez las que faltan", "I read every line. These words are right.": "He leído cada línea. Estas palabras están bien.", "Show it to clubs": "Enseñarla a los clubes", "Stop showing it": "Dejar de enseñarla", "Clubs who read {language} see these words now.": "Los clubes que leen en {language} ya ven estas palabras.", "Publish your EPK and clubs see these words.": "Publica tu EPK y los clubes verán estas palabras.", "Clubs see your own words again.": "Los clubes vuelven a ver tus propias palabras.", "Close": "Cerrar", "That didn't work. Try again.": "No ha funcionado. Inténtalo otra vez.",
      "That's enough translating for today. Try again tomorrow.": "Basta de traducir por hoy. Inténtalo mañana.", "The translation didn't work. It wasn't counted. Try again.": "La traducción no ha funcionado. No cuenta. Inténtalo otra vez.", "Sigmund can't translate just now. Try again later.": "Sigmund no puede traducir ahora. Inténtalo más tarde.", "Every box needs words. Open it again and read it.": "Cada casilla necesita palabras. Ábrela otra vez y léela." }
  };
  const FROM = { en: { en: "Translated from English", it: "Translated from Italian", fr: "Translated from French", es: "Translated from Spanish" }, it: { en: "Tradotto dall'inglese", it: "Tradotto dall'italiano", fr: "Tradotto dal francese", es: "Tradotto dallo spagnolo" }, fr: { en: "Traduit de l'anglais", it: "Traduit de l'italien", fr: "Traduit du français", es: "Traduit de l'espagnol" }, es: { en: "Traducido del inglés", it: "Traducido del italiano", fr: "Traducido del francés", es: "Traducido del español" } };
  const AI = { en: "Written with AI", it: "Scritto con l'IA", fr: "Écrit avec l'IA", es: "Escrito con IA" };
  const OWN = { en: "English", it: "Italiano", fr: "Français", es: "Español" };
  // The language the page is shown in: the one the reader picked here, else the phone's own. One we have no words in reads the act's own.
  const reader = () => { let saved = ""; try { saved = localStorage.getItem("danzstak_language") || ""; } catch { /* no storage */ } const tag = saved || navigator.languages?.[0] || navigator.language || ""; const base = String(tag).slice(0, 2).toLowerCase(); return CODES.includes(base) ? base : ""; };
  const say = (words, values = {}) => (WORDS[reader()]?.[words] || words).replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
  const el = (tag, className = "", words = "") => { const node = document.createElement(tag); if (className) node.className = className; if (words) node.textContent = words; return node; };
  const query = new URLSearchParams(location.search), original = query.get("original") === "1";
  // A section's heading in the reader's language; one the page's own word list knows stays with that list.
  function heading(node, title) { const words = say(title); if (words !== title) { node.textContent = words; node.dataset.noTranslate = ""; } return node; }
  const ask = endpoint => { const language = reader(); if (!language || original) return endpoint; const url = new URL(endpoint); url.searchParams.set("lang", language); return url.href; };
  function mark(data, preview) {
    const from = data?.words?.from, body = preview?.querySelector(".epk-body"); if (!from || !body) return;
    const line = el("p", "epk-translated"), link = el("a", "", say("Read the original")), url = new URL(location.href); url.searchParams.set("original", "1"); link.href = url.href;
    line.dataset.noTranslate = ""; line.append(el("span", "", FROM[reader()]?.[from] || FROM.en[from] || ""), " · ", link); body.prepend(line);
  }

  // ---- The builder's part.
  const api = window.DANZSTAK_API_BASE || "https://api.danzstak.com", library = () => window.danzstakEpkLibrary || { id: "main" };
  async function call(body) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 40000);
    try {
      const response = await fetch(body ? `${api}/epk/words` : `${api}/epk/words?epk=${encodeURIComponent(library().id || "main")}`, { credentials: "include", cache: "no-store", signal: stop.signal, ...(body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ epkId: library().id || "main", ...body }) } : {}) });
      const data = await response.json().catch(() => ({})); if (!response.ok) throw Object.assign(new Error(data.error || ""), { told: Boolean(data.error) }); return data;
    } finally { clearTimeout(timer); }
  }
  const failed = error => say(error?.told ? error.message : "That didn't work. Try again.");
  const stateOf = item => { const some = item.words.some(word => word.to); return !some ? "Not made yet" : item.on ? item.words.some(word => !word.ok) ? "New words to read" : item.live ? "Clubs see it" : "Yours to publish" : "Waiting for your yes"; };
  let card = null, state = null;
  function draw() {
    if (!card) return; const list = card.querySelector(".epk-tongues__list"); list.replaceChildren();
    if (!state?.languages?.length) { list.append(el("p", "hint", say("Save your EPK first."))); return; }
    for (const item of state.languages) { const button = el("button", "epk-tongues__one"); button.type = "button"; button.dataset.language = item.language; button.append(el("strong", "", OWN[item.language]), el("span", "", say(stateOf(item)))); button.addEventListener("click", () => open(item.language)); list.append(button); }
  }
  async function refresh() { if (!card) return; try { state = await call(); draw(); } catch { card.hidden = !state; } }
  function open(language) {
    document.getElementById("epkTongue")?.remove();
    const dialog = el("dialog", "epk-fb-sheet epk-page-sheet epk-tongue"), title = el("h2", "", OWN[language]), lead = el("p", "hint"), list = el("div", "epk-tongue__list"), note = el("p", "epk-fb-note"), acts = el("div", "epk-fb-actions"), agree = el("label", "epk-tongue__agree"), tick = el("input"), boxes = [];
    dialog.id = "epkTongue"; dialog.dataset.noTranslate = ""; dialog.setAttribute("translate", "no"); title.id = "epkTongueTitle"; title.tabIndex = -1; dialog.setAttribute("aria-labelledby", title.id); note.setAttribute("role", "status"); tick.type = "checkbox"; agree.append(tick, el("span", "", say("I read every line. These words are right.")));
    const button = (words, className, run) => { const node = el("button", className, say(words)); node.type = "button"; node.addEventListener("click", run); acts.append(node); return node; };
    const work = async (body, waiting, after) => { const all = [...dialog.querySelectorAll("button,input,textarea")]; all.forEach(node => { node.disabled = true; }); note.textContent = waiting; try { state = await call({ language, ...body }); draw(); fill(); note.textContent = after(state.languages.find(one => one.language === language)); } catch (error) { all.forEach(node => { node.disabled = false; }); ready(); note.textContent = failed(error); } };
    let yes = null; const ready = () => { if (yes) yes.disabled = !tick.checked || boxes.some(box => !box.input.value.trim()); };
    const typed = new Map();
    function fill() {
      const item = state.languages.find(one => one.language === language); boxes.length = 0; tick.disabled = false; list.replaceChildren(); acts.replaceChildren(); tick.checked = false; yes = null; const some = item.words.some(word => word.to), missing = item.words.some(word => !word.to);
      lead.textContent = say(some ? "Read every line. Change what you like." : "It uses the words you saved last."); agree.hidden = !some;
      button("Close", "", () => dialog.close());
      if (item.on) button("Stop showing it", "", () => work({ action: "hide" }, "", () => say("Clubs see your own words again.")));
      if (!some) { button("Translate it", "epk-fb-add", () => work({ action: "make" }, say("Translating… this takes about half a minute."), () => "")); return; }
      list.append(el("p", "epk-tongue__label", `${FROM[language][state.from]} · ${AI[language]}`));
      for (const word of item.words) {
        const row = el("label", "epk-tongue__row"), input = el("textarea"); input.value = typed.get(word.from) ?? word.to; input.lang = language; input.maxLength = 12000; input.rows = Math.min(14, Math.max(1, Math.ceil(input.value.length / 38)));
        input.addEventListener("input", () => { typed.set(word.from, input.value); tick.checked = false; ready(); }); row.append(el("span", "epk-tongue__from", word.from)); if (!word.to) row.append(el("span", "epk-tongue__gap", say("This one is missing. Write it, or let me try again."))); row.append(input); boxes.push({ from: word.from, input }); list.append(row);
      }
      if (missing) button("Try the missing ones again", "", () => work({ action: "make" }, say("Translating… this takes about half a minute."), () => ""));
      yes = button("Show it to clubs", "epk-fb-add", () => work({ action: "show", approve: tick.checked, words: boxes.map(box => ({ from: box.from, to: box.input.value.trim() })) }, "", now => { typed.clear(); return say(now?.live ? "Clubs who read {language} see these words now." : "Publish your EPK and clubs see these words.", { language: OWN[language] }); })); ready();
    }
    tick.addEventListener("change", ready); dialog.append(title, lead, list, agree, note, acts); dialog.addEventListener("close", () => dialog.remove()); document.body.append(dialog); fill(); dialog.showModal(); title.focus();
  }
  function build() {
    if (["id", "share", "outreach", "version"].some(key => query.has(key))) return; const after = document.getElementById("epkCardRow"); if (!after) return;
    card = el("section", "epk-tongues"); card.dataset.noTranslate = ""; card.setAttribute("translate", "no"); card.setAttribute("aria-labelledby", "epkTonguesTitle"); const title = el("h2", "", say("Your press kit in their language")); title.id = "epkTonguesTitle";
    card.append(title, el("p", "hint", say("I translate your words. You read them and say yes. Only then do clubs see them.")), el("div", "epk-tongues__list")); card.hidden = true; after.after(card);
  }
  // epk.js calls this when a kit is on the page and after every save.
  function saved() { if (!card) build(); if (!card) return; card.hidden = false; refresh(); }
  window.danzstakEpkLanguages = { ask, mark, say, heading, saved };
})();
