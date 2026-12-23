"use strict";

const CACHE = "danzstak-shell-v1417";
const SHELL = [
  "/assets/offline.js", "/assets/identity-media.js", "/assets/time-label.js", "/assets/page-missing.js", "/assets/scramble-by-seller.js", "/assets/user-content-links.js", "/assets/user-content-links.css", "/assets/invite-sharing.js", "/assets/invite-sharing.css", "/assets/pivot-card.js", "/assets/referral.js", "/assets/referral.css",
  "/assets/fonts/archivo.woff2", "/assets/fonts/jetbrains-mono.woff2", "/assets/fonts/anton.woff2", "/assets/fonts/special-elite.woff2", "/assets/fonts/work-sans.woff2", "/assets/fonts/pirata-one.woff2", "/assets/fonts/oswald.woff2", "/assets/fonts/source-serif-4.woff2", "/assets/fonts/syne.woff2", "/assets/fonts/dm-sans.woff2",
  "/assets/icon-buttons.js", "/assets/icon-buttons.css", "/assets/mobile-design-system.css", "/assets/profile-app-header.css", "/assets/danzstak-original-feed.css", "/assets/responsive-media.js", "/assets/responsive-media.css",
  "/assets/media-tags.js",
  "/assets/post-sharing.js", "/assets/post-views.js",
  "/assets/profile-sharing.js", "/assets/profile-qr.js", "/assets/profile-qr.css", "/assets/vendor/qrcode-generator-1.4.4.js",
  "/assets/facebook-import.js", "/assets/facebook-import.css", "/assets/facebook-import-worker.js", "/assets/facebook-import-core.js", "/assets/pivot.js", "/assets/pivot.css", "/assets/vendor/fflate-0.8.3.js",
  "/assets/people-search.js", "/assets/top-search.js", "/assets/top-search.css", "/assets/sigmund.js", "/assets/sigmund.css", "/assets/sigmund-driver.js", "/assets/sigmund-builds.js", "/assets/sigmund-sort-core.js", "/assets/sigmund-sort.js", "/assets/sigmund-cleanup-core.js", "/assets/sigmund-cleanup.js", "/assets/sigmund-drive.js", "/assets/sigmund-driver.css", "/assets/sigmund-face.jpg", "/assets/buttons.css", "/assets/i18n-people.js", "/assets/app-bar.js", "/assets/app-tabs.js", "/assets/app-bar.css", "/assets/app-tabs.css", "/assets/site-chrome.js", "/assets/site-chrome.css",
  "/assets/mobile-keyboard.js",
  "/assets/languages.js", "/assets/brand-language-aliases.js", "/assets/i18n-music.js", "/assets/i18n.js",
  "/", "/index.html", "/feed.html", "/messages.html", "/profile.html", "/privacy.html", "/terms.html", "/support.html", "/help.html", "/help-it.html", "/help-fr.html", "/help-es.html", "/christmas.html", "/uk.html", "/assets/uk.js", "/assets/uk.css", "/eu.html", "/assets/eu.js", "/advertise.html", "/signal-bot.html", "/assets/signal-bot.js", "/assets/advertise.js", "/assets/advertise.css", "/assets/ad-prices.js", "/assets/ad-box.js", "/assets/ad-box.css", "/assets/ops-ads.js", "/assets/ops-sigmund.js", "/assets/ops-sigmund-art.js", "/assets/ops-sigmund-outreach.js", "/assets/ops-sigmund-eval.js", "/assets/ops-press.js", "/assets/ops-campaigns.js", "/post.html", "/assets/public-post.js", "/assets/public-post.css", "/news.html", "/assets/news-view.js", "/assets/news-view.css", "/assets/join-bar.js", "/assets/join-bar.css", "/assets/made-with.js", "/assets/made-with.css", "/assets/fan-join.js", "/assets/fan-join.css", "/assets/christmas.js", "/assets/christmas.css", "/ops.html", "/dashboard.html", "/assets/dashboard.js", "/assets/dashboard.css", "/assets/canonical.js", "/assets/rampify-conversions.js", "/assets/bug-report.js", "/assets/bug-report.css", "/assets/shop-orders.js", "/assets/shop-orders.css", "/assets/ops.js", "/assets/ops.css", "/assets/ops-menu.js", "/assets/account-paused.js", "/assets/account-paused.css", "/assets/help.js", "/assets/help-euro.js", "/assets/help.css", "/assets/help-content.en.js", "/assets/help-content.it.js", "/assets/help-content.fr.js", "/assets/help-content.es.js", "/assets/guide-player.js", "/assets/guide-player.css", "/assets/guides/book-a-show/steps.js", "/booking.html", "/booking-selections.html", "/booking-opt-out.html", "/booking-reply.html", "/answer.html", "/record-stores.html", "/epk.html", "/store.html", "/bazaar.html", "/moving-day.html", "/product.html", "/event.html",
  "/manifest.webmanifest", "/assets/danzstak-d-icon.png", "/assets/danzstak-score-pattern.svg", "/assets/favicon-32.png", "/assets/favicon-192.png", "/assets/favicon-512.png", "/assets/apple-touch-icon.png", "/assets/danzstak-logo.png", "/assets/danzstak-share-apps-v3.png",
  "/assets/media-visibility.js", "/assets/text-emojis.js", "/assets/story-book.svg", "/assets/device-settings.js", "/assets/home.js", "/redeem.html", "/orders.html", "/setlists.html", "/assets/set-lists.js", "/assets/set-lists.css", "/assets/set-list-core.js", "/assets/set-list-import.js", "/shows.html", "/assets/my-shows.js", "/assets/my-shows.css", "/assets/redeem.js", "/assets/redeem.css", "/claim.html", "/assets/claim.js", "/assets/claim.css", "/assets/credit-menu.js", "/newsletters.html", "/assets/newsletters.js", "/assets/newsletters.css", "/assets/danzstak-news.js", "/assets/danzstak-news.css", "/assets/app-feedback.js", "/assets/app-feedback.css", "/assets/pwa.js", "/assets/app-downloads.js", "/assets/logout.js", "/assets/session-cleanup.js", "/assets/session-activity.js", "/assets/session-guard.js", "/assets/profile.js", "/assets/profile-editor.js", "/assets/profile-dailies.js", "/assets/profile-nav.js",
  "/assets/share-card-tools.js", "/assets/epk-share-card.js", "/assets/profile-share-card.js", "/assets/signed-out.js", "/assets/profile-collections.js", "/friends.html", "/assets/friends-screen.js", "/assets/friends-grid.css", "/assets/activity-history-core.js", "/assets/account-export-core.js", "/assets/account-export.js", "/assets/data-download-info.js",
  "/assets/profile-albums.js", "/assets/profile-albums.css",
  "/assets/call-alerts.js", "/assets/epk-verify.js", "/assets/epk-verify.css", "/assets/booking-workspace.css", "/assets/store.css", "/assets/store.js", "/shop-example.html", "/assets/shop-example.js", "/assets/shop-example.css", "/assets/friendly-error.js", "/assets/bazaar.css", "/assets/bazaar.js", "/assets/product.js", "/assets/event.css", "/assets/event.js", "/assets/event-art.css", "/assets/event-art.js",
  "/assets/link-preview-cards.css", "/assets/roll-reels.css", "/assets/tribes-polish.css", "/assets/tribes-home.css", "/assets/tribes-unison.css", "/assets/tribes-art.js", "/assets/tribe-create.js", "/assets/tribe-create.css", "/assets/share-receive.js", "/assets/profile-friend.js", "/assets/profile-follow.js", "/assets/post-share.css", "/assets/sfs-token.png", "/assets/follow.css", "/assets/link-preview-cards.js", "/assets/support.css", "/assets/support.js", "/assets/booking-agent.css", "/assets/booking-agent-driver.css", "/assets/booking-discovery.css", "/assets/budget-rooms.js", "/assets/tour-plan-stubs.css", "/assets/booking-agent.js", "/assets/booking-legs.js", "/assets/booking-identity.js", "/assets/booking-conversation.js", "/assets/booking-discovery.js", "/assets/booking-map.js", "/assets/booking-selections.css", "/assets/booking-selections.js", "/assets/booked-news.js", "/assets/booked-news.css", "/assets/booking-list-friendly.css", "/assets/booking-pipeline.js", "/assets/booking-freshness.js", "/assets/booking-billing.js", "/assets/booking-buy-credits.js", "/assets/booking-unlock-contacts.js", "/assets/booking-buy-credits.css", "/assets/booking-unlock-contacts.css", "/assets/booking-vibe.css", "/assets/purchase-terms.js", "/assets/fees.js", "/assets/media-fit.js", "/assets/photo-trim.js", "/assets/media-scale.js", "/assets/media-fit.css", "/assets/media-viewer.js", "/assets/media-viewer.css", "/assets/image-position.js", "/assets/image-position.css", "/assets/media-actions.js", "/assets/comment-edit.js", "/assets/comment-edit.css", "/assets/media-actions.css", "/assets/post-photos.js", "/assets/post-photos.css", "/assets/post-poster.js", "/assets/mix-polish.css", "/assets/mix-slots.css", "/assets/mix-slots.js", "/assets/founding-card.js", "/assets/founding-gift.svg", "/assets/profile-polish.css", "/assets/profile-shop.css", "/assets/signup-onboarding.js", "/assets/signup-onboarding.css", "/assets/purchase-terms.css", "/assets/booking-opt-out.css", "/assets/booking-opt-out.js", "/assets/booking-reply.css", "/assets/booking-reply.js", "/assets/booking-sync.js", "/assets/press-sync.js", "/assets/orders-sync.js", "/assets/press-sync.css", "/assets/orders-sync.css", "/assets/record-stores.css", "/assets/record-placement.css", "/assets/record-stores-pagination.css", "/assets/record-stores.js", "/assets/epk.css", "/assets/epk-looks.css", "/assets/epk-season-art.css", "/assets/epk-season-page.css", "/assets/epk-hometown.css", "/assets/hometown-looks.js", "/assets/epk-seasons.js", "/assets/tour-hometown.css", "/assets/stage-pipeline-look.css", "/assets/tour-hometown.js", "/assets/epk-production.css", "/assets/epk-reviews.css", "/assets/epk-media.css", "/assets/epk-production.js", "/assets/epk-reviews.js", "/assets/epk.js", "/assets/epk-press-photo.js", "/assets/epk-stinger.js", "/assets/epk-stinger.css", "/assets/epk-8x10.js", "/assets/epk-8x10.css", "/assets/epk-video-check.js", "/assets/epk-versions.js", "/assets/epk-library.js", "/assets/epk-covers.js", "/assets/epk-covers.css", "/assets/epk-public-look.css", "/assets/epk-mixes.css", "/assets/epk-mixes.js", "/assets/payouts.js", "/assets/event-tickets.js", "/assets/moving-day.css", "/assets/moving-day-parse.js", "/assets/moving-day.js", "/assets/shop-public.css", "/assets/shop-public.js", "/assets/trusted-contacts.css", "/assets/trusted-contacts.js", "/assets/epk-hero-tone.js", "/assets/epk-library.css", "/assets/epk-release-player.js", "/assets/epk-booker.js", "/assets/epk-lean.js", "/assets/epk-chapters.js", "/assets/epk-stock-picture.js", "/assets/epk-lean.css", "/assets/epk-chapters.css", "/assets/epk-import.js", "/assets/epk-facebook-core.js", "/assets/zip-index.js", "/assets/epk-best-photo.js", "/assets/epk-facebook.js", "/assets/epk-facebook.css", "/assets/epk-booker.css", "/assets/epk-ai.js", "/assets/epk-ai.css", "/assets/epk-top-actions.js", "/assets/epk-top-actions.css", "/assets/profile-ai.js", "/assets/shop-ai.js", "/assets/epk-skin.css", "/assets/epk-laminate.js", "/assets/profile-editor.css", "/assets/profile-interactions.css", "/assets/profile-interactions.js", "/assets/profile-onboarding.css", "/assets/profile-onboarding.js", "/assets/display-preferences.js", "/assets/feed-enhancements.js", "/assets/device-reminder.js", "/assets/ds-tokens.css", "/assets/ds.css", "/assets/icons.svg", "/assets/ds-icon.js", "/assets/ds-sheet.js", "/assets/account-delete.js", "/assets/account-delete.css", "/assets/notifications.js", "/assets/push-notifications.js", "/assets/call-devices.js", "/assets/call-setup.js", "/assets/call-setup.css", "/assets/phone-setup.js", "/assets/sync-tones.js", "/assets/sync-privacy.js", "/assets/sync-reply.js", "/assets/sync-make-it-yours.js", "/sync.html", "/sync.webmanifest", "/assets/sync-standalone.js", "/assets/sync-standalone.css", "/assets/sync-icon-192.png", "/assets/sync-icon-512.png", "/assets/shop-icon-96.png", "/assets/shop-icon-192.png", "/assets/sync-shortcut-96.png", "/assets/sync-shortcut-192.png", "/assets/sync-shortcut-512.png", "/assets/shop-shortcut-96.png", "/assets/shop-shortcut-192.png", "/assets/shop-shortcut-512.png", "/assets/sync-apple-touch-icon.png", "/assets/sync-make-it-yours.css", "/assets/sync-reply.css", "/assets/sync-tones.css", "/assets/sync-settings.js", "/assets/call-ringer.js", "/assets/call-ringer.css", "/assets/call-note.js", "/assets/call-translate.js", "/assets/call-translate.css", "/assets/call-translate-worklet.js", "/assets/call-note.css", "/assets/sync-wallpaper.js", "/assets/sync-wallpaper.css", "/assets/phone-verification.js", "/assets/i18n-sync.js", "/assets/phone-verification.css", "/assets/sync-network-number.js", "/assets/sync-network-number.css", "/assets/direct-messages.js", "/assets/make-plans.js", "/assets/make-plans.css", "/assets/incoming-calls.js", "/assets/incoming-calls.css", "/assets/call-screen.js", "/assets/sync-call-ui.js", "/assets/sync-call-ui.css", "/assets/call-screen.css", "/assets/sync-list-polish.js", "/assets/sync-list-polish.css", "/assets/call-invite.js", "/assets/call-invite.css", "/assets/answer.js", "/assets/answer.css", "/sync/", "/assets/sync-app.js", "/assets/sync-app.css", "/assets/profile-progress.js", "/assets/profile-progress.css", "/assets/ds-emoji.js", "/assets/ds-emoji.css", "/assets/emoji/admission-tickets.webp", "/assets/emoji/artist-palette.webp", "/assets/emoji/clapping-hands.webp", "/assets/emoji/control-knobs.webp", "/assets/emoji/crying-face.webp", "/assets/emoji/face-with-open-mouth.webp", "/assets/emoji/face-with-tears-of-joy.webp", "/assets/emoji/fire.webp", "/assets/emoji/folded-hands.webp", "/assets/emoji/grinning-face.webp", "/assets/emoji/guitar.webp", "/assets/emoji/headphone.webp", "/assets/emoji/hundred-points.webp", "/assets/emoji/microphone.webp", "/assets/emoji/musical-note.webp", "/assets/emoji/party-popper.webp", "/assets/emoji/pouting-face.webp", "/assets/emoji/red-heart.webp", "/assets/emoji/round-pushpin.webp", "/assets/emoji/sign-of-the-horns.webp", "/assets/emoji/smiling-face-with-heart-eyes.webp", "/assets/emoji/smiling-face.webp", "/assets/emoji/thumbs-down.webp", "/assets/emoji/thumbs-up.webp", "/assets/ds-looks.js", "/assets/ds-looks.css", "/assets/video-crop.js",
  "/assets/feed-enhancements.css", "/assets/connect.css", "/assets/connect.js", "/assets/artist-hq.js", "/assets/gig-calendar.js", "/assets/artist-hq.css", "/assets/chat.js", "/assets/chat.css", "/assets/sync.css", "/assets/legal.css", "/assets/soft-ui.css", "/assets/accessibility.css", "/assets/events-page.css", "/assets/events-page.js", "/assets/i18n-events.js",
  "/assets/sync-shell.css", "/assets/sync-shell.js",
  "/assets/bazaar-examples.js",
  "/assets/profile-videos.css", "/assets/profile-videos.js",
  "/assets/notification-badge.png"
];

