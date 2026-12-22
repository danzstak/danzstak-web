"use strict";
// My shows (owner 2026-12-22: "concert goers will have a history of show they have seen with the tickets they can print for
// memrabilia"). Server: ticket-orders.mjs, GET /marketplace/shows. A picture of each year is planned for later (branch claude/year-collage).
(() => {
  const API = "https://api.danzstak.com", WORDS = {"it": {"My shows": "I miei concerti", "Back": "Indietro", "Coming up": "In arrivo", "1 show": "1 concerto", "{count} shows": "{count} concerti", "Show ticket": "Mostra il biglietto", "Print ticket": "Stampa il biglietto", "You were there": "C'eri anche tu", "No shows yet. Tickets you buy on DanzStak are kept here for good.": "Ancora nessun concerto. I biglietti che compri su DanzStak restano qui.", "Find a show": "Trova un concerto", "Sign in to see your shows.": "Accedi per vedere i tuoi concerti.", "Log In": "Accedi", "Your shows didn't load.": "I tuoi concerti non si sono caricati.", "Try again": "Riprova"}, "fr": {"My shows": "Mes concerts", "Back": "Retour", "Coming up": "À venir", "1 show": "1 concert", "{count} shows": "{count} concerts", "Show ticket": "Afficher le billet", "Print ticket": "Imprimer le billet", "You were there": "Tu y étais", "No shows yet. Tickets you buy on DanzStak are kept here for good.": "Pas encore de concert. Les billets achetés sur DanzStak restent ici.", "Find a show": "Trouver un concert", "Sign in to see your shows.": "Connecte-toi pour voir tes concerts.", "Log In": "Se connecter", "Your shows didn't load.": "Tes concerts ne se sont pas chargés.", "Try again": "Réessayer"}, "es": {"My shows": "Mis conciertos", "Back": "Atrás", "Coming up": "Próximos", "1 show": "1 concierto", "{count} shows": "{count} conciertos", "Show ticket": "Mostrar la entrada", "Print ticket": "Imprimir la entrada", "You were there": "Estuviste allí", "No shows yet. Tickets you buy on DanzStak are kept here for good.": "Aún no hay conciertos. Las entradas que compres en DanzStak se guardan aquí.", "Find a show": "Buscar un concierto", "Sign in to see your shows.": "Inicia sesión para ver tus conciertos.", "Log In": "Iniciar sesión", "Your shows didn't load.": "Tus conciertos no se cargaron.", "Try again": "Reintentar"}};
  const main = document.getElementById("showsMain");
  function language() {
    let saved = ""; try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    return [saved, document.documentElement.lang, ...(navigator.languages || [])].map(tag => String(tag || "").toLowerCase().slice(0, 2)).find(code => code === "en" || WORDS[code]) || "en";
  }
  const t = (text, values = {}) => String(WORDS[language()]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const button = (className, text, run) => { const node = el("button", className, text); node.type = "button"; node.addEventListener("click", () => run(node)); return node; };
  // The date on the poster: the venue's own day, whatever the phone's time zone.
  const at = (show, options) => { const make = zone => new Intl.DateTimeFormat(language(), { ...options, timeZone: zone }).format(new Date(show.startsAt)); try { return make(show.timezone || "UTC"); } catch { try { return make("UTC"); } catch { return ""; } } };
  const yearOf = show => { try { return new Intl.DateTimeFormat("en", { year: "numeric", timeZone: show.timezone || "UTC" }).format(new Date(show.startsAt)); } catch { return ""; } };
  const count = n => n === 1 ? t("1 show") : t("{count} shows", { count: n });

  // Prints one thing and leaves the rest of the page out (my-shows.css, @media print).
  async function printOnly(node) {
    document.querySelectorAll(".is-print").forEach(old => old.classList.remove("is-print"));
    node.classList.add("is-print");
    await Promise.all([...node.querySelectorAll("img")].map(image => image.decode?.().catch(() => {})));
    window.print();
  }

  function stub(show, ticket) {
    const card = el("article", "show-stub"), copy = el("div", "show-stub__copy"), side = el("div", "show-stub__side");
    if (show.flyer) { const image = el("img", "show-stub__flyer"); image.alt = ""; image.src = show.flyer; image.addEventListener("error", () => image.remove()); card.append(image); }
    copy.append(el("p", "show-stub__date", at(show, { weekday: "short", day: "numeric", month: "long", year: "numeric" })), el("h3", "", show.title), el("p", "", show.venueName));
    const who = [ticket.name, ticket.tier].filter(Boolean).join(" · "); if (who) copy.append(el("p", "show-stub__who", who));
    if (ticket.in) copy.append(el("p", "show-stub__in", t("You were there")));
    const logo = el("img"); logo.src = "assets/danzstak-d-icon.png"; logo.alt = "DanzStak"; logo.width = logo.height = 36;
    side.append(logo, el("span", "", ticket.code)); card.append(copy, side);
    return card;
  }

  function draw(shows) {
    main.replaceChildren();
    if (!shows.length) { const find = el("a", "ds-btn ds-btn--go", t("Find a show")); find.href = "feed.html?view=events"; main.append(el("p", "shows-note", t("No shows yet. Tickets you buy on DanzStak are kept here for good.")), find); return; }
    const now = Date.now(), time = show => new Date(show.startsAt).getTime() || 0, next = shows.filter(show => time(show) > now).sort((a, b) => time(a) - time(b)), seen = shows.filter(show => time(show) <= now).sort((a, b) => time(b) - time(a));
    const group = (heading, list, past) => {
      const section = el("section", "shows-year"), title = el("h2", "", heading); title.append(el("small", "", count(list.length))); section.append(title);
      for (const show of list) for (const ticket of show.tickets) {
        const card = stub(show, ticket), actions = el("div", "shows-actions");
        if (!past) { const open = el("a", "ds-btn ds-btn--go", t("Show ticket")); open.href = `event.html?id=${encodeURIComponent(show.eventId)}&order=${encodeURIComponent(show.orderId)}`; actions.append(open); }
        actions.append(button("ds-btn ds-btn--quiet", t("Print ticket"), () => printOnly(card))); section.append(card, actions);
      }
      main.append(section);
    };
    if (next.length) group(t("Coming up"), next, false);
    for (const year of [...new Set(seen.map(yearOf))]) group(year, seen.filter(show => yearOf(show) === year), true);
  }

  async function load() {
    document.getElementById("showsTitle").textContent = t("My shows"); document.getElementById("showsBack").setAttribute("aria-label", t("Back")); document.title = `${t("My shows")} | DanzStak`;
    const response = await fetch(`${API}/marketplace/shows`, { credentials: "include", cache: "no-store" }).catch(() => null);
    if (response?.status === 401) { const go = el("a", "ds-btn ds-btn--go", t("Log In")); go.href = `${API}/auth/login?next=${encodeURIComponent("/shows.html")}`; main.replaceChildren(el("p", "shows-note", t("Sign in to see your shows.")), go); return; }
    const data = response?.ok ? await response.json().catch(() => null) : null;
    if (!Array.isArray(data?.shows)) { main.replaceChildren(el("p", "shows-note", t("Your shows didn't load.")), button("ds-btn ds-btn--go", t("Try again"), load)); return; }
    draw(data.shows);
  }
  document.addEventListener("DOMContentLoaded", load);
})();
