"use strict";
// On DanzStak's own track lists, EPK, Signal, Royalties, Social messages, Facebook Page and Open calls pages only: says the extension is here, passes on the one thing the member
// taps to send, and tells the page what became of it. Before the member agreed, only the ask goes on, never the details.
document.documentElement.dataset.sigmundExtension = "12";
document.dispatchEvent(new CustomEvent("danzstak:sigmund-extension"));
async function waiting(kind, step) {
  let found = null; try { found = (await chrome.runtime.sendMessage({ type: `${kind}-${step}` }))?.found || null; } catch { /* updated or switched off since */ }
  if (step === "ask") window.postMessage({ type: `danzstak:sigmund-${kind}`, [kind]: found }, location.origin);
  return Boolean(found);
}
// Fill it in here, tapped in the popup while the Facebook Page form is already open.
chrome.runtime.onMessage.addListener((message, sender, answer) => { if (sender.id !== chrome.runtime.id || message?.type !== "pageask-fill") return false; waiting("pageask", "ask").then(ok => answer({ ok })); return true; });
// A job in the side panel asks its next step here, and the chat in the popup its answer: this page is signed in, the extension never is (sigmund-works.html).
if (location.pathname === "/sigmund-works.html") {
  const open = new Map(); let count = 0;
  window.addEventListener("message", event => { if (event.source !== window || event.origin !== location.origin) return; if (event.data?.type === "danzstak:works-ready") void chrome.runtime.sendMessage({ type: "works-ready" }).catch(() => {}); if (event.data?.type === "danzstak:works-answer") { open.get(event.data.id)?.({ status: Number(event.data.status) || 0, data: event.data.data || {} }); open.delete(event.data.id); } });
  chrome.runtime.onMessage.addListener((message, sender, answer) => { if (sender.id !== chrome.runtime.id || message?.type !== "works-ask") return false; void sigmundAgreed.has().then(yes => { if (!yes) { answer({ status: 0, data: {} }); return; } const id = count += 1; open.set(id, answer); window.postMessage({ type: "danzstak:works-ask", id, ask: message.ask, talk: message.talk, history: message.history, kit: message.kit === true, music: message.music, royalty: message.royalty === true, boxes: message.boxes, facebook: message.facebook, pictures: message.pictures, language: message.language }, location.origin); }); return true; });
}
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
