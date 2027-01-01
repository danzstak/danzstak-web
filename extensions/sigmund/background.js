"use strict";
// Keeps the last track list, act and release in the browser's session memory: gone when the browser closes, never sent
// anywhere, and never kept before the member agreed (welcome.html).
importScripts("agreed.js", "list.js", "facts.js", "desk.js");
const FROM = { "track-list": /^https:\/\/danzstak\.com\/setlists\.html([?#]|$)/, act: /^https:\/\/danzstak\.com\/(epk|booking)\.html([?#]|$)/, release: /^https:\/\/danzstak\.com\/signal(\.html)?([?#]|$)/, royalty: /^https:\/\/danzstak\.com\/royalties\.html([?#]|$)/, message: /^https:\/\/danzstak\.com\/social\.html([?#]|$)/, makeover: /^https:\/\/danzstak\.com\/(?:facebook-page|social-pages)\.html([?#]|$)/ };
const welcome = () => chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
chrome.runtime.onInstalled.addListener(({ reason, previousVersion }) => { if (reason === "install") void welcome(); else if (reason === "update" && previousVersion && previousVersion !== chrome.runtime.getManifest().version) void chrome.storage.session.set({ updated: true }); });
// A new version is here. Chrome puts it in once he is idle, never while his window, his side panel or an answer is open; update.js says it is ready.
chrome.runtime.onUpdateAvailable.addListener(({ version }) => { void chrome.storage.session.set({ update: version }); });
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
const TAKES = { gig: /^https:\/\/danzstak\.com\/booking\.html([?#]|$)/, page: /^https:\/\/danzstak\.com\/epk\.html([?#]|$)/, press: /^https:\/\/danzstak\.com\/epk\.html([?#]|$)/, pageask: /^https:\/\/danzstak\.com\/(?:facebook-page|social-pages)\.html([?#]|$)/ };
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
// DanzStak's full copy: his icon opens the one chat beside the page (drive.js; owner, 1 Jan 2027: "the ext should be a chatbot"). Straight from the click, which also lets him see that
// page's address. The store's copy has no side panel and keeps its window.
if (chrome.sidePanel && chrome.action?.onClicked) {
  void chrome.action.setPopup({ popup: "" });
  chrome.action.onClicked.addListener(tab => { void chrome.sidePanel.setOptions({ tabId: tab.id, path: `drive.html?tab=${tab.id}`, enabled: true }); void chrome.sidePanel.open({ tabId: tab.id }); });
}
// What the member typed to him in the popup (talk.js). It goes through a DanzStak tab of the member's own, opened for it and closed after. The answer
// waits in session memory: the popup may be closed by then. The words of the page they have open never go along.
async function talk({ question, language, fresh }) {
  const said = async (turn, more = {}) => { const { talk } = await chrome.storage.session.get("talk"); await chrome.storage.session.set({ talk: [...(Array.isArray(talk) ? talk : []), turn].slice(-30), ...more }); };
  const text = String(question || "").trim().slice(0, 1000), { talking } = await chrome.storage.session.get("talking"); if (!text || !await sigmundAgreed.has() || Date.now() - (Number(talking) || 0) < 75000) return;
  const before = (await chrome.storage.session.get("talk")).talk || [], mark = Date.now(); await said({ role: "member", text, ...(fresh === true ? { start: true } : {}) }, { talking: mark });
  const alive = setInterval(() => void chrome.storage.session.get("talking"), 20000); let answer = null; // Chrome stops an idle worker after 30 seconds
  try { await sigmundDesk.open(); answer = await sigmundDesk.ask({ talk: text, history: (fresh === true ? [] : before.slice(Math.max(0, before.findLastIndex(turn => turn.start)))).filter(turn => !turn.known).slice(-8).map(turn => ({ role: turn.role, text: turn.text })), language }); } catch { /* offline, or the tab was closed */ } finally { clearInterval(alive); sigmundDesk.close(); }
  if ((await chrome.storage.session.get("talking")).talking !== mark) return; // forgotten meanwhile
  const data = answer?.data || {}, https = address => typeof address === "string" && /^https:\/\//.test(address), known = words => ({ role: "sigmund", text: words, known: true });
  await said(answer?.status === 200 && data.answer ? { role: "sigmund", text: String(data.answer).slice(0, 8000), sources: (Array.isArray(data.sources) ? data.sources : []).filter(source => https(source?.url)).slice(0, 8).map(source => ({ url: source.url, title: String(source.title || new URL(source.url).hostname).slice(0, 160) })), form: https(data.form) ? data.form : "" }
    : answer?.status === 401 ? { ...known("Log in to DanzStak, then ask me again."), login: true } : data.error ? { role: "sigmund", text: String(data.error).slice(0, 400) } : known("I couldn't get through. Try again."), { talking: 0 });
}
// Same as last time: each site's last form answers, on this computer only, for the next form there. Twenty sites at most.
async function keepLast(message, sender) {
  const page = String(sender.tab?.url || sender.url || ""); let host = ""; try { host = new URL(page).hostname; } catch { return; }
  const list = Array.isArray(message.answers) ? message.answers.filter(item => typeof item?.label === "string" && typeof item?.value === "string" && item.label.trim() && item.label.length <= 120 && item.value.trim() && item.value.length <= 1000).slice(0, 60) : [];
  if (!page.startsWith("https://") || !host || host === "danzstak.com" || !list.length) return;
  if (await sigmundAgreed.has()) await sigmundAgreed.last.put(host, list);
}
// The small chat window (ask.js) was closed: its number goes too.
chrome.windows.onRemoved.addListener(async closed => { if ((await chrome.storage.session.get("chat")).chat?.window === closed) await chrome.storage.session.remove("chat"); });
chrome.runtime.onMessage.addListener((message, sender, answer) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (message?.type === "works-ready") return false; // for desk.js
  if (message?.type === "talk") { if ((sender.url || "").split(/[?#]/)[0] === chrome.runtime.getURL("popup.html")) talk(message).then(() => answer({ ok: true }), () => answer({ ok: false })); return true; }
  if (message?.type === "form-last") { keepLast(message, sender).then(() => answer({ ok: true }), () => answer({ ok: false })); return true; }
  if (message?.type === "open") { openBeside(message, sender).then(answer, () => answer({ ok: false })); return true; }
  (/^(gig|page|press|pageask)-(ask|done)$/.test(message?.type) ? waiting : take)(message, sender.url || "").then(answer, () => answer({ ok: false, reason: "failed" }));
  return true; // the answer comes later
});
