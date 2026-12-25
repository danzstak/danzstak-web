"use strict";
// Keeps the last track list, act and release in the browser's session memory: gone when the browser closes, never sent
// anywhere, and never kept before the member agreed (welcome.html).
importScripts("agreed.js", "list.js", "facts.js");
const FROM = { "track-list": /^https:\/\/danzstak\.com\/setlists\.html([?#]|$)/, act: /^https:\/\/danzstak\.com\/(epk|booking)\.html([?#]|$)/, release: /^https:\/\/danzstak\.com\/signal(\.html)?([?#]|$)/ };
const welcome = () => chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
chrome.runtime.onInstalled.addListener(({ reason }) => { if (reason === "install") void welcome(); });
async function take(message, from) {
  if (!await sigmundAgreed.has()) { if (Object.values(FROM).some(page => page.test(from))) await welcome(); return { ok: false, reason: "consent" }; }
  const page = Object.hasOwn(FROM, message?.type) ? FROM[message.type] : null;
  if (!page?.test(from)) return { ok: false, reason: "nothing" };
  const [key, value] = message.type === "track-list" ? ["list", sigmundList.clean(message.list)] : message.type === "act" ? ["act", sigmundFacts.act(message.kit, message.epkUrl)] : ["release", sigmundFacts.release(message.story)];
  if (!value) return { ok: false, reason: "nothing" };
  // Another act's photos never stay behind. Open calls hands over the act alone, so the same act keeps the photos it had.
  const same = key === "act" && !Array.isArray(message.photos) && (await chrome.storage.session.get("act")).act?.artistName === value.artistName;
  await chrome.storage.session.set(key === "act" && !same ? { act: value, photos: sigmundFacts.photos(message.photos) } : { [key]: value });
  return { ok: true, reason: "" };
}
// A gig read from a page waits here for the artist's own Open calls page, which asks for it and says when it is saved.
async function gig(message, from) {
  if (!FROM.act.test(from) || !/\/booking\.html/.test(from) || !await sigmundAgreed.has()) return { ok: false, gig: null };
  if (message.type === "gig-done") { await chrome.storage.session.remove("gig"); return { ok: true, gig: null }; }
  return { ok: true, gig: sigmundFacts.gig((await chrome.storage.session.get("gig")).gig) };
}
chrome.runtime.onMessage.addListener((message, sender, answer) => {
  if (sender.id !== chrome.runtime.id) return false;
  (/^gig-(ask|done)$/.test(message?.type) ? gig : take)(message, sender.url || "").then(answer, () => answer({ ok: false, reason: "failed" }));
  return true; // the answer comes later
});
