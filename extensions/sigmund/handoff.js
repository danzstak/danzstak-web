"use strict";
// On DanzStak's own track lists, EPK, Signal, Royalties, Social messages, Facebook Page and Open calls pages only: says the extension is here, passes on the one thing the member
// taps to send, and tells the page what became of it. Before the member agreed, only the ask goes on, never the details.
document.documentElement.dataset.sigmundExtension = "10";
document.dispatchEvent(new CustomEvent("danzstak:sigmund-extension"));
async function waiting(kind, step) {
  let found = null; try { found = (await chrome.runtime.sendMessage({ type: `${kind}-${step}` }))?.found || null; } catch { /* updated or switched off since */ }
  if (step === "ask") window.postMessage({ type: `danzstak:sigmund-${kind}`, [kind]: found }, location.origin);
  return Boolean(found);
}
// Fill it in here, tapped in the popup while the Facebook Page form is already open.
chrome.runtime.onMessage.addListener((message, sender, answer) => { if (sender.id !== chrome.runtime.id || message?.type !== "pageask-fill") return false; waiting("pageask", "ask").then(ok => answer({ ok })); return true; });
window.addEventListener("message", async event => {
  if (event.source !== window || event.origin !== location.origin) return;
  // Open calls asks whether a gig waits, My EPK whether a page or an article does. Before the yes there is none, and nothing is asked of the member.
  const asks = /^danzstak:((gig|page|press|pageask)-(ask|done))$/.exec(event.data?.type || "");
  if (asks) { await waiting(asks[2], asks[3]); return; }
  const data = event.data, message = data?.type === "danzstak:track-list" ? { type: "track-list", list: data.list } : data?.type === "danzstak:act" ? { type: "act", kit: data.kit, epkUrl: data.epkUrl, photos: data.photos } : data?.type === "danzstak:release" ? { type: "release", story: data.story } : data?.type === "danzstak:royalty" ? { type: "royalty", sheet: data.sheet } : data?.type === "danzstak:message" ? { type: "message", text: data.text } : data?.type === "danzstak:makeover" ? { type: "makeover", pieces: data.pieces } : null;
  if (!message) return;
  let answer;
  try { answer = await chrome.runtime.sendMessage(await sigmundAgreed.has() ? message : { type: "ask" }); } catch { /* the extension was updated or switched off since this page opened */ }
  window.postMessage({ type: "danzstak:sigmund-answer", ok: answer?.ok === true, reason: answer?.reason || (answer?.ok ? "" : "failed") }, location.origin);
});
