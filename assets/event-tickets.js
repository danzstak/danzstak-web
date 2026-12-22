"use strict";
// Buying tickets, showing your tickets after checkout, and the organizer's door list. Sandbox until the owner approves live.
(() => {
  const API = "https://api.danzstak.com";
  const params = new URLSearchParams(location.search);
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const money = c => new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(c / 100);

  const newsLists = new Map();
  const promoterNews = id => {
    if (!newsLists.has(id)) newsLists.set(id, fetch(`${API}/marketplace/events/${id}/newsletter`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}" }).then(r => r.ok ? r.json() : null).catch(() => null));
    return newsLists.get(id);
  };

  function buyControls(card, event, tier) {
    const host = card.querySelector(".ticket-tier-main") || card;
    const end = new Date(event.endsAt || "").getTime() || new Date(event.startsAt).getTime() + 6 * 3600000, stop = new Date(event.salesEndsAt || "").getTime() || end;
    if (Math.min(end, stop) <= Date.now()) { host.append(el("p", { className: "ticket-note", textContent: "Ticket sales have closed." })); return; }
    if (tier.available < 1) { host.append(el("p", { className: "ticket-note", textContent: "Sold out." })); return; }
    const form = el("form", { className: "ticket-buy" });
    const qty = el("select", { "aria-label": `How many ${tier.name} tickets` });
    for (let i = 1; i <= Math.min(10, tier.available); i++) qty.append(el("option", { value: String(i), textContent: String(i) }));
    const names = el("div", { className: "ticket-names" });
    const drawNames = () => {
      if (!event.namedTickets) return;
      const want = Number(qty.value), have = names.children.length;
      for (let i = have; i < want; i++) names.append(el("label", { textContent: `Legal name, ticket ${i + 1}` }, el("input", { required: true, maxLength: 100, autocomplete: i === 0 ? "name" : "off" })));
      while (names.children.length > want) names.lastChild.remove();
    };
    qty.addEventListener("change", drawNames); drawNames();
    const total = el("p", { className: "ticket-total" });
    const sum = () => {
      const fees = window.DanzStakFees, subtotal = tier.priceCents * Number(qty.value);
      if (!fees) { total.textContent = `Tickets ${money(subtotal)} plus DanzStak's 6% fee`; return; }
      const { feeCents, totalCents } = fees.withFees(subtotal);
      total.textContent = `Total ${money(totalCents)} (incl. ${money(feeCents)} fees)` + (subtotal < fees.SMALL_ORDER_LIMIT_CENTS ? " · the $1 processing fee drops off at $30" : "");
    }; qty.addEventListener("change", sum); sum();
    const button = el("button", { type: "submit", className: "ticket-buy-button", textContent: "Buy tickets" });
    const note = el("p", { className: "ticket-note", role: "status" });
    form.append(el("label", { className: "ticket-qty", textContent: "Tickets" }, qty), names, total, button, note);
    // Owner 2026-12-22: the buyer's option, never ticked for them, and not shown to someone already on the list.
    const news = el("input", { type: "checkbox" });
    promoterNews(event.id).then(list => { if (list?.act && !list.joined) button.before(el("label", { className: "ticket-news" }, news, el("span", {}, el("span", { textContent: "Get newsletters from" }), " ", el("strong", { textContent: list.act })))); });
    form.addEventListener("submit", async e => {
      e.preventDefault(); button.disabled = true; button.textContent = "Opening checkout…"; note.textContent = "";
      try {
        const attendees = [...names.querySelectorAll("input")].map(i => i.value.trim());
        const response = await fetch(`${API}/marketplace/events/${event.id}/checkout`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tierId: tier.id, quantity: Number(qty.value), attendees, ...(news.checked ? { newsletter: true } : {}) }) });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.url) throw new Error(data.error || "Checkout is unavailable right now.");
        location.assign(data.url);
      } catch (error) { note.textContent = error.message; button.disabled = false; button.textContent = "Buy tickets"; }
    });
    host.append(form);
  }

  async function showOrder(host, event = {}) {
    const orderId = params.get("order");
    if (!/^[a-f0-9-]{36}$/i.test(orderId || "")) return;
    const box = el("section", { className: "ticket-order", "aria-live": "polite" });
    // Owner 2026-12-22: "a user buying a ticket in line a show can cut the line and have it ready". First thing on the page.
    const main = document.querySelector("main"); if (main) main.prepend(box); else host.before(box);
    if (params.get("cancelled")) { box.append(el("p", { textContent: "Checkout cancelled. You were not charged." })); return; }
    box.append(el("p", { textContent: "Payment received — issuing your tickets…" }));
    window.scrollTo?.(0, 0);
    // Stripe's confirmation usually takes a second or two.
    for (let attempt = 0; attempt < 30; attempt++) {
      if (attempt) await new Promise(r => setTimeout(r, 1000));
      const response = await fetch(`${API}/marketplace/orders/${orderId}`, { credentials: "include", cache: "no-store" }).catch(() => null);
      const data = response?.ok ? await response.json().catch(() => ({})) : {};
      const order = data.order;
      if (!order?.tickets?.length) continue;
      box.classList.add("is-ready");
      box.replaceChildren(el("h2", { textContent: order.tickets.length > 1 ? "Your tickets" : "Your ticket" }), el("p", { textContent: order.tickets.every(t => t.status === "refunded") ? "This order was refunded." : "You're ready. Show this at the door." }));
      // My tickets (task 14-D): keep a copy on this phone so the door code opens offline from Events.
      window.danzstakEvents?.saveTickets({ orderId, eventId: event.id, title: event.title, startsAt: event.startsAt, timezone: event.timezone, venue: [event.venueName, event.venueAddress].filter(Boolean).join(", "), tickets: order.tickets });
      for (const t of order.tickets) {
        const used = t.status === "checked_in", refunded = t.status === "refunded", stub = el("div", { className: "ticket-stub" });
        if (!used && !refunded && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(t.qr || "")) stub.append(el("img", { src: t.qr, alt: "QR code", width: 220, height: 220 }));
        stub.append(el("strong", { textContent: t.code }));
        if (t.name) stub.append(el("span", { className: "ticket-stub-name", textContent: t.name }));
        stub.append(el("span", { textContent: t.tier || "" }));
        if (used || refunded) stub.append(el("em", { textContent: refunded ? "Refunded" : "Checked in" }));
        box.append(stub);
      }
      if (order.named) box.append(el("p", { className: "ticket-note", textContent: "Named tickets are non-transferable. Bring photo ID that matches the name." }));
      box.append(el("p", { className: "ticket-note", textContent: "We emailed you a copy too. Check your spam folder." }));
      return;
    }
    const again = el("button", { type: "button", className: "ticket-buy-button", textContent: "Check again" });
    again.addEventListener("click", () => { box.remove(); showOrder(host, event); });
    box.replaceChildren(el("p", { textContent: "Your tickets are taking longer than usual. They'll also come by email." }), again);
  }

  async function doorList(host, event) {
    const box = el("section", { className: "door-list" }, el("h2", { textContent: "Door list" }));
    host.after(box);
    const load = async () => { const response = await fetch(`${API}/marketplace/events/${event.id}/door`, { credentials: "include", cache: "no-store" }).catch(() => null); const answer = response?.ok ? await response.json().catch(() => null) : null; return Array.isArray(answer?.tickets) ? answer : null; };
    let data = await load();
    if (!data) { box.append(el("p", { textContent: "Door list unavailable." })); return; }
    const count = el("p"), search = el("input", { type: "search", placeholder: "Search name or code", "aria-label": "Search the door list" });
    const list = el("ul", { className: "door-rows" });
    const printBtn = el("button", { type: "button", className: "door-print", textContent: "Print door list" }); printBtn.addEventListener("click", () => print());
    const draw = () => {
      const q = search.value.trim().toLowerCase();
      const kept = data.tickets.filter(t => t.status !== "refunded").length;
      count.textContent = data.tickets.length ? `${kept} tickets · ${data.tickets.filter(t => t.status === "checked_in").length} in` : "No tickets sold yet.";
      search.hidden = printBtn.hidden = !data.tickets.length;
      list.replaceChildren(...data.tickets.filter(t => !q || t.code.toLowerCase().includes(q) || t.name.toLowerCase().includes(q)).map(t => {
        const btn = el("button", { type: "button", textContent: t.status === "checked_in" ? "In ✓" : t.status === "refunded" ? "Refunded" : "Check in", disabled: t.status !== "valid" });
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          const r = await fetch(`${API}/marketplace/events/${event.id}/door/${t.code}`, { method: "POST", credentials: "include" }).catch(() => null);
          if (r?.ok) { t.status = "checked_in"; draw(); } else { btn.disabled = false; btn.textContent = "Try again"; }
        });
        return el("li", { className: `door-row is-${t.status}` }, el("span", { className: "door-code", textContent: t.code }), el("span", { className: "door-name", textContent: t.name || "—" }), btn);
      }));
    };
    // Someone who buys while standing in line shows up here by itself, without a reload.
    let busy = false;
    const refresh = async () => {
      if (busy || document.hidden || !box.isConnected) return;
      busy = true;
      const fresh = await load(); busy = false;
      if (!fresh || JSON.stringify(fresh.tickets) === JSON.stringify(data.tickets)) return;
      // A check-in tapped while the answer was on its way stays checked in.
      const inside = new Set(data.tickets.filter(t => t.status === "checked_in").map(t => t.code));
      for (const t of fresh.tickets) if (inside.has(t.code) && t.status === "valid") t.status = "checked_in";
      data = fresh; draw();
    };
    setInterval(refresh, 10000); document.addEventListener("visibilitychange", refresh);
    search.addEventListener("input", () => { draw(); if (!list.children.length) refresh(); }); draw();
    box.append(count, search, list, printBtn);
  }

  window.addEventListener("danzstak:event-loaded", ({ detail: event }) => {
    const tiers = document.getElementById("ticketTiers");
    if (!tiers) return;
    showOrder(tiers, event);
    if (event.organizerId) {
      // The promoter sees payout status and the door list instead of buy buttons.
      const holder = el("div", { className: "event-payouts" }); tiers.before(holder);
      window.DanzStakFees?.feeChangeBanner(holder.parentElement, window.DanzStakFees.PROMOTER_NOTICE);
      window.danzstakRenderPayouts?.(holder, "event");
      doorList(tiers, event);
      return;
    }
    if (!event.ticketSalesEnabled) return;
    for (const card of tiers.querySelectorAll(".ticket-tier")) {
      const tier = (event.tiers || []).find(t => t.id === card.dataset.tierId);
      if (tier) buyControls(card, event, tier);
    }
  });
})();
