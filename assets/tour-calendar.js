"use strict";
// The Tour Manager's calendar (owner 31 Dec 2026: "The calendar needs to be editable and it looks funky. You can do better").
// A real month you can page through, the month's shows under it, and every one of them opens to change it: a tap on a show
// edits it, a tap on an empty night adds one. Clubs on the list keep their own card; this sheet changes the night, where it
// stands and the fee. The band's own shows use Music HQ's form (gig-calendar.js). Nothing here writes to a club.
(() => {
  const WORDS = {
    it: { "Previous month": "Mese precedente", "Next month": "Mese successivo", "Edit show": "Modifica concerto", "Open the club": "Apri il locale", "Take it off the calendar": "Togli dal calendario", "Take {club} off the calendar?": "Togliere {club} dal calendario?", "This only changes your calendar. The club isn't told.": "Cambia solo il tuo calendario. Il locale non viene avvisato.", "{club} stays on your list. Nothing is sent to the club.": "{club} resta nella tua lista. Al locale non viene inviato nulla.", "The gig is marked as declined. Nothing is sent to the club.": "Il concerto viene segnato come rifiutato. Al locale non viene inviato nulla.", "No shows in {month}.": "Nessun concerto a {month}.", "Off the calendar.": "Tolto dal calendario." },
    fr: { "Previous month": "Mois précédent", "Next month": "Mois suivant", "Edit show": "Modifier le concert", "Open the club": "Ouvrir la salle", "Take it off the calendar": "Retirer du calendrier", "Take {club} off the calendar?": "Retirer {club} du calendrier ?", "This only changes your calendar. The club isn't told.": "Cela ne change que ton calendrier. La salle n'est pas prévenue.", "{club} stays on your list. Nothing is sent to the club.": "{club} reste dans ta liste. Rien n'est envoyé à la salle.", "The gig is marked as declined. Nothing is sent to the club.": "Le concert est marqué comme refusé. Rien n'est envoyé à la salle.", "No shows in {month}.": "Aucun concert en {month}.", "Off the calendar.": "Retiré du calendrier." },
    es: { "Previous month": "Mes anterior", "Next month": "Mes siguiente", "Edit show": "Editar concierto", "Open the club": "Abrir la sala", "Take it off the calendar": "Quitar del calendario", "Take {club} off the calendar?": "¿Quitar {club} del calendario?", "This only changes your calendar. The club isn't told.": "Solo cambia tu calendario. La sala no recibe ningún aviso.", "{club} stays on your list. Nothing is sent to the club.": "{club} sigue en tu lista. No se envía nada a la sala.", "The gig is marked as declined. Nothing is sent to the club.": "El concierto queda marcado como rechazado. No se envía nada a la sala.", "No shows in {month}.": "Ningún concierto en {month}.", "Off the calendar.": "Quitado del calendario." }
  };
  const isDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const LOOK = { Confirmed: "confirmed", Played: "played", "Date proposed": "offer", Offer: "offer", Hold: "hold" };
  const lookOf = state => LOOK[state] || "waiting";

  // Every dated show, oldest first: the clubs on the list (a declined one is off the calendar) and the band's own shows.
  function shows(venues, ownShows, { statusOf, identity }) {
    const list = [];
    for (const venue of venues) if (isDate(venue.booking?.showDate) && statusOf(venue) !== "Declined") list.push({ kind: "club", key: identity(venue), date: venue.booking.showDate, name: String(venue.name || ""), town: String(venue.address || ""), state: statusOf(venue), fee: Number(venue.booking.performanceFee) || 0, currency: venue.booking.feeCurrency || "USD", venue });
    for (const show of ownShows) if (isDate(show?.date) && show.venue) list.push({ kind: "own", key: String(show.id || ""), date: show.date, name: String(show.venue), town: String(show.town || ""), state: show.state || "Confirmed", fee: Number(show.fee) || 0, currency: show.currency || "USD", outside: show.source !== "danzstak", show });
    return list.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  }
  // The days of a month as weeks: "" for the blanks before the 1st. `first` is the week's first day (0 Sunday, 1 Monday).
  function monthDays(month, first = 0) {
    const [year, number] = month.split("-").map(Number), blanks = (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() - first + 7) % 7, count = new Date(Date.UTC(year, number, 0)).getUTCDate();
    return [...Array(blanks).fill(""), ...Array.from({ length: count }, (_, day) => `${month}-${String(day + 1).padStart(2, "0")}`)];
  }
  const step = (month, by) => { const [year, number] = month.split("-").map(Number); return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7); };
  // The month to open on: the gig asked for, else the next show, else the last one, else today.
  const startMonth = (list, today, asked = "") => (isDate(asked) ? asked : (list.find(item => item.date >= today) || list.at(-1))?.date || today).slice(0, 7);

  if (typeof window === "undefined") { module.exports = { WORDS, shows, monthDays, step, startMonth, lookOf }; return; }

  const lang = () => { const code = String(document.documentElement.lang || "en").slice(0, 2).toLowerCase(); return WORDS[code] ? code : "en"; };
  const t = (text, values = {}) => String(WORDS[lang()]?.[text] || window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const button = (className, text, run) => { const node = el("button", className, text); node.type = "button"; node.dataset.iconLayout = "label"; node.addEventListener("click", () => run(node)); return node; };
  const written = (date, options) => new Intl.DateTimeFormat(document.documentElement.lang || undefined, { timeZone: "UTC", ...options }).format(new Date(`${date}T12:00:00Z`));
  const longDay = date => written(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const say = (text, urgent = false) => window.danzstakShowFeedback?.(text, urgent ? { urgent: true } : undefined);
  const money = item => { try { return new Intl.NumberFormat(document.documentElement.lang || undefined, { style: "currency", currency: item.currency, maximumFractionDigits: 2 }).format(item.fee); } catch { return `${item.currency} ${item.fee}`; } };

  // `page` is the Tour Manager: list(), today(), asked, ready(), statusOf(venue), next(venue, date), moveNight(venue, date),
  // saveClubs() -> true, saveOwn(body) -> true, keep(), openClub(key), problem().
  function create(root, page) {
    let month = "", settled = false, sheet = null; // settled: the list is in, or the member turned the page
    root.classList.add("tour-cal"); root.dataset.noTranslate = ""; root.setAttribute("translate", "no");
    const open = (title, content, opener) => { sheet = window.danzstakSheet.open({ title, content, opener, className: "ds ds--day tour-cal-sheet", onClose: () => { sheet = null; } }); };
    const loaded = () => { if (page.ready()) return true; say(t("Your calendar could not load. Reload to try again."), true); return false; };
    const field = (name, control) => { const label = el("label", "gig-calendar-field"); label.append(el("span", "", name), control); return label; };

    async function own(op, body, done) {
      try { await page.saveOwn({ op, ...body }); if (body.show) month = body.show.date.slice(0, 7); sheet?.close(); draw(); say(t(done)); } catch (error) { say(t(error.message), true); }
    }
    function add(date, opener) {
      if (!loaded()) return;
      open(t("Add a show"), window.danzstakGigCalendar.showForm({ date: date || "" }, show => own("add", { show }, "Show saved."), () => sheet?.close()), opener);
    }
    function editOwn(item, opener) {
      const box = el("div"), form = window.danzstakGigCalendar.showForm(item.show, show => own("update", { id: item.key, show }, "Show saved."), () => sheet?.close());
      box.append(form, button("tour-cal-off", t("Delete"), async () => {
        if (await window.danzstakConfirm(`${item.name}, ${longDay(item.date)}`, { title: t("Delete this show?"), confirmLabel: t("Delete"), danger: true })) await own("delete", { id: item.key }, "Show deleted.");
      }));
      open(t("Edit show"), box, opener);
    }
    function editClub(item, opener) {
      const { venue } = item, booking = venue.booking, form = el("form", "gig-calendar-form"), date = el("input"), state = el("select"), fee = el("input"), currency = el("input");
      form.noValidate = true; date.type = "date"; date.value = booking.showDate; date.required = true; fee.type = "number"; fee.min = "0"; fee.step = "0.01"; fee.inputMode = "decimal"; fee.value = item.fee ? String(item.fee) : ""; currency.maxLength = 3; currency.value = item.currency; currency.autocapitalize = "characters";
      for (const name of page.next(venue, booking.showDate)) { const option = el("option", "", t(name)); option.value = name; option.selected = name === item.state; state.append(option); }
      const save = el("button", "gig-calendar-save", t("Save")); save.type = "submit";
      // A save the server refuses is put back, so the calendar never shows what isn't saved.
      const change = async (next, message, control) => { // a night that moved isn't the one the band accepted any more
        const before = structuredClone(booking); control.disabled = true; next(); if (booking.showDate !== before.showDate) for (const key of ["acceptedDate", "acceptedAt", "acceptedReplyId"]) delete booking[key];
        if (await page.saveClubs()) { if (isDate(booking.showDate)) month = booking.showDate.slice(0, 7); sheet?.close(); draw(); say(t(message)); return; }
        const why = page.problem(); for (const key of Object.keys(booking)) delete booking[key]; Object.assign(booking, before); page.keep(); control.disabled = false; draw(); say(why || t("Your calendar could not be saved. Try again."), true);
      };
      form.addEventListener("submit", event => {
        event.preventDefault(); if (!isDate(date.value)) { date.focus(); return; }
        void change(() => { if (date.value !== booking.showDate) page.moveNight(venue, date.value); if (state.value !== item.state) { booking.status = state.value; delete booking.stage; } booking.performanceFee = Math.max(0, Number(fee.value) || 0); booking.feeCurrency = /^[A-Za-z]{3}$/.test(currency.value.trim()) ? currency.value.trim().toUpperCase() : "USD"; }, "Show saved.", save);
      });
      const actions = el("div", "gig-calendar-form-actions"); actions.append(save, button("gig-calendar-cancel", t("Open the club"), () => { sheet?.close(); setTimeout(() => page.openClub(item.key), 60); }));
      form.append(field(t("Date"), date), field(t("Booking status"), state), field(t("Fee"), fee), field(t("Currency"), currency), el("p", "tour-cal-note", t("This only changes your calendar. The club isn't told.")), actions);
      const box = el("div"); box.append(form);
      if (item.state !== "Played") box.append(button("tour-cal-off", t("Take it off the calendar"), async control => {
        const sure = await window.danzstakConfirm(t(item.state === "Confirmed" ? "The gig is marked as declined. Nothing is sent to the club." : "{club} stays on your list. Nothing is sent to the club.", { club: item.name }), { title: t("Take {club} off the calendar?", { club: item.name }), confirmLabel: t("Take it off the calendar"), danger: true });
        if (sure) await change(() => { booking.showDate = ""; booking.dateEnd = ""; if (item.state === "Confirmed") { booking.status = "Declined"; delete booking.stage; } }, "Off the calendar.", control);
      }));
      open(item.name, box, opener);
    }
    const edit = (item, opener) => { if (loaded()) (item.kind === "own" ? editOwn : editClub)(item, opener); };

    function draw() {
      const list = page.list(), today = page.today(), first = lang() === "en" ? 0 : 1; if (!settled) { month = startMonth(list, today, page.asked); settled = page.ready(); }
      const byDay = new Map(); for (const item of list) byDay.set(item.date, [...(byDay.get(item.date) || []), item]);
      const go = by => node => { month = step(month, by); settled = true; const which = node.dataset.go; draw(); root.querySelector(`[data-go="${which}"]`)?.focus(); };
      const head = el("div", "tour-cal-head"), back = button("tour-cal-go", "‹", go(-1)), next = button("tour-cal-go", "›", go(1)), name = el("strong", "", written(`${month}-01`, { month: "long", year: "numeric" }));
      back.dataset.go = "back"; next.dataset.go = "next"; back.setAttribute("aria-label", t("Previous month")); next.setAttribute("aria-label", t("Next month")); name.setAttribute("aria-live", "polite"); head.append(back, name, next);
      const grid = el("div", "tour-cal-grid");
      for (let index = 0; index < 7; index += 1) { const label = el("span", "tour-cal-week", written(`2027-08-0${1 + index + first}`, { weekday: "narrow" })); label.setAttribute("aria-hidden", "true"); grid.append(label); } // 1 Aug 2027 is a Sunday
      for (const day of monthDays(month, first)) {
        if (!day) { grid.append(el("span")); continue; }
        const here = byDay.get(day) || [], cell = button(`tour-cal-day${here.length ? ` is-${lookOf(here[0].state)}` : ""}${here.length > 1 ? " is-two" : ""}${day === today ? " is-today" : ""}`, "", node => { if (here.length === 1) edit(here[0], node); else if (here.length) root.querySelector(`[data-day="${day}"]`)?.focus(); else add(day, node); });
        cell.append(el("b", "", String(Number(day.slice(8))))); for (const item of here) cell.append(el("small", "", item.name));
        cell.setAttribute("aria-label", `${longDay(day)}: ${here.length ? here.map(item => `${item.name}, ${t(item.state)}`).join("; ") : t("Add a show")}`); grid.append(cell);
      }
      const rows = el("ol", "tour-cal-list"), mine = list.filter(item => item.date.startsWith(month));
      for (const item of mine) {
        const row = el("li"), line = button(`tour-cal-row is-${lookOf(item.state)}`, "", node => edit(item, node)), when = el("span", "tour-cal-when"), words = el("span", "tour-cal-words");
        when.append(el("small", "", written(item.date, { weekday: "short" })), el("b", "", String(Number(item.date.slice(8)))));
        words.append(el("strong", "", item.name)); if (item.town) words.append(el("span", "", item.town));
        const extra = [item.outside ? t("Booked outside DanzStak") : "", item.fee ? money(item) : ""].filter(Boolean).join(" · "); if (extra) words.append(el("span", "", extra));
        if (byDay.get(item.date).length > 1) words.append(el("em", "", t("Two shows on this date")));
        line.append(when, words, el("span", "tour-cal-state", t(item.state))); line.dataset.day = item.date; line.setAttribute("aria-label", `${t("Edit")}: ${item.name}, ${longDay(item.date)}, ${t(item.state)}`); if (item.date === page.asked) line.classList.add("calendar-asked"); // "See it on the calendar" in SYNC
        row.append(line); rows.append(row);
      }
      root.replaceChildren(head, grid, mine.length ? rows : el("p", "tour-cal-note", t("No shows in {month}.", { month: written(`${month}-01`, { month: "long" }) })), button("tour-cal-add", t("Add a show"), node => add("", node)));
    }
    return { draw };
  }
  window.danzstakTourCalendar = { create, shows };
})();
