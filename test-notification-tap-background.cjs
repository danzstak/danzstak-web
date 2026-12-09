"use strict";
// Owner 2026-12-09: tapping Mary's message notification didn't open the app while DanzStak sat in the background; it
// did once every app was closed. Runs the service worker's real notificationclick listener with fake windows.
const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

const source = fs.readFileSync("service-worker.js", "utf8");
const start = source.indexOf('self.addEventListener("notificationclick"');
assert(start > 0, "notificationclick listener found");
let depth = 0, end = start;
for (let i = source.indexOf("{", start); i < source.length; i++) {
  if (source[i] === "{") depth++;
  if (source[i] === "}" && --depth === 0) { end = source.indexOf(";", i) + 1; break; }
}
const listenerSource = source.slice(start, end);

async function tap({ ua, windows }) {
  const log = [];
  let listener;
  const self = {
    location: { origin: "https://danzstak.com" },
    navigator: { userAgent: ua },
    addEventListener: (_type, fn) => { listener = fn; },
    clients: {
      matchAll: async () => windows.map(w => ({
        ...w, frameType: "top-level",
        navigate: async url => { log.push(["navigate", w.name, url]); return { focus: async () => log.push(["focus", w.name]) }; }
      })),
      openWindow: async url => { log.push(["open", url]); return { focus: async () => log.push(["focus", "new"]) }; }
    }
  };
  vm.runInNewContext(listenerSource, { self, URL, Date, Promise, setTimeout, Number, String, console,
    markCallHandled: async () => {}, declineCallFromNotification: async () => {}, answerFriendRequestFromNotification: async () => {} });
  const waits = [];
  listener({ action: "", notification: { close() {}, data: { type: "notification", url: "/messages.html?member=11111111-1111-4111-8111-111111111111" } }, waitUntil: p => waits.push(p) });
  await Promise.all(waits);
  return log;
}

const phone = "Mozilla/5.0 (Linux; Android 13; K) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const computer = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";
const dest = "https://danzstak.com/sync/?member=11111111-1111-4111-8111-111111111111";

(async () => {
  // A window in the background that Android still reports as visible (frozen): open the app, never navigate it.
  let log = await tap({ ua: phone, windows: [{ name: "bg", url: "https://danzstak.com/feed.html", focused: false, visibilityState: "visible" }] });
  assert.deepStrictEqual(log[0], ["open", dest], "a background window on a phone: the tap opens the app " + JSON.stringify(log));
  assert(!log.some(e => e[0] === "navigate"), "the background window is not navigated");

  // Hidden background window: same.
  log = await tap({ ua: phone, windows: [{ name: "bg", url: "https://danzstak.com/feed.html", focused: false, visibilityState: "hidden" }] });
  assert.deepStrictEqual(log[0], ["open", dest]);

  // The window really in front on a phone is reused.
  log = await tap({ ua: phone, windows: [{ name: "front", url: "https://danzstak.com/feed.html", focused: true, visibilityState: "visible" }] });
  assert.deepStrictEqual(log[0], ["navigate", "front", dest], "the focused window is reused " + JSON.stringify(log));
  assert(!log.some(e => e[0] === "open"));

  // No window at all (every app closed): opens the app.
  log = await tap({ ua: phone, windows: [] });
  assert.deepStrictEqual(log[0], ["open", dest]);

  // A computer still brings its open window forward, even unfocused.
  log = await tap({ ua: computer, windows: [{ name: "tab", url: "https://danzstak.com/feed.html", focused: false, visibilityState: "hidden" }] });
  assert.deepStrictEqual(log.slice(0, 2), [["navigate", "tab", dest], ["focus", "tab"]]);

  console.log("Notification tap checks passed: a background app on a phone is opened (not navigated unseen), the app in front is reused, a closed app opens, computers reuse their window.");
})().catch(error => { console.error(error); process.exit(1); });
