"use strict";
// Keeps the last track list, act and release in the browser's session memory: gone when the browser closes, never sent anywhere.
importScripts("list.js", "facts.js");
const FROM = { "track-list": /^https:\/\/danzstak\.com\/setlists\.html([?#]|$)/, act: /^https:\/\/danzstak\.com\/epk\.html([?#]|$)/, release: /^https:\/\/danzstak\.com\/signal(\.html)?([?#]|$)/ };
chrome.runtime.onMessage.addListener((message, sender) => {
  const from = Object.hasOwn(FROM, message?.type) ? FROM[message.type] : null;
  if (sender.id !== chrome.runtime.id || !from?.test(sender.url || "")) return;
  const [key, value] = message.type === "track-list" ? ["list", sigmundList.clean(message.list)] : message.type === "act" ? ["act", sigmundFacts.act(message.kit, message.epkUrl)] : ["release", sigmundFacts.release(message.story)];
  // Another act's photos never stay behind.
  if (value) chrome.storage.session.set(key === "act" ? { act: value, photos: sigmundFacts.photos(message.photos) } : { [key]: value });
});
