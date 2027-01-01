"use strict";

const CACHE = "danzstak-shell-v1600";
const SHELL = [
  "/assets/offline.js", "/assets/identity-media.js", "/assets/time-label.js", "/assets/page-missing.js", "/assets/scramble-by-seller.js", "/assets/user-content-links.js", "/assets/user-content-links.css", "/assets/invite-sharing.js", "/assets/invite-sharing.css", "/assets/pivot-card.js", "/assets/referral.js", "/assets/referral.css",
  "/assets/fonts/archivo.woff2", "/assets/fonts/jetbrains-mono.woff2", "/assets/fonts/anton.woff2", "/assets/fonts/special-elite.woff2", "/assets/fonts/work-sans.woff2", "/assets/fonts/pirata-one.woff2", "/assets/fonts/oswald.woff2", "/assets/fonts/source-serif-4.woff2", "/assets/fonts/syne.woff2", "/assets/fonts/dm-sans.woff2",
  "/assets/icon-buttons.js", "/assets/icon-buttons.css", "/assets/mobile-design-system.css", "/assets/profile-app-header.css", "/assets/danzstak-original-feed.css", "/assets/responsive-media.js", "/assets/responsive-media.css",
  "/assets/media-tags.js",
  "/assets/post-sharing.js", "/assets/post-views.js",
  "/assets/profile-sharing.js", "/assets/profile-qr.js", "/assets/profile-qr.css", "/assets/vendor/qrcode-generator-1.4.4.js",
  "/assets/facebook-import.js", "/assets/facebook-import.css", "/assets/facebook-import-worker.js", "/assets/facebook-import-core.js", "/assets/pivot.js", "/assets/pivot.css", "/assets/vendor/fflate-0.8.3.js",
  "/assets/people-search.js", "/assets/top-search.js", "/assets/top-search.css", "/assets/sigmund.js", "/assets/sigmund.css", "/assets/sigmund-driver.js", "/assets/sigmund-builds.js", "/assets/sigmund-fix.js", "/assets/profile-check.js", "/assets/profile-check.css", "/assets/sigmund-drive.js", "/assets/sigmund-driver.css", "/assets/sigmund-face.jpg", "/assets/buttons.css", "/assets/i18n-people-pick.js", "/assets/i18n-people.it.js", "/assets/i18n-people.fr.js", "/assets/i18n-people.es.js", "/assets/app-bar.js", "/assets/app-tabs.js", "/assets/app-bar.css", "/assets/app-tabs.css", "/assets/site-chrome.js", "/assets/site-chrome.css",
  "/assets/mobile-keyboard.js",
  "/assets/languages.js", "/assets/brand-language-aliases.js", "/assets/i18n-music-pick.js", "/assets/i18n-music.it.js", "/assets/i18n-music.fr.js", "/assets/i18n-music.es.js", "/assets/i18n-home.js", "/assets/i18n-pick.js", "/assets/i18n-core.js", "/assets/i18n-words.es.js", "/assets/i18n-words.fr.js", "/assets/i18n-words.de.js", "/assets/i18n-words.pt.js", "/assets/i18n-words.it.js", "/assets/i18n-words.ko.js", "/assets/i18n-words.ja.js", "/assets/i18n-words.zh-Hans.js", "/assets/i18n-words.zh-Hant.js", "/assets/i18n-words.fil.js", "/assets/i18n-words.hi.js", "/assets/i18n-words.vi.js", "/assets/i18n-words.th.js", "/assets/i18n-words.id.js", "/", "/index.html", "/feed.html", "/messages.html", "/profile.html", "/privacy.html", "/terms.html", "/support.html", "/help.html", "/help-it.html", "/help-fr.html", "/help-es.html", "/uk.html", "/assets/uk.js", "/assets/uk.css", "/eu.html", "/assets/eu.js", "/advertise.html", "/signal-bot.html", "/assets/signal-bot.js", "/assets/advertise.js", "/assets/advertise.css", "/assets/ad-prices.js", "/assets/ad-box.js", "/assets/ad-box.css", "/assets/ops-ads.js", "/assets/ops-sigmund.js", "/assets/ops-sigmund-art.js", "/assets/ops-sigmund-outreach.js", "/assets/ops-sigmund-eval.js", "/assets/ops-press.js", "/assets/ops-campaigns.js", "/assets/ops-publicity.js", "/assets/ops-sigmund-profile.js", "/assets/ops-sigmund-page.js", "/assets/ops-sigmund-acts.js", "/assets/ops-security-days.js", "/sigmund-server.html", "/assets/sigmund-server.js", "/assets/sigmund-server-chat.js", "/assets/sigmund-server-desk.css", "/assets/sigmund-server-words.js", "/assets/sigmund-server-setup.js", "/assets/sigmund-server.css", "/assets/ops-safety.js", "/assets/ops-lockdown.js", "/post.html", "/assets/public-post.js", "/assets/public-post.css", "/news.html", "/assets/news-view.js", "/assets/news-view.css", "/assets/join-bar.js", "/assets/join-bar.css", "/assets/made-with.js", "/assets/made-with.css", "/assets/fan-join.js", "/assets/fan-join.css", "/assets/christmas.js", "/assets/christmas.css", "/ops.html", "/dashboard.html", "/assets/dashboard.js", "/assets/dashboard.css", "/assets/canonical.js", "/assets/rampify-conversions.js", "/assets/bug-report.js", "/assets/bug-report.css", "/assets/shop-orders.js", "/assets/shop-orders.css", "/assets/ops.js", "/assets/ops.css", "/assets/ops-menu.js", "/assets/account-paused.js", "/assets/account-paused.css", "/assets/help.js", "/assets/help-euro.js", "/assets/help.css", "/assets/help-content.en.js", "/assets/help-content.it.js", "/assets/help-content.fr.js", "/assets/help-content.es.js", "/assets/guide-player.js", "/assets/guide-player.css", "/assets/guides/book-a-show/steps.js", "/booking.html", "/booking-selections.html", "/booking-opt-out.html", "/booking-reply.html", "/answer.html", "/record-stores.html", "/epk.html", "/store.html", "/bazaar.html", "/moving-day.html", "/product.html", "/event.html",
  "/manifest.webmanifest", "/assets/danzstak-d-icon.png", "/assets/danzstak-score-pattern.svg", "/assets/favicon-32.png", "/assets/favicon-192.png", "/assets/favicon-512.png", "/assets/apple-touch-icon.png", "/assets/danzstak-logo.png", "/assets/danzstak-share-apps-v3.png",
  "/assets/media-visibility.js", "/assets/text-emojis.js", "/assets/story-book.svg", "/assets/device-settings.js", "/assets/home.js", "/redeem.html", "/orders.html", "/setlists.html", "/numbers.html", "/royalties.html", "/social.html", "/social-pages.html", "/assets/social-pages-forward.js", "/flyer.html", "/assets/flyer.css", "/assets/flyer-kit.js", "/assets/flyer.js", "/show-pack.html", "/trademark.html", "/assets/show-pack.css", "/assets/trademark.css", "/assets/show-docs.js", "/assets/show-pack.js", "/assets/trademark.js", "/post-gig.html", "/assets/post-gig.css", "/assets/post-gig.js", "/facebook-page.html", "/assets/facebook-page.js", "/assets/photo-fix.js", "/assets/post-week.js", "/sigmund-works.html", "/assets/sigmund-works.js", "/assets/social-messages.js", "/assets/stage-sigmund.js", "/assets/stage-sigmund.css", "/assets/royalties.js", "/assets/royalties-core.js", "/assets/catalog-import.js", "/assets/royalties.css", "/assets/my-numbers.js", "/assets/my-streams.js", "/assets/my-watch.js", "/assets/stream-report.js", "/assets/my-numbers.css", "/assets/set-lists.js", "/assets/royalty-check.js", "/assets/set-lists.css", "/assets/set-list-core.js", "/assets/set-list-import.js", "/shows.html", "/assets/my-shows.js", "/assets/my-shows.css", "/assets/redeem.js", "/assets/redeem.css", "/claim.html", "/assets/claim.js", "/assets/claim.css", "/assets/credit-menu.js", "/newsletters.html", "/assets/newsletters.js", "/assets/newsletters.css", "/assets/danzstak-news.js", "/assets/danzstak-news.css", "/assets/app-feedback.js", "/assets/app-feedback.css", "/assets/pwa.js", "/assets/app-downloads.js", "/assets/logout.js", "/assets/session-cleanup.js", "/assets/session-activity.js", "/assets/session-guard.js", "/assets/profile.js", "/assets/profile-editor.js", "/assets/profile-dailies.js", "/assets/profile-nav.js",
  "/assets/share-card-tools.js", "/assets/epk-share-card.js", "/assets/profile-share-card.js", "/assets/signed-out.js", "/assets/profile-collections.js", "/friends.html", "/assets/friends-screen.js", "/assets/friends-grid.css", "/assets/activity-history-core.js", "/assets/account-export-core.js", "/assets/account-export.js", "/assets/data-download-info.js",
  "/assets/profile-albums.js", "/assets/profile-albums.css",
  "/assets/call-alerts.js", "/assets/epk-verify.js", "/assets/epk-verify.css", "/assets/booking-workspace.css", "/assets/store.css", "/assets/store.js", "/shop-example.html", "/assets/shop-example.js", "/assets/shop-example.css", "/assets/friendly-error.js", "/assets/bazaar.css", "/assets/bazaar.js", "/assets/product.js", "/assets/event.css", "/assets/event.js", "/assets/event-art.css", "/assets/event-art.js",
  "/assets/link-preview-cards.css", "/assets/roll-reels.css", "/assets/tribes-polish.css", "/assets/tribes-home.css", "/assets/tribes-unison.css", "/assets/tribes-art.js", "/assets/tribe-create.js", "/assets/open-calls.js", "/assets/saved-gigs.js", "/assets/open-calls.css", "/assets/tribe-create.css", "/assets/share-receive.js", "/assets/profile-friend.js", "/assets/profile-follow.js", "/assets/post-share.css", "/assets/sfs-token.png", "/assets/follow.css", "/assets/link-preview-cards.js", "/assets/support.css", "/assets/support.js", "/assets/booking-agent.css", "/assets/booking-agent-driver.css", "/assets/booking-discovery.css", "/assets/budget-rooms.js", "/assets/tour-plan-stubs.css", "/assets/booking-agent.js", "/assets/booking-legs.js", "/assets/booking-identity.js", "/assets/booking-conversation.js", "/assets/booking-discovery.js", "/assets/booking-map.js", "/assets/booking-selections.css", "/assets/booking-selections.js", "/assets/booked-news.js", "/assets/booked-news.css", "/assets/booking-list-friendly.css", "/assets/booking-pipeline.js", "/assets/booking-freshness.js", "/assets/booking-billing.js", "/assets/booking-buy-credits.js", "/assets/booking-unlock-contacts.js", "/assets/booking-buy-credits.css", "/assets/booking-unlock-contacts.css", "/assets/booking-vibe.css", "/assets/purchase-terms.js", "/assets/fees.js", "/assets/media-fit.js", "/assets/photo-trim.js", "/assets/media-scale.js", "/assets/media-fit.css", "/assets/media-viewer.js", "/assets/media-viewer.css", "/assets/image-position.js", "/assets/image-position.css", "/assets/media-actions.js", "/assets/comment-edit.js", "/assets/comment-edit.css", "/assets/media-actions.css", "/assets/post-photos.js", "/assets/post-photos.css", "/assets/post-poster.js", "/assets/mix-polish.css", "/assets/mix-slots.css", "/assets/mix-slots.js", "/assets/founding-card.js", "/assets/founding-gift.svg", "/assets/profile-polish.css", "/assets/profile-shop.css", "/assets/signup-onboarding.js", "/assets/sigmund-first-job.js", "/assets/sigmund-store.js", "/assets/signup-onboarding.css", "/assets/purchase-terms.css", "/assets/booking-opt-out.css", "/assets/booking-opt-out.js", "/assets/booking-reply.css", "/assets/booking-reply.js", "/assets/booking-sync.js", "/assets/press-sync.js", "/assets/orders-sync.js", "/assets/press-sync.css", "/assets/orders-sync.css", "/assets/record-stores.css", "/assets/record-placement.css", "/assets/record-stores-pagination.css", "/assets/record-stores.js", "/assets/epk.css", "/assets/epk-looks.css", "/assets/epk-season-art.css", "/assets/epk-season-page.css", "/assets/epk-hometown.css", "/assets/hometown-looks.js", "/assets/epk-seasons.js", "/assets/tour-hometown.css", "/assets/stage-pipeline-look.css", "/assets/tour-hometown.js", "/assets/epk-production.css", "/assets/epk-reviews.css", "/assets/epk-media.css", "/assets/epk-production.js", "/assets/epk-reviews.js", "/assets/epk.js", "/assets/epk-press-photo.js", "/assets/epk-stinger.js", "/assets/epk-stinger.css", "/assets/epk-8x10.js", "/assets/epk-8x10.css", "/assets/epk-video-check.js", "/assets/ai-label.js", "/assets/epk-languages.js", "/assets/epk-languages.css", "/assets/epk-versions.js", "/assets/sigmund-extension.js", "/assets/epk-library.js", "/assets/epk-covers.js", "/assets/epk-covers.css", "/assets/epk-public-look.css", "/assets/epk-mixes.css", "/assets/epk-mixes.js", "/assets/payouts.js", "/assets/event-tickets.js", "/assets/moving-day.css", "/assets/moving-day-parse.js", "/assets/moving-day.js", "/assets/shop-public.css", "/assets/shop-public.js", "/assets/trusted-contacts.css", "/assets/trusted-contacts.js", "/assets/epk-hero-tone.js", "/assets/epk-library.css", "/assets/epk-release-player.js", "/assets/epk-booker.js", "/assets/epk-lean.js", "/assets/epk-chapters.js", "/assets/epk-stock-picture.js", "/assets/epk-lean.css", "/assets/epk-chapters.css", "/assets/epk-import.js", "/assets/epk-facebook-core.js", "/assets/zip-index.js", "/assets/epk-best-photo.js", "/assets/epk-facebook.js", "/assets/epk-from-page.js", "/assets/epk-press-saved.js", "/assets/epk-facebook.css", "/assets/epk-booker.css", "/assets/epk-ai.js", "/assets/epk-ai.css", "/assets/epk-top-actions.js", "/assets/epk-top-actions.css", "/assets/profile-ai.js", "/assets/shop-ai.js", "/assets/epk-skin.css", "/assets/epk-laminate.js", "/assets/profile-editor.css", "/assets/profile-interactions.css", "/assets/profile-interactions.js", "/assets/profile-onboarding.css", "/assets/profile-onboarding.js", "/assets/display-preferences.js", "/assets/feed-enhancements.js", "/assets/device-reminder.js", "/assets/ds-tokens.css", "/assets/ds.css", "/assets/icons.svg", "/assets/ds-icon.js", "/assets/ds-sheet.js", "/assets/account-delete.js", "/assets/account-delete.css", "/assets/notifications.js", "/assets/push-notifications.js", "/assets/call-devices.js", "/assets/call-setup.js", "/assets/call-setup.css", "/assets/phone-setup.js", "/assets/sync-tones.js", "/assets/sync-privacy.js", "/assets/sync-reply.js", "/assets/sync-make-it-yours.js", "/sync.html", "/sync.webmanifest", "/assets/sync-standalone.js", "/assets/sync-standalone.css", "/assets/sync-icon-192.png", "/assets/sync-icon-512.png", "/assets/shop-icon-96.png", "/assets/shop-icon-192.png", "/assets/sync-shortcut-96.png", "/assets/sync-shortcut-192.png", "/assets/sync-shortcut-512.png", "/assets/shop-shortcut-96.png", "/assets/shop-shortcut-192.png", "/assets/shop-shortcut-512.png", "/assets/sigmund-shortcut-96.png", "/assets/sigmund-shortcut-192.png", "/assets/sigmund-shortcut-512.png", "/assets/sync-apple-touch-icon.png", "/assets/sync-make-it-yours.css", "/assets/sync-reply.css", "/assets/sync-tones.css", "/assets/sync-settings.js", "/assets/call-ringer.js", "/assets/call-ringer.css", "/assets/call-note.js", "/assets/call-translate.js", "/assets/call-translate.css", "/assets/call-translate-worklet.js", "/assets/call-note.css", "/assets/sync-wallpaper.js", "/assets/sync-wallpaper.css", "/assets/sync-night.css", "/assets/phone-verification.js", "/assets/i18n-sync-pick.js", "/assets/i18n-sync.it.js", "/assets/i18n-sync.fr.js", "/assets/i18n-sync.es.js", "/assets/i18n-sync.de.js", "/assets/i18n-sync.pt.js", "/assets/phone-verification.css", "/assets/sync-network-number.js", "/assets/sync-network-number.css", "/assets/direct-messages.js", "/assets/make-plans.js", "/assets/make-plans.css", "/assets/incoming-calls.js", "/assets/incoming-calls.css", "/assets/call-screen.js", "/assets/sync-call-ui.js", "/assets/sync-call-ui.css", "/assets/call-screen.css", "/assets/sync-list-polish.js", "/assets/sync-list-polish.css", "/assets/call-invite.js", "/assets/call-invite.css", "/assets/answer.js", "/assets/answer.css", "/sync/", "/assets/sync-app.js", "/assets/sync-app.css", "/assets/profile-progress.js", "/assets/profile-progress.css", "/assets/ds-emoji.js", "/assets/ds-emoji.css", "/assets/emoji/admission-tickets.webp", "/assets/emoji/artist-palette.webp", "/assets/emoji/clapping-hands.webp", "/assets/emoji/control-knobs.webp", "/assets/emoji/crying-face.webp", "/assets/emoji/face-with-open-mouth.webp", "/assets/emoji/face-with-tears-of-joy.webp", "/assets/emoji/fire.webp", "/assets/emoji/folded-hands.webp", "/assets/emoji/grinning-face.webp", "/assets/emoji/guitar.webp", "/assets/emoji/headphone.webp", "/assets/emoji/hundred-points.webp", "/assets/emoji/microphone.webp", "/assets/emoji/musical-note.webp", "/assets/emoji/party-popper.webp", "/assets/emoji/pouting-face.webp", "/assets/emoji/red-heart.webp", "/assets/emoji/round-pushpin.webp", "/assets/emoji/sign-of-the-horns.webp", "/assets/emoji/smiling-face-with-heart-eyes.webp", "/assets/emoji/smiling-face.webp", "/assets/emoji/thumbs-down.webp", "/assets/emoji/thumbs-up.webp", "/assets/ds-looks.js", "/assets/ds-looks.css", "/assets/video-crop.js", "/assets/founding-gift-new-year.svg", "/assets/epk-bandcamp.js",
  "/assets/feed-enhancements.css", "/assets/when-near.js", "/assets/connect.css", "/assets/connect.js", "/assets/artist-hq.js", "/assets/gig-calendar.js", "/assets/tour-calendar.js", "/assets/tour-calendar.css", "/assets/artist-hq.css", "/assets/chat.js", "/assets/chat.css", "/assets/sync.css", "/assets/legal.css", "/assets/soft-ui.css", "/assets/accessibility.css", "/assets/events-page.css", "/assets/events-page.js", "/assets/i18n-events.js",
  "/assets/sync-shell.css", "/assets/sync-shell.js", "/assets/sync-extras.css", "/assets/sync-extras.js",
  "/assets/bazaar-examples.js",
  "/assets/profile-videos.css", "/assets/profile-videos.js",
  "/assets/notification-badge.png"
];

