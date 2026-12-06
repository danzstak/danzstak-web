// Owner dashboard, part 1: Watch (ops.html). One call, GET /ops/summary, answered only for the danzstak-owner group.
// A number the server didn't measure arrives as null and shows as "--", never as 0.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Members": "Membri", "Find a member": "Trova un membro", "Name, @username or email": "Nome, @username o email", "{n} members": "{n} membri", "Joined {date}": "Iscritto il {date}", "Give credits": "Dai crediti", "Close": "Chiudi", "Product": "Prodotto", "How many": "Quanti", "One less": "Uno in meno", "One more": "Uno in più", "Reason": "Motivo", "Tester, contest winner, apology…": "Tester, vincitore di un concorso, scuse…", "Give": "Dai", "Giving…": "Invio…", "Gave {n} × {product}.": "Dati {n} × {product}.", "Add a reason.": "Aggiungi un motivo.", "That didn't save. Try again.": "Non è stato salvato. Riprova.", "Already given.": "Già dato.", "No account found.": "Nessun account trovato.", "Has {n}": "Ne ha {n}", "AI EPK": "EPK con AI", "AI redesign": "Restyling con AI", "AI profile": "Profilo con AI", "AI shop listings": "Articoli negozio con AI", "Booking emails": "Email di booking", "Translation minutes": "Minuti di traduzione", "AI shop (10 listings each)": "Negozio con AI (10 articoli l'uno)", "includes 2 redesigns and 1 booking email": "include 2 restyling e 1 email di booking", "Paused": "In pausa", "Searching…": "Cerco…", "Admin": "Amministrazione", "Watch": "Controllo", "Back to Mix": "Torna a Mix", "Refresh": "Aggiorna", "Health": "Stato", "Doors": "Porte", "People": "Persone", "Content": "Contenuti", "SYNC": "SYNC", "Money": "Soldi", "Reports": "Segnalazioni", "Places taken": "Posti presi", "of {n}": "su {n}", "Waitlist": "Lista d'attesa", "Sign-ups today": "Iscrizioni oggi", "Active today": "Attivi oggi", "Busiest day this week": "Giorno più attivo della settimana", "SYNC devices": "Dispositivi SYNC", "Posts": "Post", "Photos": "Foto", "Videos": "Video", "Dailies": "Dailies", "The Roll": "The Roll", "EPKs published": "EPK pubblicati", "EPKs published (all)": "EPK pubblicati (tutti)", "Tribes": "Tribes", "Events": "Eventi", "Shop listings": "Articoli in vendita", "Codes texted": "Codici inviati", "Texts that failed": "SMS non partiti", "Calls": "Chiamate", "Test purchases": "Acquisti di prova", "Posts reported": "Post segnalati", "Errors (24 h)": "Errori (24 h)", "Slowest 5% (24 h)": "5% più lento (24 h)", "Mail bounces": "Email respinte", "Complaints": "Reclami", "Last deploy": "Ultimo deploy", "Live check": "Controllo live", "this week {n}": "questa settimana {n}", "today": "oggi", "Not measured yet": "Non ancora misurato", "Updated {time}": "Aggiornato alle {time}", "Couldn't load. Try again.": "Non si è caricato. Riprova.", "Try again": "Riprova", "Not found": "Pagina non trovata", "This page doesn't exist.": "Questa pagina non esiste.", "Sign in to see this page.": "Accedi per vedere questa pagina.", "Sign in": "Accedi", "OK": "OK", "Running": "In corso", "Failed": "Non riuscito", "Counting started {date}.": "Il conteggio è iniziato il {date}.", "Counts only. No member's email, number, message or post is shown here.": "Solo numeri. Qui non compaiono email, numeri, messaggi o post dei membri.", "up {n}% on last week": "{n}% in più della settimana scorsa", "down {n}% on last week": "{n}% in meno della settimana scorsa", "same as last week": "come la settimana scorsa" },
    fr: { "Members": "Membres", "Find a member": "Trouver un membre", "Name, @username or email": "Nom, @utilisateur ou e-mail", "{n} members": "{n} membres", "Joined {date}": "Inscrit le {date}", "Give credits": "Donner des crédits", "Close": "Fermer", "Product": "Produit", "How many": "Combien", "One less": "Un de moins", "One more": "Un de plus", "Reason": "Motif", "Tester, contest winner, apology…": "Testeur, gagnant d'un concours, excuses…", "Give": "Donner", "Giving…": "Envoi…", "Gave {n} × {product}.": "Donné {n} × {product}.", "Add a reason.": "Ajoute un motif.", "That didn't save. Try again.": "L'enregistrement a échoué. Réessaie.", "Already given.": "Déjà donné.", "No account found.": "Aucun compte trouvé.", "Has {n}": "En a {n}", "AI EPK": "EPK par IA", "AI redesign": "Refonte par IA", "AI profile": "Profil par IA", "AI shop listings": "Articles boutique par IA", "Booking emails": "E-mails de booking", "Translation minutes": "Minutes de traduction", "AI shop (10 listings each)": "Boutique par IA (10 articles chacun)", "includes 2 redesigns and 1 booking email": "avec 2 refontes et 1 e-mail de booking", "Paused": "En pause", "Searching…": "Recherche…", "Admin": "Administration", "Watch": "Surveillance", "Back to Mix": "Retour à Mix", "Refresh": "Actualiser", "Health": "Santé", "Doors": "Portes", "People": "Membres", "Content": "Contenus", "SYNC": "SYNC", "Money": "Argent", "Reports": "Signalements", "Places taken": "Places prises", "of {n}": "sur {n}", "Waitlist": "Liste d'attente", "Sign-ups today": "Inscriptions aujourd'hui", "Active today": "Actifs aujourd'hui", "Busiest day this week": "Jour le plus actif de la semaine", "SYNC devices": "Appareils SYNC", "Posts": "Publications", "Photos": "Photos", "Videos": "Vidéos", "Dailies": "Dailies", "The Roll": "The Roll", "EPKs published": "EPK publiés", "EPKs published (all)": "EPK publiés (tous)", "Tribes": "Tribes", "Events": "Événements", "Shop listings": "Articles en vente", "Codes texted": "Codes envoyés", "Texts that failed": "SMS échoués", "Calls": "Appels", "Test purchases": "Achats de test", "Posts reported": "Publications signalées", "Errors (24 h)": "Erreurs (24 h)", "Slowest 5% (24 h)": "5 % les plus lents (24 h)", "Mail bounces": "E-mails rejetés", "Complaints": "Plaintes", "Last deploy": "Dernier déploiement", "Live check": "Vérification en ligne", "this week {n}": "cette semaine {n}", "today": "aujourd'hui", "Not measured yet": "Pas encore mesuré", "Updated {time}": "Mis à jour à {time}", "Couldn't load. Try again.": "Chargement impossible. Réessaie.", "Try again": "Réessayer", "Not found": "Page introuvable", "This page doesn't exist.": "Cette page n'existe pas.", "Sign in to see this page.": "Connecte-toi pour voir cette page.", "Sign in": "Se connecter", "OK": "OK", "Running": "En cours", "Failed": "Échec", "Counting started {date}.": "Comptage commencé le {date}.", "Counts only. No member's email, number, message or post is shown here.": "Des chiffres seulement. Aucun e-mail, numéro, message ni publication de membre ici.", "up {n}% on last week": "{n} % de plus que la semaine dernière", "down {n}% on last week": "{n} % de moins que la semaine dernière", "same as last week": "comme la semaine dernière" },
    es: { "Members": "Miembros", "Find a member": "Buscar un miembro", "Name, @username or email": "Nombre, @usuario o correo", "{n} members": "{n} miembros", "Joined {date}": "Se unió el {date}", "Give credits": "Dar créditos", "Close": "Cerrar", "Product": "Producto", "How many": "Cuántos", "One less": "Uno menos", "One more": "Uno más", "Reason": "Motivo", "Tester, contest winner, apology…": "Probador, ganador de un concurso, disculpas…", "Give": "Dar", "Giving…": "Enviando…", "Gave {n} × {product}.": "Dados {n} × {product}.", "Add a reason.": "Añade un motivo.", "That didn't save. Try again.": "No se guardó. Inténtalo de nuevo.", "Already given.": "Ya se dio.", "No account found.": "No se encontró la cuenta.", "Has {n}": "Tiene {n}", "AI EPK": "EPK con IA", "AI redesign": "Rediseño con IA", "AI profile": "Perfil con IA", "AI shop listings": "Artículos de tienda con IA", "Booking emails": "Correos de booking", "Translation minutes": "Minutos de traducción", "AI shop (10 listings each)": "Tienda con IA (10 artículos cada una)", "includes 2 redesigns and 1 booking email": "incluye 2 rediseños y 1 correo de booking", "Paused": "En pausa", "Searching…": "Buscando…", "Admin": "Administración", "Watch": "Vigilancia", "Back to Mix": "Volver a Mix", "Refresh": "Actualizar", "Health": "Estado", "Doors": "Puertas", "People": "Personas", "Content": "Contenido", "SYNC": "SYNC", "Money": "Dinero", "Reports": "Denuncias", "Places taken": "Plazas ocupadas", "of {n}": "de {n}", "Waitlist": "Lista de espera", "Sign-ups today": "Altas hoy", "Active today": "Activos hoy", "Busiest day this week": "Día con más actividad de la semana", "SYNC devices": "Dispositivos SYNC", "Posts": "Publicaciones", "Photos": "Fotos", "Videos": "Vídeos", "Dailies": "Dailies", "The Roll": "The Roll", "EPKs published": "EPK publicados", "EPKs published (all)": "EPK publicados (todos)", "Tribes": "Tribes", "Events": "Eventos", "Shop listings": "Artículos en venta", "Codes texted": "Códigos enviados", "Texts that failed": "SMS fallidos", "Calls": "Llamadas", "Test purchases": "Compras de prueba", "Posts reported": "Publicaciones denunciadas", "Errors (24 h)": "Errores (24 h)", "Slowest 5% (24 h)": "5 % más lento (24 h)", "Mail bounces": "Correos rebotados", "Complaints": "Quejas", "Last deploy": "Último despliegue", "Live check": "Comprobación en vivo", "this week {n}": "esta semana {n}", "today": "hoy", "Not measured yet": "Aún sin medir", "Updated {time}": "Actualizado a las {time}", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "Try again": "Reintentar", "Not found": "Página no encontrada", "This page doesn't exist.": "Esta página no existe.", "Sign in to see this page.": "Inicia sesión para ver esta página.", "Sign in": "Iniciar sesión", "OK": "OK", "Running": "En curso", "Failed": "Falló", "Counting started {date}.": "El recuento empezó el {date}.", "Counts only. No member's email, number, message or post is shown here.": "Solo cifras. Aquí no aparece ningún correo, número, mensaje ni publicación de miembros.", "up {n}% on last week": "{n} % más que la semana pasada", "down {n}% on last week": "{n} % menos que la semana pasada", "same as last week": "igual que la semana pasada" }
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const number = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? "--" : new Intl.NumberFormat(lang).format(Number(value));
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };

  function translateFrame() {
    document.documentElement.lang = lang;
    byId("opsTitle").textContent = t("Admin");
    document.title = `${t("Admin")} | DanzStak`;
    byId("opsTabWatch").textContent = t("Watch");
    byId("opsTabMembers").textContent = t("Members");
    byId("opsTab").setAttribute("aria-label", t("Admin"));
    byId("opsMemberSearchLabel").textContent = t("Find a member");
    byId("opsMemberSearch").placeholder = t("Name, @username or email");
    byId("opsGiveTitle").textContent = t("Give credits");
    byId("opsGiveClose").setAttribute("aria-label", t("Close"));
    byId("opsProductLegend").textContent = t("Product");
    byId("opsQtyLabel").textContent = t("How many");
    byId("opsQtyMinus").setAttribute("aria-label", t("One less"));
    byId("opsQtyPlus").setAttribute("aria-label", t("One more"));
    byId("opsNoteLabel").textContent = t("Reason");
    byId("opsNote").placeholder = t("Tester, contest winner, apology…");
    byId("opsGiveSend").textContent = t("Give");
    byId("opsBack").setAttribute("aria-label", t("Back to Mix"));
    byId("opsRefresh").setAttribute("aria-label", t("Refresh"));
  }

  // A small line of the last 14 days. Unknown days are left out of the line, not drawn as 0.
  function sparkline(series) {
    const known = (series || []).map((value, index) => [index, value]).filter(([, value]) => value !== null);
    if (known.length < 2) return null;
    const max = Math.max(1, ...known.map(([, value]) => value)), width = 100, height = 28;
    const points = known.map(([index, value]) => `${(index / 13 * width).toFixed(1)},${(height - 2 - value / max * (height - 4)).toFixed(1)}`).join(" ");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true"); svg.classList.add("ops-spark");
    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("points", points);
    svg.append(line);
    return svg;
  }
  function change(week, prev) {
    if (week === null || prev === null || prev === undefined || !Number.isFinite(week) || !Number.isFinite(prev) || prev === 0) return null;
    const percent = Math.round((week - prev) / prev * 100);
    if (percent === 0) return { arrow: "=", label: t("same as last week"), kind: "flat" };
    return percent > 0 ? { arrow: `▲ ${percent}%`, label: t("up {n}% on last week", { n: percent }), kind: "up" } : { arrow: `▼ ${-percent}%`, label: t("down {n}% on last week", { n: -percent }), kind: "down" };
  }

  // tile({ label, value, sub, series, week, prev })
  function tile({ label, value, sub, series, week, prev }) {
    const node = el("div", "ops-tile");
    node.setAttribute("role", "group");
    node.append(el("span", "ops-tile__label", label));
    const big = el("strong", "ops-tile__value", number(value));
    if (value === null || value === undefined) { big.classList.add("is-unknown"); big.title = t("Not measured yet"); big.setAttribute("aria-label", t("Not measured yet")); }
    node.append(big);
    const line = el("span", "ops-tile__sub");
    if (sub) line.append(sub);
    const moved = change(week, prev);
    if (moved) { const badge = el("span", `ops-change ops-change--${moved.kind}`, moved.arrow); badge.setAttribute("aria-label", moved.label); badge.title = moved.label; line.append(badge); }
    if (line.childNodes.length) node.append(line);
    const spark = sparkline(series);
    if (spark) node.append(spark);
    return node;
  }
  const counted = (label, data) => tile({ label, value: data?.today ?? null, sub: data?.week !== null && data?.week !== undefined ? `${t("this week {n}", { n: number(data.week) })} ` : "", series: data?.series, week: data?.week ?? null, prev: data?.prevWeek ?? null });

  function section(title, tiles) {
    const wrap = el("section", "ops-section");
    const heading = el("h2", "ops-section__title", title);
    heading.id = `ops-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
    wrap.setAttribute("aria-labelledby", heading.id);
    const grid = el("div", "ops-grid");
    grid.append(...tiles);
    wrap.append(heading, grid);
    return wrap;
  }

  // Health: one row of chips, each green, amber or red, with its number. Unknown readings are grey "--".
  function chip(label, value, level, href) {
    const node = el(href ? "a" : "span", `ops-chip ops-chip--${level}`);
    if (href) { node.href = href; node.target = "_blank"; node.rel = "noopener"; }
    node.append(el("span", "ops-chip__dot"), el("span", "ops-chip__label", label), el("strong", "ops-chip__value", value));
    return node;
  }
  function healthStrip(health) {
    const lambda = health?.lambda, mail = health?.mail;
    const errors = lambda ? (lambda.authApi?.errors ?? 0) + (lambda.callSignaling?.errors ?? 0) : null;
    const calls = lambda ? (lambda.authApi?.invocations ?? 0) + (lambda.callSignaling?.invocations ?? 0) : null;
    const rate = errors !== null && calls ? errors / calls : 0;
    const p95 = lambda?.authApi?.p95Ms ?? null;
    const run = (data) => !data ? ["--", "unknown"] : data.status !== "completed" ? [t("Running"), "amber"] : data.conclusion === "success" ? [`#${data.number} ${t("OK")}`, "green"] : [`#${data.number} ${t("Failed")}`, "red"];
    const pct = value => value === null || value === undefined ? "--" : `${(value * 100).toFixed(2)}%`;
    const strip = el("div", "ops-health");
    strip.setAttribute("role", "list");
    const items = [
      chip(t("Errors (24 h)"), number(errors), errors === null ? "unknown" : rate > 0.01 ? "red" : errors > 0 ? "amber" : "green"),
      chip(t("Slowest 5% (24 h)"), p95 === null ? "--" : `${number(p95)} ms`, p95 === null ? "unknown" : p95 > 6000 ? "red" : p95 > 3000 ? "amber" : "green"),
      chip(t("Mail bounces"), pct(mail?.bounceRate ?? null), mail?.bounceRate == null ? "unknown" : mail.bounceRate >= 0.05 ? "red" : mail.bounceRate >= 0.02 ? "amber" : "green"),
      chip(t("Complaints"), pct(mail?.complaintRate ?? null), mail?.complaintRate == null ? "unknown" : mail.complaintRate >= 0.001 ? "red" : mail.complaintRate > 0 ? "amber" : "green"),
      chip(t("Last deploy"), ...run(health?.deploy), health?.deploy?.url),
      chip(t("Live check"), ...run(health?.liveCheck).map((part, index) => index === 0 ? part.replace(/^#\d+ /, "") : part), health?.liveCheck?.url)
    ];
    for (const item of items) item.setAttribute("role", "listitem");
    strip.append(...items);
    return strip;
  }

  function render(data) {
    const body = byId("opsBody"), c = data.counts || {};
    body.replaceChildren(
      el("h2", "ds-sr-only", t("Health")), healthStrip(data.health),
      section(t("Doors"), [
        tile({ label: t("Places taken"), value: data.doors?.taken ?? null, sub: data.doors?.cap ? t("of {n}", { n: number(data.doors.cap) }) : "" }),
        tile({ label: t("Waitlist"), value: data.doors?.waitlist ?? null }),
        counted(t("Sign-ups today"), c.signups)
      ]),
      section(t("People"), [
        tile({ label: t("Active today"), value: data.active?.today ?? null, series: data.active?.series }),
        tile({ label: t("Busiest day this week"), value: data.active?.busiestDayThisWeek ?? null }),
        tile({ label: t("SYNC devices"), value: data.totals?.syncDevices ?? null })
      ]),
      section(t("Content"), [
        counted(t("Posts"), c.posts), counted(t("Photos"), c.photos), counted(t("Videos"), c.videos),
        counted(t("Dailies"), c.dailies), counted(t("The Roll"), c.roll), counted(t("EPKs published"), c.epks),
        tile({ label: t("EPKs published (all)"), value: data.totals?.epksPublished ?? null }),
        tile({ label: t("Tribes"), value: data.totals?.tribes ?? null }), tile({ label: t("Events"), value: data.totals?.events ?? null }), tile({ label: t("Shop listings"), value: data.totals?.listings ?? null })
      ]),
      section(t("SYNC"), [counted(t("Codes texted"), c.smsSent), counted(t("Texts that failed"), c.smsFailed), tile({ label: t("Calls"), value: null })]),
      section(t("Money"), [tile({ label: t("Test purchases"), value: data.money?.testPurchases ?? null })]),
      section(t("Reports"), [counted(t("Posts reported"), c.reports)])
    );
    const first = (data.counts?.posts?.series || []).findIndex(value => value !== null);
    const note = el("p", "ops-note", t("Counts only. No member's email, number, message or post is shown here."));
    if (first > 0 && data.days?.[first]) note.prepend(`${t("Counting started {date}.", { date: new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(`${data.days[first]}T12:00:00Z`)) })} `);
    body.append(note);
    byId("opsUpdated").textContent = t("Updated {time}", { time: new Intl.DateTimeFormat(lang, { hour: "numeric", minute: "2-digit" }).format(new Date(data.generatedAt || Date.now())) });
  }

  function message(title, text, action) {
    const box = el("div", "ops-message");
    box.append(el("h2", "ops-message__title", title), el("p", "", text));
    if (action) box.append(action);
    byId("opsBody").replaceChildren(box);
    byId("opsUpdated").textContent = "";
    byId("opsTab").hidden = true;
    byId("opsRefresh").hidden = true;
  }
  const link = (href, text) => { const a = el("a", "ds-btn ds-btn--go", text); a.href = href; return a; };

  let loading = false;
  async function load() {
    if (loading) return;
    loading = true;
    byId("opsMain").setAttribute("aria-busy", "true");
    try {
      const response = await fetch(`${API}/ops/summary`, { credentials: "include", cache: "no-store" });
      if (response.status === 401) return message(t("Sign in"), t("Sign in to see this page."), link(`${API}/auth/login?next=${encodeURIComponent("/ops.html")}`, t("Sign in")));
      if (response.status === 403 || response.status === 404) return message(t("Not found"), t("This page doesn't exist."), link("feed.html", t("Back to Mix")));
      if (!response.ok) throw new Error("summary");
      render(await response.json());
    } catch {
      const again = el("button", "ds-btn ds-btn--go", t("Try again"));
      again.type = "button";
      again.addEventListener("click", load);
      byId("opsBody").replaceChildren(Object.assign(el("div", "ops-message"), {}));
      byId("opsBody").firstChild.append(el("p", "", t("Couldn't load. Try again.")), again);
    } finally {
      loading = false;
      byId("opsMain").setAttribute("aria-busy", "false");
    }
  }

  // Members: every account, newest first; type to narrow by name or @username, or an email / @username to look one up.
  // A tap opens Give credits for that member.
  const PRODUCTS = [
    ["aiEpk", "AI EPK", "includes 2 redesigns and 1 booking email"], ["aiRedesign", "AI redesign"], ["aiProfile", "AI profile"],
    ["aiShop", "AI shop (10 listings each)"], ["bookingEmails", "Booking emails"], ["translationMinutes", "Translation minutes"]
  ];
  const HAS = { aiEpk: "AI EPK", aiRedesign: "AI redesign", aiProfile: "AI profile", aiShop: "AI shop listings", bookingEmails: "Booking emails", translationMinutes: "Translation minutes" };
  let members = null, chosen = null, sending = false;
  // The same limits the server enforces (ops.mjs GIFT_PRODUCTS); the server's answer replaces them.
  let limits = { aiEpk: { max: 10 }, aiRedesign: { max: 10 }, aiProfile: { max: 1 }, aiShop: { max: 10 }, bookingEmails: { max: 100 }, translationMinutes: { max: 600 } };
  const day = iso => iso ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)) : "";
  const api = (path, options = {}) => fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...options });

  function memberRow(member) {
    const item = el("li", "ops-member");
    // The name opens the member's profile (owner 2026-12-06); Give credits is its own button beside it.
    const link = el("a", "ops-member__link");
    link.href = `profile.html?member=${encodeURIComponent(member.id || member.userId)}`;
    const button = el("button", "ops-member__give", t("Give credits"));
    button.type = "button";
    button.setAttribute("aria-label", `${t("Give credits")}: ${member.name || member.handle || ""}`);
    const avatar = el("span", "ops-member__avatar", (member.name || member.handle || "?").trim().charAt(0).toUpperCase());
    avatar.setAttribute("aria-hidden", "true");
    const text = el("span", "ops-member__text");
    text.append(el("strong", "ops-member__name", member.name || `@${member.handle}` || "--"));
    const sub = [member.handle ? `@${member.handle}` : "", member.joined ? t("Joined {date}", { date: day(member.joined) }) : "", member.active === false ? t("Paused") : ""].filter(Boolean).join(" · ");
    text.append(el("span", "ops-member__sub", sub));
    link.append(avatar, text);
    button.addEventListener("click", () => openGive(member));
    item.append(link, button);
    return item;
  }
  function showMembers() {
    const list = byId("opsMemberList"), query = byId("opsMemberSearch").value.trim().toLowerCase().replace(/^@/, "");
    if (!members) return;
    const shown = query ? members.filter(member => `${member.name} ${member.handle}`.toLowerCase().includes(query)) : members;
    list.replaceChildren(...shown.slice(0, 300).map(memberRow));
    byId("opsMemberCount").textContent = t("{n} members", { n: number(shown.length) });
    if (!shown.length && /@|\./.test(byId("opsMemberSearch").value)) lookUp(byId("opsMemberSearch").value.trim());
  }
  let lookTimer = 0;
  function lookUp(query) {
    clearTimeout(lookTimer);
    lookTimer = setTimeout(async () => {
      byId("opsMemberCount").textContent = t("Searching…");
      try {
        const response = await api(`/ops/account?q=${encodeURIComponent(query)}`);
        if (!response.ok) { byId("opsMemberCount").textContent = t("No account found."); return; }
        const data = await response.json();
        byId("opsMemberList").replaceChildren(memberRow({ userId: data.account.id, id: data.account.id, ...data.account }));
        byId("opsMemberCount").textContent = t("{n} members", { n: 1 });
      } catch { byId("opsMemberCount").textContent = t("Couldn't load. Try again."); }
    }, 400);
  }
  async function loadMembers() {
    byId("opsMemberCount").textContent = t("Searching…");
    try {
      const response = await api("/ops/members");
      if (!response.ok) throw new Error("members");
      members = (await response.json()).members || [];
      showMembers();
    } catch { byId("opsMemberCount").textContent = t("Couldn't load. Try again."); }
  }
  function selectTab(name) {
    const watch = name === "watch";
    byId("opsTabWatch").setAttribute("aria-selected", String(watch));
    byId("opsTabMembers").setAttribute("aria-selected", String(!watch));
    byId("opsBody").hidden = !watch;
    byId("opsUpdated").hidden = !watch;
    byId("opsMembers").hidden = watch;
    byId("opsRefresh").hidden = !watch;
    if (!watch && !members) loadMembers();
  }

  function productRows(balances) {
    const box = byId("opsProducts");
    box.replaceChildren(...PRODUCTS.map(([key, label, note], index) => {
      const row = el("label", "ops-product");
      const input = el("input");
      input.type = "radio"; input.name = "opsProduct"; input.value = key; input.checked = index === 0;
      const text = el("span", "ops-product__text");
      text.append(el("span", "ops-product__name", t(label)));
      if (note) text.append(el("span", "ops-product__note", t(note)));
      const has = balances && Number.isFinite(balances[key]) ? el("span", "ops-product__has", t("Has {n}", { n: number(balances[key]) })) : "";
      row.append(input, text);
      if (has) row.append(has);
      input.addEventListener("change", clampQty);
      return row;
    }));
  }
  const productKey = () => document.querySelector('input[name="opsProduct"]:checked')?.value || "aiEpk";
  function clampQty() {
    const max = limits[productKey()]?.max || 1, input = byId("opsQty");
    input.max = String(max);
    input.value = String(Math.min(max, Math.max(1, Math.round(Number(input.value) || 1))));
  }
  async function openGive(member) {
    chosen = member;
    byId("opsGiveWho").textContent = [member.name, member.handle ? `@${member.handle}` : ""].filter(Boolean).join(" · ");
    byId("opsGiveStatus").textContent = "";
    byId("opsNote").value = "";
    byId("opsQty").value = "1";
    productRows(null);
    byId("opsGive").hidden = false;
    document.body.classList.add("ops-sheet-open");
    byId("opsGiveClose").focus();
    try {
      const response = await api(`/ops/account?q=${encodeURIComponent(member.id || member.userId)}`);
      if (response.ok) { const data = await response.json(); if (data.account?.id === (member.id || member.userId)) { limits = data.products || limits; productRows(data.balances); clampQty(); } }
    } catch {}
  }
  function closeGive() { byId("opsGive").hidden = true; document.body.classList.remove("ops-sheet-open"); chosen = null; }
  async function give() {
    if (sending || !chosen) return;
    const note = byId("opsNote").value.trim();
    if (!note) { byId("opsGiveStatus").textContent = t("Add a reason."); byId("opsNote").focus(); return; }
    clampQty();
    const product = productKey(), quantity = Number(byId("opsQty").value);
    sending = true;
    byId("opsGiveSend").disabled = true;
    byId("opsGiveStatus").textContent = t("Giving…");
    try {
      const response = await api("/ops/credits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accountId: chosen.id || chosen.userId, product, quantity, note, requestId: crypto.randomUUID() }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { byId("opsGiveStatus").textContent = t(data.error || "That didn't save. Try again."); return; }
      const label = PRODUCTS.find(([key]) => key === product)?.[1] || product;
      byId("opsGiveStatus").textContent = t("Gave {n} × {product}.", { n: number(quantity), product: t(label) });
      productRows(data.balances);
      document.querySelector(`input[name="opsProduct"][value="${product}"]`).checked = true;
      clampQty();
      byId("opsNote").value = "";
    } catch { byId("opsGiveStatus").textContent = t("That didn't save. Try again."); }
    finally { sending = false; byId("opsGiveSend").disabled = false; }
  }

  translateFrame();
  byId("opsRefresh").addEventListener("click", load);
  byId("opsTabWatch").addEventListener("click", () => selectTab("watch"));
  byId("opsTabMembers").addEventListener("click", () => selectTab("members"));
  byId("opsMemberSearch").addEventListener("input", showMembers);
  byId("opsGiveClose").addEventListener("click", closeGive);
  byId("opsGive").addEventListener("click", event => { if (event.target === byId("opsGive")) closeGive(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !byId("opsGive").hidden) closeGive(); });
  byId("opsQtyMinus").addEventListener("click", () => { byId("opsQty").value = String(Number(byId("opsQty").value) - 1); clampQty(); });
  byId("opsQtyPlus").addEventListener("click", () => { byId("opsQty").value = String(Number(byId("opsQty").value) + 1); clampQty(); });
  byId("opsQty").addEventListener("change", clampQty);
  byId("opsGiveSend").addEventListener("click", give);
  if (location.hash === "#members") selectTab("members");
  load();
})();