self.addEventListener("install", event => {
  // Cache.addAll() rejects the whole install when a URL is listed twice, which left new phones without a working
  // service worker (no offline shell, no push, so "Call alerts" never finished). De-duplicate before caching.
  // A fresh install is a fresh copy: the hourly refresh (refreshAppShell) starts counting from here.
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...new Set(SHELL)]).then(() => cache.put(SHELL_REFRESHED, new Response(String(Date.now()))))));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key !== CACHE && key !== MEDIA_CACHE && key !== HANDLED_CALLS && key !== SHARE_CACHE).map(key => caches.delete(key))))
    .then(() => caches.open(SHARE_CACHE).then(dropExpiredShares)) // a share in progress survives an update; old ones go
    .then(() => self.clients.claim()));
});

const MEDIA_CDN_ORIGIN = "https://dk7kawr758jtd.cloudfront.net";
const MEDIA_CACHE = "danzstak-media-v1", MEDIA_MAX_ENTRIES = 400, MEDIA_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
async function cdnImage(request, url) {
  const cache = await caches.open(MEDIA_CACHE), key = url.origin + url.pathname;
  const hit = await cache.match(key);
  if (hit && Date.now() - Number(hit.headers.get("x-danzstak-cached") || 0) < MEDIA_MAX_AGE_MS) return hit;
  try {
    const response = await fetch(request);
    if (response.ok && response.type !== "opaque") {
      const headers = new Headers(response.headers); headers.set("x-danzstak-cached", String(Date.now()));
      const body = await response.clone().blob();
      await cache.put(key, new Response(body, { status: 200, headers }));
      const keys = await cache.keys();
      if (keys.length > MEDIA_MAX_ENTRIES) await Promise.all(keys.slice(0, keys.length - MEDIA_MAX_ENTRIES).map(old => cache.delete(old)));
    }
    return response;
  } catch (error) { if (hit) return hit; throw error; }
}

