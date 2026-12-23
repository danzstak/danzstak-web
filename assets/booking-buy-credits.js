"use strict";
// Buy credits at the top of the Booking Agent and of the booking dashboard (owner 2026-11-30: "should be a buy credits
// the top of booking agent and the dashboard"). Before this the only way to buy was the "Buy 1 credit" button that
// appears on a venue card when a pitch needs one.
// A slim bar: how many booking emails are ready to send, and one green Buy credits button. The button opens a sheet to
// pick how many; the total shown is the all-in price (fees.js, the same maths as the server). Then the purchase pop-up
// every DanzStak payment shows, then Stripe Checkout. One credit sends one booking email.
(() => {
  const API = "https://api.danzstak.com";
  const UNIT_CENTS = 250; // one booking email before the fee; test-all-in-prices.cjs ties this to the server's number
  const CHOICES = [1, 5, 10, 20];
  const t = (text, values = {}) => String(window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const icon = (name, size) => window.danzstakIcon ? window.danzstakIcon(name, size ? { size } : undefined) : document.createElement("span");
  const total = count => { const fees = window.DanzStakFees; return fees ? fees.money(fees.withFees(count * UNIT_CENTS).totalCents) : "$" + (count * UNIT_CENTS / 100).toFixed(2); };
  let credits = null;
  const bars = new Set();

  async function request(path, options = {}) {
    const response = await fetch(API + path, { credentials: "include", cache: "no-store", ...options, headers: options.body ? { "Content-Type": "application/json" } : undefined });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || ""), { status: response.status });
    return data;
  }

  function paint() {
    for (const bar of bars) {
      const count = bar.querySelector(".buy-credits__count"), known = Number.isInteger(credits);
      count.textContent = known ? String(credits) : "—";
      bar.querySelector(".buy-credits__balance").setAttribute("aria-label", known ? t(credits === 1 ? "1 booking email ready to send" : "{count} booking emails ready to send", { count: credits }) : t("Booking emails ready to send"));
    }
  }
  async function refresh() {
    try { const data = await request("/tour-manager/credits"); credits = Math.max(0, Math.trunc(Number(data.bookingEmailCredits) || 0)); } catch { credits = null; }
    paint();
  }

  const totalCents = count => window.DanzStakFees ? window.DanzStakFees.withFees(count * UNIT_CENTS).totalCents : count * UNIT_CENTS;
  function openSheet(opener, { count: startAt = 1, venueKey = "" } = {}) {
    if (!window.danzstakSheet) return null;
    let chosen = CHOICES.includes(startAt) ? startAt : 1;
    const box = el("div", "buy-credits-sheet"), pills = el("div", "buy-credits-sheet__choices"), status = el("p", "buy-credits-sheet__status");
    pills.setAttribute("role", "group"); pills.setAttribute("aria-label", t("How many credits?"));
    status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    const pay = el("button", "ds-btn ds-btn--go ds-btn--block buy-credits-sheet__pay"); pay.type = "button";
    const sum = el("p", "buy-credits-sheet__sum");
    const draw = () => {
      for (const pill of pills.children) pill.setAttribute("aria-pressed", String(Number(pill.dataset.count) === chosen));
      // The fee is per order, so the price of each email drops as the order grows (owner 2026-12-23).
      sum.textContent = chosen === 1 ? t("1 booking email") : t("{count} booking emails · {each} each with the fee", { count: chosen, each: `$${(totalCents(chosen) / chosen / 100).toFixed(2)}` });
      pay.textContent = t("Pay {price}", { price: total(chosen) });
    };
    for (const count of CHOICES) {
      const pill = el("button", "ds-pill", String(count)); pill.type = "button"; pill.dataset.count = String(count);
      pill.setAttribute("aria-label", t(count === 1 ? "1 credit, {price}" : "{count} credits, {price}", { count, price: total(count) }));
      pill.addEventListener("click", () => { chosen = count; draw(); });
      pills.append(pill);
    }
    const note = el("p", "ds-note buy-credits-sheet__note", t("One credit sends one booking email. One-time payment. Nothing renews."));
    box.append(pills, sum, pay, status, note);
    draw();
    const sheet = window.danzstakSheet.open({ title: t("Buy credits"), content: box, opener, className: "ds ds--day" });
    pay.addEventListener("click", async () => {
      pay.disabled = true; status.textContent = "";
      try {
        // The pop-up every purchase shows first (the price again, refunds, nothing renews); closing it charges nothing.
        if (window.danzstakConfirmPurchase && !(await window.danzstakConfirmPurchase({ kind: "credits", priceCents: chosen * UNIT_CENTS }))) { pay.disabled = false; return; }
        status.textContent = t("Opening secure Stripe Checkout…");
        const data = await request("/tour-manager/checkout", { method: "POST", body: JSON.stringify({ quantity: chosen }) });
        if (!String(data.checkoutUrl || "").startsWith("https://checkout.stripe.com/")) throw new Error("");
        try { sessionStorage.setItem("danzstakBookingCreditCheckout", JSON.stringify({ quantity: chosen, startedAt: Date.now(), ...(venueKey ? { venueKey } : {}) })); } catch { /* private window */ }
        location.assign(data.checkoutUrl);
      } catch (error) {
        const fallback = t("Payments aren't working right now. Nothing was charged. Try again later.");
        status.textContent = error.status === 401 ? t("Sign in again to keep going.") : (window.danzstakFriendlyError?.(error, fallback) || fallback);
        pay.disabled = false;
      }
    });
    return sheet;
  }

  function mount(host, where = "append") {
    if (!host || host.querySelector(":scope > .buy-credits")) return null;
    const bar = el("div", "ds ds--day buy-credits");
    const balance = el("span", "buy-credits__balance"); balance.append(icon("mail", "sm"), el("strong", "buy-credits__count", "—"));
    const button = el("button", "ds-btn ds-btn--go buy-credits__button"); button.type = "button";
    button.append(icon("plus", "sm"), el("span", "", t("Buy credits")));
    button.addEventListener("click", () => openSheet(button));
    bar.append(balance, button);
    if (where === "prepend") host.prepend(bar); else host.append(bar);
    bars.add(bar); paint();
    return bar;
  }

  function start() {
    mount(document.querySelector(".booking-lead"));               // Booking Agent
    mount(document.querySelector(".credit-panel"), "prepend");    // the booking dashboard (Pipeline)
    if (!bars.size) return;
    refresh();
    // The dashboard's own credit reader already asks the server; follow it so the two numbers never differ.
    document.addEventListener("danzstak-tour-manager-credits", event => { const value = Number(event.detail?.bookingEmailCredits); if (Number.isFinite(value)) { credits = Math.max(0, Math.trunc(value)); paint(); } });
  }
  window.danzstakBuyCredits = { mount, openSheet, refresh };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})();
