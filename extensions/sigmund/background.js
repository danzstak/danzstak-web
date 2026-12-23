"use strict";
// Keeps the last list in the browser's session memory: gone when the browser closes, never sent anywhere.
importScripts("list.js");
chrome.runtime.onMessage.addListener((message, sender) => {
  if (sender.id !== chrome.runtime.id || message?.type !== "track-list" || !/^https:\/\/danzstak\.com\/setlists\.html/.test(sender.url || "")) return;
  const list = sigmundList.clean(message.list);
  if (list) chrome.storage.session.set({ list });
});
