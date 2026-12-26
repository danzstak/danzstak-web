"use strict";
// Several venue contacts in one order (owner 2026-12-23: "group all the venue unlocks so that the user can put 10 clubs",
// "The fee is per order"). Each contact is $0.75 and DanzStak's fee is charged once for the order, so 10 clubs are $8.95,
// not 10 × $1.80. Opens from a venue's Unlock button (that venue ticked) or from Unlock contacts above the list.
(() => {
  const UNIT_CENTS = 75, MAX = 20; // tied to the server's numbers by test-booking-contact-unlock.cjs
  const t = (text, values = {}) => String(window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const total = count => window.DanzStakFees ? window.DanzStakFees.withFees(count * UNIT_CENTS).totalCents : count * UNIT_CENTS;
  const money = cents => `$${(cents / 100).toFixed(2)}`;

  function open({ venues, first = "", opener, beforePay = async () => {} }) {
    if (!window.danzstakSheet || !venues.length) return null;
    const chosen = new Set(venues.map(venue => venue.venueKey).filter(key => [].concat(first).includes(key)).slice(0, MAX));
    const box = el("div", "unlock-sheet"), list = el("ul", "unlock-sheet__list"), sum = el("p", "unlock-sheet__sum"), status = el("p", "unlock-sheet__status");
    const all = el("button", "ds-pill unlock-sheet__all"), pay = el("button", "ds-btn ds-btn--go ds-btn--block unlock-sheet__pay");
    all.type = pay.type = "button"; status.setAttribute("role", "status"); sum.setAttribute("aria-live", "polite");
    const most = Math.min(MAX, venues.length), boxes = new Map();
    const draw = () => {
      const count = chosen.size;
      for (const [key, input] of boxes) { input.checked = chosen.has(key); input.disabled = !input.checked && count >= MAX; }
      all.textContent = count >= most ? t("Choose none") : venues.length > MAX ? t("Choose the first {count}", { count: MAX }) : t("Choose all {count}", { count: venues.length });
      sum.textContent = !count ? t("Choose the clubs you want to write to.") : count === 1 ? t("1 contact") : t("{count} contacts · {each} each with the fee", { count, each: money(total(count) / count) });
      pay.disabled = !count;
      pay.textContent = count ? t("Unlock for {price}", { price: money(total(count)) }) : t("Unlock contacts");
    };
    for (const venue of venues) {
      const row = el("li"), label = el("label", "unlock-sheet__row"), input = el("input"), words = el("span", "unlock-sheet__words");
      input.type = "checkbox"; input.value = venue.venueKey;
      const name = el("strong", "", venue.name), place = el("small", "", venue.address);
      name.dataset.noTranslate = place.dataset.noTranslate = "";
      words.append(name, place); label.append(input, words); row.append(label); list.append(row); boxes.set(venue.venueKey, input);
      input.addEventListener("change", () => { if (input.checked && chosen.size < MAX) chosen.add(venue.venueKey); else chosen.delete(venue.venueKey); draw(); });
    }
    all.addEventListener("click", () => { if (chosen.size >= most) chosen.clear(); else for (const venue of venues) { if (chosen.size >= MAX) break; chosen.add(venue.venueKey); } draw(); });
    const note = el("p", "ds-note", t("$0.75 for each contact. DanzStak's fee is charged once per order, so more clubs cost less each. Up to {count} in one order.", { count: MAX }));
    box.append(note, all, list, sum, pay, status);
    draw();
    const sheet = window.danzstakSheet.open({ title: t("Unlock booking contacts"), content: box, opener, className: "ds ds--day" });
    pay.addEventListener("click", async () => {
      pay.disabled = true; status.textContent = "";
      try {
        await beforePay();
        const result = await window.danzstakUnlockBookingContact([...chosen]);
        if (result?.cancelled) { draw(); return; }
        if (result?.unlocked) { sheet.close(); return; }
        status.textContent = t("Opening secure Stripe Checkout…");
      } catch (error) {
        const fallback = t("Payments aren't working right now. Nothing was charged. Try again later.");
        status.textContent = error.status === 401 ? t("Sign in again to keep going.") : (window.danzstakFriendlyError?.(error, fallback) || error.message || fallback);
        draw();
      }
    });
    return sheet;
  }
  window.danzstakUnlockContacts = { open, MAX, UNIT_CENTS };
})();