// Task 32 (owner 2026-11-18): DanzStak in the phone's Share menu. What the member shares is kept for up to 10 minutes in a
// private cache on this phone, then Mix opens the composer with it attached; the member chooses to post (assets/
// share-receive.js deletes it once it is in the composer). Only types Mix can post: no HEIC, never audio (CLAUDE.md: no
// music files). A post holds up to 20 photos (owner 2026-11-22, post-photos.js) or one video: photos win when both are
// shared, and whatever can't go in one post is counted so Mix can say so.
const SHARE_CACHE = "danzstak-share", SHARE_TTL_MS = 10 * 60 * 1000, SHARE_MAX_BYTES = 100 * 1024 * 1024, SHARE_MAX_PHOTOS = 20;
const SHARE_TYPES = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime))$/i;
// Galleries don't always label a file the way DanzStak lists it (owner 2026-12-02: a video shared from Google Photos
// arrived as nothing, "That share has expired"). The Share menu takes any photo or video, and the file's own name
// decides its type when the label is missing or general; what DanzStak can't post (HEIC, 3GP) is still refused clearly.
const SHARE_BY_NAME = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
function shareType(item) {
  if (SHARE_TYPES.test(item.type)) return item.type.toLowerCase();
  const named = SHARE_BY_NAME[String(item.name || "").toLowerCase().split(".").pop()];
  return named && (!item.type || /^(image|video)\/\*?$|^application\/octet-stream$/i.test(item.type) || named.split("/")[0] === item.type.split("/")[0]) ? named : "";
}
async function dropExpiredShares(cache) {
  for (const key of await cache.keys()) { const at = Number(new URL(key.url).searchParams.get("at") || 0); if (!(Date.now() - at <= SHARE_TTL_MS)) await cache.delete(key); }
}
async function receiveShare(request) {
  try {
    const form = await request.formData();
    const shared = form.getAll("media").filter(item => item && typeof item !== "string" && (item.size > 0 || item.name)); // a blank part is no file
    const usable = shared.filter(item => shareType(item) && item.size <= SHARE_MAX_BYTES)
      .map(item => shareType(item) === item.type ? item : new File([item], item.name || "shared", { type: shareType(item), lastModified: item.lastModified }));
    const photos = usable.filter(item => item.type.startsWith("image/"));
    const files = photos.length ? photos.slice(0, SHARE_MAX_PHOTOS) : usable.slice(0, 1);
    const text = ["title", "text", "url"].map(key => String(form.get(key) || "").trim()).filter(Boolean).filter((v, i, all) => all.indexOf(v) === i).join(" ").slice(0, 2000);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), at = Date.now();
    const cache = await caches.open(SHARE_CACHE);
    await dropExpiredShares(cache);
    for (const [index, file] of files.entries()) await cache.put(`/share-target/${id}/file/${index}?at=${at}`, new Response(file, { headers: { "content-type": file.type, "x-file-name": encodeURIComponent(file.name || "shared") } }));
    await cache.put(`/share-target/${id}/meta?at=${at}`, new Response(JSON.stringify({ text, files: files.length, received: shared.length, left: usable.length - files.length, rejected: shared.length - usable.length, big: shared.some(item => item.size > SHARE_MAX_BYTES) }), { headers: { "content-type": "application/json" } }));
    return Response.redirect(`/feed.html?share=${id}`, 303);
  } catch { return Response.redirect("/feed.html?share=failed", 303); }
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method === "POST" && url.origin === self.location.origin && url.pathname === "/share-target") { event.respondWith(receiveShare(request)); return; }
  // Task 38: photos from the media CDN are immutable (a new upload = a new key), so the app keeps them by path: the signed
  // query changes every few hours but the picture never does. Images only (videos stream with Range requests and rely on
  // the browser's HTTP cache); capped and aged out so the phone never fills up.
  if (request.method === "GET" && url.origin === MEDIA_CDN_ORIGIN && request.destination === "image") { event.respondWith(cdnImage(request, url)); return; }
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/auth/")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone();
      if (response.ok) caches.open(CACHE).then(cache => cache.put(url.pathname, copy));
      return response;
    }).catch(() => caches.match(url.pathname).then(hit => hit || caches.match("/index.html"))));
    return;
  }
  const isCodeOrStyle = /\.(?:css|js)$/.test(url.pathname);
  if (isCodeOrStyle) {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(() => caches.match(request).then(hit => hit || caches.match(url.pathname))));
    return;
  }
  event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(response => {
    if (response.ok) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
    return response;
  })));
});

