"use strict";
// Keeps the last track list, act and release in the browser's session memory: gone when the browser closes, never sent
// anywhere, and never kept before the member agreed (welcome.html).
importScripts("agreed.js", "list.js", "facts.js");
const FROM = { "track-list": /^https:\/\/danzstak\.com\/setlists\.html([?#]|$)/, act: /^https:\/\/danzstak\.com\/epk\.html([?#]|$)/, release: /^https:\/\/danzstak\.com\/signal(\.html)?([?#]|$)/ };
const welcome = () => chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
chrome.runtime.onInstalled.addListener(({ reason }) => { if (reason === "install") void welcome(); });
async function take(message, from) {
  if (!await sigmundAgreed.has()) { if (Object.values(FROM).some(page => page.test(from))) await welcome(); return { ok: false, reason: "consent" }; }
  const page = Object.hasOwn(FROM, message?.type) ? FROM[message.type] : null;
  if (!page?.test(from)) return { ok: false, reason: "nothing" };
  const [key, value] = message.type === "track-list" ? ["list", sigmundList.clean(message.list)] : message.type === "act" ? ["act", sigmundFacts.act(message.kit, message.epkUrl)] : ["release", sigmundFacts.release(message.story)];
  if (!value) return { ok: false, reason: "nothing" };
  // Another act's photos never stay behind.
  await chrome.storage.session.set(key === "act" ? { act: value, photos: sigmundFacts.photos(message.photos) } : { [key]: value });
  return { ok: true, reason: "" };
}
chrome.runtime.onMessage.addListener((message, sender, answer) => {
  if (sender.id !== chrome.runtime.id) return false;
  take(message, sender.url || "").then(answer, () => answer({ ok: false, reason: "failed" }));
  return true; // the answer comes later
});
