"use strict";
// SYNC → Orders (owner 2026-12-22: a purchase arrives by "email, sync, notifications", then "the purchases should go into a
// bucket for the type of purchase", "folders of gigs with tickets sold for that night", "so its a clean look"). One chat at the
// top of the list, only for members who bought or sold something. It opens on folders, one per type of purchase; Tickets sold
// opens on one folder per gig night with that night's tickets inside. Back goes up one folder. Nobody writes here. It reads what
// the member can already see (Your orders, Sales, their events, the door list and the bell), so there is no second copy.
(() => {
  const API = "https://api.danzstak.com", SEEN = "danzstak_orders_seen", REFRESH_MS = 60000, GIGS_REFRESH_MS = 300000;
  const WORDS = {
    it: {"Refunded": "Rimborsato", "Orders": "Ordini", "Tickets sold": "Biglietti venduti", "Items I sold": "Articoli venduti", "Items I bought": "Articoli comprati", "My tickets": "I miei biglietti", "DanzStak services": "Servizi DanzStak", "{count} gigs": "{count} concerti", "1 gig": "1 concerto", "{count} orders": "{count} ordini", "1 order": "1 ordine", "{count} sold": "{count} venduti", "Past gigs": "Concerti passati", "No tickets sold yet": "Nessun biglietto venduto", "{count} checked in": "{count} entrati", "Checked in": "Entrato", "Open the door list": "Apri la lista all'ingresso", "Paid. {shop} will ship it.": "Pagato. {shop} lo spedirà.", "On its way": "In viaggio", "Tap when it's in your hands: that tells us to pay the seller.": "Tocca quando lo hai in mano: così paghiamo il venditore.", "It arrived": "È arrivato", "Arrived": "Arrivato", "Paid. Ship it now.": "Pagato. Spediscilo ora.", "Open My shop": "Apri Il mio negozio", "Shipped": "Spedito", "The buyer has it": "L'acquirente lo ha ricevuto", "Paid out": "Pagato a te", "On hold": "In sospeso", "Payment received": "Pagamento ricevuto", "Open": "Apri", "See all orders": "Vedi tutti gli ordini", "Loading…": "Caricamento…", "Something went wrong. Try again.": "Qualcosa è andato storto. Riprova.", "Try again": "Riprova", "{count} new": "{count} nuovi", "Booking emails": "Email di booking", "Booking contact": "Contatto booking", "DS number": "Numero DS", "AI EPK": "AI EPK", "AI redesign": "Nuovo design AI", "AI profile": "Profilo AI", "AI shop": "Negozio AI", "AI newsletter": "Newsletter AI", "Phone activation": "Attivazione telefono", "1 ticket": "1 biglietto", "{count} tickets": "{count} biglietti", "Text everyone": "Scrivi a tutti", "What do you want to tell them?": "Cosa vuoi dire loro?", "Add your upcoming gigs": "Aggiungi i tuoi prossimi concerti", "Send to {count} people": "Invia a {count} persone", "Send to 1 person": "Invia a 1 persona", "It arrives in SYNC and in their notifications.": "Arriva in SYNC e nelle loro notifiche.", "Sending…": "Invio…", "Sent to {count}": "Inviato a {count}", "Some didn't go out. Send again: nobody gets it twice.": "Alcuni non sono partiti. Invia di nuovo: nessuno lo riceve due volte.", "You've sent 3 messages to this gig today. Try again tomorrow.": "Hai inviato 3 messaggi a questo concerto oggi. Riprova domani.", "Stop messages from this promoter": "Blocca i messaggi di questo promoter", "You won't get messages from this promoter.": "Non riceverai più messaggi da questo promoter.", "Cancel": "Annulla", "Ticket buyer": "Acquirente", "Get {act}'s newsletter": "Ricevi la newsletter di {act}", "You're on {act}'s list. You can unsubscribe in any email.": "Sei nella lista di {act}. Puoi annullare da ogni email.", "Write your newsletter": "Scrivi la tua newsletter", "Open the event": "Apri l'evento", "Show ticket": "Mostra il biglietto", "QR code": "Codice QR", "All my shows and past tickets": "Tutti i miei concerti e i biglietti passati"},
    fr: {"Refunded": "Remboursé", "Orders": "Commandes", "Tickets sold": "Billets vendus", "Items I sold": "Articles vendus", "Items I bought": "Articles achetés", "My tickets": "Mes billets", "DanzStak services": "Services DanzStak", "{count} gigs": "{count} concerts", "1 gig": "1 concert", "{count} orders": "{count} commandes", "1 order": "1 commande", "{count} sold": "{count} vendus", "Past gigs": "Concerts passés", "No tickets sold yet": "Aucun billet vendu", "{count} checked in": "{count} entrés", "Checked in": "Entré", "Open the door list": "Ouvrir la liste à l'entrée", "Paid. {shop} will ship it.": "Payé. {shop} va l'expédier.", "On its way": "En route", "Tap when it's in your hands: that tells us to pay the seller.": "Touche quand tu l'as en main : on paie alors le vendeur.", "It arrived": "C'est arrivé", "Arrived": "Arrivé", "Paid. Ship it now.": "Payé. Expédie-le maintenant.", "Open My shop": "Ouvrir Ma boutique", "Shipped": "Expédié", "The buyer has it": "L'acheteur l'a reçu", "Paid out": "Versé", "On hold": "En attente", "Payment received": "Paiement reçu", "Open": "Ouvrir", "See all orders": "Voir toutes les commandes", "Loading…": "Chargement…", "Something went wrong. Try again.": "Un problème est survenu. Réessaie.", "Try again": "Réessayer", "{count} new": "{count} nouveaux", "Booking emails": "E-mails de booking", "Booking contact": "Contact booking", "DS number": "Numéro DS", "AI EPK": "EPK IA", "AI redesign": "Nouveau design IA", "AI profile": "Profil IA", "AI shop": "Boutique IA", "AI newsletter": "Newsletter IA", "Phone activation": "Activation du téléphone", "1 ticket": "1 billet", "{count} tickets": "{count} billets", "Text everyone": "Écrire à tous", "What do you want to tell them?": "Que veux-tu leur dire ?", "Add your upcoming gigs": "Ajoute tes prochains concerts", "Send to {count} people": "Envoyer à {count} personnes", "Send to 1 person": "Envoyer à 1 personne", "It arrives in SYNC and in their notifications.": "Ça arrive dans SYNC et dans leurs notifications.", "Sending…": "Envoi…", "Sent to {count}": "Envoyé à {count}", "Some didn't go out. Send again: nobody gets it twice.": "Certains ne sont pas partis. Renvoie : personne ne le reçoit deux fois.", "You've sent 3 messages to this gig today. Try again tomorrow.": "Tu as envoyé 3 messages à ce concert aujourd'hui. Réessaie demain.", "Stop messages from this promoter": "Bloquer les messages de ce promoteur", "You won't get messages from this promoter.": "Tu ne recevras plus de messages de ce promoteur.", "Cancel": "Annuler", "Ticket buyer": "Acheteur", "Get {act}'s newsletter": "Recevoir la newsletter de {act}", "You're on {act}'s list. You can unsubscribe in any email.": "Tu es sur la liste de {act}. Tu peux te désabonner dans chaque e-mail.", "Write your newsletter": "Écrire ta newsletter", "Open the event": "Ouvrir l'événement", "Show ticket": "Afficher le billet", "QR code": "QR code", "All my shows and past tickets": "Tous mes concerts et anciens billets"},
    es: {"Refunded": "Reembolsado", "Orders": "Pedidos", "Tickets sold": "Entradas vendidas", "Items I sold": "Artículos vendidos", "Items I bought": "Artículos comprados", "My tickets": "Mis entradas", "DanzStak services": "Servicios DanzStak", "{count} gigs": "{count} conciertos", "1 gig": "1 concierto", "{count} orders": "{count} pedidos", "1 order": "1 pedido", "{count} sold": "{count} vendidas", "Past gigs": "Conciertos pasados", "No tickets sold yet": "Aún no hay entradas vendidas", "{count} checked in": "{count} dentro", "Checked in": "Dentro", "Open the door list": "Abrir la lista de la puerta", "Paid. {shop} will ship it.": "Pagado. {shop} lo enviará.", "On its way": "En camino", "Tap when it's in your hands: that tells us to pay the seller.": "Toca cuando lo tengas en tus manos: así pagamos al vendedor.", "It arrived": "Llegó", "Arrived": "Entregado", "Paid. Ship it now.": "Pagado. Envíalo ahora.", "Open My shop": "Abrir Mi tienda", "Shipped": "Enviado", "The buyer has it": "El comprador ya lo tiene", "Paid out": "Pagado a ti", "On hold": "En espera", "Payment received": "Pago recibido", "Open": "Abrir", "See all orders": "Ver todos los pedidos", "Loading…": "Cargando…", "Something went wrong. Try again.": "Algo salió mal. Inténtalo de nuevo.", "Try again": "Reintentar", "{count} new": "{count} nuevos", "Booking emails": "Correos de booking", "Booking contact": "Contacto de booking", "DS number": "Número DS", "AI EPK": "EPK con IA", "AI redesign": "Rediseño con IA", "AI profile": "Perfil con IA", "AI shop": "Tienda con IA", "AI newsletter": "Newsletter con IA", "Phone activation": "Activación del teléfono", "1 ticket": "1 entrada", "{count} tickets": "{count} entradas", "Text everyone": "Escribir a todos", "What do you want to tell them?": "¿Qué quieres decirles?", "Add your upcoming gigs": "Añade tus próximos conciertos", "Send to {count} people": "Enviar a {count} personas", "Send to 1 person": "Enviar a 1 persona", "It arrives in SYNC and in their notifications.": "Llega a SYNC y a sus notificaciones.", "Sending…": "Enviando…", "Sent to {count}": "Enviado a {count}", "Some didn't go out. Send again: nobody gets it twice.": "Algunos no salieron. Envía otra vez: nadie lo recibe dos veces.", "You've sent 3 messages to this gig today. Try again tomorrow.": "Hoy ya enviaste 3 mensajes a este concierto. Inténtalo mañana.", "Stop messages from this promoter": "Bloquear mensajes de este promotor", "You won't get messages from this promoter.": "No recibirás más mensajes de este promotor.", "Cancel": "Cancelar", "Ticket buyer": "Comprador", "Get {act}'s newsletter": "Recibir la newsletter de {act}", "You're on {act}'s list. You can unsubscribe in any email.": "Estás en la lista de {act}. Puedes darte de baja en cada correo.", "Write your newsletter": "Escribir tu newsletter", "Open the event": "Abrir el evento", "Show ticket": "Mostrar la entrada", "QR code": "Código QR", "All my shows and past tickets": "Todos mis conciertos y entradas anteriores"}
  };
  const PRODUCTS = { bookingEmails: ["Booking emails", "booking.html"], bookingContact: ["Booking contact", "booking.html"], dsNumber: ["DS number", ""], aiEpk: ["AI EPK", "epk.html"], aiRedesign: ["AI redesign", "epk.html"], aiProfile: ["AI profile", "profile.html"], aiShop: ["AI shop", "store.html?manage=1"], aiNews: ["AI newsletter", "newsletters.html"], phone: ["Phone activation", ""] };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, document.documentElement.lang, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const t = (text, values = {}) => String(WORDS[language()]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const byId = id => document.getElementById(id);
  const list = byId("conversationUsers"), messageList = byId("messageList"), form = byId("messageForm"), header = byId("conversationHeader");
  const name = byId("conversationName"), avatar = byId("conversationAvatar"), presence = byId("conversationPresence"), callStatus = byId("callStatus");
  if (!list || !messageList || !header || !name || !avatar) return;
  const UUID = /^[a-f0-9-]{36}$/i;
  const FOLDERS = [["tickets-sold", "Tickets sold", "ticket"], ["sold", "Items I sold", "store"], ["bought", "Items I bought", "tag"], ["tickets", "My tickets", "ticket"], ["services", "DanzStak services", "sparkles"]];
  const PARTS = { purchases: ["/marketplace/purchases", "orders"], sales: ["/marketplace/sales", "orders"], bell: ["/engagement-notifications", "notifications"], events: ["/marketplace/events", "events"] };
  // null = never loaded. A part that can't load keeps what it had: a missing order must never look like no order.
  const data = { purchases: null, sales: null, bell: null, events: null }, doors = new Map(), people = new Map(), sentTo = new Map(), news = new Map(), passes = new Map();
  // The message being written for one gig: { gig, id, text, gigs }. It survives a redraw and a failed send.
  let draft = null;
  let path = [], open = false, loading = null, loaded = 0, gigsLoaded = 0, failed = false;

  const api = (route, options = {}) => fetch(`${API}${route}`, { credentials: "include", cache: "no-store", ...options });
  const post = (route, body) => api(route, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const read = async route => { const response = await api(route); if (!response.ok) throw new Error("unavailable"); return response.json(); };
  const seen = () => { try { const value = JSON.parse(localStorage.getItem(SEEN) || "{}"); return value && typeof value === "object" ? value : {}; } catch { return {}; } };
  const remember = (key, value) => { try { localStorage.setItem(SEEN, JSON.stringify({ ...seen(), [key]: value })); } catch {} };
  const day = value => { const date = new Date(value || 0); return !value || Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(language(), { month: "short", day: "numeric" }); };
  // A gig's date is the date at the venue, not on this phone.
  const atVenue = (gig, options) => { const date = new Date(gig.startsAt || 0); if (!gig.startsAt || Number.isNaN(date.getTime())) return ""; try { return date.toLocaleString(language(), { ...options, timeZone: gig.timezone || "UTC" }); } catch { return date.toLocaleString(language(), options); } };
  const counted = (count, one, many) => count === 1 ? t(one) : t(many, { count });
  const soldOf = gig => (gig.tiers || []).reduce((total, tier) => total + (Number(tier.sold) || 0), 0);
  const titled = order => `${order.title || ""}${Number(order.quantity) > 1 ? ` × ${Number(order.quantity)}` : ""}`;

  // The gigs that sell tickets: the next one first, then the past ones, newest first.
  function gigs() {
    const now = Date.now(), over = gig => Date.parse(gig.endsAt || gig.startsAt || 0) < now;
    const list = (data.events || []).filter(gig => UUID.test(gig.id) && (soldOf(gig) > 0 || (gig.ticketSalesEnabled && gig.status === "published")));
    const order = (a, b) => String(a.startsAt).localeCompare(String(b.startsAt));
    return { next: list.filter(gig => !over(gig)).sort(order), past: list.filter(over).sort(order).reverse() };
  }
  // One row per order: where it stands now, when that happened, and `news` when the other member did it.
  function rows(key) {
    const out = [];
    if (key === "bought") for (const order of data.purchases || []) {
      const parcel = [order.carrier, order.tracking].filter(Boolean).join(" ");
      const [at, text, news, extra] = order.status === "refunded" ? [order.refundedAt, t("Refunded"), true] : order.status === "disputed" ? [order.paidAt, t("On hold"), true]
        : order.receivedAt ? [order.receivedAt, t("Arrived"), false]
        : order.shippedAt ? [order.shippedAt, `${t("On its way")}${parcel ? ` · ${parcel}` : ""}`, true, order.status === "shipped" && UUID.test(order.id) ? { arrive: order.id } : {}]
        : [order.paidAt, t("Paid. {shop} will ship it.", { shop: order.shopName || "" }), true];
      out.push({ title: titled(order), at, text, news, ...extra });
    }
    if (key === "sold") for (const order of data.sales || []) {
      const [at, text, news, extra] = order.status === "refunded" ? [order.refundedAt, t("Refunded"), true] : order.status === "disputed" ? [order.paidAt, t("On hold"), true]
        : order.releasedAt ? [order.releasedAt, t("Paid out"), true]
        : order.receivedAt ? [order.receivedAt, t("The buyer has it"), true]
        : order.shippedAt ? [order.shippedAt, t("Shipped"), false]
        : [order.paidAt, t("Paid. Ship it now."), true, { href: "store.html?manage=1#sales", label: t("Open My shop") }];
      out.push({ title: titled(order), at, text, news, ...extra });
    }
    for (const notice of data.bell || []) {
      if (key === "tickets" && notice.type === "ticket_bought") out.push({ title: titled(notice), at: notice.createdAt, text: "", news: true, ...(UUID.test(notice.ticketEventId) && UUID.test(notice.orderId) ? { href: `event.html?id=${notice.ticketEventId}&order=${notice.orderId}`, label: t("Open the event"), newsOf: notice.ticketEventId, pass: notice.orderId } : {}) });
      if (key === "tickets" && notice.type === "gig_message") out.push({ title: notice.title || "", at: notice.createdAt, text: `${notice.name || ""}: ${notice.preview || ""}`, news: true, gigs: (notice.gigs || []).filter(gig => UUID.test(gig.id)), promoterOf: UUID.test(notice.ticketEventId) ? notice.ticketEventId : "" });
      if (key === "services" && notice.type === "purchase" && Object.hasOwn(PRODUCTS, notice.product)) {
        const [label, href] = PRODUCTS[notice.product];
        out.push({ title: titled({ title: t(label), quantity: notice.quantity }), at: notice.createdAt, text: t("Payment received"), news: true, ...(href ? { href, label: t("Open") } : {}) });
      }
    }
    return out.filter(row => row.at).sort((a, b) => b.at.localeCompare(a.at));
  }
  const newTickets = gig => Math.max(0, soldOf(gig) - (Number(seen()[`gig:${gig.id}`]) || 0));
  function folders() {
    return FOLDERS.map(([key, label, icon]) => {
      if (key === "tickets-sold") {
        const { next, past } = gigs(), all = [...next, ...past];
        return { key, label, icon, count: all.length, news: all.reduce((total, gig) => total + newTickets(gig), 0), line: counted(all.length, "1 gig", "{count} gigs"), at: "" };
      }
      const list = rows(key), since = String(seen()[key] || "");
      return { key, label, icon, count: list.length, news: list.filter(row => row.news && row.at > since).length, line: list.length ? [list[0].title, list[0].text].filter(Boolean).join(" · ") : "", at: list[0]?.at || "" };
    }).filter(folder => folder.count);
  }

  function load({ all = false } = {}) {
    if (loading) return loading;
    const wanted = Object.keys(PARTS).filter(part => part !== "events" || all || data.events === null || Date.now() - gigsLoaded > GIGS_REFRESH_MS);
    loading = (async () => {
      const before = JSON.stringify(data), wasFailed = failed;
      const results = await Promise.allSettled(wanted.map(part => read(PARTS[part][0])));
      results.forEach((result, index) => { if (result.status === "fulfilled") data[wanted[index]] = result.value?.[PARTS[wanted[index]][1]] || []; });
      loaded = Date.now(); if (wanted.includes("events")) gigsLoaded = loaded;
      failed = Object.values(data).some(part => part === null);
      if (before === JSON.stringify(data) && failed === wasFailed) return;
      if (open) { if (!messageList.contains(document.activeElement) || document.activeElement.tagName !== "TEXTAREA") render(); } else window.loadConversations?.();
    })().finally(() => { loading = null; });
    return loading;
  }
  // Is the buyer already on each promoter's newsletter list? Only asked when My tickets is open; without an answer nothing is offered.
  async function loadPass(id) {
    try {
      const response = await fetch(`${API}/marketplace/orders/${id}`, { credentials: "include", cache: "no-store" });
      const tickets = response.ok ? (await response.json()).order?.tickets : null;
      if (!tickets?.length) return false;
      passes.set(id, tickets); return true;
    } catch { return false; }
  }
  // The newest ticket is open already; older ones are one tap away.
  async function loadNewestPass() { const id = rows("tickets").find(row => row.pass)?.pass; if (id && await loadPass(id) && open && path[0] === "tickets") render(); }
  async function loadNews() {
    const ids = [...new Set(rows("tickets").map(row => row.newsOf).filter(id => id && !news.has(id)))].slice(0, 10);
    if (!ids.length) return;
    await Promise.all(ids.map(async id => { news.set(id, null); try { const response = await post(`/marketplace/events/${id}/newsletter`, {}); if (response.ok) news.set(id, await response.json()); } catch { news.delete(id); } }));
    if (open && path[0] === "tickets") render();
  }
  async function loadDoor(id) {
    try { const answer = await read(`/marketplace/events/${id}/door`); doors.set(id, answer.tickets || []); people.set(id, Number(answer.people) || 0); }
    catch { if (!Array.isArray(doors.get(id))) doors.set(id, "failed"); }
    if (open && path[0] === "tickets-sold" && path[1] === id && document.activeElement?.tagName !== "TEXTAREA") render();
  }

  // The row in Chats; direct-messages.js redraws the list when its signature changes.
  window.danzstakOrdersRow = () => {
    if (Date.now() - loaded > REFRESH_MS) load();
    const list = folders();
    if (!list.length) return null;
    const count = list.reduce((total, folder) => total + folder.news, 0), last = [...list].sort((a, b) => b.at.localeCompare(a.at))[0];
    const line = last.at ? last.line : `${t(last.label)} · ${last.line}`;
    const row = el("div", "conversation-row orders-row"), button = el("button", `conversation-user${count ? " is-unread" : ""}${open ? " is-active" : ""}`);
    row.dataset.signature = `${last.at}|${line}|${count}|${open}`; row.dataset.syncSection = "chats";
    button.type = "button"; button.id = "syncOrders";
    const wrap = el("span", "conversation-avatar-wrap"), mark = el("img", "conversation-list-avatar"); mark.src = "assets/danzstak-d-icon.png"; mark.alt = ""; wrap.append(mark);
    const copy = el("span", "conversation-copy"); copy.append(el("strong", "", t("Orders")), el("small", "", line));
    const meta = el("span", "conversation-list-meta");
    if (last.at) { const time = el("time", "", day(last.at)); time.dateTime = last.at; meta.append(time); }
    if (count) meta.append(badge(count, "conversation-unread"));
    button.append(wrap, copy, meta); button.addEventListener("click", () => show()); row.append(button);
    return row;
  };

  const badge = (count, className = "orders-badge") => { const node = el("span", className, String(count)); node.setAttribute("aria-label", t("{count} new", { count })); return node; };
  function icon(id, className = "orders-icon") {
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), use = document.createElementNS(NS, "use");
    svg.setAttribute("viewBox", "0 0 256 256"); svg.setAttribute("fill", "currentColor"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("class", className);
    use.setAttribute("href", `/assets/icons.svg#${id}`); svg.append(use); return svg;
  }
  const copyOf = (title, line) => { const copy = el("span", "orders-copy"); copy.append(el("strong", "", title)); if (line) copy.append(el("small", "", line)); return copy; };
  function link(href, label) { const node = el("a", "orders-link", label); node.href = href; if (window.parent !== window) node.target = "_top"; return node; }
  function folderRow(lead, title, line, news, target) {
    const button = el("button", "orders-row-open"); button.type = "button"; button.dataset.folder = target.at(-1);
    button.append(lead, copyOf(title, line)); if (news) button.append(badge(news));
    button.append(icon("chevron-right", "orders-chevron")); button.addEventListener("click", () => enter(target));
    return button;
  }
  function gigRow(gig) {
    const stub = el("span", "orders-date"); stub.append(el("small", "", atVenue(gig, { month: "short" })), el("strong", "", atVenue(gig, { day: "numeric" })));
    const sold = soldOf(gig);
    return folderRow(stub, gig.title || "", [sold ? t("{count} sold", { count: sold }) : t("No tickets sold yet"), gig.venueName].filter(Boolean).join(" · "), newTickets(gig), ["tickets-sold", gig.id]);
  }
  function orderRow(row) {
    const item = el("article", "orders-item"), head = el("div", "orders-item-head"), time = el("time", "", day(row.at)); time.dateTime = row.at;
    head.append(copyOf(row.title, row.text), time); item.append(head);
    if (row.arrive) {
      const status = el("p", "orders-status"), button = el("button", "orders-go", t("It arrived"));
      status.setAttribute("aria-live", "polite"); button.type = "button"; button.addEventListener("click", () => arrived(row.arrive, button, status));
      item.append(el("p", "orders-hint", t("Tap when it's in your hands: that tells us to pay the seller.")), button, status);
    }
    if (row.href) item.append(link(row.href, row.label));
    for (const gig of row.gigs || []) item.append(link(`event.html?id=${gig.id}`, [atVenue(gig, { month: "short", day: "numeric" }), gig.title].filter(Boolean).join(" · ")));
    // Owner 2026-12-22: "the ticket should also be sent to sync": the QR and the code themselves, not a link to them.
    const pass = passes.get(row.pass);
    if (pass?.length) for (const ticket of pass) {
      const box = el("div", "orders-pass");
      if (!["checked_in", "refunded"].includes(ticket.status) && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(ticket.qr || "")) { const qr = el("img"); qr.src = ticket.qr; qr.alt = t("QR code"); qr.width = qr.height = 200; box.append(qr); }
      box.append(el("strong", "", ticket.code), el("span", "", [ticket.name, ticket.tier].filter(Boolean).join(" · ")));
      if (ticket.status === "checked_in") box.append(el("small", "", t("Checked in")));
      if (ticket.status === "refunded") box.append(el("small", "", t("Refunded")));
      item.append(box);
    } else if (row.pass) {
      const show = el("button", "orders-go", t("Show ticket")); show.type = "button";
      show.addEventListener("click", async () => { show.disabled = true; if (!await loadPass(row.pass)) { show.disabled = false; show.textContent = t("Something went wrong. Try again."); } else if (open) render(); });
      item.append(show);
    }
    const list = news.get(row.newsOf);
    if (list?.act && list.justJoined) item.append(el("p", "orders-hint", t("You're on {act}'s list. You can unsubscribe in any email.", { act: list.act })));
    else if (list?.act && !list.joined) {
      const join = el("button", "orders-quiet", t("Get {act}'s newsletter", { act: list.act })); join.type = "button";
      join.addEventListener("click", async () => {
        join.disabled = true;
        const response = await post(`/marketplace/events/${row.newsOf}/newsletter`, { join: true, language: language() }).catch(() => null);
        if (!response?.ok) { join.disabled = false; join.textContent = t("Something went wrong. Try again."); return; }
        for (const other of news.values()) if (other?.act === list.act) Object.assign(other, { joined: true, justJoined: true });
        if (open) render();
      });
      item.append(join);
    }
    if (row.promoterOf) {
      const stop = el("button", "orders-quiet", t("Stop messages from this promoter")); stop.type = "button";
      stop.addEventListener("click", async () => {
        stop.disabled = true;
        const response = await post(`/marketplace/events/${row.promoterOf}/mute`, { muted: true }).catch(() => null);
        if (response?.ok) stop.replaceWith(el("p", "orders-hint", t("You won't get messages from this promoter."))); else { stop.disabled = false; stop.textContent = t("Something went wrong. Try again."); }
      });
      item.append(stop);
    }
    return item;
  }
  function retry(action) { const box = el("div", "orders-note"), button = el("button", "orders-retry", t("Try again")); button.type = "button"; button.addEventListener("click", () => { button.disabled = true; action(); }); box.append(el("p", "", t("Something went wrong. Try again.")), button); return box; }

  function gigNight(gig) {
    const tickets = doors.get(gig.id), out = [], head = el("div", "orders-gig");
    head.append(el("strong", "", atVenue(gig, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })));
    if (gig.venueName) head.append(el("span", "", gig.venueName));
    out.push(head);
    if (tickets === "failed") return [...out, retry(() => loadDoor(gig.id))];
    if (!Array.isArray(tickets)) return [...out, el("p", "orders-note", t("Loading…"))];
    const inside = tickets.filter(ticket => ticket.status === "checked_in").length, sold = tickets.filter(ticket => ticket.status !== "refunded").length;
    head.append(el("span", "orders-total", sold ? [t("{count} sold", { count: sold }), inside ? t("{count} checked in", { count: inside }) : ""].filter(Boolean).join(" · ") : t("No tickets sold yet")));
    if (people.get(gig.id)) out.push(textEveryone(gig));
    // One block per purchaser, their tickets inside it.
    const buyers = new Map();
    for (const ticket of tickets) { const buyer = ticket.buyer ?? ticket.code; buyers.set(buyer, [...(buyers.get(buyer) || []), ticket]); }
    const named = [...buyers.values()].map(list => ({ list, buyer: list[0].buyerName || list[0].name || t("Ticket buyer") })).sort((x, y) => x.buyer.localeCompare(y.buyer));
    for (const { list, buyer } of named) {
      const item = el("article", "orders-buyer"), head = el("div", "orders-item-head"); head.append(copyOf(buyer), el("small", "", counted(list.length, "1 ticket", "{count} tickets"))); item.append(head);
      for (const ticket of list) {
        const line = el("div", "orders-ticket"); line.append(el("span", "", [ticket.name === buyer ? "" : ticket.name, ticket.tier, ticket.code].filter(Boolean).join(" · ")));
        if (ticket.status === "checked_in") line.append(el("span", "orders-in", t("Checked in")));
        if (ticket.status === "refunded") line.append(el("span", "orders-hint", t("Refunded")));
        item.append(line);
      }
      out.push(item);
    }
    if (tickets.length) out.push(link(`event.html?id=${gig.id}`, t("Open the door list")), link("newsletters.html", t("Write your newsletter")));
    return out;
  }
  // One message from the promoter to everyone who bought a ticket for this gig, with their next gigs attached if they pick any.
  function textEveryone(gig) {
    const box = el("div", "orders-text"), count = people.get(gig.id);
    if (draft?.gig !== gig.id) {
      const start = el("button", "orders-go", t("Text everyone")); start.type = "button";
      start.addEventListener("click", () => { draft = { gig: gig.id, id: crypto.randomUUID(), text: "", gigs: [] }; render(); messageList.querySelector(".orders-text textarea")?.focus(); });
      box.append(start); if (sentTo.has(gig.id)) { const done = el("p", "orders-hint", t("Sent to {count}", { count: sentTo.get(gig.id) })); done.setAttribute("role", "status"); box.append(done); }
      return box;
    }
    const input = el("textarea"), status = el("p", "orders-status"), send = el("button", "orders-go", counted(count, "Send to 1 person", "Send to {count} people")), cancel = el("button", "orders-quiet", t("Cancel"));
    input.rows = 3; input.maxLength = 500; input.value = draft.text; input.placeholder = t("What do you want to tell them?"); input.setAttribute("aria-label", input.placeholder); input.disabled = Boolean(draft.started);
    input.addEventListener("input", () => { draft.text = input.value; send.disabled = !draft.text.trim(); });
    status.setAttribute("aria-live", "polite"); status.textContent = draft.error || "";
    box.append(input);
    const others = gigs().next.filter(item => item.id !== gig.id && item.status === "published").slice(0, 5);
    if (others.length) {
      const set = el("fieldset", "orders-picks"); set.append(el("legend", "", t("Add your upcoming gigs"))); set.disabled = Boolean(draft.started);
      for (const item of others) {
        const label = el("label"), tick = el("input"); tick.type = "checkbox"; tick.checked = draft.gigs.includes(item.id);
        tick.addEventListener("change", () => { draft.gigs = tick.checked ? [...draft.gigs, item.id] : draft.gigs.filter(id => id !== item.id); });
        label.append(tick, el("span", "", [atVenue(item, { month: "short", day: "numeric" }), item.title].filter(Boolean).join(" · "))); set.append(label);
      }
      box.append(set);
    }
    send.type = cancel.type = "button"; send.disabled = draft.sending || !draft.text.trim(); cancel.hidden = Boolean(draft.sending);
    if (draft.sending) send.textContent = t("Sending…");
    send.addEventListener("click", () => sendToAll(gig.id)); cancel.addEventListener("click", () => { draft = null; render(); });
    const actions = el("div", "orders-actions"); actions.append(send, cancel);
    box.append(el("p", "orders-hint", t("It arrives in SYNC and in their notifications.")), actions, status);
    return box;
  }
  async function sendToAll(id) {
    const mine = draft;
    if (!mine || mine.sending || !mine.text.trim()) return;
    mine.sending = true; mine.error = ""; render();
    let sent = 0, failed = 0, after = 0, problem = "";
    try {
      while (after !== null) {
        const response = await post(`/marketplace/events/${id}/message`, { messageId: mine.id, text: mine.text, gigs: mine.gigs, after });
        if (response.status === 429) { problem = t("You've sent 3 messages to this gig today. Try again tomorrow."); break; }
        if (!response.ok) throw new Error("not sent");
        // From here the words are kept on the server under this id: a second try sends the same message, never a new one.
        const part = await response.json(); mine.started = true; sent += part.sent; failed += part.failed; after = part.next;
      }
      if (!problem && failed) problem = t("Some didn't go out. Send again: nobody gets it twice.");
    } catch { problem = t(mine.started ? "Some didn't go out. Send again: nobody gets it twice." : "Something went wrong. Try again."); }
    mine.sending = false; mine.error = problem;
    if (!problem) { sentTo.set(id, sent); if (draft === mine) draft = null; }
    if (open && path[1] === id) render();
  }
  async function arrived(id, button, status) {
    if (button.disabled) return;
    button.disabled = true; status.textContent = "";
    try {
      const response = await post(`/marketplace/purchases/${id}/received`, {});
      if (!response.ok) throw new Error("not saved");
      await loading; await load();
    } catch { status.textContent = t("Something went wrong. Try again."); button.disabled = false; }
  }

  function render() {
    const [key, id] = path, folder = FOLDERS.find(item => item[0] === key), { next, past } = gigs();
    const gig = key === "tickets-sold" && id ? [...next, ...past].find(item => item.id === id) : null;
    let title = t("Orders"), nodes = [];
    if (gig) {
      title = gig.title || t("Tickets sold"); nodes = gigNight(gig);
      if (Array.isArray(doors.get(id))) remember(`gig:${id}`, Math.max(soldOf(gig), doors.get(id).length));
    } else if (key === "tickets-sold") {
      title = t(folder[1]); nodes = next.map(gigRow);
      if (past.length) nodes.push(el("h2", "orders-heading", t("Past gigs")), ...past.map(gigRow));
    } else if (folder) {
      const list = rows(key);
      title = t(folder[1]); nodes = list.map(orderRow);
      if (key === "bought" && list.length) nodes.push(link("orders.html", t("See all orders")));
      if (key === "tickets" && list.length) nodes.push(link("shows.html", t("All my shows and past tickets")));
      if (list.length) remember(key, list[0].at);
    } else {
      nodes = folders().map(item => folderRow(icon(item.icon), t(item.label), item.line, item.news, [item.key]));
      if (failed) nodes.push(retry(() => load({ all: true })));
    }
    if (!nodes.length) nodes.push(el("p", "orders-note", t("Loading…")));
    name.textContent = title;
    messageList.replaceChildren(...nodes);
  }
  function go(next) {
    path = next; render(); messageList.scrollTop = 0;
    if (path[0] === "tickets-sold") { load({ all: true }); if (path[1]) loadDoor(path[1]); }
    if (path[0] === "tickets") { loadNewestPass(); loadNews(); }
  }
  function enter(next) { window.rememberMobileConversation?.({ orders: true }, next); go(next); }
  function show(next = []) {
    next = Array.isArray(next) ? next : [];
    if (open) { go(next); return; }
    window.closeConversation?.();
    open = true;
    document.body.classList.add("is-conversation-open", "is-booking-thread", "is-orders-thread");
    window.rememberMobileConversation?.({ orders: true });
    if (window.parent !== window) window.parent.postMessage({ type: "danzstak-chat-view", open: true }, location.origin);
    header.hidden = false;
    for (const node of [name, avatar]) { node.removeAttribute("href"); node.removeAttribute("aria-label"); }
    avatar.textContent = "D";
    if (presence) presence.hidden = true;
    if (callStatus) callStatus.hidden = true;
    if (form) form.hidden = true;
    go(next); load();
    window.loadConversations?.();
  }
  window.danzstakOpenOrders = show;
  // The header's back arrow where there is no browser history to go back through (desktop, the pop-up window).
  window.danzstakOrdersUp = () => { if (!open || !path.length) return false; go(path.slice(0, -1)); return true; };
  window.danzstakLeaveOrders = () => {
    if (!open) return;
    open = false; path = [];
    document.body.classList.remove("is-orders-thread", "is-booking-thread");
    messageList.replaceChildren();
    if (form) form.hidden = false;
    if (callStatus) callStatus.hidden = false;
  };

  // ?section=orders opens the folders; &gig=<id>, from the promoter's "Tickets sold" notice, goes straight to that night.
  const address = new URL(location.href), asked = address.searchParams.get("section") === "orders", askedGig = address.searchParams.get("gig");
  // Read once: a refresh later stays where the member is.
  if (asked) { address.searchParams.delete("section"); address.searchParams.delete("gig"); history.replaceState(history.state, "", `${address.pathname}${address.search}${address.hash}`); }
  load().then(() => {
    const { next, past } = gigs();
    if (asked && folders().length) show([...next, ...past].some(gig => gig.id === askedGig) ? ["tickets-sold", askedGig] : []);
  });
})();