// Keeps the offline copy fresh between updates. Owner 2026-11-23 ("Update is hanging"): this used to re-download every
// shell file (7 MB, no-store) each time the app came back to the front, because the once-an-hour guard lived in memory and
// the browser restarts the worker after half a minute idle. While it ran, an update had to wait for it. Now:
// - at most once an hour, remembered in the cache itself;
// - "no-cache" asks the server whether each file changed, so an unchanged file costs a 304, not the file;
// - never while a newer version is installing or waiting, and it stops as soon as one turns up or the page asks
//   (STOP_SHELL_REFRESH, sent when the member updates).
const SHELL_REFRESHED = "/__danzstak-shell-refreshed";
let shellRefresh = null;

function stopShellRefresh() { shellRefresh?.abort(); shellRefresh = null; }
self.registration?.addEventListener?.("updatefound", stopShellRefresh);
async function refreshAppShell() {
  if (shellRefresh || self.registration?.installing || self.registration?.waiting) return;
  const controller = shellRefresh = new AbortController();
  try {
    const cache = await caches.open(CACHE);
    const last = Number(await (await cache.match(SHELL_REFRESHED))?.text() || 0);
    if (Date.now() - last < 60 * 60 * 1000 || controller.signal.aborted) return;
    await cache.put(SHELL_REFRESHED, new Response(String(Date.now())));
    await Promise.allSettled(SHELL.map(async path => {
      const response = await fetch(path, { cache: "no-cache", signal: controller.signal });
      if (response.ok && !controller.signal.aborted) await cache.put(path, response.clone());
    }));
  } finally { if (shellRefresh === controller) shellRefresh = null; }
}

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "STOP_SHELL_REFRESH") stopShellRefresh(); // the member is updating: don't hold the update up
  if (event.data?.type === "REFRESH_SHELL" && event.data?.allow !== false) event.waitUntil(refreshAppShell());
  if (event.data?.type === "CLEAR_MEDIA_CACHE") event.waitUntil(Promise.all([caches.delete(MEDIA_CACHE), caches.delete(SHARE_CACHE)])); // log out / account switch
  if (event.data?.type === "DANZSTAK_CALL_HANDLED") callHandled(event); // 5a00: answered or declined in an open window
});

