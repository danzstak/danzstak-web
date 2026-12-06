// Owner dashboard, part 1: Watch (ops.html). One call, GET /ops/summary, answered only for the danzstak-owner group.
// A number the server didn't measure arrives as null and shows as "--", never as 0.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Admin": "Amministrazione", "Watch": "Controllo", "Back to Mix": "Torna a Mix", "Refresh": "Aggiorna", "Health": "Stato", "Doors": "Porte", "People": "Persone", "Content": "Contenuti", "SYNC": "SYNC", "Money": "Soldi", "Reports": "Segnalazioni", "Places taken": "Posti presi", "of {n}": "su {n}", "Waitlist": "Lista d'attesa", "Sign-ups today": "Iscrizioni oggi", "Active today": "Attivi oggi", "Busiest day this week": "Giorno più attivo della settimana", "SYNC devices": "Dispositivi SYNC", "Posts": "Post", "Photos": "Foto", "Videos": "Video", "Dailies": "Dailies", "The Roll": "The Roll", "EPKs published": "EPK pubblicati", "EPKs published (all)": "EPK pubblicati (tutti)", "Tribes": "Tribes", "Events": "Eventi", "Shop listings": "Articoli in vendita", "Codes texted": "Codici inviati", "Texts that failed": "SMS non partiti", "Calls": "Chiamate", "Test purchases": "Acquisti di prova", "Posts reported": "Post segnalati", "Errors (24 h)": "Errori (24 h)", "Slowest 5% (24 h)": "5% più lento (24 h)", "Mail bounces": "Email respinte", "Complaints": "Reclami", "Last deploy": "Ultimo deploy", "Live check": "Controllo live", "this week {n}": "questa settimana {n}", "today": "oggi", "Not measured yet": "Non ancora misurato", "Updated {time}": "Aggiornato alle {time}", "Couldn't load. Try again.": "Non si è caricato. Riprova.", "Try again": "Riprova", "Not found": "Pagina non trovata", "This page doesn't exist.": "Questa pagina non esiste.", "Sign in to see this page.": "Accedi per vedere questa pagina.", "Sign in": "Accedi", "OK": "OK", "Running": "In corso", "Failed": "Non riuscito", "Counting started {date}.": "Il conteggio è iniziato il {date}.", "Counts only. No member's email, number, message or post is shown here.": "Solo numeri. Qui non compaiono email, numeri, messaggi o post dei membri.", "up {n}% on last week": "{n}% in più della settimana scorsa", "down {n}% on last week": "{n}% in meno della settimana scorsa", "same as last week": "come la settimana scorsa" },
    fr: { "Admin": "Administration", "Watch": "Surveillance", "Back to Mix": "Retour à Mix", "Refresh": "Actualiser", "Health": "Santé", "Doors": "Portes", "People": "Membres", "Content": "Contenus", "SYNC": "SYNC", "Money": "Argent", "Reports": "Signalements", "Places taken": "Places prises", "of {n}": "sur {n}", "Waitlist": "Liste d'attente", "Sign-ups today": "Inscriptions aujourd'hui", "Active today": "Actifs aujourd'hui", "Busiest day this week": "Jour le plus actif de la semaine", "SYNC devices": "Appareils SYNC", "Posts": "Publications", "Photos": "Photos", "Videos": "Vidéos", "Dailies": "Dailies", "The Roll": "The Roll", "EPKs published": "EPK publiés", "EPKs published (all)": "EPK publiés (tous)", "Tribes": "Tribes", "Events": "Événements", "Shop listings": "Articles en vente", "Codes texted": "Codes envoyés", "Texts that failed": "SMS échoués", "Calls": "Appels", "Test purchases": "Achats de test", "Posts reported": "Publications signalées", "Errors (24 h)": "Erreurs (24 h)", "Slowest 5% (24 h)": "5 % les plus lents (24 h)", "Mail bounces": "E-mails rejetés", "Complaints": "Plaintes", "Last deploy": "Dernier déploiement", "Live check": "Vérification en ligne", "this week {n}": "cette semaine {n}", "today": "aujourd'hui", "Not measured yet": "Pas encore mesuré", "Updated {time}": "Mis à jour à {time}", "Couldn't load. Try again.": "Chargement impossible. Réessaie.", "Try again": "Réessayer", "Not found": "Page introuvable", "This page doesn't exist.": "Cette page n'existe pas.", "Sign in to see this page.": "Connecte-toi pour voir cette page.", "Sign in": "Se connecter", "OK": "OK", "Running": "En cours", "Failed": "Échec", "Counting started {date}.": "Comptage commencé le {date}.", "Counts only. No member's email, number, message or post is shown here.": "Des chiffres seulement. Aucun e-mail, numéro, message ni publication de membre ici.", "up {n}% on last week": "{n} % de plus que la semaine dernière", "down {n}% on last week": "{n} % de moins que la semaine dernière", "same as last week": "comme la semaine dernière" },
    es: { "Admin": "Administración", "Watch": "Vigilancia", "Back to Mix": "Volver a Mix", "Refresh": "Actualizar", "Health": "Estado", "Doors": "Puertas", "People": "Personas", "Content": "Contenido", "SYNC": "SYNC", "Money": "Dinero", "Reports": "Denuncias", "Places taken": "Plazas ocupadas", "of {n}": "de {n}", "Waitlist": "Lista de espera", "Sign-ups today": "Altas hoy", "Active today": "Activos hoy", "Busiest day this week": "Día con más actividad de la semana", "SYNC devices": "Dispositivos SYNC", "Posts": "Publicaciones", "Photos": "Fotos", "Videos": "Vídeos", "Dailies": "Dailies", "The Roll": "The Roll", "EPKs published": "EPK publicados", "EPKs published (all)": "EPK publicados (todos)", "Tribes": "Tribes", "Events": "Eventos", "Shop listings": "Artículos en venta", "Codes texted": "Códigos enviados", "Texts that failed": "SMS fallidos", "Calls": "Llamadas", "Test purchases": "Compras de prueba", "Posts reported": "Publicaciones denunciadas", "Errors (24 h)": "Errores (24 h)", "Slowest 5% (24 h)": "5 % más lento (24 h)", "Mail bounces": "Correos rebotados", "Complaints": "Quejas", "Last deploy": "Último despliegue", "Live check": "Comprobación en vivo", "this week {n}": "esta semana {n}", "today": "hoy", "Not measured yet": "Aún sin medir", "Updated {time}": "Actualizado a las {time}", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "Try again": "Reintentar", "Not found": "Página no encontrada", "This page doesn't exist.": "Esta página no existe.", "Sign in to see this page.": "Inicia sesión para ver esta página.", "Sign in": "Iniciar sesión", "OK": "OK", "Running": "En curso", "Failed": "Falló", "Counting started {date}.": "El recuento empezó el {date}.", "Counts only. No member's email, number, message or post is shown here.": "Solo cifras. Aquí no aparece ningún correo, número, mensaje ni publicación de miembros.", "up {n}% on last week": "{n} % más que la semana pasada", "down {n}% on last week": "{n} % menos que la semana pasada", "same as last week": "igual que la semana pasada" }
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
    byId("opsTab").firstElementChild.textContent = t("Watch");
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

  translateFrame();
  byId("opsRefresh").addEventListener("click", load);
  load();
})();
