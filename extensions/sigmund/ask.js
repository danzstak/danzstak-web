"use strict";
// "Ask Sigmund" at the top of his panel (owner 26 Dec 2026, on a festival's form: "it should open the chatbot as well so the user could ask
// questions"). DanzStak's own chat, in a small window beside the form. That button takes nothing from the page along. "Write it with Sigmund" under a long
// box ("the bot should be able to write some of these") puts that box's question in the chat, where the member sees it before they press Send.
const sigmundAsk = (() => {
  const WORDS = { en: "Ask Sigmund", it: "Chiedi a Sigmund", fr: "Demande à Sigmund", es: "Pregunta a Sigmund" }, CHAT = "https://danzstak.com/support.html#ask-sigmund", WIDE = 420;
  async function open(question = "") {
    const url = question ? `${CHAT}=${encodeURIComponent(String(question).replace(/\s+/g, " ").trim().slice(0, 200))}` : CHAT, { chat } = await chrome.storage.session.get("chat");
    try { if (Number.isInteger(chat?.window)) { if (question) await chrome.tabs.update(chat.tab, { url }); await chrome.windows.update(chat.window, { focused: true }); return; } } catch { /* the member closed it */ }
    try {
      const { availLeft = 0, availTop = 0, availWidth, availHeight } = screen, height = Math.min(760, availHeight);
      const opened = await chrome.windows.create({ url, type: "popup", width: Math.min(WIDE, availWidth), height, left: Math.round(availLeft + Math.max(0, availWidth - WIDE)), top: Math.round(availTop + (availHeight - height) / 2) });
      await chrome.storage.session.set({ chat: { window: opened.id, tab: opened.tabs?.[0]?.id } });
    } catch { await chrome.tabs.create({ url }); }
  }
  // His agreement comes first, alone on the page. The popup has its own chat (talk.js), with a button to this one.
  void sigmundAgreed.has().then(yes => {
    if (!yes || document.getElementById("talk")) return; const bar = document.createElement("div"), ask = document.createElement("button"); bar.className = "askbar"; ask.className = "quiet"; ask.type = "button"; ask.id = "ask"; ask.textContent = WORDS[String(navigator.language || "en").slice(0, 2)] || WORDS.en;
    ask.addEventListener("click", () => { ask.disabled = true; void open().finally(() => { ask.disabled = false; }); }); bar.append(ask); document.body.prepend(bar);
  });
  return open;
})();