self.addEventListener("install", event => {
  // Cache.addAll() rejects the whole install when a URL is listed twice, which left new phones without a working
  // service worker (no offline shell, no push, so "Call alerts" never finished). De-duplicate before caching.
  // A fresh install is a fresh copy: the hourly refresh (refreshAppShell) starts counting from here.
  // Speed step 1 (owner 29 Dec 2026): browsers keep /assets/ code and style for a year, and this list names them without
  // ?v=, so each one is asked of the server ("no-cache": a 304 when unchanged) instead of taken from the browser's copy.
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...new Set(SHELL)].map(url => new Request(url, { cache: "no-cache" }))).then(() => cache.put(SHELL_REFRESHED, new Response(String(Date.now()))))));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key !== CACHE && key !== MEDIA_CACHE && key !== HANDLED_CALLS && key !== CALL_ANSWERS && key !== SHARE_CACHE).map(key => caches.delete(key))))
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
    icon: NOTICE_ICON,
    badge: NOTICE_BADGE,
    tag: `missed-${callId}`,
    vibrate: [120],
    data: { url, type: "notification", callId: "", memberId: "" }
  });
}
// Owner 2026-12-26 (missed calls): when the browser replaces this phone's ring link, make the new one straight away. The
// next DanzStak page sees a link it hasn't sent and saves it with the phone's SYNC device (push-notifications.js).
self.addEventListener("pushsubscriptionchange", event => {
  const key = event.oldSubscription?.options?.applicationServerKey;
  if (!key) return;
  event.waitUntil(self.registration.pushManager.getSubscription()
    .then(current => current || self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }))
    .catch(() => null));
});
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
    if (candidate.origin === self.location.origin && /^\/(?:feed|messages|profile|orders|store|event|epk|booking|setlists|signal|newsletters|dashboard|royalties|facebook-page|social-pages|post-gig|ops)\.html$/.test(candidate.pathname)) url = candidate.pathname + candidate.search + candidate.hash;
  } catch { /* Keep the safe feed destination. */ }
  const call = payload.type === "call", test = call && payload.test === true; // SYNC ⋮ → Test ringer rings once
  const friendRequest = payload.type === "friend_request" && /^[a-f0-9-]{36}$/.test(String(payload.memberId || ""));
  const options = {
    body,
    icon: NOTICE_ICON,
    badge: NOTICE_BADGE,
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

// Accept on the lock screen opens SYNC straight into the call, microphone and camera on. SYNC does that only for an
// address carrying a one-time token that this phone wrote in its own storage for this call (here, or the in-app Accept in
// incoming-calls.js), so a link made anywhere else just rings. SYNC uses the token up and drops it after 2 minutes.
const CALL_ANSWERS = "danzstak-call-answers";
async function callAnswerToken(callId) {
  if (!/^[a-f0-9-]{36}$/.test(callId) || typeof caches === "undefined" || !self.crypto?.getRandomValues) return "";
  try {
    const token = Array.from(self.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
    await (await caches.open(CALL_ANSWERS)).put(`/call-answer/${token}`, new Response(JSON.stringify({ callId, at: Date.now() })));
    return token;
  } catch { return ""; }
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
  const answering = event.action === "answer" && event.notification.data?.type === "call";
  if (answering) destinationUrl.searchParams.set("answer", "1");
  if (answering && event.notification.data?.callId) destinationUrl.searchParams.set("callId", event.notification.data.callId);
  // Task 34: SYNC lives under /sync/ (its own installable app). A SYNC notification opens /sync/, so Android opens the
  // installed SYNC app when there is one; an open SYNC window is reused first.
  if (destinationUrl.origin === self.location.origin && destinationUrl.pathname === "/messages.html") destinationUrl.pathname = "/sync/";
  let destination = destinationUrl.href;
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
  // SYNC answers by itself only with the one-time token written here, so the token is in storage before SYNC opens.
  const token = answering ? inTime(callAnswerToken(String(event.notification.data?.callId || "")), 1000) : Promise.resolve("");
  event.waitUntil(token.then(value => {
    if (value) { destinationUrl.searchParams.set("answerToken", value); destination = destinationUrl.href; }
    return self.clients.matchAll({ type: "window", includeUncontrolled: true });
  }).then(async found => {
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

// The browser shows a notification only once its icon and badge have loaded, so on a slow connection a call showed late or
// after it had ended (found 2026-12-23). The same pictures as
// assets/favicon-192.png and assets/notification-badge.png, inside the worker: nothing to wait for (test-notice-icons.cjs).
const NOTICE_ICON = "data:image/png;base64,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";
const NOTICE_BADGE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAQpSURBVHhe7Z0rUORAEIaRSCQSiUQikdQpJBKJRCJxSORJJOIE8uRJJBKJRFKncHDfv9u52tvL7vLoyWZ6+qvqyot09/S/m2ySybCRJEmSJEmSJEmSJEmSJEmSfIa3t7dN7GANtmcptA2F2MHWzuvr6z32y+yWVefYgaUZFxo5CgGWgSB32BWzR9i2pR4DGjR6AeZBjEcmF1j9YtCI6gSYBTGusX1rTn3QhqoF6ECEeyYn2KY1rQ5IOIQAHQjxhB1a88YPOYcSoEOHJiZb1szxQpIhBRBVfBvIM6wAHWv9NhB46UmJ7eEFEIigk/TwIpj6O7b4H9qmBFtgLSIQVJf2unDpFUHrlVwrUIs7JsP9VJUAFrhXBK3T9pagFj+ZDCNCJ4DoE0HLk42NMZgIswIIE+HvrWDmmxTAOLcylGNeAMG6ZyYTEZg2KwB1eGFS9oZenwCiEwFr+RugOtxaqcqwSAAhEbBvttgy5R78LBNAsP23zTYLNdD1QZkT8ioBkinU6cxK5ssYBCAH/eTrezDfmZ7/XvB339eVL3EfrGS+jESAa0vn3bDPvvbD9EtlKHYtvB+1CtDB7lvY+UBC+F8X1C5AB2528aP7OMWQfwvnRxQBBK428aXzSUl8L8wiCSBwJxGKtQnfpxbKh2gCCFzu4bPIOQG/vlfGEQUQ+FRPOXfwe28hfIgqAG63p959IdcnC+FDVAEEfov8KjL3PkQWANfqH1qChc/QP0xwAdQV0R3y9etrGlwA3UcqwZGF+DrBBdidRnDnxEJ8ncgC4HffQniTArwHXOuNmRL4PSEL/g04tRDe+N2WDi6Aul2WwK/7YnAB1LPDFXy+mHsfogqA2yLHf3J9tBA+RBQAl7olrZ4M7qheFsaHiALg78xcu4PvKwvjQzQB8HWIlXw+7NtJK5IAuDoqWXx866Tu20ErggC42JKPqbdyfDXPXmoWgF132PcSe5p6Kgtxji20HzUJwJ/qKZfucKqXXOneD/9APB3a/PuHjkQAva/bDUXTZ0N0uloKOZTppq4GWoxkOWUGkFolANt/2GyzUAPf3/6zLBOAbZN3iKdLbUINdIIv95rSIgFUfG1ntnUBfHvCzdMnQFd8wWLLL+n5dsLqY16A2eILVjUpAHV4wcqPtDUrwHzxBatbFWCYYWw6AfqKL9jUogB+D91XIQEWFV+QTGsCDFd8sSog21sSoPzQBB+FpFoRYHzFFyQWWgAOvw/YeMcVJcewAlD4SybDjAv0WUgwnACj/9TPQr5hBKDouq+jdwbG/amfhWSrF4DC602Z+oYtFiRdpQAUXbcS6h64W9CWagSg2I/YDaZ+QTH+jwANGa0AFHryjxuwYxb93tsaEzRsmwbOP6Mdym6Ir5PmxFg+ZNoNYVPf8TxJkiRJkiRJkiRJkiRJEi82Nv4AWOWrnDF+QUgAAAAASUVORK5CYII=";