// Owner 2026-11-25 ("baby proof", Italian testers): Android draws a notification's buttons itself, so a website can't
// colour them. A green dot marks Accept and a red dot marks Decline, in every language.
function callButton(mark, words) {
  const text = String(words).replace(/^[\u{1F7E2}\u{1F534}]\s*/u, "");
  return `${mark} ${text}`.slice(0, 40);
}
// Owner 2026-12-09 ("When a user has a missed call it should say missed call from ?"): a call that rang out or was hung up
// before it was answered leaves "Missed voice call from Mary" in place of the ring, in the member's language (the server
// writes the words). Opening it goes to that chat. Answered or declined calls leave nothing.
function missedCallNotice(payload, callId) {
  if (payload.reason !== "cancelled" || !payload.title || !payload.body) return undefined;
  let url = "/messages.html";
  try {
    const candidate = new URL(String(payload.url || url), self.location.origin);
    if (candidate.origin === self.location.origin && candidate.pathname === "/messages.html") url = candidate.pathname + candidate.search;
  } catch { /* the chat list */ }
  return self.registration.showNotification(String(payload.title).slice(0, 80), {
    body: String(payload.body).slice(0, 240),
    icon: "/assets/favicon-192.png",
    badge: "/assets/notification-badge.png",
    tag: `missed-${callId}`,
    vibrate: [120],
    data: { url, type: "notification", callId: "", memberId: "" }
  });
}
self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data?.json() || {}; }
  catch { payload = {}; }
  if (payload.type === "call-resolved") {
    const callId = String(payload.callId || "");
    if (!/^[a-f0-9-]{36}$/.test(callId)) return;
    const reason = ["answered", "declined", "cancelled"].includes(payload.reason) ? payload.reason : "";
    event.waitUntil(Promise.all([
      markCallHandled(callId),
      self.registration.getNotifications({ tag: `call-${callId}` })
        .then(notifications => notifications.forEach(notification => notification.close())),
      self.clients.matchAll({ type: "window", includeUncontrolled: true })
        .then(clients => clients.forEach(client => client.postMessage(reason ? { type: "DANZSTAK_CALL_RESOLVED", callId, reason } : { type: "DANZSTAK_CALL_RESOLVED", callId })))
    ]).then(() => missedCallNotice(payload, callId)));
    return;
  }
  const title = String(payload.title || "DanzStak").slice(0, 80);
  const body = String(payload.body || "").slice(0, 240);
  let url = "/feed.html";
  try {
    const candidate = new URL(String(payload.url || url), self.location.origin);
    if (candidate.origin === self.location.origin && /^\/(?:feed|messages|profile)\.html$/.test(candidate.pathname)) url = candidate.pathname + candidate.search + candidate.hash;
  } catch { /* Keep the safe feed destination. */ }
  const call = payload.type === "call", test = call && payload.test === true; // SYNC ⋮ → Test ringer rings once
  const friendRequest = payload.type === "friend_request" && /^[a-f0-9-]{36}$/.test(String(payload.memberId || ""));
  const options = {
    body,
    icon: "/assets/favicon-192.png",
    badge: "/assets/notification-badge.png",
    tag: String(payload.tag || "danzstak-alert").slice(0, 80),
    renotify: true,
    silent: payload.silent === true, // 16-H quiet hours: delivered without sound or vibration
    vibrate: payload.silent === true ? [] : call ? [400, 180, 400, 180, 400] : [120],
    requireInteraction: call,
    // 16-F: the lock-screen ring has Accept and Decline. Decline refuses the call without opening the app.
    // 5a3: a friend request has Accept and Delete right on the notification (answered without opening the app).
    actions: call ? [{ action: "answer", title: callButton("🟢", payload.answerTitle || "Accept") }, { action: "decline", title: callButton("🔴", payload.declineTitle || payload.dismissTitle || "Decline") }]
      : friendRequest ? [{ action: "friend-accept", title: String(payload.acceptTitle || "Accept").slice(0, 40) }, { action: "friend-delete", title: String(payload.deleteTitle || "Delete").slice(0, 40) }] : [],
    data: { url, type: call ? "call" : payload.type === "booking" ? "booking" : friendRequest ? "friend_request" : "notification", callId: call && !test && String(payload.tag || "").startsWith("call-") ? String(payload.tag).slice(5) : "", memberId: friendRequest ? String(payload.memberId) : "" }
  };
  event.waitUntil((async () => {
    // Answered, declined or ended on this phone before its push got here: it doesn't come back.
    if (options.data.callId && await callWasHandled(options.data.callId)) return;
    return call && !test && payload.silent !== true ? ringCallNotification(title, options) : self.registration.showNotification(title, options);
  })());
});

