"use strict";
// SYNC → Orders (owner 2026-12-22: a purchase arrives by "email, sync, notifications"). One chat from DanzStak at the top
// of the list, only for members who bought or sold something: each step of an order is a message, and an order on its way
// carries the "It arrived" button. Nobody writes here. It reads what the member can already see (Your orders, Sales and
// the bell), so there is no second copy of an order. direct-messages.js asks for the row and closes the chat.
(() => {
  const API = "https://api.danzstak.com", SEEN = "danzstak_orders_seen", REFRESH_MS = 60000;
  const WORDS = {
    it: {"Orders": "Ordini", "You paid for {item}. {shop} will ship it.": "Hai pagato {item}. {shop} lo spedirà.", "{item} is on its way.": "{item} è in viaggio.", "Tap when it's in your hands: that tells us to pay the seller.": "Tocca quando lo hai in mano: così paghiamo il venditore.", "It arrived": "È arrivato", "You said {item} arrived.": "Hai detto che {item} è arrivato.", "You sold {item}. Ship it from My shop.": "Hai venduto {item}. Spediscilo da Il mio negozio.", "Open My shop": "Apri Il mio negozio", "You shipped {item}.": "Hai spedito {item}.", "The buyer said {item} arrived.": "L'acquirente ha detto che {item} è arrivato.", "Paid out: {item}": "Pagato: {item}", "Your tickets for {item} are ready.": "I tuoi biglietti per {item} sono pronti.", "See tickets": "Vedi i biglietti", "Payment received: {item}": "Pagamento ricevuto: {item}", "Open": "Apri", "See all orders": "Vedi tutti gli ordini", "Something went wrong. Try again.": "Qualcosa è andato storto. Riprova.", "{count} new": "{count} nuovi", "Booking emails": "Email di booking", "Booking contact": "Contatto booking", "DS number": "Numero DS", "AI EPK": "AI EPK", "AI redesign": "Nuovo design AI", "AI profile": "Profilo AI", "AI shop": "Negozio AI", "AI newsletter": "Newsletter AI", "Phone activation": "Attivazione telefono"},
    fr: {"Orders": "Commandes", "You paid for {item}. {shop} will ship it.": "Tu as payé {item}. {shop} va l'expédier.", "{item} is on its way.": "{item} est en route.", "Tap when it's in your hands: that tells us to pay the seller.": "Touche quand tu l'as en main : on paie alors le vendeur.", "It arrived": "C'est arrivé", "You said {item} arrived.": "Tu as dit que {item} est arrivé.", "You sold {item}. Ship it from My shop.": "Tu as vendu {item}. Expédie-le depuis Ma boutique.", "Open My shop": "Ouvrir Ma boutique", "You shipped {item}.": "Tu as expédié {item}.", "The buyer said {item} arrived.": "L'acheteur a dit que {item} est arrivé.", "Paid out: {item}": "Versé : {item}", "Your tickets for {item} are ready.": "Tes billets pour {item} sont prêts.", "See tickets": "Voir les billets", "Payment received: {item}": "Paiement reçu : {item}", "Open": "Ouvrir", "See all orders": "Voir toutes les commandes", "Something went wrong. Try again.": "Un problème est survenu. Réessaie.", "{count} new": "{count} nouveaux", "Booking emails": "E-mails de booking", "Booking contact": "Contact booking", "DS number": "Numéro DS", "AI EPK": "EPK IA", "AI redesign": "Nouveau design IA", "AI profile": "Profil IA", "AI shop": "Boutique IA", "AI newsletter": "Newsletter IA", "Phone activation": "Activation du téléphone"},
    es: {"Orders": "Pedidos", "You paid for {item}. {shop} will ship it.": "Pagaste {item}. {shop} lo enviará.", "{item} is on its way.": "{item} está en camino.", "Tap when it's in your hands: that tells us to pay the seller.": "Toca cuando lo tengas en tus manos: así pagamos al vendedor.", "It arrived": "Llegó", "You said {item} arrived.": "Dijiste que {item} llegó.", "You sold {item}. Ship it from My shop.": "Vendiste {item}. Envíalo desde Mi tienda.", "Open My shop": "Abrir Mi tienda", "You shipped {item}.": "Enviaste {item}.", "The buyer said {item} arrived.": "El comprador dijo que {item} llegó.", "Paid out: {item}": "Pagado: {item}", "Your tickets for {item} are ready.": "Tus entradas para {item} están listas.", "See tickets": "Ver entradas", "Payment received: {item}": "Pago recibido: {item}", "Open": "Abrir", "See all orders": "Ver todos los pedidos", "Something went wrong. Try again.": "Algo salió mal. Inténtalo de nuevo.", "{count} new": "{count} nuevos", "Booking emails": "Correos de booking", "Booking contact": "Contacto de booking", "DS number": "Número DS", "AI EPK": "EPK con IA", "AI redesign": "Rediseño con IA", "AI profile": "Perfil con IA", "AI shop": "Tienda con IA", "AI newsletter": "Newsletter con IA", "Phone activation": "Activación del teléfono"}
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
  let messages = [], open = false, loading = false, loaded = 0;

  const seenAt = () => { try { return localStorage.getItem(SEEN) || ""; } catch { return ""; } };
  const when = value => { const date = new Date(value || 0); return Number.isNaN(date.getTime()) ? "" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" }); };
  const api = (path, options = {}) => fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...options });
  const read = async path => { const response = await api(path); if (!response.ok) throw new Error("unavailable"); return response.json(); };

  // Every step as { at, text, own, order?, href?, label? }. A step without its date hasn't happened.
  function build(purchases, sales, notices) {
    const out = [], add = (at, text, extra = {}) => { if (at) out.push({ at, text, ...extra }); };
    const titled = order => `${order.title || ""}${Number(order.quantity) > 1 ? ` × ${Number(order.quantity)}` : ""}`;
    for (const order of purchases) {
      const item = titled(order), parcel = [order.carrier, order.tracking].filter(Boolean).join(" ");
      add(order.paidAt, t("You paid for {item}. {shop} will ship it.", { item, shop: order.shopName || "" }));
      add(order.shippedAt, t("{item} is on its way.", { item }) + (parcel ? ` ${parcel}` : ""), order.status === "shipped" && UUID.test(order.id) ? { arrive: order.id } : {});
      add(order.receivedAt, t("You said {item} arrived.", { item }), { own: true });
    }
    for (const order of sales) {
      const item = titled(order);
      add(order.paidAt, t("You sold {item}. Ship it from My shop.", { item }), order.status === "paid" ? { href: "store.html?manage=1#sales", label: t("Open My shop") } : {});
      add(order.shippedAt, t("You shipped {item}.", { item }), { own: true });
      add(order.receivedAt, t("The buyer said {item} arrived.", { item }));
      add(order.releasedAt, t("Paid out: {item}", { item }));
    }
    for (const notice of notices) {
      if (notice.type === "ticket_bought") add(notice.createdAt, t("Your tickets for {item} are ready.", { item: notice.title || "" }), UUID.test(notice.ticketEventId) && UUID.test(notice.orderId) ? { href: `event.html?id=${notice.ticketEventId}&order=${notice.orderId}`, label: t("See tickets") } : {});
      if (notice.type === "purchase" && Object.hasOwn(PRODUCTS, notice.product)) {
        const [label, href] = PRODUCTS[notice.product], count = Number(notice.quantity) > 1 ? ` × ${Number(notice.quantity)}` : "";
        add(notice.createdAt, t("Payment received: {item}", { item: t(label) + count }), href ? { href, label: t("Open") } : {});
      }
    }
    return out.sort((a, b) => a.at.localeCompare(b.at));
  }
  const unread = () => { const seen = seenAt(); return messages.filter(message => !message.own && message.at > seen).length; };

  async function load() {
    if (loading) return;
    loading = true;
    try {
      const [purchases, sales, bell] = await Promise.allSettled([read("/marketplace/purchases"), read("/marketplace/sales"), read("/engagement-notifications")]);
      // One part that can't load keeps what is on screen: a missing order must never look like no order.
      if ([purchases, sales, bell].some(part => part.status === "rejected") && messages.length) return;
      const next = build(purchases.value?.orders || [], sales.value?.orders || [], bell.value?.notifications || []);
      const changed = JSON.stringify(next) !== JSON.stringify(messages);
      messages = next; loaded = Date.now();
      if (!changed) return;
      if (open) render(); else window.loadConversations?.();
    } finally { loading = false; }
  }

  // The row in Chats; direct-messages.js redraws the list when its signature changes.
  window.danzstakOrdersRow = () => {
    if (Date.now() - loaded > REFRESH_MS) load();
    const last = messages.at(-1);
    if (!last) return null;
    const count = unread(), row = el("div", "conversation-row orders-row"), button = el("button", `conversation-user${count ? " is-unread" : ""}${open ? " is-active" : ""}`);
    row.dataset.signature = `${last.at}|${last.text}|${count}|${open}`; row.dataset.syncSection = "chats";
    button.type = "button"; button.id = "syncOrders";
    const wrap = el("span", "conversation-avatar-wrap"), mark = el("img", "conversation-list-avatar"); mark.src = "assets/danzstak-d-icon.png"; mark.alt = ""; wrap.append(mark);
    const copy = el("span", "conversation-copy"); copy.append(el("strong", "", t("Orders")), el("small", "", last.text));
    const meta = el("span", "conversation-list-meta"), time = el("time", "", new Date(last.at).toLocaleDateString([], { month: "short", day: "numeric" })); time.dateTime = last.at; meta.append(time);
    if (count) { const badge = el("span", "conversation-unread", String(count)); badge.setAttribute("aria-label", t("{count} new", { count })); meta.append(badge); }
    button.append(wrap, copy, meta); button.addEventListener("click", show); row.append(button);
    return row;
  };

  async function arrived(id, button, status) {
    if (button.disabled) return;
    button.disabled = true; status.textContent = "";
    try {
      const response = await api(`/marketplace/purchases/${id}/received`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      if (!response.ok) throw new Error("not saved");
      await load();
    } catch { status.textContent = t("Something went wrong. Try again."); button.disabled = false; }
  }
  function render() {
    messageList.replaceChildren(...messages.map(message => {
      const bubble = el("article", `message booking-message order-message${message.own ? " mine" : ""}`);
      bubble.append(el("p", "", message.text));
      if (message.arrive) {
        const status = el("p", "order-message__status"), button = el("button", "order-message__go", t("It arrived"));
        status.setAttribute("aria-live", "polite"); button.type = "button"; button.addEventListener("click", () => arrived(message.arrive, button, status));
        bubble.append(el("p", "order-message__hint", t("Tap when it's in your hands: that tells us to pay the seller.")), button, status);
      }
      if (message.href) { const link = el("a", "order-message__link", message.label); link.href = message.href; if (window.parent !== window) link.target = "_top"; bubble.append(link); }
      bubble.append(el("time", "", when(message.at)));
      return bubble;
    }));
    const all = el("a", "order-message__all", t("See all orders")); all.href = "orders.html"; if (window.parent !== window) all.target = "_top";
    messageList.append(all);
    messageList.scrollTop = messageList.scrollHeight;
    try { if (messages.length) localStorage.setItem(SEEN, messages.at(-1).at); } catch {}
  }
  function show() {
    window.closeConversation?.();
    open = true;
    document.body.classList.add("is-conversation-open", "is-booking-thread", "is-orders-thread");
    window.rememberMobileConversation?.({ orders: true });
    if (window.parent !== window) window.parent.postMessage({ type: "danzstak-chat-view", open: true }, location.origin);
    header.hidden = false;
    for (const link of [name, avatar]) { link.removeAttribute("href"); link.removeAttribute("aria-label"); }
    name.textContent = t("Orders"); avatar.textContent = "D";
    if (presence) presence.hidden = true;
    if (callStatus) callStatus.hidden = true;
    if (form) form.hidden = true;
    render(); load();
    window.loadConversations?.();
  }
  window.danzstakOpenOrders = show;
  window.danzstakLeaveOrders = () => {
    if (!open) return;
    open = false;
    document.body.classList.remove("is-orders-thread", "is-booking-thread");
    if (form) form.hidden = false;
    if (callStatus) callStatus.hidden = false;
  };

  load().then(() => { if (new URLSearchParams(location.search).get("section") === "orders" && messages.length) show(); });
})();
