"use strict";

const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const serviceWorker = read("service-worker.js");
const pwa = read("assets/pwa.js");
const hostingHeaders = read("customHttp.yml");

const cacheVersion = Number(serviceWorker.match(/danzstak-shell-v(\d+)/)?.[1] || 0);
assert.ok(cacheVersion >= 639, "service-worker cache version must include the shared professional-tool and Chat quality release");
assert.match(serviceWorker, /"\/assets\/profile-onboarding\.css"/, "the offline shell must include first-login naming styles");
assert.match(serviceWorker, /"\/assets\/profile-onboarding\.js"/, "the offline shell must include first-login naming behavior");
assert.match(serviceWorker, /"\/assets\/brand-language-aliases\.js"/, "the offline shell must keep branded social labels translatable");
assert.match(serviceWorker, /"\/assets\/booking-map\.js"/, "the installable shell must keep the Booking Agent map controls available");
assert.match(serviceWorker, /"\/assets\/booking-discovery\.js"/, "the installable shell must keep natural-language venue discovery available");
assert.match(serviceWorker, /"\/assets\/booking-discovery\.css"/, "the installable shell must keep venue discovery readable offline");
assert.match(serviceWorker, /"\/booking-selections\.html"/, "the installable shell must keep the reviewed booking workspace available");
assert.match(serviceWorker, /"\/assets\/booking-selections\.js"/, "the installable shell must keep pitch review behavior available");
assert.match(serviceWorker, /"\/assets\/booking-selections\.css"/, "the installable shell must keep pitch review readable offline");
assert.match(serviceWorker, /"\/assets\/record-stores-pagination\.css"/, "the installable shell must keep record-store pagination readable offline");
assert.match(serviceWorker, /"\/assets\/epk-media\.css"/, "the installable shell must keep EPK media management styled offline");
assert.match(serviceWorker, /"\/assets\/user-content-links\.js"/, "the offline shell must keep user links clickable");
assert.match(serviceWorker, /"\/assets\/user-content-links\.css"/, "the offline shell must keep user links visibly styled");
assert.match(serviceWorker, /async function refreshAppShell\(\)/, "service worker must refresh its app shell");
assert.match(serviceWorker, /Promise\.allSettled\(SHELL\.map/, "one failed shell request must not cancel the refresh");
// Owner 2026-11-23 ("Update is hanging"): the refresh asks the server about every file ("no-cache": a 304 when unchanged)
// instead of re-downloading the whole app, remembers its last run in the cache (the worker restarts after idle), never runs
// while an update is on its way, and stops when the member updates. browser-checks/app-update.cjs runs it for real.
assert.match(serviceWorker, /fetch\(path, \{ cache: "no-cache", signal: controller\.signal \}\)/, "shell refresh must revalidate instead of using a stale browser cache");
assert.doesNotMatch(serviceWorker.match(/async function refreshAppShell\(\) \{[\s\S]*?\n\}/)[0], /no-store/, "shell refresh must not re-download unchanged files");
assert.match(serviceWorker, /60 \* 60 \* 1000/, "background shell refresh must be throttled");
assert.match(serviceWorker, /cache\.match\(SHELL_REFRESHED\)/, "the throttle survives the worker restarting");
assert.match(serviceWorker, /if \(shellRefresh \|\| self\.registration\?\.installing \|\| self\.registration\?\.waiting\) return;/, "no refresh while an update is on its way");
assert.match(serviceWorker, /addEventListener\?\.\("updatefound", stopShellRefresh\)/, "a refresh stops when an update turns up");
assert.match(serviceWorker, /type === "STOP_SHELL_REFRESH"\) stopShellRefresh\(\)/, "a refresh stops when the member updates");
assert.match(serviceWorker, /type === "REFRESH_SHELL"/, "service worker must accept refresh requests");

