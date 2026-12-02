"use strict";
// Fill the builder from the artist's own EPK PDF (owner 2026-12-02: "upload their own epk to use in the booking agent").
// After the PDF is uploaded under "Already have an EPK?", one button asks the server to read it (epk-import.mjs) and puts
// what it says into the boxes that are still empty, never over the artist's own words. Free, 3 a day.
(() => {
  const api = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const say = value => window.danzstakTranslate?.(value) || value;
  let button = null, status = null, busy = false;
  const pdf = () => (window.danzstakEpkBuilder?.media?.() || []).find(item => item.role === "epk-pdf" && item.key);
  function mount() {
    const box = byId("epkOwn"); if (!box || button) return;
    button = document.createElement("button"); button.type = "button"; button.id = "epkImportPdf"; button.className = "ds-btn-tonal epk-import-btn"; button.textContent = say("Fill my EPK from my PDF");
    status = document.createElement("p"); status.className = "hint epk-import-status"; status.setAttribute("aria-live", "polite");
    button.addEventListener("click", run);
    box.append(button, status);
    refresh();
  }
  function refresh() { if (button) button.hidden = !pdf(); }
  async function run() {
    const file = pdf(); if (!file || busy) return;
    busy = true; button.disabled = true; status.textContent = say("Reading your EPK…");
    try {
      const response = await fetch(`${api}/epk/import`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ mediaKey: file.key }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { status.textContent = say(data.error || "We couldn't read that PDF. Try again, or fill the builder by hand."); return; }
      const setField = window.danzstakEpkAi?.setField;
      const filled = setField ? Object.entries(data.kit || {}).filter(([field, value]) => setField(field, value)).map(([field]) => field) : [];
      if (filled.length) byId("epkForm")?.dispatchEvent(new Event("input", { bubbles: true }));
      status.textContent = filled.length ? say("Filled {n} sections from your PDF. Check them, then Save.").replace("{n}", filled.length) : say("Your boxes already say what the PDF says. Nothing to add.");
      if (filled.length && document.querySelector(".epk-guided") && byId("showAllFields")) byId("showAllFields").click();
    } catch { status.textContent = say("You're offline or the connection dropped. Try again."); }
    finally { busy = false; button.disabled = false; }
  }
  function start() {
    mount();
    const list = byId("epkMediaList"); if (list) new MutationObserver(refresh).observe(list, { childList: true, subtree: true });
    window.addEventListener("danzstak:epk-builder-loaded", refresh);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
