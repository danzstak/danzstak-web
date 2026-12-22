"use strict";
// My shows (owner 2026-12-22: "concert goers will have a history of show they have seen with the tickets they can print for
// memrabilia" and "make an annual colloge of that users tickets for the year"). Server: ticket-orders.mjs, GET /marketplace/shows.
// The collage is drawn on the member's own device from their past shows; nothing is uploaded, and it never carries a door code
// or a ticket name.
(() => {
  const API = "https://api.danzstak.com", WORDS = {"it": {"My shows": "I miei concerti", "Back": "Indietro", "Coming up": "In arrivo", "1 show": "1 concerto", "{count} shows": "{count} concerti", "Show ticket": "Mostra il biglietto", "Print ticket": "Stampa il biglietto", "You were there": "C'eri anche tu", "Make my {year} collage": "Crea il mio collage {year}", "Making your collage…": "Creazione del collage…", "Save picture": "Salva l'immagine", "Share": "Condividi", "Print": "Stampa", "My {year} in shows": "Il mio {year} di concerti", "+{count} more": "+{count} altri", "No shows yet. Tickets you buy on DanzStak are kept here for good.": "Ancora nessun concerto. I biglietti che compri su DanzStak restano qui.", "Find a show": "Trova un concerto", "Sign in to see your shows.": "Accedi per vedere i tuoi concerti.", "Log In": "Accedi", "Your shows didn't load.": "I tuoi concerti non si sono caricati.", "Try again": "Riprova", "Collage of your {year} shows": "Collage dei tuoi concerti del {year}"}, "fr": {"My shows": "Mes concerts", "Back": "Retour", "Coming up": "À venir", "1 show": "1 concert", "{count} shows": "{count} concerts", "Show ticket": "Afficher le billet", "Print ticket": "Imprimer le billet", "You were there": "Tu y étais", "Make my {year} collage": "Créer mon collage {year}", "Making your collage…": "Création du collage…", "Save picture": "Enregistrer l'image", "Share": "Partager", "Print": "Imprimer", "My {year} in shows": "Mon année {year} en concerts", "+{count} more": "+{count} autres", "No shows yet. Tickets you buy on DanzStak are kept here for good.": "Pas encore de concert. Les billets achetés sur DanzStak restent ici.", "Find a show": "Trouver un concert", "Sign in to see your shows.": "Connecte-toi pour voir tes concerts.", "Log In": "Se connecter", "Your shows didn't load.": "Tes concerts ne se sont pas chargés.", "Try again": "Réessayer", "Collage of your {year} shows": "Collage de tes concerts de {year}"}, "es": {"My shows": "Mis conciertos", "Back": "Atrás", "Coming up": "Próximos", "1 show": "1 concierto", "{count} shows": "{count} conciertos", "Show ticket": "Mostrar la entrada", "Print ticket": "Imprimir la entrada", "You were there": "Estuviste allí", "Make my {year} collage": "Crear mi collage de {year}", "Making your collage…": "Creando el collage…", "Save picture": "Guardar la imagen", "Share": "Compartir", "Print": "Imprimir", "My {year} in shows": "Mi {year} en conciertos", "+{count} more": "+{count} más", "No shows yet. Tickets you buy on DanzStak are kept here for good.": "Aún no hay conciertos. Las entradas que compres en DanzStak se guardan aquí.", "Find a show": "Buscar un concierto", "Sign in to see your shows.": "Inicia sesión para ver tus conciertos.", "Log In": "Iniciar sesión", "Your shows didn't load.": "Tus conciertos no se cargaron.", "Try again": "Reintentar", "Collage of your {year} shows": "Collage de tus conciertos de {year}"}};
  const MAX_TILES = 24, W = 1080, H = 1350, main = document.getElementById("showsMain");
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

  async function collage(year, shows) {
    const tools = window.danzstakCardTools, canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
    const c = canvas.getContext("2d"), list = [...shows].sort((a, b) => a.startsAt.localeCompare(b.startsAt)), shown = list.slice(-MAX_TILES);
    await document.fonts?.ready;
    const [logo, ...flyers] = await Promise.all([tools.picture(new URL("assets/danzstak-d-icon.png", document.baseURI).href), ...shown.map(show => tools.picture(show.flyer))]);
    c.fillStyle = "#0b0b0c"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#ff5a1f"; c.fillRect(0, 0, W, 12);
    c.fillStyle = "#fff"; c.textBaseline = "alphabetic";
    c.fillText(tools.fitText(c, t("My {year} in shows", { year }), W - 230, 76, 40, 800), 48, 118);
    c.fillStyle = "#b8b8b2"; c.font = `600 32px ${tools.FONT}`; c.fillText(count(list.length) + (list.length > shown.length ? ` · ${t("+{count} more", { count: list.length - shown.length })}` : ""), 48, 168);
    if (logo) c.drawImage(logo, W - 148, 48, 100, 100);
    const n = shown.length, cols = n === 1 ? 1 : n <= 6 ? 2 : n <= 12 ? 3 : 4, lines = Math.ceil(n / cols), gap = 22, top = 206, bottom = 78, w = (W - 96 - gap * (cols - 1)) / cols, h = Math.min((H - top - bottom - gap * (lines - 1)) / lines, w * 1.3);
    const startY = top + (H - top - bottom - (h * lines + gap * (lines - 1))) / 2, panels = ["#1e3a8a", "#14532d", "#4c1d95", "#7f1d1d", "#134e4a", "#27272a"];
    shown.forEach((show, i) => {
      const row = Math.floor(i / cols), inRow = row === lines - 1 ? n - row * cols : cols, x = 48 + (W - 96 - (w * inRow + gap * (inRow - 1))) / 2 + (i % cols) * (w + gap), y = startY + row * (h + gap), strip = Math.max(74, Math.min(130, h * .3)), art = h - strip;
      c.save(); c.translate(x + w / 2, y + h / 2); c.rotate([-1.4, 1, -.6, 1.5][i % 4] * Math.PI / 180); c.translate(-w / 2, -h / 2);
      tools.roundRect(c, 0, 0, w, h, 12); c.clip(); c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
      if (flyers[i]) { c.save(); c.beginPath(); c.rect(0, 0, w, art); c.clip(); tools.drawCovered(c, flyers[i], 0, 0, w, art); c.restore(); }
      else { c.fillStyle = panels[i % panels.length]; c.fillRect(0, 0, w, art); if (logo) { const s = Math.min(w, art) * .5; c.globalAlpha = .9; c.drawImage(logo, (w - s) / 2, (art - s) / 2, s, s); c.globalAlpha = 1; } }
      // The torn edge of the ticket.
      c.strokeStyle = "#0b0b0c"; c.lineWidth = 3; c.setLineDash([8, 7]); c.beginPath(); c.moveTo(0, art); c.lineTo(w, art); c.stroke(); c.setLineDash([]);
      const big = Math.min(38, strip * .32); c.fillStyle = "#0b0b0c"; c.fillText(tools.fitText(c, show.title, w - 24, big, Math.round(big * .72), 800), 12, art + strip * .42);
      c.fillStyle = "#3f3f46"; c.fillText(tools.fitText(c, [at(show, { day: "numeric", month: "short" }), show.venueName].filter(Boolean).join(" · "), w - 24, big * .72, Math.round(big * .56), 600), 12, art + strip * .78);
      c.restore();
    });
    c.fillStyle = "#b8b8b2"; c.font = `600 26px ${tools.FONT}`; c.textAlign = "center"; c.fillText("danzstak.com", W / 2, H - 30); c.textAlign = "left";
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("collage")), "image/png"));
  }

  async function makeCollage(year, shows, slot, go) {
    go.disabled = true; go.textContent = t("Making your collage…");
    try {
      const blob = await collage(year, shows), file = new File([blob], `danzstak-${year}.png`, { type: "image/png" }), url = URL.createObjectURL(blob);
      const picture = el("div", "shows-collage__picture"), image = el("img"), actions = el("div", "shows-actions"), save = el("a", "ds-btn ds-btn--go", t("Save picture"));
      image.src = url; image.alt = t("Collage of your {year} shows", { year }); picture.append(image);
      save.href = url; save.download = file.name; actions.append(save);
      if (navigator.canShare?.({ files: [file] })) actions.append(button("ds-btn ds-btn--quiet", t("Share"), () => navigator.share({ files: [file] }).catch(() => {})));
      actions.append(button("ds-btn ds-btn--quiet", t("Print"), () => printOnly(picture)));
      slot.replaceChildren(picture, actions); go.remove();
    } catch { go.disabled = false; go.textContent = t("Try again"); }
  }

  function draw(shows) {
    main.replaceChildren();
    if (!shows.length) { const find = el("a", "ds-btn ds-btn--go", t("Find a show")); find.href = "feed.html?view=events"; main.append(el("p", "shows-note", t("No shows yet. Tickets you buy on DanzStak are kept here for good.")), find); return; }
    const now = Date.now(), time = show => new Date(show.startsAt).getTime() || 0, next = shows.filter(show => time(show) > now).sort((a, b) => time(a) - time(b)), seen = shows.filter(show => time(show) <= now).sort((a, b) => time(b) - time(a));
    const group = (heading, list, past) => {
      const section = el("section", "shows-year"), title = el("h2", "", heading); title.append(el("small", "", count(list.length))); section.append(title);
      if (past) { const slot = el("div", "shows-collage"), go = button("ds-btn ds-btn--go", t("Make my {year} collage", { year: heading }), node => makeCollage(heading, list, slot, node)); section.append(go, slot); }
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
