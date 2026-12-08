"use strict";
// Preview and the public link at the top of the EPK builder (owner 2026-12-08: "needs to have the epk preview button at the
// top so users dont have to scroll down to find the link"). On a phone the Preview button sat under the four first boxes
// (about 930px down) and the public link at the very end of the form (about 8,900px down). This row sits right under the
// "EPK Builder" title: Preview (phones; on a computer the preview is already beside the form), and once the EPK is
// published, Open my EPK and Copy link. Each one works the builder's own button or link, so there is one behaviour, not two.
(() => {
  const intro = document.querySelector("#builderIntro > div");
  const toggle = document.getElementById("toggleMobilePreview");
  const linkRow = document.getElementById("publicLinkRow"), link = document.getElementById("publicLink"), copy = document.getElementById("copyPublicLink");
  const query = new URLSearchParams(location.search);
  if (!intro || !toggle || !linkRow || !link || !copy || ["id", "share", "outreach", "version"].some(key => query.get(key))) return; // a public, shared or pitch EPK: no owner buttons
  const row = document.createElement("div"), preview = document.createElement("button"), open = document.createElement("a"), copyTop = document.createElement("button");
  row.className = "epk-top-actions"; row.id = "epkTopActions";
  preview.type = "button"; preview.id = "epkTopPreview"; preview.className = "epk-top-actions__preview";
  open.id = "epkTopOpen"; open.className = "epk-top-actions__open"; open.target = "_blank"; open.rel = "noopener noreferrer"; open.textContent = "Open my EPK";
  copyTop.type = "button"; copyTop.id = "epkTopCopy"; copyTop.className = "epk-top-actions__copy"; copyTop.textContent = "Copy link";
  preview.addEventListener("click", () => { toggle.click(); if (document.body.classList.contains("epk-preview-open")) document.getElementById("epkPreview")?.scrollIntoView({ block: "start" }); else window.scrollTo({ top: 0 }); });
  copyTop.addEventListener("click", () => copy.click());
  row.append(preview, open, copyTop);
  intro.append(row);
  const sync = () => {
    preview.textContent = toggle.textContent.trim() || "Preview EPK";
    preview.setAttribute("aria-expanded", toggle.getAttribute("aria-expanded") || "false");
    const live = !linkRow.hidden && /^https:\/\//.test(link.href);
    open.hidden = copyTop.hidden = !live;
    if (live) open.href = link.href;
  };
  new MutationObserver(sync).observe(toggle, { childList: true, characterData: true, subtree: true, attributes: true });
  new MutationObserver(sync).observe(linkRow, { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(sync).observe(link, { attributes: true, attributeFilter: ["href"] });
  sync();
})();
