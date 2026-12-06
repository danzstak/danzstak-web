"use strict";
// What a booker reads first (owner 2026-12-02, two EPK templates and a "what should be in your EPK" article: "make the epks
// simulate these types of EPK, even with ai"). Laid out the way bookers scan: three big numbers under the name, the band
// with "For fans of", What you're booking (set, lineup, rooms, travel party) and the formats on offer, top cities under the
// music, upcoming dates with tickets and a calendar file, and at the bottom who answers: Available for, reply time and the
// team (agent, management, label, press). Typed in the builder one per line ("a | b"); the AI EPK fills them from the
// act's pages. epk.js calls fromForm, fill and render; nothing here talks to the server.
(() => {
  const byId = id => document.getElementById(id);
  const say = value => window.danzstakTranslate?.(value) || value;
  const el = (tag, className = "", value = "", translate = false) => { const node = document.createElement(tag); if (className) node.className = className; if (value) node.textContent = translate ? say(value) : value; return node; };
  const lines = value => String(value || "").split("\n").map(line => line.trim()).filter(Boolean);
  const commas = value => String(value || "").split(",").map(item => item.trim()).filter(Boolean);
  const parts = line => line.split("|").map(item => item.trim());
  const https = value => /^https:\/\/[^\s]+$/i.test(value || "") ? value : "";
  const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

  // "2026-12-05", "5 Dec 2026", "Dec 5 2026" → "2026-12-05" (a date with no year is not guessed).
  function isoDate(value) {
    const raw = String(value || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) { const day = new Date(`${raw}T12:00:00Z`); return Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== raw ? "" : raw; }
    if (!/\b(19|20)\d{2}\b/.test(raw)) return "";
    const day = new Date(`${raw} 12:00 UTC`);
    return Number.isNaN(day.getTime()) ? "" : day.toISOString().slice(0, 10);
  }
  const FIELDS = ["bookerStats", "fansOf", "topCities", "liveFacts", "formats", "upcomingShows", "openDates", "availableFor", "replyTime", "teamContacts"];

  function fromForm() {
    if (!byId("bookerStats")) return {};
    return {
      stats: lines(byId("bookerStats").value).map(parts).map(([value, label]) => ({ value: (value || "").slice(0, 24), label: (label || "").slice(0, 120) })).filter(item => item.value && item.label).slice(0, 3),
      fansOf: commas(byId("fansOf").value).slice(0, 8), topCities: commas(byId("topCities").value).slice(0, 8),
      liveFacts: lines(byId("liveFacts").value).map(line => { const [label, ...rest] = parts(line); return rest.length ? { label: label.slice(0, 40), text: rest.join(" | ").slice(0, 200) } : { label: "", text: label.slice(0, 200) }; }).filter(item => item.text).slice(0, 8),
      formats: lines(byId("formats").value).map(line => { const [name, ...rest] = parts(line); return { name: name.slice(0, 60), detail: rest.join(" · ").slice(0, 240) }; }).filter(item => item.name).slice(0, 4),
      upcomingShows: lines(byId("upcomingShows").value).map(line => { const [date, event = "", venue = "", city = "", time = "", tickets = ""] = parts(line); return { date: isoDate(date), event: event.slice(0, 120), venue: venue.slice(0, 120), city: city.slice(0, 120), time: time.slice(0, 20), tickets: https(tickets) }; }).filter(item => item.date && (item.venue || item.event)).slice(0, 20),
      openDates: byId("openDates").value.trim().slice(0, 240), replyTime: byId("replyTime").value.trim().slice(0, 60),
      availableFor: commas(byId("availableFor").value).slice(0, 8),
      teamContacts: lines(byId("teamContacts").value).map(line => { const [role = "", name = "", email = ""] = parts(line); return { role: role.slice(0, 60), name: name.slice(0, 160), email: EMAIL.test(email) ? email.slice(0, 254) : "" }; }).filter(item => item.role && (item.name || item.email)).slice(0, 6)
    };
  }
  function fill(kit = {}) {
    if (!byId("bookerStats")) return;
    byId("bookerStats").value = (kit.stats || []).map(item => `${item.value} | ${item.label}`).join("\n");
    byId("fansOf").value = (kit.fansOf || []).join(", ");
    byId("topCities").value = (kit.topCities || []).join(", ");
    byId("liveFacts").value = (kit.liveFacts || []).map(item => item.label ? `${item.label} | ${item.text}` : item.text).join("\n");
    byId("formats").value = (kit.formats || []).map(item => item.detail ? `${item.name} | ${item.detail}` : item.name).join("\n");
    byId("upcomingShows").value = (kit.upcomingShows || []).map(item => [item.date, item.event, item.venue, item.city, item.time, item.tickets].join(" | ").replace(/(\s\|\s)+$/, "")).join("\n");
    byId("openDates").value = kit.openDates || ""; byId("replyTime").value = kit.replyTime || "";
    byId("availableFor").value = (kit.availableFor || []).join(", ");
    byId("teamContacts").value = (kit.teamContacts || []).map(item => [item.role, item.name, item.email].join(" | ").replace(/(\s\|\s)+$/, "")).join("\n");
    if (byId("publicContacts")) byId("publicContacts").checked = kit.publicDetails?.contacts === true;
  }

  // ---------- the page ----------
  const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; };
  function newSection(key, title, kicker = "") {
    const wrap = document.createElement("section"); wrap.dataset.epkSection = key; wrap.className = "epk-booker";
    if (kicker) wrap.append(el("p", "epk-booker-kicker", kicker, true));
    wrap.append(el("h2", "", title, true));
    return wrap;
  }
  function placeAfter(body, node, keys) {
    for (const key of keys) { const found = body.querySelector(`:scope > [data-epk-section="${key}"]`); if (found) { found.after(node); return; } }
    body.prepend(node);
  }
  function placeBefore(body, node, keys) {
    for (const key of keys) { const found = body.querySelector(`:scope > [data-epk-section="${key}"]`); if (found) { found.before(node); return; } }
    body.append(node);
  }
  function calendarFile(show, act) {
    const stamp = show.date.replace(/-/g, ""), next = new Date(`${show.date}T12:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
    const clean = value => String(value || "").replace(/[\\;,]/g, match => `\\${match}`).replace(/\n/g, " ");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DanzStak//EPK//EN", "BEGIN:VEVENT", `UID:${stamp}-${clean(act).replace(/\s+/g, "")}@danzstak.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`, `DTSTART;VALUE=DATE:${stamp}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, "")}`, `SUMMARY:${clean(`${act} · ${show.event || show.venue}`)}`, `LOCATION:${clean([show.venue, show.city].filter(Boolean).join(", "))}`, ...(show.tickets ? [`URL:${show.tickets}`] : []), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
  }
  function dateParts(iso) {
    const day = new Date(`${iso}T12:00:00Z`), lang = document.documentElement.lang || undefined;
    const part = options => new Intl.DateTimeFormat(lang, { timeZone: "UTC", ...options }).format(day);
    return { weekday: part({ weekday: "short" }), day: part({ day: "numeric" }), month: part({ month: "short" }), year: part({ year: "numeric" }), full: part({ weekday: "long", day: "numeric", month: "long", year: "numeric" }) };
  }

  function render(kit = {}, preview) {
    const body = preview?.querySelector(".epk-body"); if (!body) return;
    const act = kit.artistName || "";
    // 1. Three big numbers, right under the name (typed by the artist, each with what it counts).
    // A longer figure gets smaller type (data-size), never split mid-word.
    const stats = (kit.stats || []).filter(item => item.value && item.label).slice(0, 3);
    if (stats.length) {
      const band = el("dl", "epk-numbers"); band.dataset.count = String(stats.length);
      stats.forEach(item => { const cell = el("div"), number = el("dd", "", item.value); number.dataset.noTranslate = ""; number.dataset.size = item.value.length > 9 ? "long" : item.value.length > 5 ? "mid" : ""; cell.append(number, el("dt", "", item.label)); band.append(cell); });
      body.querySelector(":scope > .epk-stats")?.remove(); // the counted strip gives way to the act's own numbers
      body.prepend(band);
      requestAnimationFrame(() => { const pad = parseFloat(getComputedStyle(body).paddingLeft) || 0; body.style.setProperty("--epk-gutter", `${pad}px`); }); // the band runs to the kit's edges
    }
    // 1b. The artist's own EPK (owner 2026-12-02: "upload their own epk to use in the booking agent"): a PDF they uploaded
    // or a link to one elsewhere, first thing a booker sees after the numbers.
    const ownPdf = (kit.media || []).find(item => item.role === "epk-pdf" && /^https:\/\//i.test(item.url || "")), ownLink = /^https:\/\//i.test(kit.ownEpkUrl || "") ? kit.ownEpkUrl : "";
    if (ownPdf || ownLink) {
      const card = el("div", "epk-own-kit"); card.dataset.epkSection = "full-press-kit";
      card.append(el("p", "epk-booker-kicker", "Full press kit", true), el("p", "epk-own-kit__title", act ? `${act} EPK` : say("Press kit")));
      const actions = el("div", "epk-own-kit__actions");
      if (ownPdf) {
        const open = el("a", "epk-own-kit__open", "Open the press kit", true); open.href = ownPdf.url; open.target = "_blank"; open.rel = "noopener noreferrer"; actions.append(open);
        if (ownPdf.downloadUrl) { const save = el("a", "epk-own-kit__save", "Download PDF", true); save.href = ownPdf.downloadUrl; save.rel = "noopener"; actions.append(save); }
      }
      if (ownLink) {
        let host = ""; try { host = new URL(ownLink).hostname.replace(/^www\./, ""); } catch {}
        const open = el("a", ownPdf ? "epk-own-kit__save" : "epk-own-kit__open", ownPdf ? `${say("Also on")} ${host}` : `${say("Open the press kit")} · ${host}`); open.href = ownLink; open.target = "_blank"; open.rel = "noopener noreferrer"; actions.append(open);
      }
      card.append(actions);
      const numbers = body.querySelector(":scope > .epk-numbers");
      numbers ? numbers.after(card) : body.prepend(card);
    }
    // 2. For fans of, under the band's story.
    if (kit.fansOf?.length) {
      const about = body.querySelector(':scope > [data-epk-section="about"]');
      const line = el("p", "epk-fans"); line.append(el("strong", "", "For fans of", true), " ", el("span", "", kit.fansOf.join(" · "))); line.lastChild.dataset.noTranslate = "";
      if (about) about.append(line); else body.prepend(line);
    }
    // 3. What you're booking: the facts and the formats.
    if (kit.liveFacts?.length || kit.formats?.length) {
      const wrap = newSection("what-youre-booking", "What you're booking", "Live");
      if (kit.liveFacts?.length) { const list = el("ul", "epk-facts"); kit.liveFacts.forEach(item => { const li = el("li"); if (item.label) li.append(el("strong", "", item.label), " "); li.append(el("span", "", item.text)); list.append(li); }); wrap.append(list); }
      if (kit.formats?.length) { const grid = el("div", "epk-formats"); grid.dataset.count = String(kit.formats.length); kit.formats.forEach(item => { const card = el("div", "epk-format"); card.append(el("h3", "", item.name)); if (item.detail) card.append(el("p", "", item.detail)); grid.append(card); }); wrap.append(el("p", "epk-booker-lead", "Pick your format", true), grid); }
      placeAfter(body, wrap, ["about"]);
    }
    // 4. Top cities, under the music.
    if (kit.topCities?.length) {
      const listen = body.querySelector(':scope > [data-epk-section="listen"]') || body.querySelector(':scope > [data-epk-section="releases"]');
      const line = el("p", "epk-cities"); line.append(el("strong", "", "Top cities", true), " ", el("span", "", kit.topCities.join(" · ")));
      if (listen) listen.append(line);
    }
    // 5. Upcoming dates (past ones drop off by themselves), with tickets and a calendar file.
    // A stand-in a model wrote for a missing detail ("<UNKNOWN>", "N/A") is never shown (owner 2026-12-06: his shows read
    // "<UNKNOWN> · <UNKNOWN>"); a show left with no event and no venue is left out.
    const real = value => /^(<[^<>]{0,40}>|unknown|n\/a|none|null|undefined)$/i.test(String(value || "").trim()) ? "" : value;
    const shows = (kit.upcomingShows || []).map(item => ({ ...item, event: real(item.event), venue: real(item.venue), city: real(item.city), time: real(item.time) })).filter(item => item.date >= today() && (item.event || item.venue)).sort((a, b) => a.date.localeCompare(b.date));
    if (shows.length || kit.openDates) {
      const wrap = newSection("upcoming-shows", "Upcoming shows", "On the road");
      if (kit.openDates) wrap.append(el("p", "epk-booker-lead", kit.openDates));
      const list = el("ol", "epk-dates");
      shows.forEach(show => {
        const when = dateParts(show.date), li = el("li", "epk-date"), stub = el("div", "epk-date-stub");
        stub.setAttribute("aria-label", when.full);
        stub.append(el("span", "epk-date-weekday", when.weekday), el("span", "epk-date-day", when.day), el("span", "epk-date-month", `${when.month} ${when.year}`));
        const info = el("div", "epk-date-info");
        if (show.event) info.append(el("p", "epk-date-event", show.event));
        if (show.venue) info.append(el("p", "epk-date-venue", show.venue));
        const where = [show.city, show.time].filter(Boolean).join(" · "); if (where) info.append(el("p", "epk-date-where", where));
        const actions = el("div", "epk-date-actions");
        if (show.tickets) { const a = el("a", "epk-date-tickets", "Tickets", true); a.href = show.tickets; a.target = "_blank"; a.rel = "noopener noreferrer"; actions.append(a); }
        const cal = el("a", "epk-date-calendar"); cal.href = calendarFile(show, act); cal.download = `${(act || "show").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${show.date}.ics`; cal.setAttribute("aria-label", `${say("Add to calendar")}: ${show.event || show.venue}, ${when.full}`); cal.title = say("Add to calendar");
        cal.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M12 13v5M9.5 15.5h5"/></svg>';
        actions.append(cal); info.append(actions);
        li.append(stub, info); list.append(li);
      });
      if (shows.length) wrap.append(list);
      placeBefore(body, wrap, ["notable-shows", "achievements", "press", "press-photos", "stage", "booking"]);
    }
    // 6. Who answers: Available for, reply time and the team, at the booking section.
    const contacts = (kit.teamContacts || []).filter(item => item.role && (item.name || item.email));
    if (kit.availableFor?.length || kit.replyTime || contacts.length) {
      const who = el("div", "epk-booker-who");
      if (kit.replyTime) who.append(el("p", "epk-booker-lead", `${say("We reply within")} ${kit.replyTime}.`));
      if (kit.availableFor?.length) { const line = el("p", "epk-available"); line.append(el("strong", "", "Available for", true), " ", el("span", "", kit.availableFor.join(" · "))); who.append(line); }
      if (contacts.length) {
        const grid = el("div", "epk-team");
        contacts.forEach(item => { const card = el("div", "epk-team-card"); card.append(el("p", "epk-team-role", item.role)); if (item.name) card.append(el("p", "epk-team-name", item.name)); if (item.email) { const a = el("a", "epk-team-email", item.email); a.href = `mailto:${item.email}`; card.append(a); } grid.append(card); });
        who.append(grid);
      }
      // One booking section: "Book <act>", then who answers, then the booking contact the page already shows.
      let booking = body.querySelector(':scope > [data-epk-section="booking"]');
      if (!booking) { booking = newSection("booking", "Booking"); body.append(booking); }
      const heading = booking.querySelector("h2"); if (heading && act) heading.textContent = `${say("Book")} ${act}`;
      heading ? heading.after(who) : booking.prepend(who);
    }
  }

  window.danzstakEpkBooker = { fromForm, fill, render, isoDate, FIELDS };
})();
