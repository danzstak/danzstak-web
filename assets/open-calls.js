"use strict";
// The Stage's Open calls tab (owner 24 Dec 2026: "in sigmud nightly search he also needs to find the open calls for bands and add
// them to a aopen calls tab for users to fnd gigs"). Festivals, support slots, open mics and contests looking for acts, found by
// Sigmund's night runs on the organisers' own pages (sigmund-gigs.mjs). Each shows its closing date, where it was checked, and in
// red when an act has to pay. Apply opens the organiser's own page: DanzStak sends nothing. ?tab=calls opens it.
// Music HQ shows the first three (owner, same day: "open calls should go in the hq"), with See all to the full tab.
(() => {
  if (window.danzstakOpenCalls) return;
  const main = document.getElementById("bookingMain");
  const API = "https://api.danzstak.com", STEP = 20, DAY = 86400000;
  const EN = { gig: { posted: "Posted by a member. DanzStak hasn't checked who is behind it.", send: "Send your pitch", sending: "Sending…", sent: "Sent. They read it on DanzStak and look you up from there.", already: "You already pitched for this gig.", report: "Report", why: "What's wrong with it?", scam: "Scam or spam", rude: "Harassment", others: "Something else", thanks: "Thank you. We'll look at it.", post: "Post a gig", note: "They get your words and a link to your profile." }, label: "The Stage", clubs: "Find clubs", tab: "Open calls", title: "Open calls for bands and DJs", lead: "Festivals, venues and open mics looking for acts. Sigmund checks the organisers' own pages every night.", search: "Town, country or style", all: "All", free: "Free to apply",
    kinds: { festival: "Festival", support: "Support slot", residency: "Residency", showcase: "Showcase", open_mic: "Open mic", band_night: "Band night", contest: "Contest", coaching: "Coaching", other: "Gig" }, who: "Who can apply: {words}", whoCheck: "Check on the organiser's page who can apply.",
    reading: "Getting the open calls…", home: "In your town", rest: "Everywhere", by: "Apply by {date}", today: "Closes today", one: "1 day left", left: "{n} days left", noDate: "No closing date given", when: "When: {words}", pay: "You have to pay", nopay: "Free to apply", unsaid: "The page doesn't mention a fee. Ask before you agree.", pays: "Pay: {words}",
    checked: "Checked {date} on {site}", apply: "Apply", open: "Opens {site}", more: "Show more", none: "Nothing open matches that. Try another town or style.", empty: "No open calls yet. Sigmund looks every night, so check back tomorrow.", failed: "Open calls didn't load.", again: "Try again", signin: "Sign in to see the open calls.", count: "{n} open calls", countOne: "1 open call", see: "See all open calls", pitch: "Pitch for free", yours: "Your pitch. Change anything you like.", copy: "Copy and open {site}", copied: "Copied. Paste it into their form or message.", hand: "Select the words and copy them, then open the page.", noEpk: "Publish your EPK and its link goes in here.", writing: "Writing your pitch…",
    asks: "Apply with Sigmund", ready: "Sigmund is getting your details…", has: "Sigmund has {act}'s details. Open the form, then tap Sigmund there. You check it and press Submit.", form: "Open the form on {site}", closed: "This call has closed.", gone: "This call isn't on the list any more, so it may have closed. Look at the organiser's page first.", look: "Look at {site}", none: "Save your EPK first. Sigmund fills the form from it.", build: "Open my EPK", broke: "That didn't work. Try again." };
  const WORDS = {
    it: { gig: { posted: "Pubblicato da un membro. DanzStak non ha verificato chi c'è dietro.", send: "Manda la proposta", sending: "Invio…", sent: "Inviata. La leggono su DanzStak e da lì trovano il tuo profilo.", already: "Ti sei già proposto per questo concerto.", report: "Segnala", why: "Cosa non va?", scam: "Truffa o spam", rude: "Molestie", others: "Altro", thanks: "Grazie. Lo controlliamo.", post: "Pubblica un concerto", note: "Ricevono le tue parole e un link al tuo profilo." }, label: "Il Palco", clubs: "Trova locali", tab: "Bandi aperti", title: "Bandi aperti per band e DJ", lead: "Festival, locali e open mic che cercano artisti. Sigmund controlla ogni notte le pagine degli organizzatori.", search: "Città, paese o genere", all: "Tutti", free: "Iscrizione gratis",
      kinds: { festival: "Festival", support: "Apertura", residency: "Residenza", showcase: "Showcase", open_mic: "Open mic", band_night: "Serata band", contest: "Concorso", coaching: "Percorso formativo", other: "Concerto" }, who: "Chi può iscriversi: {words}", whoCheck: "Controlla sulla pagina dell'organizzatore chi può iscriversi.",
      reading: "Cerco i bandi aperti…", home: "Nella tua città", rest: "Ovunque", by: "Iscriviti entro il {date}", today: "Chiude oggi", one: "Resta 1 giorno", left: "Restano {n} giorni", noDate: "Nessuna scadenza indicata", when: "Quando: {words}", pay: "Bisogna pagare", nopay: "Iscrizione gratis", unsaid: "La pagina non parla di costi. Chiedi prima di accettare.", pays: "Compenso: {words}",
      checked: "Controllato il {date} su {site}", apply: "Iscriviti", open: "Apre {site}", more: "Mostra altri", none: "Nessun bando corrisponde. Prova un'altra città o un altro genere.", empty: "Ancora nessun bando aperto. Sigmund cerca ogni notte, torna domani.", failed: "I bandi non si sono caricati.", again: "Riprova", signin: "Accedi per vedere i bandi aperti.", count: "{n} bandi aperti", countOne: "1 bando aperto", see: "Vedi tutti i bandi", pitch: "Proponiti gratis", yours: "La tua proposta. Cambia quello che vuoi.", copy: "Copia e apri {site}", copied: "Copiato. Incollalo nel loro modulo o messaggio.", hand: "Seleziona il testo e copialo, poi apri la pagina.", noEpk: "Pubblica il tuo EPK e qui entra il suo link.", writing: "Scrivo la tua proposta…",
      asks: "Iscriviti con Sigmund", ready: "Sigmund prende i tuoi dati…", has: "Sigmund ha i dati di {act}. Apri il modulo, poi tocca Sigmund lì. Controlli tu e premi Invia.", form: "Apri il modulo su {site}", closed: "Questo bando è chiuso.", gone: "Questo bando non è più nella lista, quindi potrebbe essere chiuso. Guarda prima la pagina dell'organizzatore.", look: "Guarda {site}", none: "Salva prima il tuo EPK. Sigmund compila il modulo da lì.", build: "Apri il mio EPK", broke: "Non ha funzionato. Riprova." },
    fr: { gig: { posted: "Publié par un membre. DanzStak n'a pas vérifié qui est derrière.", send: "Envoyer ta proposition", sending: "Envoi…", sent: "Envoyé. Ils la lisent sur DanzStak et trouvent ton profil.", already: "Tu t'es déjà proposé pour cette date.", report: "Signaler", why: "Qu'est-ce qui ne va pas ?", scam: "Arnaque ou spam", rude: "Harcèlement", others: "Autre chose", thanks: "Merci. Nous allons regarder.", post: "Publier une date", note: "Ils reçoivent tes mots et un lien vers ton profil." }, label: "La Scène", clubs: "Trouver des clubs", tab: "Appels ouverts", title: "Appels ouverts aux groupes et DJ", lead: "Des festivals, des salles et des scènes ouvertes cherchent des artistes. Sigmund vérifie chaque nuit les pages des organisateurs.", search: "Ville, pays ou style", all: "Tous", free: "Candidature gratuite",
      kinds: { festival: "Festival", support: "Première partie", residency: "Résidence", showcase: "Showcase", open_mic: "Scène ouverte", band_night: "Soirée groupes", contest: "Concours", coaching: "Accompagnement", other: "Concert" }, who: "Qui peut postuler : {words}", whoCheck: "Vérifie sur la page de l'organisateur qui peut postuler.",
      reading: "Je cherche les appels ouverts…", home: "Dans ta ville", rest: "Partout", by: "Candidature avant le {date}", today: "Se termine aujourd'hui", one: "Il reste 1 jour", left: "Il reste {n} jours", noDate: "Pas de date limite indiquée", when: "Quand : {words}", pay: "Il faut payer", nopay: "Candidature gratuite", unsaid: "La page ne parle pas de frais. Demande avant d'accepter.", pays: "Cachet : {words}",
      checked: "Vérifié le {date} sur {site}", apply: "Postuler", open: "Ouvre {site}", more: "En voir plus", none: "Aucun appel ne correspond. Essaie une autre ville ou un autre style.", empty: "Pas encore d'appel ouvert. Sigmund cherche chaque nuit, reviens demain.", failed: "Les appels ouverts ne se sont pas chargés.", again: "Réessayer", signin: "Connecte-toi pour voir les appels ouverts.", count: "{n} appels ouverts", countOne: "1 appel ouvert", see: "Voir tous les appels", pitch: "Se proposer gratuitement", yours: "Ta proposition. Change ce que tu veux.", copy: "Copier et ouvrir {site}", copied: "Copié. Colle-le dans leur formulaire ou message.", hand: "Sélectionne le texte et copie-le, puis ouvre la page.", noEpk: "Publie ton EPK et son lien s'ajoute ici.", writing: "J'écris ta proposition…",
      asks: "Postuler avec Sigmund", ready: "Sigmund prend tes infos…", has: "Sigmund a les infos de {act}. Ouvre le formulaire, puis touche Sigmund. Tu vérifies et tu envoies.", form: "Ouvrir le formulaire sur {site}", closed: "Cet appel est clos.", gone: "Cet appel n'est plus dans la liste, il est peut-être clos. Regarde d'abord la page de l'organisateur.", look: "Regarder {site}", none: "Enregistre d'abord ton EPK. Sigmund remplit le formulaire à partir de lui.", build: "Ouvrir mon EPK", broke: "Ça n'a pas marché. Réessaie." },
    es: { gig: { posted: "Publicado por un miembro. DanzStak no ha comprobado quién está detrás.", send: "Enviar tu propuesta", sending: "Enviando…", sent: "Enviada. La leen en DanzStak y ven tu perfil.", already: "Ya te propusiste para este concierto.", report: "Denunciar", why: "¿Qué está mal?", scam: "Estafa o spam", rude: "Acoso", others: "Otra cosa", thanks: "Gracias. Lo revisaremos.", post: "Publicar un concierto", note: "Reciben tus palabras y un enlace a tu perfil." }, label: "El Escenario", clubs: "Buscar salas", tab: "Convocatorias", title: "Convocatorias para bandas y DJ", lead: "Festivales, salas y micros abiertos que buscan artistas. Sigmund revisa cada noche las páginas de los organizadores.", search: "Ciudad, país o estilo", all: "Todas", free: "Inscripción gratis",
      kinds: { festival: "Festival", support: "Telonero", residency: "Residencia", showcase: "Showcase", open_mic: "Micro abierto", band_night: "Noche de bandas", contest: "Concurso", coaching: "Formación", other: "Concierto" }, who: "Quién puede inscribirse: {words}", whoCheck: "Mira en la página del organizador quién puede inscribirse.",
      reading: "Buscando las convocatorias…", home: "En tu ciudad", rest: "En todas partes", by: "Inscríbete antes del {date}", today: "Se cierra hoy", one: "Queda 1 día", left: "Quedan {n} días", noDate: "Sin fecha límite indicada", when: "Cuándo: {words}", pay: "Hay que pagar", nopay: "Inscripción gratis", unsaid: "La página no habla de costes. Pregunta antes de aceptar.", pays: "Pago: {words}",
      checked: "Revisado el {date} en {site}", apply: "Inscribirme", open: "Abre {site}", more: "Ver más", none: "Ninguna convocatoria coincide. Prueba otra ciudad u otro estilo.", empty: "Aún no hay convocatorias. Sigmund busca cada noche, vuelve mañana.", failed: "Las convocatorias no se han cargado.", again: "Probar otra vez", signin: "Inicia sesión para ver las convocatorias.", count: "{n} convocatorias", countOne: "1 convocatoria", see: "Ver todas las convocatorias", pitch: "Proponerme gratis", yours: "Tu propuesta. Cambia lo que quieras.", copy: "Copiar y abrir {site}", copied: "Copiado. Pégalo en su formulario o mensaje.", hand: "Selecciona el texto y cópialo, luego abre la página.", noEpk: "Publica tu EPK y su enlace aparecerá aquí.", writing: "Escribiendo tu propuesta…",
      asks: "Inscribirme con Sigmund", ready: "Sigmund prepara tus datos…", has: "Sigmund tiene los datos de {act}. Abre el formulario y toca Sigmund allí. Tú lo revisas y lo envías.", form: "Abrir el formulario en {site}", closed: "Esta convocatoria ya cerró.", gone: "Esta convocatoria ya no está en la lista, así que puede haber cerrado. Mira antes la página del organizador.", look: "Mirar {site}", none: "Guarda primero tu EPK. Sigmund rellena el formulario con él.", build: "Abrir mi EPK", broke: "No ha funcionado. Inténtalo de nuevo." }
  };
  const lang = () => { const base = String(document.documentElement.lang || "").slice(0, 2).toLowerCase(); return WORDS[base] ? base : "en"; }, say = () => WORDS[lang()] || EN;
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const plain = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const day = (value, year = true) => new Date(value).toLocaleDateString(document.documentElement.lang || "en", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });
  const safe = value => { try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; } catch { return ""; } };
  const siteOf = value => { try { return new URL(value).hostname.replace(/^www\./, ""); } catch { return ""; } };

  const town = value => plain(value).split(",")[0].trim();
  // A pitch costs nothing here (owner 24 Dec 2026: "and free for member to pitch"): the act's own details and EPK link in a few plain
  // lines, theirs to change, copied for the organiser's form. No booking email is used and DanzStak sends nothing. It is written in
  // the organiser's language where the page's country tells it, else in English.
  const TEXTS = {
    en: a => [`Hi ${a.to},`, `We're ${a.act}${a.genre ? `, ${a.genre}` : ""}${a.home ? ` from ${a.home}` : ""}. We'd like to play ${a.title}.`, a.epk && `Our music, video and press kit: ${a.epk}`, "Thanks for listening,", a.act],
    it: a => [`Ciao ${a.to},`, `siamo ${a.act}${a.genre ? `, ${a.genre}` : ""}${a.home ? `, da ${a.home}` : ""}. Vorremmo suonare a ${a.title}.`, a.epk && `La nostra musica, i video e il press kit: ${a.epk}`, "Grazie per l'ascolto,", a.act],
    fr: a => [`Bonjour ${a.to},`, `Nous sommes ${a.act}${a.genre ? `, ${a.genre}` : ""}${a.home ? `, de ${a.home}` : ""}. Nous aimerions jouer à ${a.title}.`, a.epk && `Notre musique, nos vidéos et notre dossier de presse : ${a.epk}`, "Merci de votre écoute,", a.act],
    es: a => [`Hola, ${a.to}:`, `Somos ${a.act}${a.genre ? `, ${a.genre}` : ""}${a.home ? `, de ${a.home}` : ""}. Nos gustaría tocar en ${a.title}.`, a.epk && `Nuestra música, vídeos y dossier de prensa: ${a.epk}`, "Gracias por escucharnos,", a.act]
  };
  const SPOKEN = { italy: "it", italia: "it", france: "fr", spain: "es", espana: "es", mexico: "es", argentina: "es", colombia: "es", chile: "es" };
  let mine = null;
  const epkLink = epk => { const id = String(epk.publicId || ""); return epk.published === true ? safe(epk.shareUrl) || (/^[a-z0-9-]{3,64}$/.test(id) ? `https://danzstak.com/epk.html?id=${id}` : "") : ""; };
  const read = async path => { const response = await fetch(API + path, { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(12000) }); if (!response.ok) throw new Error("Unavailable"); return response.json(); };
  async function myAct() {
    const [epk, book] = await Promise.all([read("/epk").catch(() => ({})), read("/booking-pipeline").catch(() => ({}))]), kit = epk.kit || {}, artist = book.artist || {};
    return { act: String(artist.name || kit.artistName || "").trim(), genre: String(artist.genre || (Array.isArray(kit.genres) ? kit.genres.slice(0, 2).join(" / ") : "")).trim(), home: String(artist.hometown || kit.hometown || "").trim(), epk: epkLink(epk) };
  }
  // A gig a member posted (posted-gigs.mjs, docs/tasks/75): the pitch goes to them on DanzStak, and anyone can report it.
  const toSigmund = gig => fetch(`${API}/sigmund/chat`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ gig, language: lang() }) }).then(async response => ({ status: response.status, data: await response.json().catch(() => ({})) }), () => ({ status: 0, data: {} }));
  function sendBox(call) {
    const box = el("div", "open-call__pitch"), open = el("button", "open-call__apply", say().pitch), told = el("p", "open-call__told"); open.type = "button"; told.setAttribute("role", "status"); box.append(open, told);
    open.addEventListener("click", async () => {
      const w = say(); open.disabled = true; open.textContent = w.writing; const act = await (mine ||= myAct()); if (!act.act || !act.epk) mine = null; const label = el("label", "", w.yours), words = el("textarea"), send = el("button", "open-call__apply", w.gig.send); send.type = "button";
      words.rows = 9; words.maxLength = 3000; words.value = (TEXTS[SPOKEN[plain(call.country)]] || TEXTS.en)({ ...act, act: act.act || "…", to: call.organiser, title: call.title }).filter(Boolean).join("\n\n"); label.append(words); box.replaceChildren(label, el("p", "", w.gig.note)); if (!act.epk) { const build = el("a", "open-call__from", w.noEpk); build.href = "epk.html"; box.append(build); } box.append(send, told); words.focus({ preventScroll: true });
      send.addEventListener("click", async () => { send.disabled = true; told.textContent = w.gig.sending; const { status, data } = await toSigmund({ op: "pitch", id: call.id, words: words.value }); if (status === 200) { box.replaceChildren(told); told.textContent = w.gig.sent; return; } send.disabled = false; told.textContent = status === 409 && /already/.test(data.error || "") ? w.gig.already : status === 404 ? w.closed : w.broke; });
    });
    return box;
  }
  function reportBox(call) {
    const box = el("div", "open-call__pitch"), open = el("button", "open-call__from", say().gig.report); open.type = "button"; open.setAttribute("aria-label", `${say().gig.report}: ${call.title}`); box.append(open);
    open.addEventListener("click", () => { const g = say().gig, row = el("div", "open-calls__pills"); for (const [reason, name] of [["spam", g.scam], ["harassment", g.rude], ["other", g.others]]) row.append(pill(name, false, async () => { const { status } = await toSigmund({ op: "report", id: call.id, reason }), done = el("p", "open-call__told", status === 200 ? g.thanks : say().broke); done.setAttribute("role", "status"); box.replaceChildren(done); })); box.replaceChildren(el("p", "", g.why), row); });
    return box;
  }
  function pitchBox(call, go) {
    const box = el("div", "open-call__pitch"), button = el("button", "open-calls__more", say().pitch); button.type = "button"; button.setAttribute("aria-expanded", "false"); box.append(button);
    button.addEventListener("click", async () => {
      const w = say(); button.disabled = true; button.textContent = w.writing; const act = await (mine ||= myAct()); if (!act.act || !act.epk) mine = null; // ask again once they've added it
      const label = el("label", "", w.yours), words = el("textarea"), open = el("a", "open-call__apply", w.copy.replace("{site}", siteOf(go))), told = el("p", "open-call__told"); told.setAttribute("role", "status");
      words.rows = 9; words.maxLength = 3000; words.value = (TEXTS[SPOKEN[plain(call.country)]] || TEXTS.en)({ ...act, act: act.act || "…", to: call.organiser, title: call.title }).filter(Boolean).join("\n\n"); label.append(words);
      open.href = go; open.target = "_blank"; open.rel = "noopener noreferrer"; open.addEventListener("click", () => { Promise.resolve().then(() => navigator.clipboard.writeText(words.value)).then(() => { told.textContent = w.copied; }, () => { told.textContent = w.hand; words.focus(); words.select(); }); });
      box.replaceChildren(label); if (!act.epk) { const build = el("a", "open-call__from", w.noEpk); build.href = "epk.html"; box.append(build); } box.append(open, told); words.focus({ preventScroll: true });
    });
    return box;
  }
  // "Apply with Sigmund" (docs/tasks/67, B2), only where his extension is: the closing date and any fee first, from a list read again
  // now, so a call that closed since says so. The member's own EPK goes to the extension; the member opens the organiser's page.
  const byLine = (call, w) => el("p", "open-call__by", call.applyBy ? w.by.replace("{date}", day(`${call.applyBy}T12:00:00`)) : w.noDate);
  const feeLine = (call, w) => call.fee === "yes" ? el("p", "open-call__pay", call.feeWords ? `${w.pay}: “${call.feeWords}”` : w.pay) : el("p", "", call.fee === "no" ? w.nopay : w.unsaid);
  const whoLine = (call, w) => el("p", "", call.who?.length ? w.who.replace("{words}", () => call.who.map(words => `“${words}”`).join(" · ")) : w.whoCheck);
  const away = (className, text, href, tab = true) => { const link = el("a", className, text); link.href = href; if (tab) { link.target = "_blank"; link.rel = "noopener noreferrer"; } return link; };
  function sigmundBox(call, go) {
    const box = el("div", "open-call__sigmund"), button = el("button", "open-calls__more", say().asks), told = el("div", "open-call__told"); button.type = "button"; told.setAttribute("role", "status"); box.append(button, told);
    button.addEventListener("click", async () => {
      const w = say(); button.disabled = true; told.replaceChildren(el("p", "", w.ready));
      try {
        const [list, epk] = await Promise.all([read("/sigmund?calls=1").catch(() => null), read("/epk")]), now = Array.isArray(list?.calls) ? list.calls.find(item => item.id === call.id) : call, latest = now || call, act = String(epk.kit?.artistName || "").trim();
        const closed = latest.applyBy && daysLeft(latest.applyBy) < 0; if (closed || !now) { told.replaceChildren(el("p", "open-call__pay", closed ? w.closed : w.gone), away("open-calls__more", w.look.replace("{site}", siteOf(latest.page) || siteOf(go)), safe(latest.page) || go)); return; }
        if (!act) { told.replaceChildren(el("p", "", w.none), away("open-calls__more", w.build, "epk.html", false)); return; }
        const trouble = await window.danzstakSigmundExtension.send({ type: "danzstak:act", kit: epk.kit, epkUrl: epkLink(epk) }), to = safe(latest.apply) || safe(latest.page) || go;
        if (trouble) { told.replaceChildren(el("p", "", trouble)); return; }
        told.replaceChildren(byLine(latest, w), whoLine(latest, w), feeLine(latest, w), el("p", "", w.has.replace("{act}", () => act)), away("open-call__apply", w.form.replace("{site}", siteOf(to)), to));
      } catch { told.replaceChildren(el("p", "", w.broke)); } finally { button.disabled = false; }
    });
    return box;
  }
  const helper = () => Boolean(document.documentElement.dataset.sigmundExtension && window.danzstakSigmundExtension);
  const countLine = n => n === 1 ? say().countOne : say().count.replace("{n}", n);
  // Music HQ's block: `found` is the list, or null when it couldn't be read; `home` is the member's own town.
  function hq(root, found, home = "") {
    root.classList.add("open-calls"); root.id = "hqOpenCalls"; root.setAttribute("translate", "no"); root.dataset.noTranslate = "";
    const paint = () => {
      const w = say(), here = town(home), all = Array.isArray(found) ? found : [], own = here ? all.filter(call => town(call.town) === here) : [], line = el("p", "open-calls__status", found === null ? w.failed : all.length ? countLine(all.length) : w.empty), cards = el("div", "open-calls__list");
      cards.append(...[...own, ...all.filter(call => !own.includes(call))].slice(0, 3).map(card)); root.replaceChildren(el("h2", "open-calls__title", w.tab), line);
      if (all.length) root.append(cards);
      if (all.length > 3 || found === null) { const see = el("a", "open-calls__more", w.see); see.href = "booking.html?tab=calls"; root.append(see); }
    };
    paint(); new MutationObserver((_, watcher) => { if (root.isConnected) paint(); else watcher.disconnect(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

  let calls = null, loading = false, trouble = "", kind = "", free = false, shown = STEP;
  const tabs = el("div", "stage-tabs"), panel = el("section", "open-calls"); tabs.setAttribute("role", "tablist"); panel.id = "openCalls"; panel.hidden = true; panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", "openCallsTab");
  for (const node of [tabs, panel]) { node.setAttribute("translate", "no"); node.dataset.noTranslate = ""; }
  const clubsTab = el("button"), callsTab = el("button"); clubsTab.type = callsTab.type = "button"; callsTab.id = "openCallsTab"; callsTab.setAttribute("aria-controls", "openCalls");
  for (const tab of [clubsTab, callsTab]) tab.setAttribute("role", "tab"); tabs.append(clubsTab, callsTab);
  const title = el("h1"), lead = el("p", "open-calls__lead"), search = el("input"), pills = el("div", "open-calls__pills"), status = el("p", "open-calls__status"), list = el("div", "open-calls__list");
  search.type = "search"; search.maxLength = 80; search.autocomplete = "off"; status.setAttribute("role", "status"); const mineBox = el("section"); mineBox.id = "savedGigs"; mineBox.hidden = true; const postLink = el("a", "open-calls__more"); postLink.href = "post-gig.html"; panel.append(title, lead, postLink, mineBox, search, pills, status, list);

  const daysLeft = value => { const now = new Date(), [y, m, d] = value.split("-").map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / DAY); };
  // The member's own town comes first; the page never says how far a call is, because the organisers' pages don't.
  const homeTown = () => town(document.getElementById("startCity")?.value);
  function card(call) {
    const w = say(), node = el("article", "open-call"), head = el("div", "open-call__head"), place = [call.town, call.country].filter(Boolean).join(", "), page = safe(call.page), go = safe(call.apply) || page;
    head.append(el("span", "open-call__kind", w.kinds[call.kind] || w.kinds.other));
    const left = call.applyBy ? daysLeft(call.applyBy) : null; if (left !== null && left <= 7) head.append(el("span", "open-call__soon", left <= 0 ? w.today : left === 1 ? w.one : w.left.replace("{n}", left)));
    node.append(head, el("h3", "", call.title), el("p", "open-call__place", [plain(call.organiser) === plain(call.title) ? "" : call.organiser, place].filter(Boolean).join(" · ")));
    node.append(byLine(call, w));
    if (call.when) node.append(el("p", "", w.when.replace("{words}", call.when)));
    if (call.genres?.length) node.append(el("p", "", call.genres.join(" · ")));
    if (call.pays) node.append(el("p", "", w.pays.replace("{words}", `“${call.pays}”`)));
    if (!call.posted) node.append(whoLine(call, w));
    node.append(feeLine(call, w));
    if (call.posted) { if (call.about) { const more = el("p", "open-call__about", call.about); node.append(more); } node.append(sendBox(call), el("p", "open-call__posted", w.gig.posted), reportBox(call)); return node; }
    if (go) { const link = el("a", "open-call__apply", w.apply); link.href = go; link.target = "_blank"; link.rel = "noopener noreferrer"; link.setAttribute("aria-label", `${w.apply}: ${call.title}. ${w.open.replace("{site}", siteOf(go))}`); node.append(link, ...(helper() ? [sigmundBox(call, go)] : []), pitchBox(call, go)); }
    const from = el("a", "open-call__from", w.checked.replace("{date}", day(call.seenAt)).replace("{site}", siteOf(page))); if (page) { from.href = page; from.target = "_blank"; from.rel = "noopener noreferrer"; } node.append(from);
    return node;
  }
  function pill(text, on, tap) { const node = el("button", "open-calls__pill", text); node.type = "button"; node.setAttribute("aria-pressed", String(on)); node.addEventListener("click", tap); return node; }
  function draw() {
    const w = say(); tabs.setAttribute("aria-label", w.label); clubsTab.textContent = w.clubs; callsTab.textContent = w.tab; title.textContent = w.title; lead.textContent = w.lead; postLink.textContent = w.gig.post; search.placeholder = w.search; search.setAttribute("aria-label", w.search);
    list.replaceChildren(); pills.replaceChildren(); const ready = Array.isArray(calls) && calls.length > 0; search.hidden = pills.hidden = !ready;
    if (!ready) { status.textContent = loading ? w.reading : trouble === "signin" ? w.signin : trouble ? w.failed : calls ? w.empty : ""; if (trouble === "failed" && !loading) { const again = el("button", "open-calls__more", w.again); again.type = "button"; again.addEventListener("click", () => void load()); list.append(again); } return; }
    const kinds = [...new Set(calls.map(call => call.kind))];
    pills.append(pill(w.all, !kind && !free, () => { kind = ""; free = false; shown = STEP; draw(); }), ...(calls.some(call => call.fee === "no") ? [pill(w.free, free, () => { free = !free; shown = STEP; draw(); })] : []), ...kinds.map(name => pill(w.kinds[name] || w.kinds.other, kind === name, () => { kind = kind === name ? "" : name; shown = STEP; draw(); })));
    const words = plain(search.value).split(/\s+/).filter(Boolean), fits = calls.filter(call => (!kind || call.kind === kind) && (!free || call.fee === "no") && (!words.length || (text => words.every(word => text.includes(word)))(plain([call.title, call.organiser, call.town, call.country, w.kinds[call.kind], ...(call.genres || [])].join(" ")))));
    status.textContent = !fits.length ? w.none : countLine(fits.length); if (!fits.length) return;
    const here = homeTown(), near = here ? fits.filter(call => town(call.town) === here) : [], ordered = [...near, ...fits.filter(call => !near.includes(call))];
    ordered.slice(0, shown).forEach((call, i) => { if (near.length && (i === 0 || i === near.length)) list.append(el("h2", "", i ? w.rest : w.home)); list.append(card(call)); });
    if (ordered.length > shown) { const more = el("button", "open-calls__more", w.more); more.type = "button"; more.addEventListener("click", () => { const from = shown; shown += STEP; draw(); list.querySelectorAll(".open-call")[from]?.querySelector("a")?.focus({ preventScroll: true }); }); list.append(more); }
  }
  async function load() {
    if (loading) return; loading = true; trouble = ""; draw();
    try {
      const response = await fetch(`${API}/sigmund?calls=1`, { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(15000) }), data = await response.json().catch(() => ({}));
      if (response.status === 401) trouble = "signin"; else if (!response.ok) trouble = "failed"; else calls = Array.isArray(data.calls) ? data.calls : []; // a server without the list yet: none found
    } catch { trouble = "failed"; }
    loading = false; draw();
  }
  function show(open, keep = true) {
    main.classList.toggle("is-calls", open); panel.hidden = !open; clubsTab.setAttribute("aria-selected", String(!open)); callsTab.setAttribute("aria-selected", String(open)); clubsTab.tabIndex = open ? -1 : 0; callsTab.tabIndex = open ? 0 : -1;
    if (keep) { const url = new URL(location.href); if (open) url.searchParams.set("tab", "calls"); else url.searchParams.delete("tab"); history.replaceState(history.state, "", url); }
    if (open) void window.danzstakSavedGigs?.open(mineBox); // the member's own list (saved-gigs.js)
    if (open && !calls) void load(); else draw();
  }
  window.danzstakOpenCalls = { show, hq }; if (!main) return;
  clubsTab.addEventListener("click", () => show(false)); callsTab.addEventListener("click", () => show(true));
  tabs.addEventListener("keydown", event => { if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return; event.preventDefault(); const open = panel.hidden; show(open); (open ? callsTab : clubsTab).focus(); });
  search.addEventListener("input", () => { shown = STEP; draw(); });
  document.getElementById("startCity")?.addEventListener("change", draw); document.getElementById("saveBookingIdentity")?.addEventListener("click", draw);
  main.prepend(tabs, panel); new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  show(new URLSearchParams(location.search).get("tab") === "calls", false);
})();
