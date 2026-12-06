"use strict";
// A paused account (spec 49 part 2): one line at the top of the page, in the member's language (the server sends the
// words), saying they can still read and download their data but can't post, message or sell for now. Nothing shows
// for anyone else. The answer is kept for five minutes in this tab so pages don't ask again on every load.
(() => {
  const KEY = "danzstak_paused_check";
  const show = text => {
    if (!text || document.getElementById("accountPausedLine")) return;
    const line = document.createElement("p");
    line.id = "accountPausedLine";
    line.className = "account-paused";
    line.setAttribute("role", "status");
    line.textContent = text;
    document.body.prepend(line);
  };
  async function check() {
    try {
      const kept = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (kept && Date.now() - kept.at < 300000) return show(kept.text);
    } catch { /* no storage */ }
    try {
      const response = await fetch("https://api.danzstak.com/auth/session", { credentials: "include", cache: "no-store" });
      const data = response.ok ? await response.json() : {};
      const text = data.paused === true ? String(data.pausedMessage || "").slice(0, 400) : "";
      try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), text })); } catch { /* no storage */ }
      show(text);
    } catch { /* offline: nothing to say */ }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", check, { once: true });
  else check();
})();
