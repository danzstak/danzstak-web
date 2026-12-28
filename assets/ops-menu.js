// The Menu's rows that aren't for everybody: "Admin" for the danzstak-owner group, and "Sigmund Server" for an account that runs one (owner 28 Dec 2026: "needs a client
// side link to control sigmund server", "a client tab that taps the server"). One question, GET /ops/me; everyone else never sees either, and both pages refuse them anyway.
// The answer about the server is kept on this device, so the tab bar has its tab on every page at once (app-tabs.js).
(() => {
  "use strict";
  const admin = document.getElementById("menuAdminLink"), server = document.getElementById("menuServerLink"), KEY = "danzstak_has_server";
  if (!admin) return;
  const has = yes => { if (server) server.hidden = !yes; try { if (yes) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch { /* private mode */ } window.danzstakAppTabs?.server(yes); };
  fetch("https://api.danzstak.com/ops/me", { credentials: "include", cache: "no-store" })
    .then(async response => { if (response.status === 401) return has(false); if (!response.ok) return; const answer = await response.json(); if (answer?.owner === true) admin.hidden = false; has(answer?.server === true); })
    .catch(() => {});
})();