// Owner 2026-11-24: "notification for incoming calls stay on top even after answering". The app can see the call (its own
// inbox check) before the push service delivers the call push, so a call answered in the app could still put its
// notification up afterwards, and stay there (it waits for a tap). The calls answered, declined or ended on this phone are
// remembered for 10 minutes, in a cache the pages can write too (a page the worker doesn't control can't message it).
const HANDLED_CALLS = "danzstak-handled-calls", HANDLED_CALL_MS = 10 * 60 * 1000;
const handledCallKey = callId => `/handled-call/${callId}`;
async function markCallHandled(callId) {
  if (!/^[a-f0-9-]{36}$/.test(String(callId || ""))) return;
  try {
    const cache = await caches.open(HANDLED_CALLS);
    await cache.put(handledCallKey(callId), new Response(String(Date.now())));
    for (const request of await cache.keys()) {
      const at = Number(await (await cache.match(request))?.text());
      if (!(Date.now() - at < HANDLED_CALL_MS)) await cache.delete(request);
    }
  } catch { /* storage is optional: the close below still happens */ }
}
async function callWasHandled(callId) {
  try {
    const hit = await (await caches.open(HANDLED_CALLS)).match(handledCallKey(callId));
    return Boolean(hit) && Date.now() - Number(await hit.text()) < HANDLED_CALL_MS;
  } catch { return false; }
}

