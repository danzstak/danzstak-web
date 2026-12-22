"use strict";
// Connect an app (connect.html): Sigmund sign-in's connect screen (spec 64 section 5, part A). The AI app's request
// waits on api.danzstak.com; this page shows what the app asks for and sends the member's Allow or Not now. The app's
// name comes from the app itself, so it is only ever set as text, and the address it returns to is shown under it.
(() => {
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  // Owner 21 Dec, "Approve screen words OK".
  const SCOPES = {
    "epk.read": "See your EPKs and pitches",
    "pitch.draft": "Draft pitches for you",
    "pitch.send": "Send a pitch you approve (this uses your credits)",
    "replies.read": "Read your booking replies"
  };
  const GONE = {
    expired: "This connect link has expired. Start again from your AI app.",
    app: "This app isn't set up to connect to DanzStak. Start again from your AI app.",
    blocked: "This account can't connect apps right now.",
    failed: "That didn't work just now. Try again in a minute."
  };
  const params = new URLSearchParams(location.search);
  const request = params.get("req") || "";
  const gone = which => { byId("connectAsk").hidden = true; byId("connectGoneText").textContent = GONE[which] || GONE.failed; byId("connectGone").hidden = false; };
  const safeBack = value => { try { const url = new URL(value); return url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) ? url.href : ""; } catch { return ""; } };

  if (params.get("problem") || !/^[A-Za-z0-9_-]{43}$/.test(request)) { gone(params.get("problem") ? "app" : "expired"); return; }

  async function load() {
    let response;
    try { response = await fetch(`${API}/oauth/consent?req=${encodeURIComponent(request)}`, { credentials: "include", cache: "no-store" }); }
    catch { gone("failed"); return; }
    if (response.status === 401) {
      const data = await response.json().catch(() => ({}));
      location.assign(`${API}/auth/${data.code === "reauth" ? "reauth" : "login"}?next=${encodeURIComponent(`/connect.html?req=${request}`)}`);
      return;
    }
    if (response.status === 403) { gone("blocked"); return; }
    if (!response.ok) { gone(response.status === 404 ? "expired" : "failed"); return; }
    const data = await response.json();
    for (const node of document.querySelectorAll(".connect-app")) node.textContent = String(data.app || "An AI app");
    byId("connectHost").textContent = data.host ? `Returns you to ${data.host}` : "";
    const list = byId("connectScopes");
    for (const scope of data.scopes || []) if (SCOPES[scope]) { const item = document.createElement("li"); item.textContent = SCOPES[scope]; list.append(item); }
    byId("connectAsk").hidden = false;
    armButtons();
  }

  // Allow and Not now wake up only after the screen has been on show for a moment, and never with Allow focused, so
  // a click or Enter meant for another page (a popup opened under the pointer) can't answer for the member.
  let armTimer = 0;
  function armButtons() {
    for (const id of ["connectAllow", "connectDeny"]) byId(id).disabled = true;
    clearTimeout(armTimer);
    if (document.visibilityState !== "visible") return;
    armTimer = setTimeout(() => { for (const id of ["connectAllow", "connectDeny"]) byId(id).disabled = false; }, 1000);
  }
  document.addEventListener("visibilitychange", () => { if (!byId("connectAsk").hidden) armButtons(); });
  window.addEventListener("blur", () => { if (!byId("connectAsk").hidden) armButtons(); });
  window.addEventListener("focus", () => { if (!byId("connectAsk").hidden) armButtons(); });

  async function answer(allow) {
    for (const id of ["connectAllow", "connectDeny"]) byId(id).disabled = true;
    byId("connectStatus").textContent = "";
    try {
      const response = await fetch(`${API}/oauth/consent`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ req: request, allow }) });
      const data = await response.json().catch(() => ({}));
      const back = response.ok ? safeBack(data.redirect) : "";
      if (back) { location.assign(back); return; }
      if (response.status === 404) { gone("expired"); return; }
    } catch { /* below */ }
    byId("connectStatus").textContent = GONE.failed;
    for (const id of ["connectAllow", "connectDeny"]) byId(id).disabled = false;
  }

  byId("connectAllow").addEventListener("click", () => answer(true));
  byId("connectDeny").addEventListener("click", () => answer(false));
  load();
})();
