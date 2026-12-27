"use strict";
// Runs on one DanzStak page only (sigmund-posts.html), which is signed in as the member; the extension never is. It carries what the
// side panel asks to that page and the answer back. Its marker and message names are its own: Sigmund by DanzStak uses others, so
// neither extension can answer for the other.
document.documentElement.dataset.sigmundPostsExtension = "1";
const waiting = new Map();
window.addEventListener("message", event => {
  if (event.source !== window || event.origin !== location.origin) return;
  if (event.data?.type === "danzstak:sigmund-posts-ready") void chrome.runtime.sendMessage({ type: "posts-ready" }).catch(() => {});
  if (event.data?.type === "danzstak:sigmund-posts-answer") {
    waiting.get(event.data.id)?.({ status: Number(event.data.status) || 0, data: event.data.data || {} });
    waiting.delete(event.data.id);
  }
});
chrome.runtime.onMessage.addListener((message, sender, answer) => {
  if (sender.id !== chrome.runtime.id || message?.type !== "posts-ask") return false;
  void postsAgreed.has().then(yes => {
    if (!yes) { answer({ status: 0, data: {} }); return; }
    const id = crypto.randomUUID();
    waiting.set(id, answer);
    window.postMessage({ type: "danzstak:sigmund-posts-ask", id, ask: message.ask, pictures: message.pictures, language: message.language }, location.origin);
  });
  return true; // the answer comes later
});
