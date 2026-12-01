"use strict";
// Euros as a guide (owner 2026-12-01: "and prices in euros", then "Show euros as a guide only"). DanzStak charges in US
// dollars; the buyer's bank converts. Help and the Italian, French and Spanish link cards show "about N €" beside each
// dollar price, at one fixed rate with its date, so the figure never pretends to be live. Update RATE and DATE together
// (and rerun scripts/make-help-share-card.cjs) when the rate moves a lot. Source of the rate: EUR/USD 1.0888 on
// 1 Dec 2026 (tradingeconomics.com), so 1 US dollar = 0.9184 euro.
(() => {
  const RATE = 0.9184, DATE = "2026-12-01";
  // "$6.30", "6,30 $", "$22.20+" → "≈ 5,79 €" (comma decimals, € after, as in it/fr/es). Not a dollar price → "".
  function guide(price) {
    const text = String(price || "");
    const match = text.includes("$") && text.match(/(\d+)[.,](\d{2})/);
    if (!match) return "";
    const euros = (Number(`${match[1]}.${match[2]}`) * RATE).toFixed(2).replace(".", ",");
    return `≈ ${euros} €${text.trim().endsWith("+") ? "+" : ""}`;
  }
  const api = { RATE, DATE, guide };
  if (typeof window !== "undefined") window.danzstakEuro = api;
  if (typeof module !== "undefined") module.exports = api;
})();
