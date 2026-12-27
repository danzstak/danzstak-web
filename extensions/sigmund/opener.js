"use strict";
// On every DanzStak page, for Ask Sigmund: says this extension can open its side panel, and passes on one tap that asks for it
// (docs/tasks/83-sigmund-opens-helper.md). Reads nothing on the page and keeps nothing. Chrome opens the panel only for a real tap.
document.documentElement.dataset.sigmundOpens = "1";
window.addEventListener("message", async event => {
  if (event.source !== window || event.origin !== location.origin || event.data?.type !== "danzstak:sigmund-open") return;
  const job = ["form", "do"].includes(event.data.job) ? event.data.job : "posts", ask = job === "do" ? String(event.data.ask || "").slice(0, 300) : "", to = job === "form" && typeof event.data.to === "string" ? event.data.to.slice(0, 1000) : "";
  let ok = false; try { ok = (await chrome.runtime.sendMessage({ type: "open", job, to, ...(ask ? { ask } : {}) }))?.ok === true; } catch { /* updated or switched off since */ }
  window.postMessage({ type: "danzstak:sigmund-opened", ok }, location.origin);
});
