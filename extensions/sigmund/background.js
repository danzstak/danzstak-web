"use strict";
// Keeps the last track list, act and release in the browser's session memory: gone when the browser closes, never sent
// anywhere, and never kept before the member agreed (welcome.html).
importScripts("agreed.js", "list.js", "facts.js");
const FROM = { "track-list": /^https:\/\/danzstak\.com\/setlists\.html([?#]|$)/, act: /^https:\/\/danzstak\.com\/(epk|booking)\.html([?#]|$)/, release: /^https:\/\/danzstak\.com\/signal(\.html)?([?#]|$)/, royalty: /^https:\/\/danzstak\.com\/royalties\.html([?#]|$)/, message: /^https:\/\/danzstak\.com\/social\.html([?#]|$)/, makeover: /^https:\/\/danzstak\.com\/facebook-page\.html([?#]|$)/ };
const welcome = () => chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
chrome.runtime.onInstalled.addListener(({ reason }) => { if (reason === "install") void welcome(); });
async function take(message, from) {
  if (!await sigmundAgreed.has()) { if (Object.values(FROM).some(page => page.test(from))) await welcome(); return { ok: false, reason: "consent" }; }
  const page = Object.hasOwn(FROM, message?.type) ? FROM[message.type] : null;
  if (!page?.test(from)) return { ok: false, reason: "nothing" };
  const [key, value] = message.type === "track-list" ? ["list", sigmundList.clean(message.list)] : message.type === "act" ? ["act", sigmundFacts.act(message.kit, message.epkUrl)] : message.type === "royalty" ? ["royalty", sigmundFacts.royalty(message.sheet)] : message.type === "message" ? ["message", sigmundFacts.message({ text: message.text })] : message.type === "makeover" ? ["makeover", sigmundFacts.makeover(message.pieces)] : ["release", sigmundFacts.release(message.story)];
  if (!value) return { ok: false, reason: "nothing" };
  // Another act's photos never stay behind. Open calls hands over the act alone, so the same act keeps the photos it had.
  const same = key === "act" && !Array.isArray(message.photos) && (await chrome.storage.session.get("act")).act?.artistName === value.artistName;
  await chrome.storage.session.set(key === "act" && !same ? { act: value, photos: sigmundFacts.photos(message.photos) } : { [key]: value });
  return { ok: true, reason: "" };
}
// What was read from a page waits here for the one DanzStak page that takes it (a gig: Open calls; the act's own page, or an article: My EPK;
// what the member filled in for their Facebook Page: that page). That
// page asks for it, and says when the artist saved or cancelled it.
const TAKES = { gig: /^https:\/\/danzstak\.com\/booking\.html([?#]|$)/, page: /^https:\/\/danzstak\.com\/epk\.html([?#]|$)/, press: /^https:\/\/danzstak\.com\/epk\.html([?#]|$)/, pageask: /^https:\/\/danzstak\.com\/facebook-page\.html([?#]|$)/ };
async function waiting(message, from) {
  const [kind, step] = message.type.split("-");
  if (!TAKES[kind].test(from) || !await sigmundAgreed.has()) return { ok: false, found: null };
  if (step === "done") { await chrome.storage.session.remove(kind); return { ok: true, found: null }; }
  return { ok: true, found: sigmundFacts[kind]((await chrome.storage.session.get(kind))[kind]) };
}
// The button in Ask Sigmund. Straight from the tap: Chrome refuses the side panel once anything is waited for, so the panel itself asks for the
// agreement, the EPK and the site. A form's page opens in that same tab, only after Start (panel.js).
function openBeside(message, sender) {
  const tabId = sender.tab?.id; if (!chrome.sidePanel || sender.frameId !== 0 || !Number.isInteger(tabId) || !/^https:\/\/danzstak\.com\//.test(sender.url || "")) return Promise.resolve({ ok: false });
  const path = message.job === "form" ? `panel.html?tab=${tabId}&to=${encodeURIComponent(String(message.to || "").slice(0, 1000))}` : message.job === "do" ? `panel.html?tab=${tabId}&job=${encodeURIComponent(String(message.ask || "").slice(0, 300))}` : "posts.html";
  void chrome.sidePanel.setOptions({ tabId, path, enabled: true }); return chrome.sidePanel.open({ tabId }).then(() => ({ ok: true }));
}
// The small chat window (ask.js) was closed: its number goes too.
chrome.windows.onRemoved.addListener(async closed => { if ((await chrome.storage.session.get("chat")).chat?.window === closed) await chrome.storage.session.remove("chat"); });
chrome.runtime.onMessage.addListener((message, sender, answer) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (message?.type === "open") { openBeside(message, sender).then(answer, () => answer({ ok: false })); return true; }
  (/^(gig|page|press|pageask)-(ask|done)$/.test(message?.type) ? waiting : take)(message, sender.url || "").then(answer, () => answer({ ok: false, reason: "failed" }));
  return true; // the answer comes later
});
