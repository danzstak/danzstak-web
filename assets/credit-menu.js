"use strict";
// Menu → DanzStak credit (claim.html): shown only while this member has card credit left (owner 2026-12-10).
(() => {
  const row = document.getElementById("menuCreditLink");
  if (!row) return;
  fetch("https://api.danzstak.com/card-credit", { credentials: "include", cache: "no-store" })
    .then(response => response.ok ? response.json() : null)
    .then(data => {
      const cents = Number(data?.cents || 0);
      if (!(cents > 0)) return;
      const amount = row.querySelector(".menu-credit-amount");
      if (amount) amount.textContent = `$${(cents / 100).toFixed(2)}`;
      row.hidden = false;
    })
    .catch(() => {});
})();
