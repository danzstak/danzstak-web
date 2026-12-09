"use strict";
// The Signal by DanzStak (spec 53, Part 4; owner 9 Dec 2026: "the Signal new outlet", "kinda a newletter agrigator").
// The front page: the latest member stories (each opens its own article page, danzstak.com/signal/<id>), a genre filter,
// the newsletters their writers made public, About and Contact. A signed-in member with a published EPK publishes a
// story here: write, preview every word, Publish (free). Their own stories are listed with Take down. Reads in the
// visitor's language (it/fr/es/de); a story stays in the language it was written in.
(() => {
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: { home: "DanzStak", allNews: "Tutte le notizie", rssCopied: "Indirizzo del feed copiato. Incollalo nella tua app di notizie (Feedly, Inoreader, NetNewsWire…) per seguire The Signal.", rssHow: "Per seguire The Signal, aggiungi questo indirizzo alla tua app di notizie: {url}", lede: "Notizie da artisti indipendenti e dalle loro scene: uscite, tour, video e contratti, direttamente dagli artisti.", write: "Pubblica la tua notizia", join: "Artisti: entrate in DanzStak per pubblicare", rss: "Feed RSS", writeTitle: "Pubblica la tua notizia", writeNote: "La tua notizia esce su The Signal con il nome del tuo progetto, la foto e il logo del tuo EPK. Gratis. Fino a 3 notizie al giorno.", kindLabel: "Di cosa si tratta?", kind_release: "Uscita", kind_tour: "Tour e concerti", kind_video: "Video", kind_signing: "Contratto", kind_news: "Altre notizie", headline: "Titolo", headlineHint: "Una riga che dice cosa è successo.", city: "Città", cityHint: "Da dove arriva la notizia. Lascia vuoto per la tua città.", body: "Notizia", bodyHint: "Inizia con chi, cosa, quando e dove.", link: "Link (facoltativo)", linkHint: "Dove ascoltare, guardare o comprare i biglietti.", language: "Lingua della notizia", preview: "Anteprima", cancel: "Annulla", previewNote: "Ecco come si leggerà la tua notizia su The Signal. Controlla ogni parola.", publish: "Pubblica su The Signal", edit: "Modifica", mineTitle: "Le tue notizie", latest: "Ultime", newsTitle: "Dalle newsletter degli artisti", aboutTitle: "Cos'è The Signal", about1: "The Signal è la testata di DanzStak, la casa di artisti indipendenti, fan, locali e negozi di dischi. Pubblica le notizie dei progetti che hanno un EPK pubblicato su DanzStak: uscite, tour, video e contratti, con le loro parole.", about2: "Ogni notizia è scritta e pubblicata dal progetto di cui parla, e lo dice. DanzStak controlla che ogni progetto abbia un EPK pubblicato; non modifica le notizie. Un progetto può togliere la sua notizia in qualsiasi momento.", about3: "Correzioni: se una notizia è sbagliata, scrivici e la passeremo al progetto, o la toglieremo se viola le nostre regole.", contactTitle: "Contatti", contact1: "Segnalazioni, correzioni e domande della stampa:", loading: "Carico le notizie…", empty: "Ancora nessuna notizia. La prima può essere la tua.", failed: "Le notizie non si caricano adesso. Riprova tra un minuto.", all: "Tutte", by: "Di {act}", read: "Leggi", takeDown: "Togli", takeDownAgain: "Tocca di nuovo per togliere", removed: "Notizia tolta da The Signal.", published: "Pubblicata. Ecco la tua notizia su The Signal.", needEpk: "Pubblica prima il tuo EPK: The Signal mostra il tuo progetto da lì.", openEpk: "Apri l'EPK", sending: "Pubblico…", count: "{n} / 3000", headlineShort: "Scrivi un titolo: una riga che dice cosa è successo.", bodyShort: "Scrivi qualche frase: chi, cosa, quando e dove.", linkBad: "Il link deve iniziare con https://.", sorry: "Non è andata. Riprova tra un momento.", none: "Non hai ancora pubblicato notizie.", newsletter: "Newsletter" },
    fr: { home: "DanzStak", allNews: "Toutes les actus", rssCopied: "Adresse du flux copiée. Collez-la dans votre lecteur d'actus (Feedly, Inoreader, NetNewsWire…) pour suivre The Signal.", rssHow: "Pour suivre The Signal, ajoutez cette adresse à votre lecteur d'actus : {url}", lede: "Des nouvelles d'artistes indépendants et de leurs scènes : sorties, tournées, vidéos et signatures, directement des artistes.", write: "Publier votre actu", join: "Artistes : rejoignez DanzStak pour publier", rss: "Flux RSS", writeTitle: "Publier votre actu", writeNote: "Votre actu paraît sur The Signal sous le nom de votre projet, avec la photo et le logo de votre EPK. Gratuit. Jusqu'à 3 actus par jour.", kindLabel: "De quoi s'agit-il ?", kind_release: "Sortie", kind_tour: "Tournée et concerts", kind_video: "Vidéo", kind_signing: "Signature", kind_news: "Autre actu", headline: "Titre", headlineHint: "Une ligne qui dit ce qui s'est passé.", city: "Ville", cityHint: "D'où vient la nouvelle. Laissez vide pour votre ville.", body: "Article", bodyHint: "Commencez par qui, quoi, quand et où.", link: "Lien (facultatif)", linkHint: "Où écouter, regarder ou acheter des billets.", language: "Langue de l'article", preview: "Aperçu", cancel: "Annuler", previewNote: "Voici comment votre actu se lira sur The Signal. Vérifiez chaque mot.", publish: "Publier sur The Signal", edit: "Modifier", mineTitle: "Vos actus", latest: "À la une", newsTitle: "Des newsletters des artistes", aboutTitle: "À propos de The Signal", about1: "The Signal est le média de DanzStak, la maison des artistes indépendants, des fans, des salles et des disquaires. Il publie les actus des projets qui ont un EPK publié sur DanzStak : sorties, tournées, vidéos et signatures, avec leurs mots.", about2: "Chaque actu est écrite et publiée par le projet dont elle parle, et le dit. DanzStak vérifie que chaque projet a un EPK publié ; il ne modifie pas les actus. Un projet peut retirer son actu à tout moment.", about3: "Corrections : si une actu est fausse, écrivez-nous et nous la transmettrons au projet, ou la retirerons si elle enfreint nos règles.", contactTitle: "Contact", contact1: "Infos, corrections et questions de presse :", loading: "Chargement des actus…", empty: "Pas encore d'actu. La première peut être la vôtre.", failed: "Les actus ne se chargent pas pour l'instant. Réessayez dans une minute.", all: "Toutes", by: "Par {act}", read: "Lire", takeDown: "Retirer", takeDownAgain: "Touchez encore pour retirer", removed: "Actu retirée de The Signal.", published: "Publiée. Voici votre actu sur The Signal.", needEpk: "Publiez d'abord votre EPK : The Signal y prend votre projet.", openEpk: "Ouvrir l'EPK", sending: "Publication…", count: "{n} / 3000", headlineShort: "Écrivez un titre : une ligne qui dit ce qui s'est passé.", bodyShort: "Écrivez quelques phrases : qui, quoi, quand et où.", linkBad: "Le lien doit commencer par https://.", sorry: "Ça n'a pas marché. Réessayez dans un instant.", none: "Vous n'avez encore publié aucune actu.", newsletter: "Newsletter" },
    es: { home: "DanzStak", allNews: "Todas las noticias", rssCopied: "Dirección del feed copiada. Pégala en tu app de noticias (Feedly, Inoreader, NetNewsWire…) para seguir The Signal.", rssHow: "Para seguir The Signal, añade esta dirección a tu app de noticias: {url}", lede: "Noticias de artistas independientes y sus escenas: lanzamientos, giras, vídeos y fichajes, directamente de los artistas.", write: "Publica tu noticia", join: "Artistas: únete a DanzStak para publicar", rss: "Feed RSS", writeTitle: "Publica tu noticia", writeNote: "Tu noticia sale en The Signal con el nombre de tu proyecto, la foto y el logo de tu EPK. Gratis. Hasta 3 noticias al día.", kindLabel: "¿De qué trata?", kind_release: "Lanzamiento", kind_tour: "Gira y conciertos", kind_video: "Vídeo", kind_signing: "Fichaje", kind_news: "Otra noticia", headline: "Titular", headlineHint: "Una línea que diga qué pasó.", city: "Ciudad", cityHint: "De dónde es la noticia. Déjalo vacío para tu ciudad.", body: "Noticia", bodyHint: "Empieza por quién, qué, cuándo y dónde.", link: "Enlace (opcional)", linkHint: "Dónde escuchar, ver o comprar entradas.", language: "Idioma de la noticia", preview: "Vista previa", cancel: "Cancelar", previewNote: "Así se leerá tu noticia en The Signal. Revisa cada palabra.", publish: "Publicar en The Signal", edit: "Editar", mineTitle: "Tus noticias", latest: "Lo último", newsTitle: "De los boletines de los artistas", aboutTitle: "Qué es The Signal", about1: "The Signal es el medio de DanzStak, la casa de artistas independientes, fans, salas y tiendas de discos. Publica las noticias de los proyectos que tienen un EPK publicado en DanzStak: lanzamientos, giras, vídeos y fichajes, con sus palabras.", about2: "Cada noticia la escribe y la publica el proyecto del que habla, y lo dice. DanzStak comprueba que cada proyecto tenga un EPK publicado; no edita las noticias. Un proyecto puede retirar su noticia cuando quiera.", about3: "Correcciones: si una noticia está mal, escríbenos y se la pasaremos al proyecto, o la retiraremos si rompe nuestras reglas.", contactTitle: "Contacto", contact1: "Avisos, correcciones y preguntas de prensa:", loading: "Cargando noticias…", empty: "Aún no hay noticias. La primera puede ser la tuya.", failed: "Las noticias no cargan ahora. Inténtalo en un minuto.", all: "Todas", by: "Por {act}", read: "Leer", takeDown: "Retirar", takeDownAgain: "Toca otra vez para retirar", removed: "Noticia retirada de The Signal.", published: "Publicada. Aquí está tu noticia en The Signal.", needEpk: "Publica primero tu EPK: The Signal muestra tu proyecto desde ahí.", openEpk: "Abrir el EPK", sending: "Publicando…", count: "{n} / 3000", headlineShort: "Escribe un titular: una línea que diga qué pasó.", bodyShort: "Escribe unas frases: quién, qué, cuándo y dónde.", linkBad: "El enlace tiene que empezar por https://.", sorry: "No ha salido. Inténtalo en un momento.", none: "Aún no has publicado noticias.", newsletter: "Boletín" },
    de: { home: "DanzStak", allNews: "Alle News", rssCopied: "Feed-Adresse kopiert. Füge sie in deine News-App ein (Feedly, Inoreader, NetNewsWire…), um The Signal zu folgen.", rssHow: "Um The Signal zu folgen, füge diese Adresse in deine News-App ein: {url}", lede: "News von unabhängigen Artists und ihren Szenen: Releases, Touren, Videos und Signings, direkt von den Acts.", write: "Deine News veröffentlichen", join: "Artists: bei DanzStak mitmachen und veröffentlichen", rss: "RSS-Feed", writeTitle: "Deine News veröffentlichen", writeNote: "Deine News erscheint auf The Signal unter dem Namen deines Acts, mit Foto und Logo aus deinem EPK. Kostenlos. Bis zu 3 News am Tag.", kindLabel: "Worum geht es?", kind_release: "Release", kind_tour: "Tour und Konzerte", kind_video: "Video", kind_signing: "Signing", kind_news: "Andere News", headline: "Überschrift", headlineHint: "Eine Zeile, die sagt, was passiert ist.", city: "Stadt", cityHint: "Woher die News kommt. Leer lassen für deine Heimatstadt.", body: "Text", bodyHint: "Beginne mit wer, was, wann und wo.", link: "Link (optional)", linkHint: "Wo man hören, schauen oder Tickets kaufen kann.", language: "Sprache des Textes", preview: "Vorschau", cancel: "Abbrechen", previewNote: "So liest sich deine News auf The Signal. Prüfe jedes Wort.", publish: "Auf The Signal veröffentlichen", edit: "Bearbeiten", mineTitle: "Deine News", latest: "Neueste", newsTitle: "Aus den Newslettern der Artists", aboutTitle: "Über The Signal", about1: "The Signal ist das Nachrichtenmedium von DanzStak, dem Zuhause für unabhängige Artists, Fans, Clubs und Plattenläden. Es veröffentlicht News von Acts mit einem veröffentlichten EPK auf DanzStak: Releases, Touren, Videos und Signings, in ihren eigenen Worten.", about2: "Jede News wird von dem Act geschrieben und veröffentlicht, um den es geht, und sagt das. DanzStak prüft, dass jeder Act ein veröffentlichtes EPK hat; es bearbeitet keine News. Ein Act kann seine News jederzeit zurückziehen.", about3: "Korrekturen: Wenn eine News falsch ist, schreib uns, wir geben es an den Act weiter oder nehmen sie herunter, wenn sie gegen unsere Regeln verstößt.", contactTitle: "Kontakt", contact1: "Hinweise, Korrekturen und Presseanfragen:", loading: "News werden geladen…", empty: "Noch keine News. Die erste kann deine sein.", failed: "Die News laden gerade nicht. Versuch es in einer Minute.", all: "Alle", by: "Von {act}", read: "Lesen", takeDown: "Herunternehmen", takeDownAgain: "Nochmal tippen zum Herunternehmen", removed: "News von The Signal genommen.", published: "Veröffentlicht. Hier ist deine News auf The Signal.", needEpk: "Veröffentliche zuerst dein EPK: The Signal zeigt deinen Act von dort.", openEpk: "EPK öffnen", sending: "Wird veröffentlicht…", count: "{n} / 3000", headlineShort: "Schreib eine Überschrift: eine Zeile, die sagt, was passiert ist.", bodyShort: "Schreib ein paar Sätze: wer, was, wann und wo.", linkBad: "Der Link muss mit https:// beginnen.", sorry: "Das hat nicht geklappt. Versuch es gleich nochmal.", none: "Du hast noch keine News veröffentlicht.", newsletter: "Newsletter" }
  };
  const EN = { allNews: "All news", latest: "Latest", rssCopied: "Feed address copied. Paste it into your news reader app (Feedly, Inoreader, NetNewsWire…) to follow The Signal.", rssHow: "To follow The Signal, add this address to your news reader app: {url}", loading: "Loading stories…", empty: "No stories yet. The first one could be yours.", failed: "The stories won't load just now. Try again in a minute.", all: "All", by: "By {act}", read: "Read", takeDown: "Take down", takeDownAgain: "Tap again to take it down", removed: "Story taken off The Signal.", published: "Published. Here's your story on The Signal.", needEpk: "Publish your EPK first: The Signal shows your act from it.", openEpk: "Open the EPK", sending: "Publishing…", count: "{n} / 3000", headlineShort: "Write a headline: one line that says what happened.", bodyShort: "Write a few sentences: who, what, when and where.", linkBad: "The link has to start with https://.", sorry: "That didn't go through. Try again in a moment.", none: "You haven't published any stories yet.", newsletter: "Newsletter", kind_release: "Release", kind_tour: "Tour and shows", kind_video: "Video", kind_signing: "Signing", kind_news: "News" };
  const LOCALES = { en: "en-GB", it: "it-IT", fr: "fr-FR", es: "es-ES", de: "de-DE" };
  let language = "en";
  try { const saved = localStorage.getItem("danzstak_language"); if (WORDS[saved]) language = saved; } catch { /* private mode */ }
  if (language === "en") for (const tag of navigator.languages || [navigator.language || ""]) { const base = String(tag).slice(0, 2).toLowerCase(); if (WORDS[base]) { language = base; break; } if (base === "en") break; }
  const words = { ...EN, ...(WORDS[language] || {}) };
  const say = (key, values = {}) => String(words[key] || key).replace(/\{(\w+)\}/g, (all, name) => name in values ? String(values[name]) : all);
  if (WORDS[language]) {
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll("[data-t]")) if (words[node.dataset.t]) node.textContent = words[node.dataset.t];
  }
  const byId = id => document.getElementById(id);
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const day = iso => { try { return new Date(iso).toLocaleDateString(LOCALES[language] || "en-GB", { day: "numeric", month: "short", year: "numeric" }); } catch { return ""; } };
  async function api(path, options = {}) {
    const response = await fetch(API + path, { credentials: "include", cache: "no-store", ...options, ...(options.body ? { headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || ""), { status: response.status, data });
    return data;
  }
  const status = byId("signalStatus");
  { const today = byId("signalToday"); if (today) try { today.textContent = new Date().toLocaleDateString(LOCALES[language] || "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); } catch { /* no date line */ } }
  // The feed is for news reader apps; opened in a browser it is raw code (owner 9 Dec: "When I hit the RSS").
  // A tap copies its address and says what to do with it; readers still find it through <link rel="alternate">.
  const rss = document.querySelector(".signal-rss");
  rss?.addEventListener("click", async event => {
    event.preventDefault();
    const url = rss.href;
    const note = byId("signalRssNote");
    try { await navigator.clipboard.writeText(url); note.textContent = say("rssCopied"); }
    catch { note.textContent = say("rssHow", { url }); }
    note.hidden = false;
  });

  // One story on the front page: the act's photo (or its logo, or its name), the kind, headline, act and date, a summary.
  function storyCard(story, lead) {
    const card = el("article", `signal-card${lead ? " signal-card--lead" : ""}`);
    const link = el("a", "signal-card__link"); link.href = story.url;
    if (story.photo) { const img = el("img", "signal-card__photo"); img.src = story.photo; img.alt = ""; img.loading = lead ? "eager" : "lazy"; img.addEventListener("error", () => img.remove()); link.append(img); }
    const text = el("div", "signal-card__text");
    text.append(el("p", "signal-kicker", [say(`kind_${story.kind}`), ...(story.genres || []).slice(0, 2)].join(" · ")));
    const headline = el(lead ? "h2" : "h3", "signal-card__headline", story.headline); headline.lang = story.language || "";
    text.append(headline);
    if (story.summary) { const summary = el("p", "signal-card__summary", story.summary); summary.lang = story.language || ""; text.append(summary); }
    const meta = el("p", "signal-card__meta");
    if (story.logo) { const logo = el("img", "signal-card__logo"); logo.src = story.logo; logo.alt = ""; logo.width = 24; logo.height = 24; logo.addEventListener("error", () => logo.remove()); meta.append(logo); }
    meta.append(el("span", "", [say("by", { act: story.act }), story.city, day(story.createdAt)].filter(Boolean).join(" · ")));
    text.append(meta);
    link.append(text); card.append(link);
    return card;
  }
  function newsCard(news) {
    const card = el("article", "signal-card signal-card--news");
    const link = el("a", "signal-card__link"); link.href = news.url;
    if (news.picture) { const img = el("img", "signal-card__photo"); img.src = news.picture; img.alt = ""; img.loading = "lazy"; img.addEventListener("error", () => img.remove()); link.append(img); }
    const text = el("div", "signal-card__text");
    text.append(el("p", "signal-kicker", say("newsletter")));
    text.append(el("h3", "signal-card__headline", news.subject));
    if (news.preheader) text.append(el("p", "signal-card__summary", news.preheader));
    text.append(el("p", "signal-card__meta", [news.act, day(news.createdAt)].filter(Boolean).join(" · ")));
    link.append(text); card.append(link);
    return card;
  }

  let all = [];
  let genre = "", kind = "";
  // The magazine front (owner 9 Dec: "like a spin", "mixed with" Rolling Stone's music news): the lead story big, the
  // next four as numbered Top stories beside it on wide screens, then the rest as a news river.
  function paint() {
    const list = byId("signalList"); list.replaceChildren();
    const shown = all.filter(story => (!kind || story.kind === kind) && (!genre || (story.genres || []).some(value => value.toLowerCase() === genre)));
    if (!shown.length) { list.append(el("p", "signal-empty", say("empty"))); return; }
    shown.forEach((story, index) => { const card = storyCard(story, index === 0); if (index > 0 && index < 5) card.classList.add("signal-card--top"); list.append(card); });
    list.classList.toggle("signal-list--front", shown.length > 1);
  }
  // Sections across the top, like a magazine's: All news, then each kind that has a story.
  function paintSections() {
    const nav = byId("signalSections"); if (!nav) return;
    const kinds = ["release", "tour", "video", "signing", "news"].filter(value => all.some(story => story.kind === value));
    nav.replaceChildren();
    const tab = (label, value) => {
      const button = el("button", "signal-tab", label); button.type = "button"; button.setAttribute("aria-pressed", String(kind === value));
      button.addEventListener("click", () => { kind = value; paintSections(); paint(); byId("signalLatest").textContent = value ? say(`kind_${value}`) : say("latest"); });
      return button;
    };
    nav.append(tab(say("allNews"), ""), ...kinds.map(value => tab(say(`kind_${value}`), value)));
  }
  function paintGenres() {
    const nav = byId("signalGenres");
    const counts = new Map();
    for (const story of all) for (const value of story.genres || []) { const key = value.toLowerCase(); counts.set(key, { name: counts.get(key)?.name || value, n: (counts.get(key)?.n || 0) + 1 }); }
    if (counts.size < 2) { nav.hidden = true; return; }
    nav.replaceChildren();
    const chip = (label, value) => {
      const button = el("button", "signal-chip", label); button.type = "button"; button.setAttribute("aria-pressed", String(genre === value));
      button.addEventListener("click", () => { genre = genre === value ? "" : value; paintGenres(); paint(); });
      return button;
    };
    nav.append(chip(say("all"), ""));
    for (const [key, entry] of [...counts].sort((a, b) => b[1].n - a[1].n).slice(0, 12)) nav.append(chip(entry.name, key));
    nav.hidden = false;
  }
  async function load() {
    status.textContent = say("loading");
    try {
      const data = await api("/signal/stories");
      all = Array.isArray(data.stories) ? data.stories : [];
      status.textContent = "";
      paintSections(); paintGenres(); paint();
      const news = Array.isArray(data.newsletters) ? data.newsletters : [];
      byId("signalNewsSection").hidden = !news.length;
      byId("signalNews").replaceChildren(...news.map(newsCard));
    } catch { status.textContent = say("failed"); }
  }

  // The writer (signed-in members with a published EPK).
  const form = byId("signalForm"), writeBox = byId("signalWrite"), errorLine = byId("signalError");
  function fail(text) { errorLine.textContent = text; errorLine.hidden = !text; }
  function draft() {
    const kind = form.querySelector("input[name=kind]:checked")?.value || "news";
    return { kind, headline: byId("signalHeadline").value.trim(), city: byId("signalCity").value.trim(), body: byId("signalBody").value.trim(), link: byId("signalLink").value.trim(), language: byId("signalLanguage").value };
  }
  function check(story) {
    if (story.headline.length < 8) return say("headlineShort");
    if (story.body.length < 40) return say("bodyShort");
    if (story.link && !/^https:\/\/\S{4,}$/i.test(story.link)) return say("linkBad");
    return "";
  }
  let act = "";
  function showPreview(story) {
    const card = byId("signalPreviewCard"); card.replaceChildren();
    card.append(el("p", "signal-kicker", say(`kind_${story.kind}`)));
    const headline = el("h2", "signal-card__headline", story.headline); headline.lang = story.language; card.append(headline);
    card.append(el("p", "signal-card__meta", [say("by", { act }), story.city].filter(Boolean).join(" · ")));
    for (const part of story.body.split(/\n{2,}/)) { const p = el("p", "signal-card__body", part); p.lang = story.language; card.append(p); }
    if (story.link) card.append(el("p", "signal-card__meta", story.link));
    form.hidden = true; byId("signalPreview").hidden = false;
    byId("signalPublish").focus();
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    const story = draft(), problem = check(story);
    fail(problem);
    if (!problem) showPreview(story);
  });
  byId("signalBody").addEventListener("input", () => { byId("signalCount").textContent = say("count", { n: byId("signalBody").value.length }); });
  byId("signalEdit").addEventListener("click", () => { byId("signalPreview").hidden = true; form.hidden = false; byId("signalHeadline").focus(); });
  byId("signalCancel").addEventListener("click", () => { writeBox.hidden = true; byId("signalWriteOpen").hidden = false; });
  byId("signalWriteOpen").addEventListener("click", () => {
    writeBox.hidden = false; byId("signalWriteOpen").hidden = true; form.hidden = false; byId("signalPreview").hidden = true;
    byId("signalHeadline").focus();
  });
  byId("signalPublish").addEventListener("click", async () => {
    const button = byId("signalPublish"); button.disabled = true; const label = button.textContent; button.textContent = say("sending");
    try {
      const { story } = await api("/signal/stories", { method: "POST", body: JSON.stringify(draft()) });
      form.reset(); byId("signalCount").textContent = say("count", { n: 0 }); byId("signalLanguage").value = WORDS[language] || language === "en" ? language : "en";
      byId("signalPreview").hidden = true; form.hidden = false; writeBox.hidden = true; byId("signalWriteOpen").hidden = false;
      status.textContent = say("published");
      if (story) location.assign(story.url);
    } catch (error) {
      byId("signalPreview").hidden = true; form.hidden = false;
      fail(error?.data?.error || say("sorry"));
    } finally { button.disabled = false; button.textContent = label; }
  });

  function mineRow(story) {
    const row = el("li", "signal-mine__row");
    const link = el("a", "signal-mine__headline", story.headline); link.href = story.url; link.lang = story.language || "";
    row.append(link, el("span", "signal-mine__date", day(story.createdAt)));
    const button = el("button", "signal-button signal-button--quiet signal-button--small", say("takeDown")); button.type = "button";
    let armed = false;
    button.addEventListener("click", async () => {
      if (!armed) { armed = true; button.textContent = say("takeDownAgain"); return; }
      button.disabled = true;
      try { await api(`/signal/stories/${encodeURIComponent(story.id)}`, { method: "DELETE" }); row.remove(); status.textContent = say("removed"); all = all.filter(entry => entry.id !== story.id); paintGenres(); paint(); }
      catch (error) { status.textContent = error?.data?.error || say("sorry"); button.disabled = false; armed = false; button.textContent = say("takeDown"); }
    });
    row.append(button);
    return row;
  }
  async function member() {
    try {
      const data = await api("/signal/mine");
      act = data.act || "";
      if (!data.hasEpk) {
        const note = byId("signalWriteNote"); note.textContent = say("needEpk") + " ";
        const open = el("a", "", say("openEpk")); open.href = "/epk.html"; note.append(open);
        byId("signalForm").hidden = true; writeBox.hidden = false; return;
      }
      byId("signalWriteOpen").hidden = false;
      byId("signalLanguage").value = WORDS[language] || language === "en" ? language : "en";
      const stories = Array.isArray(data.stories) ? data.stories : [];
      byId("signalMine").hidden = false;
      byId("signalMineList").replaceChildren(...(stories.length ? stories.map(mineRow) : [el("li", "signal-empty", say("none"))]));
    } catch (error) {
      if (error?.status === 401) byId("signalJoin").hidden = false;
    }
  }
  load();
  member();
})();
