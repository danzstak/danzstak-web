"use strict";
// The Stage's Open calls tab (owner 24 Dec 2026: "in sigmud nightly search he also needs to find the open calls for bands and add
// them to a aopen calls tab for users to fnd gigs"). Festivals, support slots, open mics and contests looking for acts, found by
// Sigmund's night runs on the organisers' own pages (sigmund-gigs.mjs). Each shows its closing date, where it was checked, and in
// red when an act has to pay. Apply opens the organiser's own page: DanzStak sends nothing. ?tab=calls opens it.
(() => {
  const main = document.getElementById("bookingMain"); if (!main || window.danzstakOpenCalls) return;
  const API = "https://api.danzstak.com", STEP = 20, DAY = 86400000;
  const EN = { label: "The Stage", clubs: "Find clubs", tab: "Open calls", title: "Open calls for bands and DJs", lead: "Festivals, venues and open mics looking for acts. Sigmund checks the organisers' own pages every night.", search: "Town, country or style", all: "All", free: "Free to apply",
    kinds: { festival: "Festival", support: "Support slot", residency: "Residency", showcase: "Showcase", open_mic: "Open mic", band_night: "Band night", contest: "Contest", other: "Gig" },
    reading: "Getting the open calls…", home: "In your town", rest: "Everywhere", by: "Apply by {date}", today: "Closes today", one: "1 day left", left: "{n} days left", noDate: "No closing date given", when: "When: {words}", pay: "You have to pay", nopay: "Free to apply", unsaid: "The page doesn't mention a fee. Ask before you agree.", pays: "Pay: {words}",
    checked: "Checked {date} on {site}", apply: "Apply", open: "Opens {site}", more: "Show more", none: "Nothing open matches that. Try another town or style.", empty: "No open calls yet. Sigmund looks every night, so check back tomorrow.", failed: "Open calls didn't load.", again: "Try again", signin: "Sign in to see the open calls.", count: "{n} open calls", countOne: "1 open call" };
  const WORDS = {
    it: { label: "Il Palco", clubs: "Trova locali", tab: "Bandi aperti", title: "Bandi aperti per band e DJ", lead: "Festival, locali e open mic che cercano artisti. Sigmund controlla ogni notte le pagine degli organizzatori.", search: "Città, paese o genere", all: "Tutti", free: "Iscrizione gratis",
      kinds: { festival: "Festival", support: "Apertura", residency: "Residenza", showcase: "Showcase", open_mic: "Open mic", band_night: "Serata band", contest: "Concorso", other: "Concerto" },
      reading: "Cerco i bandi aperti…", home: "Nella tua città", rest: "Ovunque", by: "Iscriviti entro il {date}", today: "Chiude oggi", one: "Resta 1 giorno", left: "Restano {n} giorni", noDate: "Nessuna scadenza indicata", when: "Quando: {words}", pay: "Bisogna pagare", nopay: "Iscrizione gratis", unsaid: "La pagina non parla di costi. Chiedi prima di accettare.", pays: "Compenso: {words}",
      checked: "Controllato il {date} su {site}", apply: "Iscriviti", open: "Apre {site}", more: "Mostra altri", none: "Nessun bando corrisponde. Prova un'altra città o un altro genere.", empty: "Ancora nessun bando aperto. Sigmund cerca ogni notte, torna domani.", failed: "I bandi non si sono caricati.", again: "Riprova", signin: "Accedi per vedere i bandi aperti.", count: "{n} bandi aperti", countOne: "1 bando aperto" },
    fr: { label: "La Scène", clubs: "Trouver des clubs", tab: "Appels ouverts", title: "Appels ouverts aux groupes et DJ", lead: "Des festivals, des salles et des scènes ouvertes cherchent des artistes. Sigmund vérifie chaque nuit les pages des organisateurs.", search: "Ville, pays ou style", all: "Tous", free: "Candidature gratuite",
      kinds: { festival: "Festival", support: "Première partie", residency: "Résidence", showcase: "Showcase", open_mic: "Scène ouverte", band_night: "Soirée groupes", contest: "Concours", other: "Concert" },
      reading: "Je cherche les appels ouverts…", home: "Dans ta ville", rest: "Partout", by: "Candidature avant le {date}", today: "Se termine aujourd'hui", one: "Il reste 1 jour", left: "Il reste {n} jours", noDate: "Pas de date limite indiquée", when: "Quand : {words}", pay: "Il faut payer", nopay: "Candidature gratuite", unsaid: "La page ne parle pas de frais. Demande avant d'accepter.", pays: "Cachet : {words}",
      checked: "Vérifié le {date} sur {site}", apply: "Postuler", open: "Ouvre {site}", more: "En voir plus", none: "Aucun appel ne correspond. Essaie une autre ville ou un autre style.", empty: "Pas encore d'appel ouvert. Sigmund cherche chaque nuit, reviens demain.", failed: "Les appels ouverts ne se sont pas chargés.", again: "Réessayer", signin: "Connecte-toi pour voir les appels ouverts.", count: "{n} appels ouverts", countOne: "1 appel ouvert" },
    es: { label: "El Escenario", clubs: "Buscar salas", tab: "Convocatorias", title: "Convocatorias para bandas y DJ", lead: "Festivales, salas y micros abiertos que buscan artistas. Sigmund revisa cada noche las páginas de los organizadores.", search: "Ciudad, país o estilo", all: "Todas", free: "Inscripción gratis",
      kinds: { festival: "Festival", support: "Telonero", residency: "Residencia", showcase: "Showcase", open_mic: "Micro abierto", band_night: "Noche de bandas", contest: "Concurso", other: "Concierto" },
      reading: "Buscando las convocatorias…", home: "En tu ciudad", rest: "En todas partes", by: "Inscríbete antes del {date}", today: "Se cierra hoy", one: "Queda 1 día", left: "Quedan {n} días", noDate: "Sin fecha límite indicada", when: "Cuándo: {words}", pay: "Hay que pagar", nopay: "Inscripción gratis", unsaid: "La página no habla de costes. Pregunta antes de aceptar.", pays: "Pago: {words}",
      checked: "Revisado el {date} en {site}", apply: "Inscribirme", open: "Abre {site}", more: "Ver más", none: "Ninguna convocatoria coincide. Prueba otra ciudad u otro estilo.", empty: "Aún no hay convocatorias. Sigmund busca cada noche, vuelve mañana.", failed: "Las convocatorias no se han cargado.", again: "Probar otra vez", signin: "Inicia sesión para ver las convocatorias.", count: "{n} convocatorias", countOne: "1 convocatoria" }
  };
  const lang = () => { const base = String(document.documentElement.lang || "").slice(0, 2).toLowerCase(); return WORDS[base] ? base : "en"; }, say = () => WORDS[lang()] || EN;
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const plain = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const day = (value, year = true) => new Date(value).toLocaleDateString(document.documentElement.lang || "en", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });
  const safe = value => { try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; } catch { return ""; } };
  const siteOf = value => { try { return new URL(value).hostname.replace(/^www\./, ""); } catch { return ""; } };

  let calls = null, loading = false, trouble = "", kind = "", free = false, shown = STEP;
  const tabs = el("div", "stage-tabs"), panel = el("section", "open-calls"); tabs.setAttribute("role", "tablist"); panel.id = "openCalls"; panel.hidden = true; panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", "openCallsTab");
  for (const node of [tabs, panel]) { node.setAttribute("translate", "no"); node.dataset.noTranslate = ""; }
  const clubsTab = el("button"), callsTab = el("button"); clubsTab.type = callsTab.type = "button"; callsTab.id = "openCallsTab"; callsTab.setAttribute("aria-controls", "openCalls");
  for (const tab of [clubsTab, callsTab]) tab.setAttribute("role", "tab"); tabs.append(clubsTab, callsTab);
  const title = el("h1"), lead = el("p", "open-calls__lead"), search = el("input"), pills = el("div", "open-calls__pills"), status = el("p", "open-calls__status"), list = el("div", "open-calls__list");
  search.type = "search"; search.maxLength = 80; search.autocomplete = "off"; status.setAttribute("role", "status"); panel.append(title, lead, search, pills, status, list);

  const daysLeft = value => { const now = new Date(), [y, m, d] = value.split("-").map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / DAY); };
  // The member's own town comes first; the page never says how far a call is, because the organisers' pages don't.
  const homeTown = () => plain(document.getElementById("startCity")?.value).split(",")[0].trim();
  function card(call) {
    const w = say(), node = el("article", "open-call"), head = el("div", "open-call__head"), place = [call.town, call.country].filter(Boolean).join(", "), page = safe(call.page), go = safe(call.apply) || page;
    head.append(el("span", "open-call__kind", w.kinds[call.kind] || w.kinds.other));
    const left = call.applyBy ? daysLeft(call.applyBy) : null; if (left !== null && left <= 7) head.append(el("span", "open-call__soon", left <= 0 ? w.today : left === 1 ? w.one : w.left.replace("{n}", left)));
    node.append(head, el("h3", "", call.title), el("p", "open-call__place", [plain(call.organiser) === plain(call.title) ? "" : call.organiser, place].filter(Boolean).join(" · ")));
    node.append(el("p", "open-call__by", call.applyBy ? w.by.replace("{date}", day(`${call.applyBy}T12:00:00`)) : w.noDate));
    if (call.when) node.append(el("p", "", w.when.replace("{words}", call.when)));
    if (call.genres?.length) node.append(el("p", "", call.genres.join(" · ")));
    if (call.pays) node.append(el("p", "", w.pays.replace("{words}", `“${call.pays}”`)));
    node.append(call.fee === "yes" ? el("p", "open-call__pay", call.feeWords ? `${w.pay}: “${call.feeWords}”` : w.pay) : el("p", "", call.fee === "no" ? w.nopay : w.unsaid));
    if (go) { const link = el("a", "open-call__apply", w.apply); link.href = go; link.target = "_blank"; link.rel = "noopener noreferrer"; link.setAttribute("aria-label", `${w.apply}: ${call.title}. ${w.open.replace("{site}", siteOf(go))}`); node.append(link); }
    const from = el("a", "open-call__from", w.checked.replace("{date}", day(call.seenAt)).replace("{site}", siteOf(page))); if (page) { from.href = page; from.target = "_blank"; from.rel = "noopener noreferrer"; } node.append(from);
    return node;
  }
  function pill(text, on, tap) { const node = el("button", "open-calls__pill", text); node.type = "button"; node.setAttribute("aria-pressed", String(on)); node.addEventListener("click", tap); return node; }
  function draw() {
    const w = say(); tabs.setAttribute("aria-label", w.label); clubsTab.textContent = w.clubs; callsTab.textContent = w.tab; title.textContent = w.title; lead.textContent = w.lead; search.placeholder = w.search; search.setAttribute("aria-label", w.search);
    list.replaceChildren(); pills.replaceChildren(); const ready = Array.isArray(calls) && calls.length > 0; search.hidden = pills.hidden = !ready;
    if (!ready) { status.textContent = loading ? w.reading : trouble === "signin" ? w.signin : trouble ? w.failed : calls ? w.empty : ""; if (trouble === "failed" && !loading) { const again = el("button", "open-calls__more", w.again); again.type = "button"; again.addEventListener("click", () => void load()); list.append(again); } return; }
    const kinds = [...new Set(calls.map(call => call.kind))];
    pills.append(pill(w.all, !kind && !free, () => { kind = ""; free = false; shown = STEP; draw(); }), ...(calls.some(call => call.fee === "no") ? [pill(w.free, free, () => { free = !free; shown = STEP; draw(); })] : []), ...kinds.map(name => pill(w.kinds[name] || w.kinds.other, kind === name, () => { kind = kind === name ? "" : name; shown = STEP; draw(); })));
    const words = plain(search.value).split(/\s+/).filter(Boolean), fits = calls.filter(call => (!kind || call.kind === kind) && (!free || call.fee === "no") && (!words.length || (text => words.every(word => text.includes(word)))(plain([call.title, call.organiser, call.town, call.country, w.kinds[call.kind], ...(call.genres || [])].join(" ")))));
    status.textContent = !fits.length ? w.none : fits.length === 1 ? w.countOne : w.count.replace("{n}", fits.length); if (!fits.length) return;
    const town = homeTown(), near = town ? fits.filter(call => plain(call.town) === town) : [], ordered = [...near, ...fits.filter(call => !near.includes(call))];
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
    if (open && !calls) void load(); else draw();
  }
  clubsTab.addEventListener("click", () => show(false)); callsTab.addEventListener("click", () => show(true));
  tabs.addEventListener("keydown", event => { if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return; event.preventDefault(); const open = panel.hidden; show(open); (open ? callsTab : clubsTab).focus(); });
  search.addEventListener("input", () => { shown = STEP; draw(); });
  document.getElementById("startCity")?.addEventListener("change", draw); document.getElementById("saveBookingIdentity")?.addEventListener("click", draw);
  main.prepend(tabs, panel); new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  window.danzstakOpenCalls = { show };
  show(new URLSearchParams(location.search).get("tab") === "calls", false);
})();
