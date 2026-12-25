"use strict";
// The founding member gift on Mix (FOUNDING-GIFT, owner 2026-12-17: "nobody gonna join unless you offer something
// real"). A member who has the gift sees one card at the top of Mix until the AI EPK is built or they close it. The
// server decides (GET /founding); closing it is saved there too (POST /founding), so it stays closed on every device.
(() => {
  const API = "https://api.danzstak.com", feed = document.getElementById("feed"); if (!feed) return;
  const say = value => window.danzstakTranslate?.(value) || value;
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  let card = null, observer = null;
  // Owner 2026-12-25: "Change it from a Christmas gift to a happy new years", "Change the image at midnight tonight":
  // the Christmas present until midnight San Francisco time, then the New Year one.
  const NEW_YEAR_FROM = Date.UTC(2026, 11, 26, 8);
  const newYear = () => Date.now() >= NEW_YEAR_FROM;

  function build() {
    const row = el("div", "mix-founding-row"); row.dataset.foundingCard = "";
    const box = el("section", "mix-founding"); box.setAttribute("aria-labelledby", "mixFoundingTitle");
    const title = el("h2", "mix-founding__title", newYear() ? say("Happy New Year!") : say("A gift for you")); title.id = "mixFoundingTitle";
    const go = el("a", "mix-founding__go", say("Build my AI EPK")); go.href = "epk.html";
    const close = el("button", "mix-founding__close"); close.type = "button"; close.setAttribute("aria-label", say("Close the founding member gift"));
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    icon.setAttribute("viewBox", "0 0 24 24"); icon.setAttribute("aria-hidden", "true"); icon.setAttribute("focusable", "false");
    path.setAttribute("d", "M6 6l12 12M18 6 6 18"); icon.append(path); close.append(icon);
    close.addEventListener("click", () => {
      remove();
      try { sessionStorage.setItem("danzstak_founding_closed", "1"); } catch { /* private mode */ }
      fetch(`${API}/founding`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ close: true }) }).catch(() => {});
    });
    // The present (owner 2026-12-18: "an image like present wrapped with music instruments on it",
    // then "there you go christmas"); decorative.
    const art = el("img", "mix-founding__art"); art.src = newYear() ? "assets/founding-gift-new-year.svg" : "assets/founding-gift.svg"; art.alt = ""; art.width = 128; art.height = 128; art.decoding = "async";
    box.append(art, el("span", "mix-founding__kicker", "DanzStak"), title, el("p", "mix-founding__text", say("A free AI EPK and AI profile are waiting for you.")), go, close);
    row.append(box);
    return row;
  }
  // Posts load and move as the member scrolls; the card stays first.
  function keepFirst() { if (card && feed.firstElementChild !== card) feed.prepend(card); }
  function remove() { observer?.disconnect(); card?.remove(); card = null; }

  try { if (sessionStorage.getItem("danzstak_founding_closed")) return; } catch { /* private mode */ }
  fetch(`${API}/founding`, { credentials: "include", cache: "no-store" })
    .then(response => response.ok ? response.json() : null)
    .then(answer => {
      if (!answer?.show) return;
      card = build(); keepFirst();
      observer = new MutationObserver(keepFirst); observer.observe(feed, { childList: true });
    })
    .catch(() => { /* No card when the answer can't be read. */ });
})();
