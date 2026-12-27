"use strict";
// "Ask Sigmund" at the top of his panel (owner 26 Dec 2026, on a festival's form: "it should open the chatbot as well so the user could ask
// questions"). DanzStak's own chat, in a small window beside the form. Nothing from the page goes with it: the member types what they want to ask.
(async () => {
  const WORDS = { en: "Ask Sigmund", it: "Chiedi a Sigmund", fr: "Demande à Sigmund", es: "Pregunta a Sigmund" }, URL = "https://danzstak.com/support.html#ask-sigmund", WIDE = 420;
  if (!await sigmundAgreed.has()) return; // his agreement comes first, alone on the page
  const bar = document.createElement("div"), ask = document.createElement("button"); bar.className = "askbar"; ask.className = "quiet"; ask.type = "button"; ask.id = "ask"; ask.textContent = WORDS[String(navigator.language || "en").slice(0, 2)] || WORDS.en;
  ask.addEventListener("click", async () => {
    ask.disabled = true;
    try {
      const { chat } = await chrome.storage.session.get("chat");
      try { if (Number.isInteger(chat)) { await chrome.windows.update(chat, { focused: true }); return; } } catch { /* the member closed it */ }
      const { availLeft = 0, availTop = 0, availWidth, availHeight } = screen, height = Math.min(760, availHeight);
      const opened = await chrome.windows.create({ url: URL, type: "popup", width: Math.min(WIDE, availWidth), height, left: Math.round(availLeft + Math.max(0, availWidth - WIDE)), top: Math.round(availTop + (availHeight - height) / 2) });
      await chrome.storage.session.set({ chat: opened.id });
    } catch { await chrome.tabs.create({ url: URL }); } finally { ask.disabled = false; }
  });
  bar.append(ask); document.body.prepend(bar);
})();
