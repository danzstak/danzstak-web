"use strict";
// On DanzStak's own track lists, EPK, Signal and Open calls pages only: says the extension is here, passes on the one thing the member
// taps to send, and tells the page what became of it. Before the member agreed, only the ask goes on, never the details.
document.documentElement.dataset.sigmundExtension = "4";
document.dispatchEvent(new CustomEvent("danzstak:sigmund-extension"));
window.addEventListener("message", async event => {
  if (event.source !== window || event.origin !== location.origin) return;
  // The Open calls page asks whether a gig waits. Before the yes there is none, and nothing is asked of the member for it.
  if (event.data?.type === "danzstak:gig-ask" || event.data?.type === "danzstak:gig-done") {
    let found = null; try { found = (await chrome.runtime.sendMessage({ type: event.data.type.slice(9) }))?.gig || null; } catch { /* updated or switched off since */ }
    if (event.data.type === "danzstak:gig-ask") window.postMessage({ type: "danzstak:sigmund-gig", gig: found }, location.origin);
    return;
  }
  const data = event.data, message = data?.type === "danzstak:track-list" ? { type: "track-list", list: data.list } : data?.type === "danzstak:act" ? { type: "act", kit: data.kit, epkUrl: data.epkUrl, photos: data.photos } : data?.type === "danzstak:release" ? { type: "release", story: data.story } : null;
  if (!message) return;
  let answer;
  try { answer = await chrome.runtime.sendMessage(await sigmundAgreed.has() ? message : { type: "ask" }); } catch { /* the extension was updated or switched off since this page opened */ }
  window.postMessage({ type: "danzstak:sigmund-answer", ok: answer?.ok === true, reason: answer?.reason || (answer?.ok ? "" : "failed") }, location.origin);
});
