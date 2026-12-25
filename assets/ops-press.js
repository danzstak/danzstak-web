// Press release results on Admin → Watch (queue OPS-PRESS; owner 2026-12-11: "so we can see who publishes";
// 2026-12-12: "need to find out what ones are good and what ones are not", "in the ops there should be press release
// results"). One call, GET /ops/press, answered only for the owner group; a tap on a release reads its outlets.
// Read only: Claude's sends and daily monitor write the numbers, this page only shows them. No email address is shown.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: { "Signal send: {sent} outlets · {yes} Yes · {published} published": "Invio Signal: {sent} testate · {yes} sì · {published} pubblicati", "Press release: {sent} outlets · {yes} Yes · {published} published": "Comunicato stampa: {sent} testate · {yes} sì · {published} pubblicati", "Wire numbers {date}, sent and bounced counted from the sends since": "Numeri del wire {date}, inviati e respinti contati dagli invii successivi", "Last check {date}: partial, {n} of {total} checked": "Ultimo controllo {date}: parziale, {n} di {total} controllate", "Last check {date}": "Ultimo controllo {date}", "Checks left: {first} first, {second} second": "Controlli rimasti: {first} primi, {second} secondi", "Checks: {list}": "Controlli: {list}", "wave {n} on {first} and {second}": "ondata {n} il {first} e il {second}", "Press releases": "Comunicati stampa", "Distributed by {by} on {date} · release date {release}": "Distribuito da {by} il {date} · uscita {release}", "Sent": "Inviati", "Yes": "Sì", "No": "No", "No answer": "Nessuna risposta", "Published": "Pubblicati", "Bounced": "Respinti", "Complaints": "Reclami", "Wave {n}: {count}": "Ondata {n}: {count}", "Yes and Published, last 14 days": "Sì e Pubblicati, ultimi 14 giorni", "Open the outlets": "Apri le testate", "Good": "Buone", "Not good": "Non buone", "Not yet": "Non ancora", "All": "Tutte", "Delivered": "Consegnati", "Pickup": "Ripresa", "Paid or mirror": "A pagamento o copie", "Real published": "Pubblicazioni vere", "Wire numbers {date}": "Numeri del wire {date}", "Wire numbers not written yet": "Numeri del wire non ancora scritti", "Published {date}": "Pubblicato il {date}", "Not found yet": "Non ancora trovato", "Said Yes {date}": "Ha detto sì il {date}", "Said No {date}": "Ha detto no il {date}", "No answer yet": "Nessuna risposta ancora", "Wave {n}": "Ondata {n}", "Sent {date}": "Inviato il {date}", "Bounced": "Respinto", "Complaint": "Reclamo", "Publisher": "Ha pubblicato", "Verified": "Ha detto sì", "Mirror copy only": "Solo copia", "Dead": "Morta", "Said No": "Ha detto no", "Ignored": "Ignorato", "Silent": "In silenzio", "{n} outlets": "{n} testate", "Loading…": "Carico…", "Couldn't load. Try again.": "Caricamento non riuscito. Riprova.", "Nothing here yet.": "Ancora niente qui.", "Close": "Chiudi", "No press releases yet.": "Ancora nessun comunicato.", "Good {n}": "Buone {n}", "Not good {n}": "Non buone {n}", "Not yet {n}": "Non ancora {n}" },
    fr: { "Signal send: {sent} outlets · {yes} Yes · {published} published": "Envoi Signal : {sent} médias · {yes} oui · {published} publiés", "Press release: {sent} outlets · {yes} Yes · {published} published": "Communiqué de presse : {sent} médias · {yes} oui · {published} publiés", "Wire numbers {date}, sent and bounced counted from the sends since": "Chiffres du fil {date}, envoyés et rejetés comptés depuis les envois suivants", "Last check {date}: partial, {n} of {total} checked": "Dernier contrôle {date} : partiel, {n} sur {total} vérifiés", "Last check {date}": "Dernier contrôle {date}", "Checks left: {first} first, {second} second": "Contrôles restants : {first} premiers, {second} seconds", "Checks: {list}": "Contrôles : {list}", "wave {n} on {first} and {second}": "vague {n} le {first} et le {second}", "Press releases": "Communiqués de presse", "Distributed by {by} on {date} · release date {release}": "Diffusé par {by} le {date} · sortie le {release}", "Sent": "Envoyés", "Yes": "Oui", "No": "Non", "No answer": "Sans réponse", "Published": "Publiés", "Bounced": "Rejetés", "Complaints": "Plaintes", "Wave {n}: {count}": "Vague {n} : {count}", "Yes and Published, last 14 days": "Oui et Publiés, 14 derniers jours", "Open the outlets": "Ouvrir les médias", "Good": "Bons", "Not good": "Pas bons", "Not yet": "Pas encore", "All": "Tous", "Delivered": "Remis", "Pickup": "Reprise", "Paid or mirror": "Payants ou copies", "Real published": "Vraies publications", "Wire numbers {date}": "Chiffres du fil {date}", "Wire numbers not written yet": "Chiffres du fil pas encore écrits", "Published {date}": "Publié le {date}", "Not found yet": "Pas encore trouvé", "Said Yes {date}": "A dit oui le {date}", "Said No {date}": "A dit non le {date}", "No answer yet": "Pas encore de réponse", "Wave {n}": "Vague {n}", "Sent {date}": "Envoyé le {date}", "Complaint": "Plainte", "Publisher": "A publié", "Verified": "A dit oui", "Mirror copy only": "Copie seulement", "Dead": "Morte", "Said No": "A dit non", "Ignored": "Ignoré", "Silent": "Silencieux", "{n} outlets": "{n} médias", "Loading…": "Chargement…", "Couldn't load. Try again.": "Échec du chargement. Réessaie.", "Nothing here yet.": "Rien ici pour l'instant.", "Close": "Fermer", "No press releases yet.": "Pas encore de communiqué.", "Good {n}": "Bons {n}", "Not good {n}": "Pas bons {n}", "Not yet {n}": "Pas encore {n}" },
    es: { "Signal send: {sent} outlets · {yes} Yes · {published} published": "Envío Signal: {sent} medios · {yes} sí · {published} publicadas", "Press release: {sent} outlets · {yes} Yes · {published} published": "Nota de prensa: {sent} medios · {yes} sí · {published} publicadas", "Wire numbers {date}, sent and bounced counted from the sends since": "Cifras del cable {date}, enviadas y rebotadas contadas desde los envíos posteriores", "Last check {date}: partial, {n} of {total} checked": "Última revisión {date}: parcial, {n} de {total} revisados", "Last check {date}": "Última revisión {date}", "Checks left: {first} first, {second} second": "Revisiones pendientes: {first} primeras, {second} segundas", "Checks: {list}": "Revisiones: {list}", "wave {n} on {first} and {second}": "oleada {n} el {first} y el {second}", "Press releases": "Notas de prensa", "Distributed by {by} on {date} · release date {release}": "Distribuida por {by} el {date} · fecha de salida {release}", "Sent": "Enviadas", "Yes": "Sí", "No": "No", "No answer": "Sin respuesta", "Published": "Publicadas", "Bounced": "Rebotadas", "Complaints": "Quejas", "Wave {n}: {count}": "Oleada {n}: {count}", "Yes and Published, last 14 days": "Sí y Publicadas, últimos 14 días", "Open the outlets": "Abrir los medios", "Good": "Buenos", "Not good": "No buenos", "Not yet": "Aún no", "All": "Todos", "Delivered": "Entregadas", "Pickup": "Recogida", "Paid or mirror": "De pago o copias", "Real published": "Publicaciones reales", "Wire numbers {date}": "Cifras del cable {date}", "Wire numbers not written yet": "Cifras del cable aún sin escribir", "Published {date}": "Publicada el {date}", "Not found yet": "Aún no encontrada", "Said Yes {date}": "Dijo sí el {date}", "Said No {date}": "Dijo no el {date}", "No answer yet": "Aún sin respuesta", "Wave {n}": "Oleada {n}", "Sent {date}": "Enviada el {date}", "Complaint": "Queja", "Publisher": "Publicó", "Verified": "Dijo sí", "Mirror copy only": "Solo copia", "Dead": "Muerto", "Said No": "Dijo no", "Ignored": "Ignorada", "Silent": "En silencio", "{n} outlets": "{n} medios", "Loading…": "Cargando…", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "Nothing here yet.": "Aún no hay nada aquí.", "Close": "Cerrar", "No press releases yet.": "Aún no hay notas de prensa.", "Good {n}": "Buenos {n}", "Not good {n}": "No buenos {n}", "Not yet {n}": "Aún no {n}" }
  };
  // The bounced row word in Italian differs from the count heading only by number; both fall back to English.
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const number = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? "--" : new Intl.NumberFormat(lang).format(Number(value));
  const percent = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? "--" : `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(Number(value))}%`;
  const day = iso => { const time = Date.parse(iso && iso.length === 10 ? `${iso}T12:00:00Z` : iso || ""); return Number.isFinite(time) ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(time)) : ""; };
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const api = path => fetch(`${API}${path}`, { credentials: "include", cache: "no-store" });
  const GRADE_WORDS = { publisher: "Publisher", verified: "Verified", mirror: "Mirror copy only", dead: "Dead", no: "Said No", ignored: "Ignored", silent: "Silent" };
  const GROUP_WORDS = { good: "Good", not_good: "Not good", not_yet: "Not yet" };

  // Two lines over 14 days: Yes (solid) and Published (accent).
  function lines(yes, published) {
    const all = [...(yes || []), ...(published || [])];
    if (!all.length) return null;
    const max = Math.max(1, ...all), width = 100, height = 28;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true"); svg.classList.add("ops-spark", "ops-press__spark");
    for (const [series, kind] of [[yes, "yes"], [published, "published"]]) {
      if (!series?.length) continue;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      line.setAttribute("points", series.map((value, index) => `${(index / Math.max(1, series.length - 1) * width).toFixed(1)},${(height - 2 - value / max * (height - 4)).toFixed(1)}`).join(" "));
      line.classList.add(`ops-press__line--${kind}`);
      svg.append(line);
    }
    return svg;
  }

  function stat(label, value) {
    const node = el("div", "ops-press__stat");
    node.append(el("span", "ops-press__stat-label", label), el("strong", "ops-press__stat-value", number(value)));
    return node;
  }

  function card(release) {
    const node = el("article", "ops-press__card");
    node.append(el("h3", "ops-press__title", release.title));
    node.append(el("p", "ops-press__meta", t("Distributed by {by} on {date} · release date {release}", { by: release.distributedBy, date: day(release.distributedOn), release: day(release.releaseDate) })));
    if (release.waves?.length) node.append(el("p", "ops-press__waves", release.waves.map(wave => t("Wave {n}: {count}", { n: wave.wave, count: number(wave.sent) })).join(" · ")));
    // The same release as it went out: the held wave(s) as a Signal send, the FOR IMMEDIATE RELEASE wave(s) as a press release.
    for (const part of release.campaigns || []) node.append(el("p", "ops-press__campaign ops-press__meta", t(part.kind === "press" ? "Press release: {sent} outlets · {yes} Yes · {published} published" : "Signal send: {sent} outlets · {yes} Yes · {published} published", { sent: number(part.sent), yes: number(part.yes), published: number(part.published) })));
    // When the published search runs (owner 12 Dec: 3 and 7 days after a wave may be published).
    const checks = (release.waves || []).filter(wave => wave.firstCheck).map(wave => t("wave {n} on {first} and {second}", { n: wave.wave, first: day(wave.firstCheck), second: day(wave.secondCheck) }));
    if (checks.length) node.append(el("p", "ops-press__checks ops-press__meta", t("Checks: {list}", { list: checks.join(" · ") })));
    const grid = el("div", "ops-press__stats");
    grid.append(stat(t("Sent"), release.sent), stat(t("Yes"), release.yes), stat(t("No"), release.no), stat(t("No answer"), release.noAnswer), stat(t("Published"), release.published), stat(t("Bounced"), release.bounced), stat(t("Complaints"), release.complaints));
    node.append(grid);
    const grades = el("p", "ops-press__grades");
    grades.append(el("span", "ops-press__grade ops-press__grade--good", t("Good {n}", { n: number(release.good) })), el("span", "ops-press__grade ops-press__grade--not_good", t("Not good {n}", { n: number(release.notGood) })), el("span", "ops-press__grade ops-press__grade--not_yet", t("Not yet {n}", { n: number(release.notYet) })));
    node.append(grades);
    const spark = lines(release.yesSeries, release.publishedSeries);
    if (spark) { const caption = el("p", "ops-press__caption", t("Yes and Published, last 14 days")); node.append(spark, caption); }
    const open = el("button", "ds-btn ds-btn--quiet ops-press__open", t("Open the outlets"));
    open.type = "button";
    open.addEventListener("click", () => openRelease(release));
    node.append(open);
    return node;
  }

  // The outlets sheet: wire numbers on top, a Good / Not good / Not yet filter, then one row per outlet.
  let sheet = null, rows = [], filter = "all", releaseId = "", opener = null;
  function buildSheet() {
    sheet = el("div", "ops-give ops-press__sheet-wrap");
    sheet.id = "opsPress"; sheet.hidden = true;
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-labelledby", "opsPressTitle");
    const box = el("div", "ops-give__sheet ops-list__sheet");
    const head = el("div", "ops-give__head");
    const title = el("h2", "ops-give__title"); title.id = "opsPressTitle";
    const close = el("button", "ds-icon-btn"); close.type = "button"; close.id = "opsPressClose"; close.setAttribute("aria-label", t("Close"));
    close.innerHTML = '<svg class="ds-icon" aria-hidden="true"><use href="assets/icons.svg#x"></use></svg>';
    close.addEventListener("click", closeSheet);
    head.append(title, close);
    const wire = el("div", "ops-press__wire"); wire.id = "opsPressWire";
    const pills = el("div", "ops-press__filters"); pills.setAttribute("role", "group");
    for (const key of ["all", "good", "not_good", "not_yet"]) {
      const pill = el("button", "ops-press__filter", t(key === "all" ? "All" : GROUP_WORDS[key]));
      pill.type = "button"; pill.dataset.filter = key; pill.setAttribute("aria-pressed", String(key === filter));
      pill.addEventListener("click", () => { filter = key; for (const other of pills.children) other.setAttribute("aria-pressed", String(other.dataset.filter === key)); draw(); });
      pills.append(pill);
    }
    const count = el("p", "ops-give__status"); count.id = "opsPressCount"; count.setAttribute("aria-live", "polite");
    const list = el("ul", "ops-list__rows"); list.id = "opsPressRows";
    box.append(head, wire, pills, count, list);
    sheet.append(box);
    sheet.addEventListener("click", event => { if (event.target === sheet) closeSheet(); });
    document.addEventListener("keydown", event => { if (event.key === "Escape" && sheet && !sheet.hidden) closeSheet(); });
    (document.querySelector("#opsMain") || document.body).append(sheet);
  }
  function wireLine(wire) {
    const box = document.getElementById("opsPressWire");
    if (!wire) { box.replaceChildren(el("p", "ops-note", t("Wire numbers not written yet"))); return; }
    const grid = el("div", "ops-press__stats ops-press__stats--wire");
    const cell = (label, value) => { const node = el("div", "ops-press__stat"); node.append(el("span", "ops-press__stat-label", label), el("strong", "ops-press__stat-value", value)); return node; };
    grid.append(cell(t("Sent"), number(wire.sent)), cell(t("Delivered"), percent(wire.deliveredPct)), cell(t("Bounced"), number(wire.bounced)), cell(t("Yes"), number(wire.yes)), cell(t("Real published"), number(wire.published)), cell(t("Pickup"), percent(wire.pickupPct)), cell(t("Paid or mirror"), number(wire.mirror)));
    const pickup = !wire.pickupRunAt ? null : el("p", "ops-press__caption", wire.pickupLeft > 0
      ? t("Last check {date}: partial, {n} of {total} checked", { date: day(wire.pickupRunAt), n: wire.pickupChecked || 0, total: (wire.pickupChecked || 0) + wire.pickupLeft })
      : t("Last check {date}", { date: day(wire.pickupRunAt) }));
    const left = wire.pickupFirstLeft === undefined && wire.pickupSecondLeft === undefined ? null
      : el("p", "ops-press__caption", t("Checks left: {first} first, {second} second", { first: number(wire.pickupFirstLeft || 0), second: number(wire.pickupSecondLeft || 0) }));
    box.replaceChildren(el("p", "ops-press__caption", wire.stale ? t("Wire numbers {date}, sent and bounced counted from the sends since", { date: day(wire.updatedAt) }) : t("Wire numbers {date}", { date: day(wire.updatedAt) })), grid, ...(pickup ? [pickup] : []), ...(left ? [left] : []));
  }
  function row(outlet) {
    const item = el("li", "ops-list__row ops-press__row");
    const top = el("div", "ops-press__row-top");
    top.append(el("strong", "ops-list__name", outlet.name || outlet.host), el("span", `ops-press__grade ops-press__grade--${outlet.group}`, `${t(GROUP_WORDS[outlet.group] || "Not yet")} · ${t(GRADE_WORDS[outlet.grade] || "Silent")}`));
    item.append(top);
    if (outlet.gradeWhy) item.append(el("span", "ops-press__why", outlet.gradeWhy));
    const answer = outlet.answer === "yes" ? t("Said Yes {date}", { date: day(outlet.answeredAt) }) : outlet.answer === "no" ? t("Said No {date}", { date: day(outlet.answeredAt) }) : t("No answer yet");
    item.append(el("span", "ops-list__meta", [outlet.host, (outlet.language || "").toUpperCase(), outlet.region, t("Wave {n}", { n: outlet.wave }), outlet.sentAt ? t("Sent {date}", { date: day(outlet.sentAt) }) : "", answer, outlet.bounced ? t("Bounced") : "", outlet.complaint ? t("Complaint") : ""].filter(Boolean).join(" · ")));
    if (outlet.published?.url) {
      const link = el("a", "ops-press__piece", t("Published {date}", { date: day(outlet.published.publishedAt) }));
      link.href = outlet.published.url; link.target = "_blank"; link.rel = "noopener noreferrer";
      item.append(link);
    } else item.append(el("span", "ops-list__meta", t("Not found yet")));
    return item;
  }
  function draw() {
    const shown = rows.filter(outlet => filter === "all" || outlet.group === filter);
    document.getElementById("opsPressRows").replaceChildren(...shown.map(row));
    document.getElementById("opsPressCount").textContent = shown.length ? t("{n} outlets", { n: number(shown.length) }) : t("Nothing here yet.");
  }
  async function openRelease(release) {
    if (!sheet) buildSheet();
    opener = document.activeElement;
    releaseId = release.id; rows = []; filter = "all";
    for (const pill of document.querySelectorAll(".ops-press__filter")) pill.setAttribute("aria-pressed", String(pill.dataset.filter === "all"));
    document.getElementById("opsPressTitle").textContent = release.title;
    wireLine(release.wire);
    document.getElementById("opsPressRows").replaceChildren();
    document.getElementById("opsPressCount").textContent = t("Loading…");
    sheet.hidden = false;
    document.body.classList.add("ops-sheet-open");
    document.getElementById("opsPressClose").focus();
    try {
      const reply = await api(`/ops/press?release=${encodeURIComponent(release.id)}`);
      if (!reply.ok) throw new Error("press");
      const data = await reply.json();
      if (releaseId !== release.id) return;
      rows = Array.isArray(data.outlets) ? data.outlets : [];
      wireLine(data.summary?.wire || release.wire);
      draw();
    } catch { document.getElementById("opsPressCount").textContent = t("Couldn't load. Try again."); }
  }
  function closeSheet() { if (!sheet) return; sheet.hidden = true; releaseId = ""; document.body.classList.remove("ops-sheet-open"); opener?.focus?.({ preventScroll: true }); }

  // The panel: drawn at once with a loading line, filled when /ops/press answers.
  function section() {
    const wrap = el("section", "ops-section ops-press");
    const heading = el("h2", "ops-section__title", t("Press releases"));
    heading.id = "ops-press-releases";
    wrap.setAttribute("aria-labelledby", heading.id);
    const body = el("div", "ops-press__body");
    body.append(el("p", "ops-note", t("Loading…")));
    wrap.append(heading, body);
    api("/ops/press").then(reply => reply.ok ? reply.json() : Promise.reject(new Error("press"))).then(data => {
      const releases = Array.isArray(data.releases) ? data.releases : [];
      body.replaceChildren(...(releases.length ? releases.map(card) : [el("p", "ops-note", t("No press releases yet."))]));
    }).catch(() => body.replaceChildren(el("p", "ops-note", t("Couldn't load. Try again."))));
    return wrap;
  }
  window.danzstakOpsPress = { section, t };
})();