// Owner 2026-11-19 (screenshot): the call notification arrived but "still not ringing". A web push plays the phone's
// notification sound once, not a ringtone. So while the call is still waiting (the notification is still there: not
// answered, declined or ended, which close it), show it again every few seconds with renotify, so the phone sounds and
// vibrates again, for about as long as an in-app ring (25 s).
// Owner 2026-11-25 (screenshot: "Incoming DanzStak call · Sam is calling by video" still on the lock screen 18 minutes
// later): "The calling notification needs to go away after answering the phone". A call notification asks to stay until
// it is tapped (requireInteraction), and the "answered/ended" push that closes it can be lost (a phone asleep, a push
// service that drops it). A call can't still be ringing after CALL_RING_LIFETIME_MS (the caller's ring gives up before
// that), so then it goes, whatever happened.
const CALL_RING_REPEATS = 6, CALL_RING_EVERY_MS = 4000, CALL_RING_LIFETIME_MS = 60000;
// A platform that refuses the dots in the button words must still show the call (plain words).
async function showCall(title, options) {
  try { await self.registration.showNotification(title, options); }
  catch (error) {
    console.warn("Call notification refused, showing plain buttons:", error?.name || error);
    const actions = (options.actions || []).map(item => ({ ...item, title: String(item.title).replace(/^[\u{1F7E2}\u{1F534}]\s*/u, "") }));
    await self.registration.showNotification(title, { ...options, actions });
  }
}
async function ringCallNotification(title, options) {
  const started = Date.now();
  await showCall(title, options);
  for (let i = 0; i < CALL_RING_REPEATS; i++) {
    await new Promise(resolve => setTimeout(resolve, CALL_RING_EVERY_MS));
    const open = await self.registration.getNotifications({ tag: options.tag });
    if (!open.length) return; // answered, declined, dismissed or the call ended (call-resolved push)
    if (await callWasHandled(options.data.callId)) { open.forEach(notification => notification.close()); return; }
    await showCall(title, { ...options, renotify: true });
  }
  await new Promise(resolve => setTimeout(resolve, Math.max(0, CALL_RING_LIFETIME_MS - (Date.now() - started))));
  (await self.registration.getNotifications({ tag: options.tag })).forEach(notification => notification.close?.());
}

// A call answered or declined in an open DanzStak window: close its notification, which also ends the re-ring above.
// (Called from the single "message" listener above.)
function callHandled(event) {
  const callId = String(event.data.callId || "");
  if (!/^[a-f0-9-]{36}$/.test(callId)) return;
  event.waitUntil?.(Promise.all([markCallHandled(callId), self.registration.getNotifications({ tag: `call-${callId}` }).then(list => list.forEach(notification => notification.close()))]));
}

