// Owner dashboard: the Menu's "Admin" row shows only for the danzstak-owner group. The server answers yes or no
// (GET /ops/me); everyone else never sees the row, and ops.html itself refuses them anyway.
(() => {
  "use strict";
  const row = document.getElementById("menuAdminLink");
  if (!row) return;
  fetch("https://api.danzstak.com/ops/me", { credentials: "include", cache: "no-store" })
    .then(response => response.ok ? response.json() : null)
    .then(answer => { if (answer?.owner === true) row.hidden = false; })
    .catch(() => {});
})();
