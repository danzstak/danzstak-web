"use strict";
// Gig calendar (OWN-SHOWS; owner 8 Dec 2026: "users should be able to add show to the calendar that danzstak did not
// book"; owner 21 Dec: "make the calendar so that when band s get a gig they can see it on the calendar they should be
// able to put thier own dates on there as well", "this should go in the hq").
// One store: the booking workspace (GET /booking-pipeline). A DanzStak booking shows by itself once it has a date and
// reaches Date proposed (shown as Offer), Confirmed or Played; the band's own shows (ownShows) sit beside them, marked
// "Booked outside DanzStak" unless a club confirmed the gig by mail in SYNC. Music HQ draws it; the Tour Manager lists the same dates.
(() => {
  const API = "https://api.danzstak.com";
  const STATE_BY_STATUS = { "Date proposed": "Offer", "Confirmed": "Confirmed", "Played": "Played" };
  const OWN_STATES = ["Confirmed", "Hold", "Offer"];
  const validDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const localToday = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; };

  // Every dated show in the workspace, oldest first. Pure: the tests call it in Node.
  function entries(workspace) {
    const list = [];
    for (const venue of Array.isArray(workspace?.venues) ? workspace.venues : []) {
      const booking = venue?.booking || {}, state = STATE_BY_STATUS[booking.status], date = String(booking.showDate || "");
      if (!state || !validDate(date)) continue;
      list.push({ key: `venue:${venue.venueKey || venue.name}`, date, venue: String(venue.name || ""), town: String(venue.address || ""), state, outside: false, venueKey: String(venue.venueKey || ""), fee: Number(booking.performanceFee) || 0, currency: String(booking.feeCurrency || "USD") });
    }
    for (const show of Array.isArray(workspace?.ownShows) ? workspace.ownShows : []) {
      if (!show || !validDate(show.date) || !show.venue) continue;
      list.push({ key: `own:${show.id}`, id: String(show.id || ""), date: show.date, venue: String(show.venue), town: String(show.town || ""), address: String(show.address || ""), state: OWN_STATES.includes(show.state) ? show.state : "Confirmed", outside: true, danzstak: show.source === "danzstak", fee: Number(show.fee) || 0, currency: String(show.currency || "USD"), loadIn: show.loadIn || "", doors: show.doors || "", setTime: show.setTime || "", contact: show.contact || "", ticketUrl: show.ticketUrl || "", notes: show.notes || "" });
    }
    return list.sort((a, b) => a.date.localeCompare(b.date) || a.venue.localeCompare(b.venue));
  }
  // Dates with more than one show on them (a clash to look at; a matinee and a night show can both be real).
  function clashes(list) {
    const count = new Map();
    for (const entry of list) if (entry.state !== "Played") count.set(entry.date, (count.get(entry.date) || 0) + 1);
    return new Set([...count].filter(([, n]) => n > 1).map(([date]) => date));
  }
  // Upcoming confirmed gigs (the Music HQ "Next gigs" tile).
  function upcomingConfirmed(workspace, today = localToday()) {
    return entries(workspace).filter(entry => entry.state === "Confirmed" && entry.date >= today).length;
  }
  // One .ics file of the upcoming shows (all-day events), for the member's own phone calendar.
  function icsFile(list, act = "") {
    const clean = value => String(value || "").replace(/[\\;,]/g, match => `\\${match}`).replace(/\r?\n/g, "\\n").slice(0, 300);
    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DanzStak//Gig calendar//EN"];
    for (const entry of list) {
      const start = entry.date.replace(/-/g, ""), next = new Date(`${entry.date}T12:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
      lines.push("BEGIN:VEVENT", `UID:${clean(entry.key).replace(/[^A-Za-z0-9:_-]/g, "")}-${start}@danzstak.com`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, "")}`,
        `SUMMARY:${clean([act, entry.venue].filter(Boolean).join(" · "))}${entry.state === "Confirmed" ? "" : ` (${entry.state})`}`, `LOCATION:${clean([entry.venue, entry.address || entry.town].filter(Boolean).join(", "))}`,
        ...(/^https:\/\//.test(entry.ticketUrl || "") ? [`URL:${entry.ticketUrl}`] : []), "END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    return lines.join("\r\n");
  }

  if (typeof window === "undefined") { module.exports = { entries, clashes, upcomingConfirmed, icsFile, STATE_BY_STATUS, OWN_STATES }; return; }

  const tr = value => window.danzstakTranslate?.(value) || value;
  const node = (tag, value = "", className = "") => { const element = document.createElement(tag); if (value) element.textContent = value; if (className) element.className = className; return element; };
  const say = (message, urgent = false) => window.danzstakShowFeedback?.(message, urgent ? { urgent: true } : undefined);
  function longDate(date) {
    try { return new Intl.DateTimeFormat(document.documentElement.lang || undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)); } catch { return date; }
  }
  async function saveOwnShow(body) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(`${API}/booking-pipeline`, { method: "POST", credentials: "include", cache: "no-store", signal: controller.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "own_show", ...body }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Your calendar could not be saved. Try again.");
      return data;
    } catch (error) {
      if (error.name === "AbortError") throw new Error("Your calendar could not be saved. Try again.");
      throw error;
    } finally { clearTimeout(timer); }
  }

  // The Add a show / edit form. `show` is an own-show entry when editing.
  function showForm(show, onSubmit, onCancel) {
    const form = node("form", "", "gig-calendar-form");
    form.noValidate = true;
    const field = (label, name, type = "text", value = "", extra = {}) => {
      const wrap = node("label", "", "gig-calendar-field"), input = type === "textarea" ? node("textarea") : node("input");
      if (type !== "textarea") input.type = type;
      input.name = name; input.value = value || "";
      Object.assign(input, extra);
      wrap.append(node("span", tr(label)), input);
      return wrap;
    };
    const state = node("select"); state.name = "state";
    for (const value of OWN_STATES) { const option = node("option", tr(value)); option.value = value; option.selected = (show?.state || "Confirmed") === value; state.append(option); }
    const stateWrap = node("label", "", "gig-calendar-field"); stateWrap.append(node("span", tr("State")), state);
    form.append(
      field("Date", "date", "date", show?.date, { required: true }),
      field("Venue", "venue", "text", show?.venue, { required: true, maxLength: 160, autocomplete: "off" }),
      stateWrap,
      field("Town", "town", "text", show?.town, { maxLength: 160 }),
      field("Address", "address", "text", show?.address, { maxLength: 300 }),
      field("Load-in", "loadIn", "time", show?.loadIn), field("Doors", "doors", "time", show?.doors), field("Set time", "setTime", "time", show?.setTime),
      field("Fee", "fee", "number", show?.fee ? String(show.fee) : "", { min: "0", step: "0.01", inputMode: "decimal" }),
      field("Currency", "currency", "text", show?.currency || "USD", { maxLength: 3, autocapitalize: "characters" }),
      field("Contact", "contact", "text", show?.contact, { maxLength: 200 }),
      field("Ticket link", "ticketUrl", "url", show?.ticketUrl, { maxLength: 600, placeholder: "https://" }),
      field("Notes", "notes", "textarea", show?.notes, { maxLength: 2000, rows: 3 })
    );
    const actions = node("div", "", "gig-calendar-form-actions"), save = node("button", tr("Save show"), "gig-calendar-save"), cancel = node("button", tr("Cancel"), "gig-calendar-cancel");
    save.type = "submit"; cancel.type = "button";
    cancel.addEventListener("click", onCancel);
    actions.append(save, cancel);
    form.append(actions);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const value = name => form.elements[name].value.trim();
      if (!value("date") || !value("venue")) { say(tr("Add the show's date and venue."), true); (value("date") ? form.elements.venue : form.elements.date).focus(); return; }
      save.disabled = true;
      try { await onSubmit({ date: value("date"), venue: value("venue"), state: value("state"), town: value("town"), address: value("address"), loadIn: value("loadIn"), doors: value("doors"), setTime: value("setTime"), fee: Number(value("fee")) || 0, currency: value("currency").toUpperCase(), contact: value("contact"), ticketUrl: value("ticketUrl"), notes: value("notes") }); }
      finally { save.disabled = false; }
    });
    setTimeout(() => form.elements.date.focus(), 0);
    return form;
  }

  // Music HQ: the calendar section. `workspace` is GET /booking-pipeline (null when it could not load).
  function render(section, workspace, { act = "" } = {}) {
    const asked = new URLSearchParams(location.search).get("gig") || "";
    let data = workspace && typeof workspace === "object" ? { ...workspace } : null, editing = null;
    section.className = "gig-calendar"; section.id = "hq-calendar";
    const heading = node("h2", tr("Calendar"), "gig-calendar-title"), list = node("ul", "", "gig-calendar-list"), tools = node("div", "", "gig-calendar-tools");
    const add = node("button", tr("Add a show"), "gig-calendar-add"); add.type = "button";
    const download = node("a", tr("Add to calendar"), "gig-calendar-ics");
    tools.append(add, download);
    const formSlot = node("div", "", "gig-calendar-form-slot");
    section.replaceChildren(heading, tools, formSlot, list);
    const closeForm = () => { editing = null; formSlot.replaceChildren(); add.hidden = false; };
    async function submit(op, payload, id = "") {
      try {
        const result = await saveOwnShow({ op, revision: data?.revision || "", ...(id ? { id } : {}), ...(payload ? { show: payload } : {}) });
        data = { ...(data || {}), ownShows: result.ownShows || [], revision: result.revision || data?.revision || "" };
        closeForm(); draw();
        say(tr(op === "delete" ? "Show deleted." : "Show saved."));
        section.dispatchEvent(new CustomEvent("gig-calendar-change", { bubbles: true, detail: { workspace: data } }));
      } catch (error) { say(tr(error.message), true); }
    }
    add.addEventListener("click", () => {
      if (!data) { say(tr("Your calendar could not load. Reload to try again."), true); return; }
      editing = "new"; add.hidden = true;
      formSlot.replaceChildren(showForm(null, payload => submit("add", payload), closeForm));
    });
    function draw() {
      list.replaceChildren();
      if (!data) { list.append(node("li", tr("Your calendar could not load. Reload to try again."), "gig-calendar-empty")); download.hidden = true; return; }
      const today = localToday(), upcoming = entries(data).filter(entry => entry.date >= today), clash = clashes(upcoming);
      download.hidden = !upcoming.length;
      if (upcoming.length) {
        if (download.href) URL.revokeObjectURL?.(download.href);
        download.href = URL.createObjectURL(new Blob([icsFile(upcoming, act)], { type: "text/calendar" }));
        download.download = "danzstak-gigs.ics";
      }
      if (!upcoming.length) list.append(node("li", tr("No dates yet. Confirmed gigs show here, or add your own."), "gig-calendar-empty"));
      for (const entry of upcoming) {
        const row = node("li", "", `gig-calendar-row is-${entry.state.toLowerCase()}`);
        if (entry.date === asked) { row.id = "hq-gig"; row.classList.add("is-asked"); } // "See it on the calendar" in SYNC
        const when = node("time", longDate(entry.date), "gig-calendar-date"); when.dateTime = entry.date;
        const what = entry.outside ? node("span", entry.venue, "gig-calendar-venue") : node("a", entry.venue, "gig-calendar-venue");
        if (!entry.outside) what.href = entry.venueKey ? `booking-selections.html?focusVenue=${encodeURIComponent(entry.venueKey)}#selectedVenueCards` : "booking-selections.html#selectedVenueCards";
        const meta = node("span", "", "gig-calendar-meta");
        meta.append(node("span", tr(entry.state), "gig-calendar-state"));
        if (entry.town) meta.append(node("span", entry.town, "gig-calendar-town"));
        if (entry.outside && !entry.danzstak) meta.append(node("span", tr("Booked outside DanzStak"), "gig-calendar-outside"));
        if (clash.has(entry.date)) meta.append(node("span", tr("Two shows on this date"), "gig-calendar-clash"));
        row.append(when, what, meta);
        if (entry.outside) {
          const actions = node("span", "", "gig-calendar-row-actions"), edit = node("button", tr("Edit"), "gig-calendar-edit"), remove = node("button", tr("Delete"), "gig-calendar-delete");
          edit.type = "button"; remove.type = "button";
          edit.setAttribute("aria-label", `${tr("Edit")}: ${entry.venue}, ${entry.date}`); remove.setAttribute("aria-label", `${tr("Delete")}: ${entry.venue}, ${entry.date}`);
          edit.addEventListener("click", () => { editing = entry.id; add.hidden = true; formSlot.replaceChildren(showForm(entry, payload => submit("update", payload, entry.id), closeForm)); formSlot.scrollIntoView?.({ block: "nearest" }); });
          remove.addEventListener("click", async () => {
            const ok = window.danzstakConfirm ? await window.danzstakConfirm(`${entry.venue}, ${longDate(entry.date)}`, { title: tr("Delete this show?"), confirmLabel: tr("Delete"), danger: true }) : window.confirm(tr("Delete this show?"));
            if (ok) await submit("delete", null, entry.id);
          });
          actions.append(edit, remove);
          row.append(actions);
        }
        list.append(row);
      }
    }
    draw();
    return { get editing() { return editing; } };
  }

  window.danzstakGigCalendar = { entries, clashes, upcomingConfirmed, icsFile, render };
})();