// 16-F: Decline from the lock screen. The server refuses the offer (cookie session, no camera or microphone) and tells the
// caller; open SYNC windows stop ringing. If the network is down the caller's ring simply times out.
async function declineCallFromNotification(callId) {
  if (!/^[a-f0-9-]{36}$/.test(callId)) return;
  const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  clients.forEach(client => client.postMessage({ type: "DANZSTAK_CALL_RESOLVED", callId }));
  try {
    await fetch("https://api.danzstak.com/calls/decline", { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ callId }) });
  } catch { /* offline: the caller's ring times out */ }
}

// 5a3: Accept or Delete a friend request from the lock screen (cookie session, same as call Decline). If it fails, the
// tap opens the notifications list so the member can answer there.
async function answerFriendRequestFromNotification(memberId, accept, url) {
  try {
    const response = await fetch("https://api.danzstak.com/friends/respond", { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ memberId, accept }) });
    if (response.ok || response.status === 404) return;
  } catch { /* offline: fall through and open the list */ }
  await self.clients.openWindow(url || "/feed.html#notifications");
}

self.addEventListener("notificationclick", event => {
  event.notification.close();
  if ((event.action === "friend-accept" || event.action === "friend-delete") && event.notification.data?.type === "friend_request") {
    event.waitUntil(answerFriendRequestFromNotification(String(event.notification.data.memberId || ""), event.action === "friend-accept", event.notification.data.url));
    return;
  }
  // A tapped call (Accept, Decline or the call itself) doesn't ring again from here; the app takes over.
  if (event.notification.data?.type === "call" && event.notification.data?.callId) event.waitUntil(markCallHandled(event.notification.data.callId));
  if (event.action === "dismiss") return;
  if (event.action === "decline") { if (event.notification.data?.type === "call") event.waitUntil(declineCallFromNotification(String(event.notification.data.callId || ""))); return; }
  const destinationUrl = new URL(event.notification.data?.url || "/feed.html", self.location.origin);
  if (event.action === "answer" && event.notification.data?.type === "call") destinationUrl.searchParams.set("answer", "1");
  if (event.action === "answer" && event.notification.data?.type === "call" && event.notification.data?.callId) destinationUrl.searchParams.set("callId", event.notification.data.callId);
  // Task 34: SYNC lives under /sync/ (its own installable app). A SYNC notification opens /sync/, so Android opens the
  // installed SYNC app when there is one; an open SYNC window is reused first.
  if (destinationUrl.origin === self.location.origin && destinationUrl.pathname === "/messages.html") destinationUrl.pathname = "/sync/";
  const destination = destinationUrl.href;
  const syncDestination = destinationUrl.pathname.startsWith("/sync/");
  // Owner 2026-11-19: on a phone, tapping a notification "should open the danzstak app … go to sync or open the stand
  // alone sync app", but it left him on the home screen. A phone can't always bring an app window that sits in the
  // background forward from here, so the tap navigated a window nobody could see. Opening the address always launches
  // the installed app (SYNC's own app for /sync/ when it is installed), so on a phone only a window already on screen is
  // reused; computers still bring their open window forward. A step that hangs never swallows the tap either.
  const phone = /Android|iPhone|iPad|iPod/i.test(self.navigator?.userAgent || "");
  const inTime = (promise, ms = 1500) => Promise.race([promise, new Promise(resolve => setTimeout(() => resolve(null), ms))]);
  // Owner 2026-11-26 (a SYNC notification "does not open the app"): a tap gives the worker ONE go at bringing a window
  // forward or opening one; Chrome counts focus() and openWindow() against the same allowance. Focusing a window first
  // and then finding it can't take the address (a page the worker doesn't control, a window that closed) spent that go,
  // so the openWindow() after it was refused and the tap did nothing. A window is now asked to take the address first
  // (that needs no allowance) and only focused once it has; trying windows stops after 2.5 s so the app still opens.
  const giveUpAt = Date.now() + 2500;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async found => {
    // Owner 2026-12-09: a message notification "should open the app"; it did once every app was closed, not while
    // DanzStak sat in the background. Android can report a backgrounded (frozen) window as still "visible", so the tap
    // spent its time navigating a window nobody could see. On a phone only the window really in front (focused) is
    // reused; any other tap opens the address, which brings the installed app forward.
    const ours = found.filter(client => new URL(client.url).origin === self.location.origin && client.frameType !== "nested" && (!phone || client.focused));
    const clients = syncDestination ? ours.sort((a, b) => Number(new URL(b.url).pathname.startsWith("/sync/")) - Number(new URL(a.url).pathname.startsWith("/sync/"))) : ours;
    for (const client of clients) {
      if (Date.now() >= giveUpAt) break;
      try {
        const navigated = await inTime(client.navigate(destination), Math.max(0, Math.min(1500, giveUpAt - Date.now())));
        if (navigated) return inTime(navigated.focus(), 1500).catch(() => navigated);
      } catch { /* A closed window, or one the worker doesn't control, must not swallow the tap. */ }
    }
    const opened = await self.clients.openWindow(destination);
    if (opened) return opened.focus().catch(() => opened);
    return opened;
  }));
});