assert.match(pwa, /type: "REFRESH_SHELL"/, "PWA controller must request a shell refresh");
assert.match(pwa, /serviceWorker\.register\("\/service-worker\.js\?pwa=431", \{ updateViaCache: "none" \}\)/, "installed phones must request the current worker URL instead of reusing a retired registration response");
assert.match(pwa, /navigator\.connection\?\.saveData !== true/, "PWA must respect data-saver mode");
assert.ok((pwa.match(/checkThenRefresh\(\)/g) || []).length >= 2, "PWA must refresh after registration and when visible again");
assert.match(pwa, /if \(registration\.installing \|\| registration\.waiting \|\| waitingWorker\) return;/, "PWA never asks the old worker to refresh while an update is on its way");
assert.match(pwa, /postMessage\(\{ type: "STOP_SHELL_REFRESH" \}\)/, "updating stops the old worker's refresh");
assert.match(hostingHeaders, /Cache-Control'[\s\S]*public, max-age=300, must-revalidate/, "Amplify must not cache app-shell files at the edge for a year");
assert.doesNotMatch(hostingHeaders, /s-maxage\s*=\s*31536000/i, "the app shell must not receive a one-year shared-cache lifetime");

for (const [file, expected] of [
  ["index.html", "assets/home.js?v=329"],
  ["feed.html", "assets/soft-ui.css?v=431"],
  ["messages.html", "assets/soft-ui.css?v=431"],
  ["profile.html", "assets/soft-ui.css?v=431"],
  ["feed.html", "assets/mobile-design-system.css?v=25"],
  ["feed.html", "assets/danzstak-original-feed.css?v=39"],
  ["messages.html", "assets/mobile-design-system.css?v=25"],
  ["booking.html", "assets/mobile-design-system.css?v=25"],
  ["epk.html", "assets/mobile-design-system.css?v=25"],
  ["profile.html", "assets/mobile-design-system.css?v=25"],
  ["record-stores.html", "assets/mobile-design-system.css?v=25"],
  ["feed.html", "assets/feed-enhancements.css?v=542"],
  ["feed.html", "assets/pwa.js?v=438"],
  ["messages.html", "assets/pwa.js?v=438"],
  ["profile.html", "assets/pwa.js?v=438"],
  ["record-stores.html", "assets/record-stores-pagination.css?v=3"],
  ["record-stores.html", "assets/record-stores.js?v=9"],
  ["feed.html", "assets/identity-media.js?v=2"],
  ["messages.html", "assets/identity-media.js?v=2"],
  ["profile.html", "assets/identity-media.js?v=2"],
  ["feed.html", "assets/feed-enhancements.js?v=639"],
  ["feed.html", "assets/profile-onboarding.js?v=12"],
  ["feed.html", "assets/post-sharing.js?v=424"],
  ["feed.html", "assets/people-search.js?v=424"],
  ["feed.html", "assets/media-visibility.js?v=406"],
  ["messages.html", "assets/media-visibility.js?v=406"],
  ["profile.html", "assets/media-visibility.js?v=406"],
  ["messages.html", "assets/chat.js?v=493"],
  ["messages.html", "assets/chat.css?v=474"],
  ["messages.html", "assets/direct-messages.js?v=529"],
  ["profile.html", "assets/profile-sharing.js?v=423"],
  ["profile.html", "assets/profile-interactions.css?v=6"],
  ["profile.html", "assets/profile-interactions.js?v=7"],
  ["profile.html", "assets/profile-editor.js?v=546"],
  ["booking.html", "assets/booking-agent.js?v=509"],
  ["profile.html", "assets/post-sharing.js?v=424"],
  ["profile.html", "assets/profile.js?v=424"]
]) {
  assert.ok(read(file).includes(expected), `${file} must reference ${expected}`);
}

console.log("PWA shell refresh checks passed.");
// Mix and SYNC take a new version only while out of sight (owner 31 Dec 2026: "sync is janky like its refreshing or something").
assert.doesNotMatch(pwa, /document\.visibilityState !== "visible" \|\| hasPendingUserWork\(\)\) return;\s*activateWaitingWorker/, "no reload in front of the member");
assert.match(pwa, /if \(document\.visibilityState !== "hidden"\) return;/, "the update waits until the page is out of sight");
assert.match(pwa, /if \(waitingWorker !== worker \|\| hasPendingUserWork\(\)\) return;/, "never over a draft, a picked photo or a call");
console.log("Mix and SYNC update only while out of sight.");
