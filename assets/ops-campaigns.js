// Campaign results on Admin → Watch (queue CAMPAIGN-RESULTS; owner 16 Dec 2026: "In the adminops there should be a whole
// newsletter tracking of results", "Sigmund needs to be able to correlate the variations in the data and pick and choose
// which types of releases get the most interaction", "Correlations of variables", "Keep data on all campaigns").
// GET /ops/campaigns lists every campaign; a tap opens one (or all of them) broken down by one variable, or two crossed,
// with Sigmund's lessons. Read only, owner group only, counts only: no address is ever shown. Times: San Francisco.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: { "Stop": "Stop", "Tap again to stop": "Tocca di nuovo per fermare", "Going out": "In invio", "Carries on tomorrow": "Riprende domani", "Stopped by you": "Fermata da te", "That didn't work. Try again.": "Non è riuscito. Riprova.", "Campaign results": "Risultati delle campagne", "All campaigns": "Tutte le campagne", "Open the breakdown": "Apri il dettaglio", "Sends": "Invii", "Delivered": "Consegnati", "Opened": "Aperti", "Clicked": "Clic", "Replied": "Risposte", "Yes": "Sì", "Published": "Pubblicati", "Bounced": "Respinti", "Interacted": "Interazioni", "Opens and clicks not tracked on this one": "Aperture e clic non tracciati per questa", "Opens and clicks tracked": "Aperture e clic tracciati", "Sent {first} to {last}": "Inviata dal {first} al {last}", "Sent {first}": "Inviata il {first}", "Press release": "Comunicato stampa", "Signal send": "Invio Signal", "Newsletter": "Newsletter", "Card": "Cartolina", "Outreach": "Contatti", "Kind": "Tipo", "Campaign": "Campagna", "Version": "Versione", "Language": "Lingua", "Region": "Regione", "Audience": "Pubblico", "Wave": "Ondata", "Hour (San Francisco)": "Ora (San Francisco)", "Weekday": "Giorno", "Cross with": "Incrocia con", "None": "Nessuno", "Not known": "Non noto", "{n} sends": "{n} invii", "Small group, under {n} delivered": "Gruppo piccolo, meno di {n} consegnati", "What Sigmund sees so far": "Cosa vede Sigmund finora", "{label} {value}: {rate}% interacted, {rest}% for the rest ({size} delivered).": "{label} {value}: {rate}% di interazioni, {rest}% per gli altri ({size} consegnati).", "{label} {value}: {rate}% bounced, {rest}% for the rest ({size} sent).": "{label} {value}: {rate}% respinti, {rest}% per gli altri ({size} inviati).", "Clear.": "Chiaro.", "May be chance.": "Potrebbe essere un caso.", "Not enough sends yet. Sigmund compares groups once each has {n} delivered.": "Non ancora abbastanza invii. Sigmund confronta i gruppi quando ognuno ha {n} consegnati.", "Next send, Sigmund would try: {list}. Every send still waits for your yes.": "Per il prossimo invio Sigmund proverebbe: {list}. Ogni invio aspetta sempre il tuo sì.", "No clear winner yet: Sigmund would send two versions side by side. Every send still waits for your yes.": "Ancora nessun vincitore chiaro: Sigmund invierebbe due versioni affiancate. Ogni invio aspetta sempre il tuo sì.", "DanzStak's own newsletters": "Le newsletter di DanzStak", "{sent} sent · {opens} opens · {tapped} taps · {unsubs} unsubscribed": "{sent} inviate · {opens} aperture · {tapped} tocchi · {unsubs} disiscritti", "Loading…": "Carico…", "Couldn't load. Try again.": "Caricamento non riuscito. Riprova.", "No campaigns yet.": "Ancora nessuna campagna.", "Close": "Chiudi", "Rates are over delivered sends; bounces over sends. Clicks are the firm measure; opens are a guide.": "Le percentuali sono sui consegnati; i respinti sugli invii. I clic sono la misura certa; le aperture sono un'indicazione." },
    fr: { "Stop": "Arrêter", "Tap again to stop": "Touchez encore pour arrêter", "Going out": "Envoi en cours", "Carries on tomorrow": "Reprend demain", "Stopped by you": "Arrêtée par vous", "That didn't work. Try again.": "Ça n'a pas marché. Réessayez.", "Campaign results": "Résultats des campagnes", "All campaigns": "Toutes les campagnes", "Open the breakdown": "Ouvrir le détail", "Sends": "Envois", "Delivered": "Remis", "Opened": "Ouverts", "Clicked": "Clics", "Replied": "Réponses", "Yes": "Oui", "Published": "Publiés", "Bounced": "Rejetés", "Interacted": "Interactions", "Opens and clicks not tracked on this one": "Ouvertures et clics non suivis pour celle-ci", "Opens and clicks tracked": "Ouvertures et clics suivis", "Sent {first} to {last}": "Envoyée du {first} au {last}", "Sent {first}": "Envoyée le {first}", "Press release": "Communiqué de presse", "Signal send": "Envoi Signal", "Newsletter": "Newsletter", "Card": "Carte", "Outreach": "Prospection", "Kind": "Type", "Campaign": "Campagne", "Version": "Version", "Language": "Langue", "Region": "Région", "Audience": "Public", "Wave": "Vague", "Hour (San Francisco)": "Heure (San Francisco)", "Weekday": "Jour", "Cross with": "Croiser avec", "None": "Aucun", "Not known": "Inconnu", "{n} sends": "{n} envois", "Small group, under {n} delivered": "Petit groupe, moins de {n} remis", "What Sigmund sees so far": "Ce que Sigmund voit pour l'instant", "{label} {value}: {rate}% interacted, {rest}% for the rest ({size} delivered).": "{label} {value} : {rate} % d'interactions, {rest} % pour le reste ({size} remis).", "{label} {value}: {rate}% bounced, {rest}% for the rest ({size} sent).": "{label} {value} : {rate} % rejetés, {rest} % pour le reste ({size} envoyés).", "Clear.": "Net.", "May be chance.": "Peut-être le hasard.", "Not enough sends yet. Sigmund compares groups once each has {n} delivered.": "Pas encore assez d'envois. Sigmund compare les groupes dès que chacun a {n} remis.", "Next send, Sigmund would try: {list}. Every send still waits for your yes.": "Pour le prochain envoi, Sigmund essaierait : {list}. Chaque envoi attend toujours ton oui.", "No clear winner yet: Sigmund would send two versions side by side. Every send still waits for your yes.": "Pas encore de gagnant net : Sigmund enverrait deux versions côte à côte. Chaque envoi attend toujours ton oui.", "DanzStak's own newsletters": "Les newsletters de DanzStak", "{sent} sent · {opens} opens · {tapped} taps · {unsubs} unsubscribed": "{sent} envoyées · {opens} ouvertures · {tapped} clics · {unsubs} désinscrits", "Loading…": "Chargement…", "Couldn't load. Try again.": "Échec du chargement. Réessaie.", "No campaigns yet.": "Pas encore de campagne.", "Close": "Fermer", "Rates are over delivered sends; bounces over sends. Clicks are the firm measure; opens are a guide.": "Les taux portent sur les envois remis ; les rejets sur les envois. Les clics sont la mesure fiable ; les ouvertures sont un indice." },
    es: { "Stop": "Detener", "Tap again to stop": "Toca otra vez para detener", "Going out": "Enviando", "Carries on tomorrow": "Sigue mañana", "Stopped by you": "Detenido por ti", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.", "Campaign results": "Resultados de las campañas", "All campaigns": "Todas las campañas", "Open the breakdown": "Abrir el detalle", "Sends": "Envíos", "Delivered": "Entregados", "Opened": "Abiertos", "Clicked": "Clics", "Replied": "Respuestas", "Yes": "Sí", "Published": "Publicados", "Bounced": "Rebotados", "Interacted": "Interacciones", "Opens and clicks not tracked on this one": "Aperturas y clics no medidos en esta", "Opens and clicks tracked": "Aperturas y clics medidos", "Sent {first} to {last}": "Enviada del {first} al {last}", "Sent {first}": "Enviada el {first}", "Press release": "Nota de prensa", "Signal send": "Envío Signal", "Newsletter": "Boletín", "Card": "Tarjeta", "Outreach": "Contactos", "Kind": "Tipo", "Campaign": "Campaña", "Version": "Versión", "Language": "Idioma", "Region": "Región", "Audience": "Público", "Wave": "Oleada", "Hour (San Francisco)": "Hora (San Francisco)", "Weekday": "Día", "Cross with": "Cruzar con", "None": "Ninguno", "Not known": "Desconocido", "{n} sends": "{n} envíos", "Small group, under {n} delivered": "Grupo pequeño, menos de {n} entregados", "What Sigmund sees so far": "Lo que Sigmund ve hasta ahora", "{label} {value}: {rate}% interacted, {rest}% for the rest ({size} delivered).": "{label} {value}: {rate} % de interacciones, {rest} % para el resto ({size} entregados).", "{label} {value}: {rate}% bounced, {rest}% for the rest ({size} sent).": "{label} {value}: {rate} % rebotados, {rest} % para el resto ({size} enviados).", "Clear.": "Claro.", "May be chance.": "Puede ser casualidad.", "Not enough sends yet. Sigmund compares groups once each has {n} delivered.": "Aún no hay suficientes envíos. Sigmund compara los grupos cuando cada uno tiene {n} entregados.", "Next send, Sigmund would try: {list}. Every send still waits for your yes.": "Para el próximo envío, Sigmund probaría: {list}. Cada envío sigue esperando tu sí.", "No clear winner yet: Sigmund would send two versions side by side. Every send still waits for your yes.": "Aún no hay un ganador claro: Sigmund enviaría dos versiones lado a lado. Cada envío sigue esperando tu sí.", "DanzStak's own newsletters": "Los boletines de DanzStak", "{sent} sent · {opens} opens · {tapped} taps · {unsubs} unsubscribed": "{sent} enviados · {opens} aperturas · {tapped} toques · {unsubs} bajas", "Loading…": "Cargando…", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "No campaigns yet.": "Aún no hay campañas.", "Close": "Cerrar", "Rates are over delivered sends; bounces over sends. Clicks are the firm measure; opens are a guide.": "Los porcentajes son sobre los entregados; los rebotes sobre los envíos. Los clics son la medida firme; las aperturas, una guía." }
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
  const percent = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? "--" : `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(Number(value))}%`;
  // Owner 14 Dec: "its always san francisco time".
  const day = iso => { const time = Date.parse(iso || ""); return Number.isFinite(time) ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", timeZone: "America/Los_Angeles" }).format(new Date(time)) : ""; };
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const api = path => fetch(`${API}${path}`, { credentials: "include", cache: "no-store" });
  const KIND_WORDS = { press: "Press release", signal: "Signal send", news: "Newsletter", card: "Card", outreach: "Outreach" };
  const DIMENSION_WORDS = { kind: "Kind", campaign: "Campaign", version: "Version", language: "Language", region: "Region", audience: "Audience", wave: "Wave", hour: "Hour (San Francisco)", weekday: "Weekday" };
  const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  let campaignTitles = {};
  // A group's value in words: kinds and weekdays translated, a language code as its name, "" as "Not known".
  function valueWords(dimension, value) {
    if (!value) return t("Not known");
    if (dimension === "kind") return t(KIND_WORDS[value] || value);
    if (dimension === "campaign") return campaignTitles[value] || value;
    if (dimension === "weekday" && value in WEEKDAYS) return new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 10, 1 + WEEKDAYS[value])));
    if (dimension === "language") { try { return new Intl.DisplayNames([lang], { type: "language" }).of(value) || value; } catch { return value; } }
    return value;
  }

  function stat(label, value) {
    const node = el("div", "ops-press__stat");
    node.append(el("span", "ops-press__stat-label", label), el("strong", "ops-press__stat-value", value));
    return node;
  }
  function stats(totals) {
    const grid = el("div", "ops-press__stats");
    const r = totals.rates || {};
    grid.append(stat(t("Sends"), number(totals.sends)), stat(t("Delivered"), percent(r.delivered)), stat(t("Opened"), percent(r.opened)), stat(t("Clicked"), percent(r.clicked)), stat(t("Replied"), number(totals.replied)), stat(t("Yes"), number(totals.yes)), stat(t("Published"), number(totals.published)), stat(t("Bounced"), percent(r.bounced)));
    return grid;
  }
  function card(item, all = false) {
    const node = el("article", "ops-press__card ops-camp__card");
    node.append(el("h3", "ops-press__title", all ? t("All campaigns") : item.title || item.id));
    if (!all) {
      const when = item.firstSentAt ? (day(item.firstSentAt) === day(item.lastSentAt) ? t("Sent {first}", { first: day(item.firstSentAt) }) : t("Sent {first} to {last}", { first: day(item.firstSentAt), last: day(item.lastSentAt) })) : "";
      node.append(el("p", "ops-press__meta", [t(KIND_WORDS[item.kind] || "Outreach"), when, t(item.tracked ? "Opens and clicks tracked" : "Opens and clicks not tracked on this one")].filter(Boolean).join(" · ")));
    }
    node.append(stats(item));
    const open = el("button", "ds-btn ds-btn--quiet ops-camp__open", t("Open the breakdown"));
    open.type = "button";
    open.addEventListener("click", () => openCampaign(all ? { id: "all", title: t("All campaigns") } : item));
    node.append(open);
    return node;
  }

  // The breakdown sheet: Sigmund's lessons, a variable to group by, an optional second one to cross with, the groups.
  let sheet = null, current = null, by = "version", crossWith = "", minGroup = 30, opener = null, data = null;
  function pills(id, options, selected, choose) {
    const box = el("div", "ops-press__filters ops-camp__pills"); box.id = id; box.setAttribute("role", "group");
    for (const key of options) {
      const pill = el("button", "ops-press__filter", key ? t(DIMENSION_WORDS[key]) : t("None"));
      pill.type = "button"; pill.dataset.key = key; pill.setAttribute("aria-pressed", String(key === selected));
      pill.addEventListener("click", () => choose(key));
      box.append(pill);
    }
    return box;
  }
  function buildSheet() {
    sheet = el("div", "ops-give ops-camp__sheet-wrap");
    sheet.id = "opsCampaigns"; sheet.hidden = true;
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-labelledby", "opsCampaignsTitle");
    const box = el("div", "ops-give__sheet ops-list__sheet");
    const head = el("div", "ops-give__head");
    const title = el("h2", "ops-give__title"); title.id = "opsCampaignsTitle";
    const close = el("button", "ds-icon-btn"); close.type = "button"; close.id = "opsCampaignsClose"; close.setAttribute("aria-label", t("Close"));
    close.innerHTML = '<svg class="ds-icon" aria-hidden="true"><use href="assets/icons.svg#x"></use></svg>';
    close.addEventListener("click", closeSheet);
    head.append(title, close);
    const lessons = el("div", "ops-camp__lessons"); lessons.id = "opsCampaignsLessons";
    const byBox = el("div", "ops-camp__by"); byBox.id = "opsCampaignsBy";
    const crossBox = el("div", "ops-camp__by"); crossBox.id = "opsCampaignsCross";
    const status = el("p", "ops-give__status"); status.id = "opsCampaignsStatus"; status.setAttribute("aria-live", "polite");
    const note = el("p", "ops-press__caption", t("Rates are over delivered sends; bounces over sends. Clicks are the firm measure; opens are a guide."));
    const list = el("ul", "ops-list__rows"); list.id = "opsCampaignsRows";
    box.append(head, lessons, byBox, crossBox, note, status, list);
    sheet.append(box);
    sheet.addEventListener("click", event => { if (event.target === sheet) closeSheet(); });
    document.addEventListener("keydown", event => { if (event.key === "Escape" && sheet && !sheet.hidden) closeSheet(); });
    (document.querySelector("#opsMain") || document.body).append(sheet);
  }
  function dimensions() { return ["kind", "version", "language", "region", "audience", "wave", "hour", "weekday", ...(current?.id === "all" ? ["campaign"] : [])]; }
  function drawPickers() {
    const choices = dimensions();
    document.getElementById("opsCampaignsBy").replaceChildren(pills("opsCampaignsByPills", choices, by, key => { by = key; if (crossWith === key) crossWith = ""; load(); }));
    const cross = el("div", "ops-camp__cross");
    cross.append(el("span", "ops-press__caption", t("Cross with")), pills("opsCampaignsCrossPills", ["", ...choices.filter(key => key !== by)], crossWith, key => { crossWith = key; load(); }));
    document.getElementById("opsCampaignsCross").replaceChildren(cross);
  }
  function lessonLine(lesson) {
    const words = lesson.about === "bounces" ? "{label} {value}: {rate}% bounced, {rest}% for the rest ({size} sent)." : "{label} {value}: {rate}% interacted, {rest}% for the rest ({size} delivered).";
    const line = el("li", `ops-camp__lesson${lesson.clear ? " ops-camp__lesson--clear" : ""}`);
    line.textContent = `${t(words, { label: t(DIMENSION_WORDS[lesson.dimension] || lesson.dimension), value: valueWords(lesson.dimension, lesson.value), rate: number(lesson.rate), rest: number(lesson.rest), size: number(lesson.size) })} ${t(lesson.clear ? "Clear." : "May be chance.")}`;
    return line;
  }
  function drawLessons() {
    const box = document.getElementById("opsCampaignsLessons");
    const lessons = Array.isArray(data?.lessons) ? data.lessons.slice(0, 6) : [];
    const parts = [el("h3", "ops-camp__lessons-title", t("What Sigmund sees so far"))];
    if (!lessons.length) parts.push(el("p", "ops-press__meta", t("Not enough sends yet. Sigmund compares groups once each has {n} delivered.", { n: number(minGroup) })));
    else { const list = el("ul", "ops-camp__lesson-list"); list.append(...lessons.map(lessonLine)); parts.push(list); }
    const next = data?.next;
    if (next) {
      const picks = ["kind", "version", "audience", "hour", "weekday"].filter(key => next[key]).map(key => `${t(DIMENSION_WORDS[key])} ${valueWords(key, next[key])}`);
      parts.push(el("p", "ops-camp__next", picks.length ? t("Next send, Sigmund would try: {list}. Every send still waits for your yes.", { list: picks.join(" · ") }) : t("No clear winner yet: Sigmund would send two versions side by side. Every send still waits for your yes.")));
    }
    box.replaceChildren(...parts);
  }
  function groupRow(group, label) {
    const item = el("li", "ops-camp__row");
    const top = el("div", "ops-press__row-top");
    top.append(el("strong", "ops-list__name", label), el("span", "ops-list__meta", t("{n} sends", { n: number(group.sends) })));
    item.append(top);
    const r = group.rates || {};
    item.append(el("span", "ops-list__meta ops-camp__rates", [`${t("Delivered")} ${percent(r.delivered)}`, `${t("Opened")} ${percent(r.opened)}`, `${t("Clicked")} ${percent(r.clicked)}`, `${t("Replied")} ${percent(r.replied)}`, `${t("Yes")} ${percent(r.yes)}`, `${t("Published")} ${percent(r.published)}`, `${t("Bounced")} ${percent(r.bounced)}`].join(" · ")));
    // The interaction bar: how much of the group did something (clicked, replied, said Yes, published).
    const bar = el("span", "ops-camp__bar"); bar.setAttribute("aria-hidden", "true");
    const fill = el("span", "ops-camp__bar-fill"); fill.style.width = `${Math.max(0, Math.min(100, Number(r.interacted) || 0))}%`;
    bar.append(fill);
    item.append(bar, el("span", "ops-list__meta", `${t("Interacted")} ${percent(r.interacted)}`));
    if (group.delivered < minGroup) item.append(el("span", "ops-list__meta ops-camp__small", t("Small group, under {n} delivered", { n: number(minGroup) })));
    return item;
  }
  function drawGroups() {
    const list = document.getElementById("opsCampaignsRows");
    if (data?.cross?.cells) {
      const { first, second, cells } = data.cross;
      list.replaceChildren(...cells.map(cell => groupRow(cell, `${valueWords(first, cell[first])} · ${valueWords(second, cell[second])}`)));
      document.getElementById("opsCampaignsStatus").textContent = "";
      return;
    }
    const groups = data?.breakdowns?.[by] || [];
    list.replaceChildren(...groups.map(group => groupRow(group, valueWords(by, group.value))));
    document.getElementById("opsCampaignsStatus").textContent = groups.length ? "" : t("No campaigns yet.");
  }
  async function load() {
    drawPickers();
    const id = current.id, status = document.getElementById("opsCampaignsStatus");
    status.textContent = t("Loading…");
    try {
      const reply = await api(`/ops/campaigns?id=${encodeURIComponent(id)}${crossWith ? `&cross=${encodeURIComponent(`${by},${crossWith}`)}` : ""}`);
      if (!reply.ok) throw new Error("campaigns");
      const answer = await reply.json();
      if (current?.id !== id) return;
      data = answer; minGroup = Number(answer.minGroup) || minGroup;
      drawLessons(); drawGroups();
    } catch { status.textContent = t("Couldn't load. Try again."); }
  }
  function openCampaign(item) {
    if (!sheet) buildSheet();
    opener = document.activeElement;
    current = item; by = "version"; crossWith = ""; data = null;
    document.getElementById("opsCampaignsTitle").textContent = item.title || item.id;
    document.getElementById("opsCampaignsLessons").replaceChildren();
    document.getElementById("opsCampaignsRows").replaceChildren();
    sheet.hidden = false;
    document.body.classList.add("ops-sheet-open");
    document.getElementById("opsCampaignsClose").focus();
    load();
  }
  function closeSheet() { if (!sheet) return; sheet.hidden = true; current = null; document.body.classList.remove("ops-sheet-open"); opener?.focus?.({ preventScroll: true }); }

  // Stop, on a DanzStak newsletter still going out (SIGNAL-OFFICIAL): two taps, and nobody else gets it.
  function stopButton(row, item) {
    const button = el("button", "ds-btn ds-btn--quiet ops-camp__stop", t("Stop")), status = el("p", "ops-list__meta", t(item.status === "waiting" ? "Carries on tomorrow" : "Going out"));
    button.type = "button"; status.setAttribute("aria-live", "polite");
    let armed = false;
    button.addEventListener("click", async () => {
      if (!armed) { armed = true; button.textContent = t("Tap again to stop"); return; }
      button.disabled = true;
      try {
        const reply = await fetch(`${API}/ops/sigmund`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "publicity-stop", id: item.id }) });
        if (!reply.ok) throw new Error("stop");
        button.remove(); status.textContent = t("Stopped by you");
      } catch { button.disabled = false; armed = false; button.textContent = t("Stop"); status.textContent = t("That didn't work. Try again."); }
    });
    row.append(status, button);
  }
  function newsletterList(items) {
    const wrap = el("div", "ops-press__card ops-camp__card");
    wrap.append(el("h3", "ops-press__title", t("DanzStak's own newsletters")));
    const list = el("ul", "ops-camp__rows");
    for (const item of items) {
      const row = el("li", "ops-camp__row");
      row.append(el("strong", "ops-list__name", item.subject || t("Newsletter")), el("span", "ops-list__meta", [day(item.sentAt), t("{sent} sent · {opens} opens · {tapped} taps · {unsubs} unsubscribed", { sent: number(item.sent), opens: number(item.opens), tapped: number(item.tapped), unsubs: number(item.unsubs) })].filter(Boolean).join(" · ")));
      if (item.canStop) stopButton(row, item);
      list.append(row);
    }
    wrap.append(list);
    return wrap;
  }
  // The panel: drawn at once with a loading line, filled when /ops/campaigns answers.
  function section() {
    const wrap = el("section", "ops-section ops-camp");
    const heading = el("h2", "ops-section__title", t("Campaign results"));
    heading.id = "ops-campaign-results";
    wrap.setAttribute("aria-labelledby", heading.id);
    const body = el("div", "ops-press__body");
    body.append(el("p", "ops-note", t("Loading…")));
    wrap.append(heading, body);
    api("/ops/campaigns").then(reply => reply.ok ? reply.json() : Promise.reject(new Error("campaigns"))).then(answer => {
      const campaigns = Array.isArray(answer.campaigns) ? answer.campaigns : [];
      minGroup = Number(answer.minGroup) || minGroup;
      campaignTitles = Object.fromEntries(campaigns.map(item => [item.id, item.title || item.id]));
      const parts = campaigns.length ? [...(campaigns.length > 1 && answer.all ? [card(answer.all, true)] : []), ...campaigns.map(item => card(item))] : [el("p", "ops-note", t("No campaigns yet."))];
      if (Array.isArray(answer.newsletters) && answer.newsletters.length) parts.push(newsletterList(answer.newsletters));
      body.replaceChildren(...parts);
    }).catch(() => body.replaceChildren(el("p", "ops-note", t("Couldn't load. Try again."))));
    return wrap;
  }
  window.danzstakOpsCampaigns = { section, t };
})();
