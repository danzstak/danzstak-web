"use strict";

(() => {

const devicePreferenceMemory = new Map();

try {
  document.documentElement.classList.remove("dark-mode");
  cacheDevicePreference("danzstak_dark_mode", "0");
  document.documentElement.classList.toggle("reduce-motion", readDevicePreference("danzstak_reduce_motion") === "1");
  document.documentElement.lang = readDevicePreference("danzstak_language") || navigator.language || "en";
} catch { /* Device preferences remain optional when storage is unavailable. */ }

const featurePanel = document.getElementById("featureView");
const featureHeading = document.getElementById("featureTitle");
const featureText = document.getElementById("featureDescription");
const localKey = "danzstak_dev_sections";
const postPreferencesKey = "danzstak-post-preferences";
const notificationControls = [...document.querySelectorAll('[data-feature="Notifications"]')];
const notificationAnnouncer = document.createElement("div");
notificationAnnouncer.className = "visually-hidden";
notificationAnnouncer.setAttribute("role", "status");
notificationAnnouncer.setAttribute("aria-live", "polite");
document.body.appendChild(notificationAnnouncer);
const appToast = document.createElement("div");
appToast.className = "app-toast";
appToast.hidden = true;
appToast.setAttribute("role", "status");
appToast.setAttribute("aria-live", "polite");
appToast.setAttribute("aria-atomic", "true");
document.body.appendChild(appToast);
let appToastTimer = 0;
let appToastHideTimer = 0;

function showAppFeedback(message, { urgent = false, timeout = 4200 } = {}) {
  clearTimeout(appToastTimer);
  clearTimeout(appToastHideTimer);
  const source = String(message || "DanzStak could not complete that action.");
  appToast.textContent = window.danzstakTranslate?.(source) || source;
  appToast.setAttribute("role", urgent ? "alert" : "status");
  appToast.setAttribute("aria-live", urgent ? "assertive" : "polite");
  appToast.hidden = false;
  appToast.classList.remove("app-toast-visible");
  requestAnimationFrame(() => appToast.classList.add("app-toast-visible"));
  appToastTimer = setTimeout(() => {
    appToast.classList.remove("app-toast-visible");
    appToastHideTimer = setTimeout(() => { appToast.hidden = true; }, 180);
  }, timeout);
}
let lastNotificationCount = null;
const notificationSourceCounts = { social: null, engagement: null };
let notificationCountLoading = false;
const feedTranslate = value => globalThis.danzstakTranslate?.(value) || value;
const feedFormat = (key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), feedTranslate(key));
function isLocalHost() {
  return location.hostname === "127.0.0.1" || location.hostname === "localhost";
}

function updateNotificationCount(count) {
  const safeCount = Math.max(0, Number(count) || 0);
  for (const control of notificationControls) {
    if (!control.dataset.baseLabel) control.dataset.baseLabel = control.dataset.feature || control.textContent.trim();
    const translatedLabel = feedTranslate(control.dataset.baseLabel);
    const badge = control.querySelector(".nav-count");
    if (badge) { badge.hidden = safeCount === 0; badge.textContent = safeCount > 99 ? "99+" : String(safeCount); }
    else control.textContent = safeCount ? `${translatedLabel} (${safeCount})` : translatedLabel;
    control.setAttribute("aria-label", safeCount ? feedFormat(safeCount === 1 ? "{label}, {count} new notification" : "{label}, {count} new notifications", { label: translatedLabel, count: safeCount }) : translatedLabel);
  }
  if (lastNotificationCount !== null && safeCount !== lastNotificationCount) notificationAnnouncer.textContent = safeCount ? feedFormat(safeCount === 1 ? "{count} new notification." : "{count} new notifications.", { count: safeCount }) : feedTranslate("No new notifications.");
  lastNotificationCount = safeCount;
}

if (typeof MutationObserver === "function") new MutationObserver(() => { if (lastNotificationCount !== null) updateNotificationCount(lastNotificationCount); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

// Reaction notifications, one sentence each with the name in bold (assets/notifications.js draws them).
const REACTION_NOTIFICATION_TEMPLATES = Object.freeze({
  Like: "{name} liked your post.",
  Dislike: "{name} disliked your post.",
  Love: "{name} loved your post.",
  Laugh: "{name} laughed at your post.",
  Wow: "{name} reacted Wow to your post.",
  Sad: "{name} reacted Sad to your post.",
  Fire: "{name} reacted Fire to your post."
});

async function readArrayResponse(response, key) {
  if (!response?.ok) return { available: false, items: [] };
  try {
    const data = await response.json();
    return { available: true, items: Array.isArray(data?.[key]) ? data[key] : [] };
  } catch {
    return { available: false, items: [] };
  }
}

async function refreshNotificationCount() {
  if (document.hidden || notificationCountLoading) return;
  if (readSections().Settings?.notifications === false) {
    notificationSourceCounts.social = 0;
    notificationSourceCounts.engagement = 0;
    notificationSourceCounts.device = 0;
    updateNotificationCount(0);
    return;
  }
  notificationCountLoading = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const responses = await Promise.allSettled([
      fetch("https://api.danzstak.com/notifications", { credentials: "include", cache: "no-store", signal: controller.signal }),
      fetch("https://api.danzstak.com/engagement-notifications", { credentials: "include", cache: "no-store", signal: controller.signal })
    ]);
    let succeeded = false;
    for (const [index, result] of responses.entries()) {
      if (result.status !== "fulfilled" || !result.value.ok) continue;
      const key = index === 0 ? "social" : "engagement";
      const notices = ((await result.value.json()).notifications || []);
      // 5a3: "X accepted your friend request" stays in the list for a week but never keeps the badge lit (the phone push is the alert).
      notificationSourceCounts[key] = key === "engagement" ? notices.filter(notice => notice.unread !== false).length : socialBadgeCount(notices);
      succeeded = true;
    }
    const reminder = window.danzstakDeviceReminder;
    notificationSourceCounts.device = reminder && await reminder.needed().catch(() => false) && reminder.unread() ? 1 : 0;
    succeeded ||= notificationSourceCounts.device > 0;
    if (succeeded) updateNotificationCount(Object.values(notificationSourceCounts).reduce((total, count) => total + (count || 0), 0));
  } catch { /* The next scheduled refresh will retry. */ }
  finally { clearTimeout(timeout); notificationCountLoading = false; }
}

// What lights the bell from the social list: everything still waiting on the member (a friend request, an unread chat, a
// plan invite), never "X accepted your friend request" (it stays in the list for a week; the phone push was the alert).
// Owner 2026-12-07: credits the owner gives (Admin → Give credits) show in the member's bell, with where to use them.
const GIFT_NOTICE_TEMPLATES = Object.freeze({
  translationMinutes: "Gift from {name}: {count} min of live translation",
  aiEpk: "Gift from {name}: AI EPK × {count}",
  aiRedesign: "Gift from {name}: AI redesign × {count}",
  aiProfile: "Gift from {name}: AI profile",
  aiShop: "Gift from {name}: AI shop × {count}",
  bookingEmails: "Gift from {name}: booking emails × {count}",
  signalSends: "Gift from {name}: press release sends × {count}",
  sigmundQuestions: "Gift from {name}: {count} questions for Sigmund",
  // The founding member gift (founding-gift.mjs): one notice for the AI EPK and the AI profile.
  founding: "Founding member gift: a free AI EPK and AI profile"
});
const GIFT_NOTICE_PAGES = Object.freeze({ sigmundQuestions: "feed.html#ask-sigmund", translationMinutes: "messages.html", aiEpk: "epk.html", aiRedesign: "epk.html", aiProfile: "profile.html", aiShop: "store.html", bookingEmails: "booking.html", signalSends: "signal.html#distribution", founding: "epk.html" });
// Owner 2026-12-22: each step of a purchase shows in the bell (order-notices.mjs), and SYNC's Orders chat has the same.
const ORDER_NOTICE_TEMPLATES = Object.freeze({
  shop_bought: "You bought {item}. We'll tell you when it ships.",
  shop_shipped: "{item} is on its way. Tap when it arrives.",
  shop_arrived: "{item} arrived. Your money is on its way.",
  ticket_bought: "Your tickets for {item} are ready.",
  ticket_sold: "Tickets sold for {item}: {count}",
  purchase: "Payment received: {item}"
});
const PURCHASE_NOTICE_NAMES = Object.freeze({ bookingEmails: "Booking emails", bookingContact: "Booking contact", dsNumber: "DS number", aiEpk: "AI EPK", aiRedesign: "AI redesign", aiProfile: "AI profile", aiShop: "AI shop", aiNews: "AI newsletter", phone: "Phone activation" });
const PURCHASE_NOTICE_PAGES = Object.freeze({ bookingEmails: "booking.html", bookingContact: "booking.html", dsNumber: "messages.html", aiEpk: "epk.html", aiRedesign: "epk.html", aiProfile: "profile.html", aiShop: "store.html?manage=1", aiNews: "newsletters.html", phone: "messages.html" });
function orderNoticeHref(notice) {
  const id = value => /^[a-f0-9-]{36}$/i.test(String(value || "")) ? encodeURIComponent(value) : "";
  if (notice.type === "purchase") return PURCHASE_NOTICE_PAGES[notice.product] || "feed.html";
  if (notice.type === "shop_arrived") return "store.html?manage=1#sales";
  if (notice.type === "ticket_bought") return id(notice.ticketEventId) && id(notice.orderId) ? `event.html?id=${id(notice.ticketEventId)}&order=${id(notice.orderId)}` : "feed.html?view=events";
  // The promoter's sale opens that gig's folder in SYNC.
  if (notice.type === "ticket_sold") return `messages.html?section=orders${id(notice.ticketEventId) ? `&gig=${id(notice.ticketEventId)}` : ""}`;
  return "orders.html";
}
function socialBadgeCount(notices) {
  return (Array.isArray(notices) ? notices : []).filter(notice => notice && notice.type !== "friend_accepted").length;
}
function readDevicePreference(key) {
  if (devicePreferenceMemory.has(key)) return devicePreferenceMemory.get(key);
  try { return localStorage.getItem(key); } catch { return null; }
}
function cacheDevicePreference(key, value) {
  devicePreferenceMemory.set(key, String(value));
  try { localStorage.setItem(key, value); } catch { /* Keep the current device choice in memory. */ }
}
let transientSections = null;
function readSections() {
  if (transientSections) return transientSections;
  try { return JSON.parse(localStorage.getItem(localKey) || "{}"); }
  catch { return {}; }
}

function writeSections(value) {
  try { localStorage.setItem(localKey, JSON.stringify(value)); transientSections = null; }
  catch { transientSections = value; }
}

function openTextActionDialog({ title, description, label, placeholder = "", submitLabel, maxLength = 500 }) {
  document.querySelector(".text-action-dialog")?.close();
  return new Promise(resolve => {
    const opener = document.activeElement;
    const dialog = document.createElement("dialog");
    dialog.className = "post-report-dialog text-action-dialog";
    const titleId = "textActionDialogTitle-" + crypto.randomUUID();
    dialog.setAttribute("aria-labelledby", titleId);
    const form = document.createElement("form");
    form.method = "dialog";
    const heading = document.createElement("h2");
    heading.id = titleId;
    heading.textContent = title;
    const copy = document.createElement("p");
    copy.textContent = description;
    const field = document.createElement("label");
    field.append(document.createTextNode(label));
    const textarea = document.createElement("textarea");
    textarea.rows = 5;
    textarea.maxLength = maxLength;
    textarea.required = true;
    textarea.placeholder = placeholder;
    field.appendChild(textarea);
    const status = document.createElement("p");
    status.className = "post-report-status";
    status.setAttribute("role", "status");
    const actions = document.createElement("div");
    actions.className = "post-report-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancel";
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "primary";
    submit.textContent = submitLabel;
    actions.append(cancel, submit);
    form.append(heading, copy, field, status, actions);
    dialog.appendChild(form);
    document.body.appendChild(dialog);
    let settled = false;
    const finish = value => { if (settled) return; settled = true; resolve(value); dialog.close(); };
    cancel.addEventListener("click", () => finish(null));
    form.addEventListener("submit", event => {
      event.preventDefault();
      const value = textarea.value.trim();
      if (!value) { status.textContent = "Enter a message before continuing."; textarea.focus(); return; }
      finish(value);
    });
    dialog.addEventListener("close", () => { if (!settled) { settled = true; resolve(null); } dialog.remove(); if (opener?.isConnected) opener.focus({ preventScroll: true }); }, { once: true });
    dialog.showModal();
    textarea.focus();
  });
}

function openChoiceDialog({ title, description, choices, selected }) {
  document.querySelector(".choice-action-dialog")?.close();
  return new Promise(resolve => {
    const opener = document.activeElement;
    const dialog = document.createElement("dialog");
    dialog.className = "post-report-dialog choice-action-dialog";
    const titleId = "choiceActionDialogTitle-" + crypto.randomUUID();
    dialog.setAttribute("aria-labelledby", titleId);
    const heading = document.createElement("h2");
    heading.id = titleId;
    heading.textContent = title;
    const copy = document.createElement("p");
    copy.textContent = description;
    const list = document.createElement("div");
    list.className = "choice-action-list";
    let settled = false;
    const finish = value => { if (settled) return; settled = true; resolve(value); dialog.close(); };
    for (const choice of choices) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice-action-button";
      button.textContent = choice.label + (choice.value === selected ? " ✓" : "");
      button.setAttribute("aria-pressed", String(choice.value === selected));
      button.addEventListener("click", () => finish(choice.value));
      list.appendChild(button);
    }
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", () => finish(null));
    dialog.append(heading, copy, list, cancel);
    document.body.appendChild(dialog);
    dialog.addEventListener("close", () => { if (!settled) { settled = true; resolve(null); } dialog.remove(); if (opener?.isConnected) opener.focus({ preventScroll: true }); }, { once: true });
    dialog.showModal();
    list.querySelector('[aria-pressed="true"]')?.focus();
  });
}

function openInfoDialog({ title, content }) {
  document.querySelector(".info-action-dialog")?.close();
  const opener = document.activeElement;
  const dialog = document.createElement("dialog");
  dialog.className = "post-report-dialog info-action-dialog";
  const titleId = "infoActionDialogTitle-" + crypto.randomUUID();
  dialog.setAttribute("aria-labelledby", titleId);
  const heading = document.createElement("h2");
  heading.id = titleId;
  heading.textContent = title;
  const copy = document.createElement("div");
  copy.className = "info-action-content";
  copy.textContent = content;
  const actions = document.createElement("div");
  actions.className = "post-report-actions";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "primary";
  close.textContent = "Close";
  close.addEventListener("click", () => dialog.close());
  actions.appendChild(close);
  dialog.append(heading, copy, actions);
  document.body.appendChild(dialog);
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }, { once: true });
  dialog.showModal();
  close.focus();
}

function dataSaverEnabled() {
  try { return readDevicePreference("danzstak_data_saver") === "1"; }
  catch { return false; }
}

function applyDataSaver(enabled) {
  try { cacheDevicePreference("danzstak_data_saver", enabled ? "1" : "0"); } catch {}
  document.documentElement.classList.toggle("data-saver", enabled);
  document.querySelectorAll("video").forEach(video => {
    video.preload = enabled ? "none" : "metadata";
    video.autoplay = false;
    if (enabled) video.pause();
  });
  if (typeof renderPlayableReels === "function" && typeof reelsList !== "undefined") renderPlayableReels({ force: true });
}

function field(label, type, placeholder) {
  const wrap = document.createElement("label");
  wrap.style.display = "grid";
  wrap.style.gap = "7px";
  wrap.style.margin = "14px 0";
  wrap.textContent = label;
  const input = document.createElement("input");
  input.type = type;
  input.placeholder = placeholder;
  input.style.padding = "12px";
  input.style.border = "1px solid #ccd0d5";
  input.style.borderRadius = "8px";
  wrap.appendChild(input);
  return { wrap, input };
}

function openPostInFeed(post) {
  const feedSearch = document.querySelector(".search");
  if (feedSearch?.value) { feedSearch.value = ""; filterFeedPosts(); }
  featurePanel.hidden = true;
  document.getElementById("newsFeedView").hidden = false;
  history.pushState(null, "", "#" + (post.id || "feed"));
  if (typeof restoreWorkspaceRoute === "function") restoreWorkspaceRoute();
  post.tabIndex = -1;
  post.focus({ preventScroll: true });
  post.scrollIntoView({ behavior: "smooth", block: "center" });
}

function renderPublishedEvents(publishedEvents) {
  publishedEvents.replaceChildren();
  const eventPosts = [...document.querySelectorAll("#feed .post")].filter(post => /^(?:Event:|\u{1F4C5}\s*Event:)/u.test(post.querySelector(".post-content")?.textContent || ""));
  if (!eventPosts.length) {
    const empty = document.createElement("p"); empty.className = "muted"; empty.textContent = "No published events yet."; publishedEvents.appendChild(empty);
  }
  for (const post of eventPosts) {
    const card = document.createElement("article"); card.className = "published-event-card";
    const content = document.createElement("p"); content.textContent = post.querySelector(".post-content").textContent;
    const meta = document.createElement("small"); meta.textContent = post.querySelector("time")?.textContent || "Published on DanzStak";
    const view = document.createElement("button"); view.type = "button"; view.className = "secondary"; view.textContent = "View in Your Mix";
    view.addEventListener("click", () => openPostInFeed(post));
    post.tabIndex = -1;
    card.append(content, meta, view); publishedEvents.appendChild(card);
  }
}

function renderSavedPosts(list) {
  list.replaceChildren();
  const preferences = readPostPreferences();
  const posts = [...document.querySelectorAll("#feed .post[data-post-id]")].filter(post => preferences[String(post.dataset.postId)]?.saved === true);
  if (!posts.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No saved posts yet. Choose Save on any post, photo or video to keep it here.";
    list.appendChild(empty);
  }
  for (const post of posts) {
    const card = document.createElement("article"); card.className = "published-event-card";
    const content = document.createElement("p"); content.textContent = post.querySelector(".post-content")?.textContent || "Saved media";
    const author = document.createElement("small"); author.textContent = post.querySelector(".post-header a")?.textContent || "DanzStak post";
    const view = document.createElement("button"); view.type = "button"; view.className = "secondary"; view.textContent = "View post";
    view.addEventListener("click", () => openPostInFeed(post));
    card.append(content, author);
    const media = post.querySelector(".post-media");
    if (media) {
      const preview = media.cloneNode(false);
      preview.removeAttribute("id");
      preview.className = "saved-post-media";
      if (preview.tagName === "VIDEO") { preview.controls = true; preview.autoplay = false; preview.muted = true; preview.preload = "metadata"; }
      card.appendChild(preview);
    }
    card.appendChild(view); list.appendChild(card);
  }
}

async function friendActionFetch(path, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch("https://api.danzstak.com" + path, { ...options, signal: controller.signal }); }
  catch (error) {
    if (error.name === "AbortError") throw new Error(feedTranslate("The friend service took too long to respond. Try again."));
    throw new Error(feedTranslate("DanzStak cannot connect to friends right now. Check your connection and try again."));
  } finally { clearTimeout(timeout); }
}

async function removeAcceptedFriend(memberId, button) {
  if (!/^[a-f0-9-]{36}$/.test(String(memberId || "")) || button?.dataset.pending === "true") return false;
  const decision = await openChoiceDialog({
    title: feedTranslate("Friend options"),
    description: feedTranslate("Remove this friend, or block them from finding and contacting you."),
    choices: [
      { label: feedTranslate("Remove friend"), value: "remove" },
      { label: feedTranslate("Block member"), value: "block" }
    ],
    selected: ""
  });
  if (!['remove', 'block'].includes(decision)) return false;
  const blocking = decision === "block";
  const originalLabel = button.getAttribute("aria-label") || feedTranslate("Remove friend");
  button.dataset.pending = "true";
  button.disabled = true;
  button.setAttribute("aria-label", feedTranslate(blocking ? "Blocking…" : "Removing…"));
  button.title = feedTranslate(blocking ? "Blocking…" : "Removing…");
  try {
    const response = await friendActionFetch(blocking ? "/friends/block" : "/friends/remove", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || (blocking ? result.blocked !== true : result.removed !== true)) throw new Error(result.error || feedTranslate(blocking ? "Member could not be blocked." : "Friend could not be removed."));
    globalThis.danzstakShowFeedback?.(feedTranslate(blocking ? "Member blocked." : "Friend removed."));
    renderWorkspace("Friends");
    globalThis.refreshPeopleLists?.();
    return true;
  } catch (error) {
    globalThis.danzstakShowFeedback?.(error.message || feedTranslate("Friend could not be removed."), { urgent: true });
    return false;
  } finally {
    if (button.isConnected) {
      delete button.dataset.pending;
      button.disabled = false;
      button.setAttribute("aria-label", originalLabel);
      button.title = originalLabel;
    }
  }
}

async function renderBlockedMembers(container) {
  if (!container?.isConnected) return;
  const loading = document.createElement("p");
  loading.className = "muted blocked-members-status";
  loading.setAttribute("role", "status");
  loading.textContent = feedTranslate("Loading blocked members…");
  container.replaceChildren(loading);
  try {
    const response = await friendActionFetch("/friends/blocked", { credentials: "include", cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || feedTranslate("Blocked members could not be loaded."));
    const members = Array.isArray(result.members) ? result.members : [];
    container.replaceChildren();
    if (!members.length) {
      const empty = document.createElement("p");
      empty.className = "muted blocked-members-status";
      empty.textContent = feedTranslate("No blocked members.");
      container.appendChild(empty);
      return;
    }
    for (const member of members) {
      const memberId = String(member.memberId || "");
      if (!/^[a-f0-9-]{36}$/.test(memberId)) continue;
      const row = document.createElement("div");
      row.className = "blocked-member-row";
      const avatar = document.createElement(member.picture ? "img" : "span");
      avatar.className = "blocked-member-avatar";
      if (member.picture) { avatar.src = member.picture; avatar.alt = ""; avatar.loading = "lazy"; avatar.referrerPolicy = "no-referrer"; }
      else { avatar.textContent = String(member.name || "D").trim().slice(0, 1).toUpperCase() || "D"; avatar.setAttribute("aria-hidden", "true"); }
      const name = document.createElement("strong");
      name.textContent = String(member.name || feedTranslate("DanzStak member"));
      const unblock = document.createElement("button");
      unblock.type = "button";
      unblock.className = "secondary blocked-member-unblock";
      unblock.textContent = feedTranslate("Unblock");
      unblock.setAttribute("aria-label", feedFormat("Unblock {name}", { name: name.textContent }));
      unblock.addEventListener("click", async () => {
        const decision = await openChoiceDialog({
          title: feedTranslate("Unblock member?"),
          description: feedTranslate("They may find and contact you again where your privacy settings allow."),
          choices: [{ label: feedTranslate("Unblock"), value: "unblock" }],
          selected: ""
        });
        if (decision !== "unblock") return;
        unblock.disabled = true;
        const original = unblock.textContent;
        unblock.textContent = feedTranslate("Unblocking…");
        try {
          const unblockResponse = await friendActionFetch("/friends/unblock", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memberId }) });
          const unblockResult = await unblockResponse.json().catch(() => ({}));
          if (!unblockResponse.ok || unblockResult.unblocked !== true) throw new Error(unblockResult.error || feedTranslate("Member could not be unblocked."));
          globalThis.danzstakShowFeedback?.(feedTranslate("Member unblocked."));
          globalThis.refreshPeopleLists?.();
          await renderBlockedMembers(container);
        } catch (error) {
          globalThis.danzstakShowFeedback?.(error.message || feedTranslate("Member could not be unblocked."), { urgent: true });
          if (unblock.isConnected) { unblock.disabled = false; unblock.textContent = original; }
        }
      });
      row.append(avatar, name, unblock);
      container.appendChild(row);
    }
  } catch (error) {
    const failed = document.createElement("div");
    failed.className = "blocked-members-recovery";
    const message = document.createElement("p");
    message.className = "muted";
    message.textContent = error.message || feedTranslate("Blocked members could not be loaded.");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "secondary";
    retry.textContent = feedTranslate("Retry");
    retry.addEventListener("click", () => renderBlockedMembers(container));
    failed.append(message, retry);
    container.replaceChildren(failed);
  }
}

function renderOnlineFriendList(list, users, presenceAvailable = true) {
  list.replaceChildren();
  if (!presenceAvailable) {
    const unavailable = document.createElement("p");
    unavailable.className = "muted";
    unavailable.setAttribute("role", "status");
    unavailable.textContent = feedTranslate("Status unavailable");
    list.appendChild(unavailable);
    return;
  }
  const online = users.filter(person => person.online === true);
  if (!online.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = feedTranslate("No other users are online right now. Your accepted friends remain listed below.");
    list.appendChild(empty);
    return;
  }
  for (const person of online) {
    const row = document.createElement("div");
    row.className = "feed-online-row friend-discovery-row";
    const displayName = person.name || feedTranslate("DanzStak member");
    // T2a (owner 2026-11-18): the photo opens their profile too (the name link stays the keyboard stop).
    const personId = String(person.memberId || ""), personHref = /^[a-f0-9-]{36}$/.test(personId) ? "profile.html?member=" + encodeURIComponent(personId) : "";
    const avatarWrap = document.createElement(personHref ? "a" : "span");
    avatarWrap.className = "feed-online-avatar-wrap";
    if (personHref) { avatarWrap.href = personHref; avatarWrap.tabIndex = -1; avatarWrap.setAttribute("aria-hidden", "true"); }
    const avatar = person.picture ? document.createElement("img") : document.createElement("span");
    avatar.className = "feed-online-avatar";
    if (person.picture) { avatar.src = person.picture; avatar.alt = ""; avatar.referrerPolicy = "no-referrer"; window.danzstakIdentityMedia?.install(avatar, person); }
    else { avatar.textContent = displayName.charAt(0).toUpperCase(); avatar.setAttribute("aria-hidden", "true"); }
    const dot = document.createElement("span");
    dot.className = "feed-online-dot";
    dot.setAttribute("role", "img");
    dot.setAttribute("aria-label", feedTranslate("Online"));
    avatarWrap.append(avatar, dot);
    const memberId = String(person.memberId || "");
    const name = /^[a-f0-9-]{36}$/.test(memberId) ? document.createElement("a") : document.createElement("strong");
    if (name.tagName === "A") name.href = "profile.html?member=" + encodeURIComponent(memberId);
    name.textContent = displayName;
    name.setAttribute("data-no-translate", "");
    const action = document.createElement("button");
    action.type = "button";
    const labelAction = template => {
      const label = feedFormat(template, { name: displayName });
      action.setAttribute("aria-label", label);
      if (action.dataset?.icon) action.title = label;
    };
    if (person.friendStatus === "friends" || person.sharedGroup) {
      action.textContent = feedTranslate(person.friendStatus === "friends" ? "Message" : "Tribe Message");
      action.dataset.icon = "chat";
      labelAction(person.friendStatus === "friends" ? "Message {name}" : "Message {name} from your Tribe");
      action.addEventListener("click", () => openMessageDrawer(person.email));
    } else if (person.friendStatus === "incoming") {
      action.textContent = feedTranslate("Accept");
      labelAction("Accept friend request from {name}");
      action.addEventListener("click", async () => {
        action.disabled = true; action.textContent = feedTranslate("Accepting…");
        labelAction("Accepting friend request from {name}");
        try {
          const response = await friendActionFetch("/friends/respond", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: person.email, accept: true }) });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error || feedTranslate("Friend request could not be accepted."));
          action.textContent = feedTranslate("Friends");
          labelAction("Friends with {name}");
          window.danzstakShowFeedback?.(feedFormat("You are now friends."));
          renderWorkspace("Friends");
        } catch (error) { action.disabled = false; action.textContent = feedTranslate("Accept"); labelAction("Accept friend request from {name}"); window.danzstakShowFeedback?.(error.message, { urgent: true }); }
      });
    } else if (person.friendStatus === "outgoing") {
      action.textContent = feedTranslate("Requested");
      labelAction("Friend request sent to {name}.");
      action.disabled = true;
    } else {
      action.textContent = feedTranslate("Add Friend");
      labelAction("Send friend request to {name}");
      action.addEventListener("click", async () => {
        action.disabled = true; action.textContent = feedTranslate("Sending…");
        labelAction("Sending friend request to {name}");
        try {
          const requestTarget = /^[a-f0-9-]{36}$/.test(memberId) ? { memberId } : { email: person.email };
          const response = await friendActionFetch("/friends/request", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(requestTarget) });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error || feedTranslate("Friend request could not be sent."));
          action.textContent = feedTranslate(data.alreadyFriends ? "Friends" : "Requested");
          labelAction(data.alreadyFriends ? "Friends with {name}" : "Friend request sent to {name}.");
          window.danzstakShowFeedback?.(data.alreadyFriends ? feedTranslate("You are now friends.") : feedFormat("Friend request sent to {name}.", { name: displayName }));
        } catch (error) { action.disabled = false; action.textContent = feedTranslate("Add Friend"); labelAction("Send friend request to {name}"); window.danzstakShowFeedback?.(error.message, { urgent: true }); }
      });
    }
    row.append(avatarWrap, name, action);
    list.appendChild(row);
  }
}

async function groupFetch(path, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch("https://api.danzstak.com" + path, { ...options, signal: controller.signal }); }
  catch (error) {
    if (error.name === "AbortError") throw new Error("The Tribe service took too long to respond. Try again.");
    throw new Error("DanzStak cannot connect to Tribes right now. Check your connection and try again.");
  } finally { clearTimeout(timeout); }
}

async function migrateLocalGroups(localGroups, remoteGroups) {
  const groups = [...remoteGroups], pending = [], joinedIds = [];
  const key = group => `${String(group.name || "").toLowerCase()}|${group.category}`;
  const known = new Set(groups.filter(group => group.isOwner === true).map(key));
  for (const local of localGroups.filter(group => !group.cloud)) {
    if (known.has(key(local))) continue;
    try {
      const response = await groupFetch("/groups", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: local.name, category: local.category, description: local.description, communityStandards: true })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.group?.id) { pending.push(local); continue; }
      groups.push({ ...result.group, custom: true, cloud: true });
      joinedIds.push(result.group.id);
      known.add(key(local));
    } catch { pending.push(local); }
  }
  return { groups, pending, joinedIds };
}

async function respondToNotificationRequest(row, email, accept) {
  const buttons = [...row.querySelectorAll(".notification-actions button")];
  if (buttons.some(button => button.disabled)) return false;
  buttons.forEach(button => { button.disabled = true; });
  row.querySelector(".notification-request-status")?.remove();
  try {
    const response = await friendActionFetch("/friends/respond", {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, accept })
    });
    if (!response.ok) throw new Error(feedTranslate("Friend request could not be updated."));
  } catch (error) {
    buttons.forEach(button => { button.disabled = false; });
    const status = document.createElement("p");
    status.className = "notification-request-status ds-row__error";
    status.setAttribute("role", "alert");
    status.textContent = feedTranslate("Friend request could not be updated.");
    (row.querySelector(".ds-row__body") || row).appendChild(status);
    return false;
  }
  const notificationList = row.closest(".notification-list") || row.parentElement;
  const section = row.closest(".ds-section");
  row.remove();
  if (section && !section.querySelector(".notification-row")) section.remove();
  notificationSourceCounts.social = Math.max(0, Number(notificationSourceCounts.social || 1) - 1);
  updateNotificationCount(Object.values(notificationSourceCounts).reduce((total, count) => total + (count || 0), 0));
  if (notificationList && !notificationList.querySelector(".notification-row")) {
    const empty = document.createElement("p");
    empty.className = "muted ds-empty";
    empty.textContent = feedTranslate("No new notifications.");
    notificationList.appendChild(empty);
  }
  globalThis.danzstakShowFeedback?.(feedTranslate(accept ? "You are now friends." : "Friend request declined."));
  await refreshNotificationCount().catch(() => {});
  if (typeof loadOnlineUsers === "function") Promise.resolve(loadOnlineUsers()).catch(() => {});
  if (typeof loadFriends === "function") Promise.resolve(loadFriends()).catch(() => {});
  return true;
}

let workspaceRenderVersion = 0;

async function openAccountActivity(opener) {
  document.querySelector(".account-activity-dialog")?.remove();
  const dialog = document.createElement("dialog");
  dialog.className = "account-activity-dialog";
  dialog.setAttribute("aria-labelledby", "accountActivityTitle");
  const header = document.createElement("header");
  const title = document.createElement("h2");
  title.id = "accountActivityTitle";
  title.textContent = "Your DanzStak activity";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "activity-close";
  close.setAttribute("aria-label", "Close activity history");
  close.textContent = "Close";
  const summary = document.createElement("p");
  summary.className = "activity-summary";
  summary.textContent = "Loading your recent activity…";
  summary.setAttribute("role", "status");
  const list = document.createElement("div");
  list.className = "activity-list";
  header.append(title, close);
  dialog.append(header, summary, list);
  document.body.appendChild(dialog);
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => { dialog.remove(); opener?.focus(); }, { once: true });
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  dialog.showModal();
  close.focus();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch("https://api.danzstak.com/secure-posts", { credentials: "include", cache: "no-store", signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Activity could not be loaded.");
    const posts = Array.isArray(data.posts) ? data.posts.slice(0, 20) : [];
    const engagementByPost = {};
    let next = 0;
    const worker = async () => {
      while (next < posts.length) {
        const post = posts[next++];
        try {
          const engagementResponse = await fetch("https://api.danzstak.com/engagement?postId=" + encodeURIComponent(post.postId), { credentials: "include", cache: "no-store", signal: controller.signal });
          if (engagementResponse.ok) engagementByPost[post.postId] = await engagementResponse.json();
        } catch (error) { if (error.name === "AbortError") throw error; }
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, posts.length) }, worker));
    const activity = window.danzstakActivityCore?.buildActivity(posts, engagementByPost, 100) || [];
    list.replaceChildren();
    const postCount = activity.filter(item => item.type === "post").length;
    const commentCount = activity.filter(item => item.type === "comment").length;
    summary.textContent = `${postCount} recent post${postCount === 1 ? "" : "s"} and ${commentCount} recent comment${commentCount === 1 ? "" : "s"}.`;
    if (!activity.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "No recent posts or comments are available yet.";
      list.appendChild(empty);
      return;
    }
    for (const item of activity) {
      const link = document.createElement("a");
      link.className = "activity-item";
      link.href = "feed.html?view=feed#post-" + encodeURIComponent(item.postId);
      const kind = document.createElement("strong");
      kind.textContent = item.type === "post" ? "You published a post" : "You commented on a post";
      const text = document.createElement("span");
      text.textContent = item.text.length > 180 ? item.text.slice(0, 177) + "…" : item.text;
      const meta = document.createElement("small");
      const created = new Date(item.createdAt);
      meta.textContent = created.toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) + (item.audience ? " · " + item.audience : "");
      link.append(kind, text, meta);
      list.appendChild(link);
    }
  } catch (error) {
    summary.textContent = error.name === "AbortError"
      ? "Activity took too long to load. Close this panel and try again."
      : error.name === "TypeError"
        ? "DanzStak cannot load activity right now. Check your connection and try again."
        : error.message;
  } finally { clearTimeout(timeout); }
}

function renderWorkspace(name) {
  const renderVersion = ++workspaceRenderVersion;
  const isCurrentWorkspace = () => renderVersion === workspaceRenderVersion && !featurePanel.hidden;
  let workspace = featurePanel.querySelector(".feature-workspace");
  if (!workspace) {
    workspace = document.createElement("div");
    workspace.className = "feature-workspace";
    featurePanel.appendChild(workspace);
  }
  workspace.replaceChildren();
  featurePanel.classList.toggle("friends-feature-view", name === "Friends");
  // Screens moved onto the UI kit (spec 39) wear its tokens on the whole screen, title included.
  const onKit = name === "Notifications";
  featurePanel.classList.toggle("ds", onKit);
  featurePanel.classList.toggle("ds-screen", onKit);
  featurePanel.classList.toggle("panel", !onKit); // the old card frame (.panel padding, border, radius) stays off a kit screen
  featurePanel.querySelector(".friends-heading-invite")?.remove();
  workspace.classList.remove("settings-workspace", "events-workspace", "groups-workspace", "artist-hq-workspace");
  const saved = readSections();

  if (name === "Saved") {
    featureText.textContent = "" /* fix-it 18: no explanatory sub-line under the title */;
    const list = document.createElement("div"); list.className = "published-events saved-posts";
    workspace.appendChild(list);
    renderSavedPosts(list);
    return;
  }

  if (name === "HQ") {
    const renderer = window.danzstakArtistHq?.render;
    if (typeof renderer !== "function") {
      featureText.textContent = "Artist HQ could not load. Your saved work was not changed.";
      const link = document.createElement("a");
      link.href = "epk.html";
      link.textContent = "Open EPK Builder";
      workspace.appendChild(link);
      return;
    }
    renderer(workspace, featureText, isCurrentWorkspace).catch(() => {
      if (!isCurrentWorkspace()) return;
      featureText.textContent = "Artist HQ could not load. Your saved work was not changed.";
      workspace.replaceChildren();
      const link = document.createElement("a");
      link.href = "epk.html";
      link.textContent = "Open EPK Builder";
      workspace.appendChild(link);
    });
    return;
  }

  if (name === "Groups") {
    workspace.classList.add("groups-workspace");
    const requestedTribeId = new URLSearchParams(location.search).get("tribe") || "";
    if (/^[a-f0-9-]{36}$/i.test(requestedTribeId)) window.danzstakPendingTribeId = requestedTribeId;
    featureText.textContent = "" /* fix-it 18: no explanatory sub-line under the title */;
    const groupCategoryName = category => ({Artists:"Visual Artist", Creators:"Bands", "Venues & Promoters":"Venues", "Local Scenes":"Scenes", "Industry Networking":"Industry"})[category] || category;
    const legacyCategoryOrder = ["Artists", "DJs & Producers", "Fans", "Venues & Promoters", "Events", "Local Scenes", "Creators", "Industry Networking", "Politics", "Religion"];
    const categories = ["Artists", "Creators", "DJs & Producers", "Fans", "Venues & Promoters", "Local Scenes", "Industry Networking", "Events", "Politics", "Religion"];
    const toolbar = document.createElement("div");
    toolbar.className = "groups-toolbar";
    const tabs = document.createElement("div");
    tabs.className = "groups-tabs";
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Tribe views");
    let groupView = "discover", groupViewPicked = false;
    // Audit A8 (2026-11-19): an Elder (or the Tribe's creator) is a member. The server's membership list doesn't always
    // include Tribes you run, so mark them joined after every sync — an Elder never sees "Join" on their own Tribe —
    // and open on Your Tribes once we know you have any, unless you already picked a tab.
    function markRunTribesJoined() {
      saved.GroupsJoined = saved.GroupsJoined || {};
      for (const group of customGroups || []) if (group.isElder || group.isOwner) saved.GroupsJoined[group.id] = true;
      if (!groupViewPicked && groupView !== "joined" && Object.values(saved.GroupsJoined).some(Boolean)) {
        groupView = "joined";
        Object.entries(viewButtons).forEach(([key, item]) => item.setAttribute("aria-selected", String(key === "joined")));
      }
    }
    const viewButtons = {};
    if (Object.values(saved.GroupsJoined || {}).some(Boolean)) groupView = "joined"; // owner 2026-11-18: opens on your Tribes, like Facebook Groups
    for (const [value, label] of [["joined", "Your Tribes"], ["discover", "Discover"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "groups-tab";
      button.textContent = label;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(value === groupView));
      button.addEventListener("click", () => {
        groupView = value;
        groupViewPicked = true;
        Object.entries(viewButtons).forEach(([key, item]) => item.setAttribute("aria-selected", String(key === value)));
        renderGroups();
      });
      viewButtons[value] = button;
      tabs.appendChild(button);
    }
    const discoverControls = document.createElement("div");
    discoverControls.className = "groups-discovery-controls";
    const groupSearch = document.createElement("input");
    groupSearch.type = "search";
    groupSearch.placeholder = "Search Tribes";
    groupSearch.setAttribute("aria-label", "Search Tribes");
    const categoryFilter = document.createElement("select");
    categoryFilter.setAttribute("aria-label", "Filter Tribes by category");
    const allCategories = document.createElement("option");
    allCategories.value = "";
    allCategories.textContent = "All categories";
    categoryFilter.appendChild(allCategories);
    for (const category of categories) {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = groupCategoryName(category);
      categoryFilter.appendChild(option);
    }
    const createToggle = document.createElement("button");
    createToggle.type = "button";
    createToggle.className = "primary groups-create-toggle";
    createToggle.textContent = "+ Create Tribe";
    createToggle.setAttribute("aria-expanded", "false");
    discoverControls.append(groupSearch, categoryFilter, createToggle);
    // Owner 2026-11-18: Tribes opens like Facebook Groups. Pills, then a search icon and + on the right; the search box and
    // the category filter only appear after tapping search.
    const searchToggle = document.createElement("button");
    searchToggle.type = "button"; searchToggle.className = "ds-icon-button tribes-search-toggle";
    searchToggle.setAttribute("aria-label", "Search Tribes"); searchToggle.setAttribute("aria-expanded", "false");
    searchToggle.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    toolbar.classList.add("tribes-head");
    searchToggle.addEventListener("click", () => { const open = !toolbar.classList.contains("is-searching"); toolbar.classList.toggle("is-searching", open); searchToggle.setAttribute("aria-expanded", String(open)); if (open) groupSearch.focus(); else if (groupSearch.value || categoryFilter.value) { groupSearch.value = ""; categoryFilter.value = ""; renderGroups(); } });
    const headActions = document.createElement("div"); headActions.className = "tribes-head-actions";
    headActions.append(searchToggle, createToggle);
    tabs.append(headActions);
    toolbar.append(tabs, discoverControls);
    const createBox = document.createElement("div");
    createBox.className = "group-create-box";
    createBox.hidden = true;
    createToggle.addEventListener("click", () => {
      createBox.hidden = !createBox.hidden;
      createToggle.setAttribute("aria-expanded", String(!createBox.hidden));
      createToggle.textContent = createBox.hidden ? "+ Create Tribe" : "Close";
      if (!createBox.hidden) groupName.input.focus();
    });
    const groupName = field("Tribe name", "text", "Name your tribe");
    const categoryLabel = document.createElement("label");
    categoryLabel.textContent = "Category";
    const categorySelect = document.createElement("select");
    for (const category of categories) {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = groupCategoryName(category);
      categorySelect.appendChild(option);
    }
    categoryLabel.appendChild(categorySelect);
    const createButton = document.createElement("button");
    createButton.type = "button";
    createButton.className = "primary";
    createButton.textContent = "Checking Tribe service…";
    createButton.disabled = true;
    const standardsLabel = document.createElement("label");
    standardsLabel.className = "group-standards-agreement";
    const standardsCheckbox = document.createElement("input");
    standardsCheckbox.type = "checkbox";
    standardsLabel.append(standardsCheckbox, document.createTextNode("I agree to enforce DanzStak Community Standards: no hate speech, harassment, threats, or targeted abuse."));
    const standardsError = document.createElement("p");
    standardsError.className = "group-standards-error";
    standardsError.textContent = "You must agree to the Community Standards before creating a Tribe.";
    standardsError.hidden = true;
    standardsCheckbox.addEventListener("change", () => { standardsError.hidden = standardsCheckbox.checked; });
    createBox.append(groupName.wrap, categoryLabel, standardsLabel, standardsError, createButton);
    // Design 29a step 1 (owner 2026-11-18): a full-screen create screen with a live preview and category chips.
    const createUi = window.danzstakTribeCreate?.enhance({ box: createBox, nameInput: groupName.input, categorySelect, standardsLabel, createButton, categoryName: groupCategoryName }) || null;
    const closeCreate = () => { createBox.hidden = true; createToggle.setAttribute("aria-expanded", "false"); createToggle.focus?.(); };
    createBox.addEventListener("tribe-create-close", closeCreate);
    const grid = document.createElement("div");
    grid.className = "groups-grid";
    grid.setAttribute("aria-live", "polite");
    let customGroups = [...(saved.CustomGroups || [])];
    const membershipChanges = new Map();
    const detail = document.createElement("section");
    detail.className = "tribe-detail";
    detail.hidden = true;
    const groupIcon = category => ({ Artists:"🎨", Creators:"🎸", "DJs & Producers":"🎛️", Fans:"🤘", "Venues & Promoters":"🎟️", "Local Scenes":"📍", "Industry Networking":"🤝", Events:"📅", Politics:"💬", Religion:"🕊️" })[category] || "👥";

    async function saveGroupMembership(group, nextJoined) {
      const response = await groupFetch("/groups/membership", {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ groupId: group.id, joined: nextJoined })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Membership could not be saved");
      saved.GroupsJoined = saved.GroupsJoined || {};
      saved.GroupsJoined[group.id] = nextJoined;
      membershipChanges.set(group.id, nextJoined);
      group.joined = nextJoined;
      writeSections(saved);
    }

    // System Back from an open Tribe (its ?tribe= step) shows the Tribes list again.
    let tribePushedFor = "", openGroup = null;
    addEventListener("popstate", () => { if (!detail.hidden && !new URLSearchParams(location.search).get("tribe")) showTribeDirectory(); });
    function showTribeDirectory() {
      detail.hidden = true;
      tribePushedFor = ""; openGroup = null;
      toolbar.hidden = false;
      grid.hidden = false;
      featureText.textContent = "" /* fix-it 18: no explanatory sub-line under the title */;
      const directoryUrl = new URL(location.href);
      if (directoryUrl.searchParams.has("tribe")) {
        directoryUrl.searchParams.delete("tribe");
        history.replaceState({ workspace: "Groups" }, "", directoryUrl.pathname + directoryUrl.search + directoryUrl.hash);
      }
      renderGroups();
    }

    function renderTribePosts(group, target) {
      target.replaceChildren();
      const posts = (window.danzstakLoadedPosts || []).filter(post => post.groupId === group.id);
      if (!posts.length) {
        const empty = document.createElement("div"); empty.className = "tribe-feed-empty";
        const title = document.createElement("strong"); title.textContent = "Start the conversation";
        const copy = document.createElement("span"); copy.textContent = "The first post in this Tribe will appear here.";
        empty.append(title, copy); target.appendChild(empty); return;
      }
      for (const post of posts) {
        if (typeof window.createPostElement !== "function") continue;
        const article = window.createPostElement(post.content, post.authorName, post.createdAt, post.audience, post.mediaUrl, post.mediaType, post.postId, post.isOwner, post.userId, post.commentPolicy, post.editHistory, post.location, post.authorPicture, post.groupId, post.groupName);
        article.dataset.viewCount = String(post.viewCount || 0);
        article.dataset.shareCount = String(Math.max(0, Number(post.shareCount) || 0));
        window.danzstakRenderSharedPost?.(article, post);
        window.danzstakRenderMediaTags?.(article, post);
        target.appendChild(article);
        // Owner 12 Dec ("UNISON throughout"): a Tribe post works and looks like a Mix post: the same saved reactions,
        // comments, share, save and delete, with the kit's drawn icons (it kept a ♡ and a 💬 that only changed locally).
        addReactionButton(article); addShareButton(article); addSaveButton(article); addPostDeleteButton(article); describePostControls(article); fillOwnAuthor(article);
      }
    }

    async function renderCrew(group, panel) {
      panel.replaceChildren();
      const loading = document.createElement("p"); loading.className = "muted"; loading.textContent = "Loading The Crew…"; panel.appendChild(loading);
      try {
        const response = await groupFetch("/groups/" + encodeURIComponent(group.id) + "/members", { credentials: "include", cache: "no-store" });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !Array.isArray(data.members)) throw new Error(data.error || "The Crew could not be loaded");
        panel.replaceChildren();
        const heading = document.createElement("div"); heading.className = "tribe-crew-heading";
        const title = document.createElement("strong"); title.textContent = "The Crew";
        const count = document.createElement("span"); count.textContent = `${data.members.length} ${data.members.length === 1 ? "member" : "members"}`;
        heading.append(title, count); panel.appendChild(heading);
        for (const member of data.members) {
          const row = document.createElement("div"); row.className = "tribe-crew-member";
          const memberId = String(member.memberId || ""), validMemberId = /^[a-f0-9-]{36}$/.test(memberId), profileUrl = member.isMe ? "profile.html" : validMemberId ? "profile.html?member=" + encodeURIComponent(memberId) : "";
          const avatar = document.createElement(profileUrl ? "a" : "span"); avatar.className = "tribe-crew-avatar";
          if (profileUrl) { avatar.href = profileUrl; avatar.setAttribute("aria-label", "Open " + (member.name || "member") + " profile"); }
          if (member.picture) { const image = document.createElement("img"); image.src = member.picture; image.alt = ""; image.referrerPolicy = "no-referrer"; window.danzstakIdentityMedia?.install(image, member); avatar.appendChild(image); }
          else avatar.textContent = String(member.name || "D").charAt(0).toUpperCase();
          const identity = document.createElement("div");
          const name = document.createElement(profileUrl ? "a" : "strong"); name.textContent = member.name || "DanzStak member"; name.className = "tribe-crew-name"; if (profileUrl) name.href = profileUrl;
          const role = document.createElement("span"); role.textContent = member.role === "elder" ? "Elder" : "The Crew";
          identity.append(name, role); row.append(avatar, identity);
          if (data.canManageElders && !member.isMe) {
            const manage = document.createElement("button"); manage.type = "button"; manage.className = "secondary tribe-elder-toggle";
            manage.textContent = member.role === "elder" ? "Return to Crew" : "Invite as Elder";
            manage.addEventListener("click", async () => {
              manage.disabled = true;
              try {
                const update = await groupFetch("/groups/" + encodeURIComponent(group.id) + "/elders", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memberId: member.memberId, elder: member.role !== "elder" }) });
                const result = await update.json().catch(() => ({}));
                if (!update.ok) throw new Error(result.error || "Elder role could not be updated");
                await renderCrew(group, panel);
              } catch (error) { showAppFeedback(error.message, { urgent: true }); manage.disabled = false; }
            });
            row.appendChild(manage);
          }
          panel.appendChild(row);
        }
      } catch (error) { loading.textContent = error.message; }
    }

    // Where the Tribe cover sits (F12): the server's position, else one kept on this phone until the Auth API deploy.
    function tribeCoverPosition(group) { return group.coverPosition || window.danzstakImagePosition?.recall(group.coverUrl) || null; }

    function openTribe(group, { updateHistory = true } = {}) {
      if (updateHistory && /^[a-f0-9-]{36}$/i.test(String(group.id || ""))) {
        const tribeUrl = new URL(location.href);
        if (tribeUrl.searchParams.get("tribe") !== group.id) {
          tribeUrl.searchParams.set("view", "groups");
          tribeUrl.searchParams.set("tribe", group.id);
          tribeUrl.hash = "groups";
          history.pushState({ workspace: "Groups", tribe: group.id }, "", tribeUrl.pathname + tribeUrl.search + tribeUrl.hash);
          tribePushedFor = group.id;
        }
      }
      toolbar.hidden = true; createBox.hidden = true; grid.hidden = true; detail.hidden = false; detail.replaceChildren(); openGroup = group;
      featureText.textContent = ""; // the name shows once, in the Tribe's own header (F13/F14)
      const hero = document.createElement("header"); hero.className = "tribe-hero";
      const cover = document.createElement("div"); cover.className = "tribe-hero-cover";
      // Directive F12: the Tribe cover sits where its Elders placed it; the same point fills the square Tribe picture.
      const fit = window.danzstakImagePosition;
      if (group.coverUrl) { cover.style.backgroundImage = `url("${String(group.coverUrl).replace(/["\\\n\r]/g, "")}")`; cover.classList.add("has-photo"); fit?.apply(cover, tribeCoverPosition(group), group.coverUrl); }
      else if (window.danzstakTribeArt) { cover.classList.add("has-art"); cover.setAttribute("aria-hidden", "true"); cover.append(window.danzstakTribeArt.art(group.name, group.category)); }
      else { cover.textContent = groupIcon(group.category); cover.dataset.initial = tribeInitial(group.name); cover.setAttribute("aria-hidden", "true"); }
      if ((group.isElder || group.isOwner) && group.custom) {
        // Elders only (F13): change the cover, and move it to fit its box (F12).
        const tools = document.createElement("div"); tools.className = "tribe-cover-tools";
        const editCover = document.createElement("button"); editCover.type = "button"; editCover.className = "tribe-cover-edit"; editCover.textContent = group.coverUrl ? "Change cover" : "Add cover";
        const moveCover = document.createElement("button"); moveCover.type = "button"; moveCover.className = "tribe-cover-move"; moveCover.textContent = "Move to fit"; moveCover.hidden = !group.coverUrl || !fit;
        const coverInput = document.createElement("input"); coverInput.type = "file"; coverInput.accept = "image/jpeg,image/png,image/webp,image/gif"; coverInput.hidden = true; coverInput.dataset.trimScreenshots = "";
        const coverBox = () => { const box = cover.getBoundingClientRect(); return box.width && box.height ? box.width / box.height : 2.4; };
        const placeCover = (src, position) => fit ? fit.open({ src, aspect: coverBox(), position, title: "Move your cover", extras: [{ aspect: 1, label: "Tribe picture" }] }) : Promise.resolve(position || { x: 50, y: 50, zoom: 1 });
        // Until the Auth API stores positions (owner deploy), a position is kept on this phone and the Elder is told so.
        const keepHere = (url, position) => {
          fit?.remember(url, position);
          const p = fit?.normalize(position);
          if (p && (p.x !== 50 || p.y !== 50 || p.zoom !== 1)) showAppFeedback(window.danzstakTranslate?.("Saved on this phone. Everyone else sees it after DanzStak's next update.") || "Saved on this phone. Everyone else sees it after DanzStak's next update.");
        };
        editCover.addEventListener("click", () => coverInput.click());
        moveCover.addEventListener("click", async () => {
          const position = await placeCover(group.coverUrl, tribeCoverPosition(group));
          if (!position) return;
          moveCover.disabled = true;
          try {
            const response = await groupFetch("/groups/" + encodeURIComponent(group.id) + "/cover", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ position }) });
            const saved = await response.json().catch(() => ({}));
            if (response.ok && saved.coverPosition) group.coverPosition = saved.coverPosition;
            else if ((response.status === 400 || response.status === 403) && !/Elder/i.test(String(saved.error || ""))) keepHere(group.coverUrl, position);
            else throw new Error(saved.error || "That position couldn't be saved. Try again.");
            openTribe(group);
          } catch (error) { showAppFeedback(error.message, { urgent: true }); moveCover.disabled = false; }
        });
        coverInput.addEventListener("change", async () => {
          const file = coverInput.files?.[0]; coverInput.value = ""; if (!file || !file.type.startsWith("image/")) return;
          const position = await placeCover(file, null);
          if (!position) return;
          editCover.disabled = true; editCover.textContent = "Uploading…"; let uploadedMediaKey = "";
          try {
            const ticketResponse = await postActionFetch("/stories", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contentType: file.type, purpose: "post" }) }, 15000);
            const ticket = await ticketResponse.json().catch(() => ({})); if (!ticketResponse.ok || !ticket.uploadUrl) throw new Error(ticket.error || "Cover upload could not start");
            const uploadOptions = { method: "PUT", headers: { "Content-Type": file.type }, body: file };
            const uploadResponse = typeof window.fetchWithDeadline === "function" ? await window.fetchWithDeadline(ticket.uploadUrl, uploadOptions, typeof window.mediaUploadDeadline === "function" ? window.mediaUploadDeadline(file) : 120000) : await fetch(ticket.uploadUrl, uploadOptions);
            if (!uploadResponse.ok) throw new Error("Cover upload failed");
            uploadedMediaKey = ticket.mediaKey;
            const saveResponse = await groupFetch("/groups/" + encodeURIComponent(group.id) + "/cover", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mediaKey: ticket.mediaKey, position }) });
            const savedCover = await saveResponse.json().catch(() => ({})); if (!saveResponse.ok || !savedCover.coverUrl) throw new Error(savedCover.error || "Cover could not be saved");
            uploadedMediaKey = ""; group.coverUrl = savedCover.coverUrl; group.coverPosition = savedCover.coverPosition || null;
            if (!savedCover.coverPosition) keepHere(savedCover.coverUrl, position);
            openTribe(group);
          } catch (error) {
            if (uploadedMediaKey && typeof window.discardUploadedMedia === "function") await window.discardUploadedMedia(uploadedMediaKey).catch(() => {});
            showAppFeedback(error.message, { urgent: true }); editCover.disabled = false; editCover.textContent = group.coverUrl ? "Change cover" : "Add cover";
          }
        });
        tools.append(moveCover, editCover);
        cover.append(tools, coverInput);
      }
      const identity = document.createElement("div"); identity.className = "tribe-hero-identity";
      const title = document.createElement("h4"); title.textContent = group.name;
      const meta = document.createElement("p"); const count = Number(group.memberCount || 0); meta.textContent = `🔒 Tribe · ${count ? count + " in The Crew" : "The Crew"}`;
      const elder = document.createElement("span"); elder.className = "tribe-elder-badge"; elder.textContent = group.isElder || group.isOwner ? "Elder" : groupCategoryName(group.category);
      identity.append(title, meta, elder);
      // Directive F13: a small "Joined ▾" chip (Leave Tribe inside) instead of a full-width "✓ Joined" bar; "Join" is one
      // green pill. The Tribe's founder can't leave, so their chip is a plain label.
      const membership = document.createElement("div"); membership.className = "tribe-actions";
      const setMembership = async (joined, control) => {
        control.disabled = true;
        try { await saveGroupMembership(group, joined); openTribe(group, { updateHistory: false }); }
        catch (error) { showAppFeedback(error.message, { urgent: true }); control.disabled = false; }
      };
      if (saved.GroupsJoined?.[group.id] && group.isOwner) {
        const chip = document.createElement("span"); chip.className = "tribe-joined-chip"; chip.textContent = "Joined"; membership.append(chip);
      } else if (saved.GroupsJoined?.[group.id]) {
        const menu = document.createElement("details"); menu.className = "tribe-joined";
        const chip = document.createElement("summary"); chip.className = "tribe-joined-chip"; chip.textContent = "Joined"; chip.setAttribute("aria-label", "Membership options");
        const options = document.createElement("div"); options.className = "tribe-joined-menu";
        const leave = document.createElement("button"); leave.type = "button"; leave.className = "tribe-leave"; leave.textContent = "Leave Tribe";
        leave.addEventListener("click", async () => {
          menu.open = false;
          const sure = typeof window.danzstakConfirm === "function" ? await window.danzstakConfirm("You can join again any time.", { title: "Leave this Tribe?", confirmLabel: "Leave Tribe", danger: true }) : true;
          if (sure) await setMembership(false, leave);
        });
        options.append(leave); menu.append(chip, options); membership.append(menu);
      } else {
        const join = document.createElement("button"); join.type = "button"; join.className = "tribe-join"; join.textContent = "Join";
        join.addEventListener("click", () => void setMembership(true, join));
        membership.append(join);
      }
      hero.append(cover, identity, membership);
      const nav = document.createElement("div"); nav.className = "tribe-nav"; nav.setAttribute("role", "tablist"); nav.setAttribute("aria-label", group.name + " sections");
      const panels = document.createElement("div"); panels.className = "tribe-panels";
      const discussion = document.createElement("section"), about = document.createElement("section"), crew = document.createElement("section");
      discussion.className = "tribe-panel"; about.className = "tribe-panel"; crew.className = "tribe-panel"; about.hidden = crew.hidden = true;
      const switchPanel = value => {
        discussion.hidden = value !== "discussion"; about.hidden = value !== "about"; crew.hidden = value !== "crew";
        nav.querySelectorAll("button").forEach(button => button.setAttribute("aria-selected", String(button.dataset.panel === value)));
        if (value === "crew" && !crew.dataset.loaded) { crew.dataset.loaded = "true"; renderCrew(group, crew); }
      };
      for (const [value, label] of [["discussion", "Discussion"], ["crew", "The Crew"], ["about", "About"]]) {
        const button = document.createElement("button"); button.type = "button"; button.dataset.panel = value; button.textContent = label; button.setAttribute("role", "tab"); button.setAttribute("aria-selected", String(value === "discussion")); button.addEventListener("click", () => switchPanel(value)); nav.appendChild(button);
      }
      if (saved.GroupsJoined?.[group.id]) {
        const composer = document.createElement("div"); composer.className = "tribe-composer";
        const input = document.createElement("textarea"); input.maxLength = 5000; input.placeholder = "Write something to " + group.name + "…"; input.setAttribute("aria-label", "Write a post to " + group.name);
        const mediaTools = document.createElement("div"); mediaTools.className = "tribe-composer-media-tools";
        const mediaPreview = document.createElement("div"); mediaPreview.className = "tribe-composer-media-preview"; mediaPreview.hidden = true;
        let selectedMedia = null;
        const clearSelectedMedia = () => {
          if (selectedMedia?.url) URL.revokeObjectURL(selectedMedia.url);
          selectedMedia = null; mediaPreview.hidden = true; mediaPreview.replaceChildren();
          mediaTools.querySelectorAll('input[type="file"]').forEach(fileInput => { fileInput.value = ""; });
        };
        const addMediaPicker = (label, accept, kind) => {
          // Owner 12 Dec ("UNISON throughout"): as in Mix's composer, a drawn icon with its word, 44px, no grey box.
          const button = document.createElement("button"); button.type = "button"; button.className = "tribe-composer-shortcut";
          const word = document.createElement("span"); word.className = "tribe-composer-word"; word.textContent = label;
          if (window.danzstakPostIcon) button.append(window.danzstakPostIcon(kind === "image" ? "image" : "video"));
          button.append(word);
          const fileInput = document.createElement("input"); fileInput.type = "file"; fileInput.accept = accept; fileInput.hidden = true; if (kind === "image") fileInput.dataset.trimScreenshots = "";
          button.addEventListener("click", () => fileInput.click());
          fileInput.addEventListener("change", () => {
            const file = fileInput.files?.[0]; if (!file) return;
            if (!file.type.startsWith(kind + "/") || kind === "video" && file.size > 100 * 1024 * 1024) {
              fileInput.value = ""; showAppFeedback(kind === "video" ? "Video must be MP4, WebM, or MOV and smaller than 100 MB." : "Choose a supported photo.", { urgent: true }); return;
            }
            clearSelectedMedia();
            selectedMedia = { file, kind, url: URL.createObjectURL(file) };
            const media = document.createElement(kind === "image" ? "img" : "video"); media.src = selectedMedia.url; media.className = "tribe-composer-preview-media";
            if (kind === "video") { media.controls = true; media.playsInline = true; }
            const remove = document.createElement("button"); remove.type = "button"; remove.className = "tribe-composer-remove-media"; remove.textContent = "Remove"; remove.addEventListener("click", clearSelectedMedia);
            mediaPreview.replaceChildren(media, remove); mediaPreview.hidden = false;
          });
          mediaTools.append(button, fileInput);
        };
        addMediaPicker("Photo", "image/jpeg,image/png,image/webp,image/gif", "image");
        addMediaPicker("Video", "video/mp4,video/webm,video/quicktime", "video");
        const certify = document.createElement("label"); certify.className = "tribe-composer-certify"; const checkbox = document.createElement("input"); checkbox.type = "checkbox"; certify.append(checkbox, document.createTextNode(" This is my original content."));
        const publish = document.createElement("button"); publish.type = "button"; publish.className = "primary tribe-composer-post"; publish.textContent = "Post";
        const status = document.createElement("p"); status.className = "muted"; status.setAttribute("role", "status");
        publish.addEventListener("click", async () => {
          const content = input.value.trim(); if (!content && !selectedMedia) return input.focus(); if (!checkbox.checked) { status.textContent = "Confirm that this is your original content."; return checkbox.focus(); }
          publish.disabled = true; status.textContent = "Posting…";
          let uploadedMediaKey = "";
          try {
            let mediaKey = "", mediaType = "";
            if (selectedMedia) {
              const ticketResponse = await postActionFetch("/stories", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contentType: selectedMedia.file.type, purpose: "post" }) }, 15000);
              const ticket = await ticketResponse.json().catch(() => ({})); if (!ticketResponse.ok || !ticket.uploadUrl) throw new Error(ticket.error || "Media upload could not start");
              const uploadOptions = { method: "PUT", headers: { "Content-Type": selectedMedia.file.type }, body: selectedMedia.file };
              const uploadResponse = typeof window.fetchWithDeadline === "function"
                ? await window.fetchWithDeadline(ticket.uploadUrl, uploadOptions, typeof window.mediaUploadDeadline === "function" ? window.mediaUploadDeadline(selectedMedia.file) : 120000)
                : await fetch(ticket.uploadUrl, uploadOptions);
              if (!uploadResponse.ok) throw new Error("Media upload failed");
              mediaKey = ticket.mediaKey; mediaType = ticket.mediaType; uploadedMediaKey = mediaKey;
            }
            const response = await postActionFetch("/secure-posts", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: content || "Shared media", groupId: group.id, mediaKey, mediaType, reel: mediaType === "video", originalContentCertified: true }) });
            const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error(result.error || "Post could not be shared with this Tribe");
            uploadedMediaKey = ""; input.value = ""; checkbox.checked = false; clearSelectedMedia(); status.textContent = "Posted to " + group.name + ".";
            if (typeof window.loadPosts === "function") await window.loadPosts(); renderTribePosts(group, feed);
          } catch (error) {
            if (uploadedMediaKey && typeof window.discardUploadedMedia === "function") await window.discardUploadedMedia(uploadedMediaKey).catch(() => {});
            status.textContent = error.message;
          } finally { publish.disabled = false; }
        });
        composer.append(input, mediaTools, mediaPreview, certify, publish, status); discussion.appendChild(composer);
      } else {
        const prompt = document.createElement("div"); prompt.className = "tribe-join-prompt"; prompt.textContent = "Join this Tribe to post, comment, and meet The Crew."; discussion.appendChild(prompt);
      }
      const feed = document.createElement("div"); feed.className = "tribe-feed"; discussion.appendChild(feed); renderTribePosts(group, feed);
      const aboutCard = document.createElement("div"); aboutCard.className = "tribe-about-card"; const aboutTitle = document.createElement("h5"); aboutTitle.textContent = "About this Tribe"; const description = document.createElement("p"); description.textContent = group.description; const standard = document.createElement("p"); standard.textContent = "Community standards: no hate speech, harassment, threats, or targeted abuse."; aboutCard.append(aboutTitle, description, standard); about.appendChild(aboutCard);
      panels.append(discussion, crew, about); detail.append(hero, nav, panels); detail.scrollIntoView({ block: "start" });
      // The bar's ← goes back to the Tribes list: the same step as system Back when opening the Tribe added one.
      const tribeBack = () => { if (tribePushedFor === group.id && history.state?.tribe === group.id) history.back(); else showTribeDirectory(); };
      // app-bar.js may not have run yet (it loads after this file): leave the request for it to apply when the bar mounts.
      if (window.danzstakAppBar) window.danzstakAppBar.setBack("Back to Tribes", tribeBack, detail);
      else window.danzstakAppBarPending = { label: "Back to Tribes", onBack: tribeBack, screen: detail };
    }

    if (window.danzstakOpenTribeHandler) window.removeEventListener("danzstak:open-tribe", window.danzstakOpenTribeHandler);
    window.danzstakOpenTribeHandler = event => {
      const group = customGroups.find(item => item.id === event.detail?.groupId);
      if (group) { window.danzstakPendingTribeId = ""; openTribe(group, { updateHistory: false }); }
    };
    window.addEventListener("danzstak:open-tribe", window.danzstakOpenTribeHandler);

    // Tribe covers without a photo show the Tribe's initial in DanzStak type (owner 2026-11-16: not generic).
    function tribeInitial(name) { return String(name || "").replace(/^[^\p{L}\p{N}]+/u, "").charAt(0).toUpperCase() || "T"; }
    // Owner 2026-11-18 (Facebook Groups screenshot): a pin on each of your Tribes keeps it on top. The member's own choice,
    // stored on this device only; no ranking.
    const tribePins = new Set((() => { try { return JSON.parse(localStorage.getItem("danzstak_tribe_pins") || "[]"); } catch { return []; } })());
    const saveTribePins = () => { try { localStorage.setItem("danzstak_tribe_pins", JSON.stringify([...tribePins])); } catch { /* optional */ } };
    function renderGroups() {
      grid.replaceChildren();
      // Owner 2026-11-18: categories are not Tribes. Members create Tribes (name first, then a category); the category
      // is only a filter and a label, so no built-in "Bands" / "Fans" / ... Tribes are listed.
      const defaults = [];
      const query = groupSearch.value.trim().toLowerCase();
      const groups = [...customGroups, ...defaults]
        .filter(group => groupView !== "joined" || Boolean(saved.GroupsJoined?.[group.id]))
        .filter(group => !categoryFilter.value || group.category === categoryFilter.value)
        .filter(group => !query || `${group.name} ${group.description || ""} ${groupCategoryName(group.category)}`.toLowerCase().includes(query))
        .sort((a, b) => Number(tribePins.has(b.id)) - Number(tribePins.has(a.id)) || Number(Boolean(saved.GroupsJoined?.[b.id])) - Number(Boolean(saved.GroupsJoined?.[a.id])) || Number(Boolean(b.custom)) - Number(Boolean(a.custom)) || String(a.name).localeCompare(String(b.name)));
      if (!groups.length) {
        const empty = document.createElement("div");
        empty.className = "groups-empty";
        const heading = document.createElement("strong");
        const filtered = Boolean(groupSearch.value.trim() || categoryFilter.value);
        heading.textContent = groupView === "joined" ? "You have not joined a Tribe yet" : filtered ? "No Tribes match that search" : "No Tribes yet. Start one for your scene.";
        const copy = document.createElement("span");
        copy.textContent = groupView === "joined" ? "Choose Discover to find communities." : filtered ? "Try another name or category." : "";
        empty.append(heading, copy);
        if (!filtered && groupView !== "joined" && createToggle) { const start = document.createElement("button"); start.type = "button"; start.className = "primary groups-empty-create"; start.textContent = "+ Create Tribe"; start.addEventListener("click", () => { if (createBox.hidden) createToggle.click(); }); empty.append(start); }
        grid.appendChild(empty);
        return;
      }
      for (const group of groups) {
        const isSensitiveDiscussion = ["Politics", "Religion"].includes(group.category);
        const card = document.createElement("article");
        card.className = "group-card" + (isSensitiveDiscussion ? " group-card--moderated" : "");
        const cover = document.createElement("div");
        cover.className = "group-card-cover";
        cover.setAttribute("aria-hidden", "true");
        // Owner 2026-11-18: the Tribe's own picture fills the box when its Elders set one (Add cover inside the Tribe);
        // otherwise the initial sits dead centre.
        if (group.coverUrl) { cover.style.backgroundImage = `url("${String(group.coverUrl).replace(/["\\\n\r]/g, "")}")`; cover.classList.add("has-photo"); window.danzstakImagePosition?.apply(cover, tribeCoverPosition(group), group.coverUrl); }
        else if (window.danzstakTribeArt) { cover.classList.add("has-art"); cover.append(window.danzstakTribeArt.art(group.name, group.category)); }
        else { cover.textContent = groupIcon(group.category); cover.dataset.initial = tribeInitial(group.name); }
        const title = document.createElement("h4");
        const open = document.createElement("button"); open.type = "button"; open.className = "group-open"; open.textContent = group.name; open.addEventListener("click", () => openTribe(group)); title.appendChild(open);
        const category = document.createElement("span");
        category.className = "group-category";
        category.textContent = groupCategoryName(group.category);
        const description = document.createElement("p");
        description.textContent = group.description;
        const meta = document.createElement("div");
        meta.className = "group-meta";
        { const count = Number(group.memberCount || 0), members = count ? `${count} ${count === 1 ? "member" : "members"}` : ""; meta.textContent = [group.isElder || group.isOwner ? "Elder" : "", members || groupCategoryName(group.category)].filter(Boolean).join(" · "); } // owner 2026-11-18: Facebook Groups line
        const join = document.createElement("button");
        join.type = "button";
        join.className = "primary";
        const joined = Boolean(saved.GroupsJoined?.[group.id]);
        const pendingSync = group.custom && !group.cloud;
        join.textContent = pendingSync ? "Waiting to sync" : joined ? "Joined" : "Join";
        join.setAttribute("aria-label", joined ? `Joined ${group.name}` : `Join ${group.name}`);
        join.disabled = pendingSync;
        if (pendingSync) join.title = "This tribe is saved on this device. Reopen Tribes when connected to retry syncing it.";
        join.classList.toggle("is-selected", joined);
        join.addEventListener("click", async () => {
          const nextJoined = !saved.GroupsJoined?.[group.id];
          join.disabled = true;
          try {
            await saveGroupMembership(group, nextJoined);
            join.textContent = nextJoined ? "Joined" : "Join";
            join.classList.toggle("is-selected", nextJoined);
            renderGroups();
          } catch (error) {
            showAppFeedback(error.message, { urgent: true });
          } finally {
            join.disabled = false;
          }
        });
        card.append(cover, category, title, meta, description);
        if (joined) {
          const pin = document.createElement("button"); pin.type = "button"; pin.className = "ds-icon-button tribe-pin";
          const pinned = tribePins.has(group.id);
          pin.setAttribute("aria-pressed", String(pinned)); pin.setAttribute("aria-label", pinned ? `Unpin ${group.name}` : `Pin ${group.name}`);
          pin.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M15 3l6 6-3 1-4 4 1 5-2 1-4-4-5 5-1-1 5-5-4-4 1-2 5 1 4-4z" fill="' + (pinned ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
          pin.addEventListener("click", () => { if (tribePins.has(group.id)) tribePins.delete(group.id); else tribePins.add(group.id); saveTribePins(); renderGroups(); });
          card.append(pin);
        }
        const moderation = document.createElement("div");
        moderation.className = "group-moderation-notice";
        const moderationTitle = document.createElement("strong");
        moderationTitle.textContent = isSensitiveDiscussion ? "Moderated discussion" : "Community standards";
        const moderationText = document.createElement("span");
        moderationText.textContent = isSensitiveDiscussion ? "Debate ideas, not people. No hate speech or harassment." : "Be respectful. No hate speech or harassment.";
        const report = document.createElement("button");
        report.type = "button";
        report.className = "group-report";
        report.textContent = "Report a problem";
        report.addEventListener("click", async () => {
          const details = await openTextActionDialog({ title: "Report this Tribe", description: "Tell DanzStak moderators what needs review. Do not include private information.", label: "What happened?", placeholder: "Describe the safety or community concern", submitLabel: "Submit report" });
          if (!details?.trim()) return;
          report.disabled = true;
          try {
            const response = await groupFetch("/reports", {
              method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ targetType: "group", groupId: group.id, reason: "other", details: details.trim() })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || !data.report?.reportId) throw new Error(data.error || "Report could not be submitted. Please try again.");
            report.textContent = "Report submitted";
          } catch (error) { showAppFeedback(error.message, { urgent: true }); report.disabled = false; }
        });
        moderation.append(moderationTitle, moderationText, report);
        card.appendChild(moderation);
        // Owner 2026-11-18: rows stay clean like Facebook Groups; Report and the Elder tools sit behind a ⋯ button.
        const more = document.createElement("button"); more.type = "button"; more.className = "ds-icon-button tribe-row-more";
        more.setAttribute("aria-label", `More for ${group.name}`); more.setAttribute("aria-expanded", "false"); more.textContent = "⋯";
        more.addEventListener("click", () => { const open = !card.classList.contains("show-tools"); card.classList.toggle("show-tools", open); more.setAttribute("aria-expanded", String(open)); });
        card.appendChild(more);
        card.appendChild(join);
        if (group.custom && group.isOwner !== false) {
          if (group.cloud && group.isOwner === true) {
            const announce = document.createElement("button");
            announce.type = "button";
            announce.className = "group-everyone";
            announce.textContent = "Notify @everyone";
            announce.title = "Send an in-app announcement to current Tribe members";
            announce.addEventListener("click", async () => {
              const message = await openTextActionDialog({ title: "Notify everyone in " + group.name, description: "This sends one in-app announcement to every current Tribe member.", label: "Announcement", placeholder: "Share an update with the Tribe", submitLabel: "Send announcement" });
              if (!message?.trim()) return;
              announce.disabled = true;
              try {
                const response = await groupFetch("/groups/" + encodeURIComponent(group.id) + "/everyone", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: message.trim() }) });
                const result = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(result.error || "Announcement could not be sent.");
                announce.textContent = `Notified ${result.notified || 0}`;
                setTimeout(() => { announce.textContent = "Notify @everyone"; }, 3000);
              } catch (error) { showAppFeedback(error.message, { urgent: true }); }
              finally { announce.disabled = false; }
            });
            card.appendChild(announce);
          }
          const remove = document.createElement("button");
          remove.type = "button";
          remove.className = "group-delete";
          remove.textContent = "🗑️";
          remove.title = "Delete Tribe";
          remove.setAttribute("aria-label", "Delete Tribe");
          remove.addEventListener("click", async () => {
            if (!(await window.danzstakConfirm("The Tribe and its DanzStak discussion will be permanently removed.", { title: "Delete this Tribe?", confirmLabel: "Delete Tribe", danger: true }))) return;
            remove.disabled = true;
            if (group.cloud) {
              const response = await groupFetch("/groups/" + encodeURIComponent(group.id), { method: "DELETE", credentials: "include" }).catch(() => null);
              if (!response?.ok) { remove.disabled = false; showAppFeedback("Tribe could not be deleted.", { urgent: true }); return; }
            }
            customGroups = customGroups.filter(item => item.id !== group.id);
            saved.CustomGroups = customGroups.filter(item => !item.cloud);
            writeSections(saved);
            renderGroups();
          });
          card.appendChild(remove);
        }
        grid.appendChild(card);
      }
    }

    createButton.addEventListener("click", async () => {
      if (createButton.dataset.mode === "retry") { renderWorkspace("Groups"); return; }
      const check = window.danzstakTribeCreate?.checkName(groupName.input.value) || { ok: Boolean(groupName.input.value.trim()), name: groupName.input.value.trim(), reason: "" };
      const value = check.name;
      if (!check.ok) { if (check.reason) showAppFeedback(check.reason, { urgent: true }); return groupName.input.focus(); }
      if (!standardsCheckbox.checked) {
        standardsError.hidden = false;
        standardsCheckbox.focus();
        return;
      }
      createButton.disabled = true;
      try {
        const response = await groupFetch("/groups", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ name: value, category: categorySelect.value, description: createUi?.description() || "A new DanzStak Tribe.", communityStandards: true }) });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.group) throw new Error(result.error || "Tribe could not be created");
        customGroups.unshift({ ...result.group, custom: true, cloud: true });
        saved.GroupsJoined = saved.GroupsJoined || {};
        saved.GroupsJoined[result.group.id] = true;
        membershipChanges.set(result.group.id, true);
        saved.CustomGroups = customGroups.filter(item => !item.cloud);
        writeSections(saved);
      } catch (error) { showAppFeedback(error.message, { urgent: true }); createButton.disabled = false; return; }
      groupName.input.value = "";
      standardsCheckbox.checked = false;
      createUi?.reset();
      createButton.disabled = false;
      // Created: the new Tribe opens, like Facebook Groups (design 29a step 2 adds the setup checklist there).
      if (createUi) { closeCreate(); const made = customGroups[0]; if (made) { openTribe(made); return; } }
      renderGroups();
    });
    groupSearch.addEventListener("input", renderGroups);
    categoryFilter.addEventListener("change", renderGroups);
    workspace.append(toolbar, createBox, grid, detail);
    renderGroups();
    if (window.danzstakPendingTribeId) {
      const pendingLocalGroup = customGroups.find(group => group.id === window.danzstakPendingTribeId);
      if (pendingLocalGroup) { window.danzstakPendingTribeId = ""; openTribe(pendingLocalGroup, { updateHistory: false }); }
    }
    groupFetch("/groups", { credentials: "include", cache: "no-store" })
      .then(response => response.ok ? response.json() : null)
      .then(async data => {
        if (!Array.isArray(data?.groups)) {
          createButton.textContent = "Create Tribe (updating)";
          createButton.title = "Tribe creation will be available after the current backend update.";
          return;
        }
        createButton.textContent = "Create Tribe";
        createButton.title = "";
        delete createButton.dataset.mode;
        createButton.disabled = false;
        const cloud = data.groups.map(group => ({ ...group, custom: true, cloud: true }));
        const migration = await migrateLocalGroups(customGroups, cloud);
        const knownIds = new Set(migration.groups.map(group => group.id));
        const createdDuringMigration = customGroups.filter(group => group.cloud && !knownIds.has(group.id));
        customGroups = [...createdDuringMigration, ...migration.groups, ...migration.pending];
        saved.CustomGroups = migration.pending;
        saved.GroupsJoined = saved.GroupsJoined || {};
        migration.joinedIds.forEach(id => { saved.GroupsJoined[id] = true; membershipChanges.set(id, true); });
        markRunTribesJoined();
        writeSections(saved);
        renderGroups();
        if (window.danzstakPendingTribeId) {
          const pendingGroup = customGroups.find(group => group.id === window.danzstakPendingTribeId);
          if (pendingGroup) { window.danzstakPendingTribeId = ""; openTribe(pendingGroup, { updateHistory: false }); }
        }
      })
      .catch(() => { createButton.textContent = "Retry Tribe Service"; createButton.dataset.mode = "retry"; createButton.disabled = false; });
    groupFetch("/groups/membership", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ action: "list" }) })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!Array.isArray(data?.groupIds)) return;
        const wasJoined = openGroup ? Boolean(saved.GroupsJoined?.[openGroup.id]) : false;
        saved.GroupsJoined = Object.fromEntries([...data.groupIds.map(groupId => [groupId, true]), ...membershipChanges]);
        markRunTribesJoined();
        writeSections(saved);
        renderGroups();
        // A Tribe opened from a link before the list arrived drew "Join" for a member: draw it again when that changed.
        if (openGroup && !detail.hidden && Boolean(saved.GroupsJoined?.[openGroup.id]) !== wasJoined) openTribe(openGroup, { updateHistory: false });
      })
      .catch(() => {});
    return;
  }

  if (name === "Notifications") {
    featureText.textContent = "" /* fix-it 18: no explanatory sub-line under the title */;
    const list = document.createElement("div");
    list.className = "notification-list";
    list.setAttribute("role", "region");
    list.setAttribute("aria-label", feedTranslate("Notifications"));
    list.setAttribute("aria-live", "polite");
    list.setAttribute("aria-busy", "true");
    // UI kit (spec 39, screen 1): the list wears the Backstage tokens; shimmer rows while it loads.
    list.classList.add("ds-list");
    window.danzstakNotifications?.skeleton(list, feedTranslate("Loading notifications…"));
    workspace.appendChild(list);
    async function loadNotificationSources() {
      let results = [];
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const notificationController = new AbortController();
        const notificationTimeout = setTimeout(() => notificationController.abort(), 10000);
        try {
          results = await Promise.allSettled([
            fetch("https://api.danzstak.com/notifications", { credentials: "include", cache: "no-store", signal: notificationController.signal }),
            fetch("https://api.danzstak.com/calls/directory", { credentials: "include", cache: "no-store", signal: notificationController.signal }),
            fetch("https://api.danzstak.com/engagement-notifications", { credentials: "include", cache: "no-store", signal: notificationController.signal }),
            fetch("https://api.danzstak.com/friends", { credentials: "include", cache: "no-store", signal: notificationController.signal })
          ]);
        } finally { clearTimeout(notificationTimeout); }
        const socialReady = results[0]?.status === "fulfilled" && results[0].value.ok;
        const engagementReady = results[2]?.status === "fulfilled" && results[2].value.ok;
        if (socialReady || engagementReady) break;
      }
      return results;
    }
    loadNotificationSources().then(async results => {
        const response = results[0].status === "fulfilled" ? results[0].value : null;
        const directoryResponse = results[1].status === "fulfilled" ? results[1].value : null;
        const engagementResponse = results[2].status === "fulfilled" ? results[2].value : null;
        const friendsResponse = results[3].status === "fulfilled" ? results[3].value : null;
        const [socialSource, engagementSource, directorySource, friendsSource] = await Promise.all([
          readArrayResponse(response, "notifications"),
          readArrayResponse(engagementResponse, "notifications"),
          readArrayResponse(directoryResponse, "users"),
          readArrayResponse(friendsResponse, "friends")
        ]);
        if (!socialSource.available && !engagementSource.available) throw new Error("Notifications could not be loaded");
        const data = { notifications: socialSource.items };
        const engagement = engagementSource.items;
        // The same rule as the background refresh (owner 2026-12-01, a bell stuck on 1 with nothing new: an accepted friend
        // request was counted here and not there).
        notificationSourceCounts.social = socialSource.available ? socialBadgeCount(data.notifications) : notificationSourceCounts.social;
        notificationSourceCounts.engagement = engagementSource.available ? engagement.filter(notice => notice.unread !== false).length : notificationSourceCounts.engagement;
        data.notifications = [...data.notifications, ...engagement].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        const directory = directorySource.items;
        const friends = friendsSource.items;
        const notificationSourcesComplete = socialSource.available && engagementSource.available;
        // Owner 2026-11-19: a member who skipped SYNC verification is reminded here until this device is verified.
        const reminder = window.danzstakDeviceReminder, reminderNeeded = Boolean(await reminder?.needed().catch(() => false));
        notificationSourceCounts.device = reminderNeeded && reminder.unread() ? 1 : 0;
        const people = new Map();
        for (const friend of friends) {
          const email = String(friend.email || "").toLowerCase();
          if (email) people.set(email, friend);
        }
        for (const person of directory) {
          const email = String(person.email || "").toLowerCase();
          if (!email) continue;
          const known = people.get(email) || {};
          people.set(email, { ...known, ...person, name: person.name || known.name, picture: person.picture || known.picture });
        }
        updateNotificationCount(Object.values(notificationSourceCounts).reduce((total, count) => total + (count || 0), 0));
        list.replaceChildren();
        list.setAttribute("aria-busy", "false");
        const rows = [], his = [];
        if (reminderNeeded) { rows.push(reminder.row()); reminder.markSeen(); }
        const appendAvailabilityWarning = () => {
          const warning = document.createElement("p");
          warning.className = "muted notification-source-warning";
          warning.setAttribute("role", "status");
          warning.textContent = feedTranslate("Some notifications are temporarily unavailable.");
          const retry = document.createElement("button");
          retry.type = "button";
          retry.className = "secondary";
          retry.textContent = feedTranslate("Retry notifications");
          retry.addEventListener("click", () => renderWorkspace("Notifications"));
          list.append(warning, retry);
        };
        const kit = window.danzstakNotifications;
        if (!data.notifications.length) {
          kit.place(list, rows);
          if (!notificationSourcesComplete) {
            appendAvailabilityWarning();
            return;
          }
          if (reminderNeeded) return;
          const empty = document.createElement("p");
          empty.className = "muted ds-empty";
          empty.textContent = feedTranslate("No new notifications.");
          list.appendChild(empty);
          return;
        }
        for (const notice of data.notifications) {
          const person = ["sigmund_todo", "sigmund_news"].includes(notice.type) ? { memberId: "", name: "Sigmund", picture: "assets/sigmund-face.jpg" }
            : notice.type === "gift" || ["set_list", "sales_jump", "release", "gig_pitch"].includes(notice.type) || notice.type === "shop_sale" || ORDER_NOTICE_TEMPLATES[notice.type] ? { memberId: "", name: "DanzStak", picture: "assets/danzstak-logo.png" }
            : notice.memberId
            ? { memberId: notice.memberId, name: notice.name, picture: notice.picture }
            : people.get(String(notice.email || "").toLowerCase());
          const displayName = person?.name || feedTranslate("DanzStak member");
          const memberId = String(person?.memberId || "").trim();
          const profileHref = memberId ? `profile.html?member=${encodeURIComponent(memberId)}` : "";
          const kind = notice.type === "friend_accepted" || ["booking_reply", "plan", "message", "group_everyone", "reaction", "tag", "reply", "comment", "gift", "shop_sale", ...Object.keys(ORDER_NOTICE_TEMPLATES), "gig_message", "referral", "booked-news", "set_list", "sales_jump", "release", "gig_pitch", "sigmund_todo", "sigmund_news"].includes(notice.type) ? notice.type : "friend_request";
          // One running sentence, the name in bold (F8). Every template goes through the translation layer.
          const say = (template, values = {}, bold = ["name"]) => kit.sentence(feedTranslate(template), { name: displayName, ...values }, bold);
          const text = kind === "shop_sale" ? say(Number(notice.quantity) > 1 ? "You sold {item} × {count}. Ship it from My shop." : "You sold {item}. Ship it from My shop.", { item: String(notice.title || feedTranslate("an item")), count: Math.max(1, Number(notice.quantity) || 1) }, ["item"])
            : ORDER_NOTICE_TEMPLATES[kind] ? say(ORDER_NOTICE_TEMPLATES[kind], { item: kind === "purchase" ? feedTranslate(PURCHASE_NOTICE_NAMES[notice.product] || "an item") + (Number(notice.quantity) > 1 ? ` × ${Number(notice.quantity)}` : "") : String(notice.title || feedTranslate("an item")), count: Math.max(1, Number(notice.quantity) || 1) }, ["item"])
            : kind === "sales_jump" ? say(Number(notice.usual) > 0 ? "{item}: {count} sold on the Bazaar in 7 days. Usually about {usual} a week." : "{item}: {count} sold on the Bazaar in 7 days.", { item: String(notice.title || ""), count: Number(notice.quantity) || 0, usual: Number(notice.usual) || 0 }, ["item"])
            : kind === "release" ? say("{item} is out. Fill out your royalty forms. Sigmund shows you how.", { item: String(notice.title || "") }, ["item"])
            // What Sigmund saw changing about himself, for the owners only; the server words it in their language (sigmund-surroundings.mjs).
            : ["sigmund_todo", "sigmund_news"].includes(kind) ? kit.sentence("{name}: {item}", { name: "Sigmund", item: String(notice.title || "") })
            : kind === "gig_pitch" ? say("{name} pitched for your gig: {item}", { name: String(notice.name || ""), item: String(notice.title || "") }, ["name", "item"])
            : kind === "set_list" ? say("You played {item}. Add your track list for royalties.", { item: String(notice.title || "") }, ["item"])
            : kind === "gift" ? say(GIFT_NOTICE_TEMPLATES[notice.product] || "Gift from {name}", { name: "DanzStak", count: Math.max(1, Number(notice.quantity) || 1) }, ["name"])
            // REFERRAL: a friend who joined with your invite code reached 75% (the server counted them and added credits).
            : kind === "referral" ? say(Number(notice.quantity) > 1 ? "{name} joined with your code: {count} booking email credits" : "{name} joined with your code: 1 booking email credit", { count: Math.max(1, Number(notice.quantity) || 1) })
            // LAUNCH-KIT: an artist said yes to "Tell DanzStak you're booked?"; the owner's Signal draft is ready to check.
            : kind === "booked-news" ? kit.sentence(feedTranslate("A booking to share: {headline}. Your Signal draft is ready to check.").replace("{headline}", String(notice.preview || "").slice(0, 160)))
            : kind === "booking_reply"
            ? kit.sentence(`{venue} ${feedTranslate(notice.verb || "answered your pitch")}${notice.proposedDate ? ` (${notice.proposedDate})` : ""}${notice.preview ? `: ${notice.preview}` : ""}`, { venue: notice.venueName || feedTranslate("A venue") }, ["venue"])
            : kind === "plan" ? kit.sentence(String(notice.preview || ""))
            : kind === "gig_message" ? kit.sentence(`{name} · {item}: ${notice.preview || feedTranslate("New message")}`, { name: displayName, item: String(notice.title || "") }, ["name", "item"])
            : kind === "message" ? kit.sentence(`{name}: ${notice.preview || feedTranslate("New message")}`, { name: displayName })
            : kind === "group_everyone" ? say("{name} notified @everyone in {group}: {preview}", { group: notice.groupName || feedTranslate("your Tribe"), preview: notice.preview || feedTranslate("New announcement") }, ["name", "group"])
            : kind === "reaction" ? say(REACTION_NOTIFICATION_TEMPLATES[String(notice.preview || "").trim()] || "{name} reacted to your post.")
            : kind === "tag" ? say("{name} tagged you in a post.")
            : kind === "reply" ? say("{name} replied to you: {preview}", { preview: notice.preview || feedTranslate("New reply") })
            : kind === "comment" ? say("{name} commented: {preview}", { preview: notice.preview || feedTranslate("New comment") })
            : kind === "friend_accepted" ? say("{name} accepted your friend request.")
            : say("{name} sent you a friend request.");
          // Where a tap on the row goes: the post, the booking thread, the Tribe, the chat or the person.
          const open = kind === "shop_sale" ? { href: "store.html?manage=1#sales" }
            : ORDER_NOTICE_TEMPLATES[kind] ? { href: orderNoticeHref(notice) }
            : kind === "gig_message" ? { href: "messages.html?section=orders" }
            : kind === "sales_jump" ? { href: "numbers.html" }
            : kind === "release" ? { href: `royalties.html?sigmund=royalties&song=${encodeURIComponent(String(notice.title || ""))}${/^(deezer|apple):\d{1,15}$/.test(String(notice.ref || "")) ? `&release=${encodeURIComponent(notice.ref)}` : ""}` }
            : kind === "gig_pitch" ? { href: "post-gig.html" }
            : ["sigmund_todo", "sigmund_news"].includes(kind) ? { href: /^(?:ops\.html(?:#[a-z]+)?|(?:facebook-page|social-pages)\.html#week|sigmund-server\.html#jobs|https:\/\/chromewebstore\.google\.com\/detail\/[a-z\/-]+|https:\/\/github\.com\/danzstak\/danzstak-web\/actions\/runs\/\d+)$/.test(String(notice.place || "")) ? notice.place : "ops.html" }
            : kind === "set_list" ? { href: notice.gig ? `setlists.html?gig=${encodeURIComponent(notice.gig)}` : "setlists.html" }
            : kind === "gift" ? { href: GIFT_NOTICE_PAGES[notice.product] || "feed.html" }
            : kind === "referral" ? { href: "dashboard.html#dashInvite" }
            : kind === "booked-news" ? { href: /^[a-f0-9]{24}$/.test(String(notice.draftId || "")) ? `signal.html?draft=${notice.draftId}` : "signal.html" }
            : kind === "booking_reply"
            ? { href: /^[a-zA-Z0-9_-]{16,100}$/.test(String(notice.outreachId || "")) ? `messages.html?section=bookings&outreach=${encodeURIComponent(notice.outreachId)}` : "messages.html?section=bookings" }
            : kind === "group_everyone"
              ? { href: /^[a-f0-9-]{36}$/i.test(String(notice.groupId || "")) ? `feed.html?view=groups&tribe=${encodeURIComponent(notice.groupId)}#groups` : "feed.html?view=groups#groups" }
            : ["reaction", "comment", "reply", "tag"].includes(kind) ? { href: `feed.html#post-${encodeURIComponent(notice.postId)}` }
            : kind === "plan" ? { onClick: () => { sessionStorage.setItem("danzstakRequestedPlan", String(notice.planId || "")); if (typeof window.openMessageDrawer === "function") window.openMessageDrawer(notice.email); } }
            : kind === "message" ? { onClick: () => {
                if (typeof window.openMessageDrawer === "function") window.openMessageDrawer(notice.email);
                setTimeout(() => {
                  refreshNotificationCount();
                  if ((featurePanel.dataset?.workspaceName || featureHeading.textContent) === "Notifications") renderWorkspace("Notifications");
                }, 1500);
              } }
            : { href: profileHref || "friends.html" };
          let node;
          const actions = kind === "friend_request"
            ? [["Accept", true, "go"], ["Decline", false, "quiet"]].map(([label, accept, tone]) => kit.action(feedTranslate(label), tone, () => respondToNotificationRequest(node, notice.email, accept), `${feedTranslate(label)}: ${displayName}`))
            : [];
          // A friend request stays "new" until it is answered; an accepted request is news, not a task.
          const unread = kind === "friend_accepted" ? false : notice.unread !== false;
          node = kit.row({ kind, unread, text, time: notice.createdAt, open, actions,
            avatar: { picture: person?.picture, initial: displayName, person, profileHref, profileLabel: feedFormat("Open {name} profile", { name: displayName }) } });
          (["sigmund_todo", "sigmund_news"].includes(kind) ? his : rows).push({ node, unread, notice });
        }
        // Sigmund's notes lie in their own folder, one line above the rest (owner 30 Dec 2026).
        if (his.length) {
          const fresh = his.filter(item => item.unread).length;
          list.append(kit.folder({ id: "sigmundNotes", picture: "assets/sigmund-face.jpg", rows: his, time: his[0].notice.createdAt, latest: String(his[0].notice.title || ""),
            title: fresh ? feedFormat(fresh === 1 ? "{label}, {count} new notification" : "{label}, {count} new notifications", { label: "Sigmund", count: fresh }) : "Sigmund" }));
        }
        kit.place(list, rows);
        if (!notificationSourcesComplete) appendAvailabilityWarning();
        if (engagement.length) {
          postActionFetch("/engagement-notifications/read", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}" })
            .then(marked => { if (marked.ok) { notificationSourceCounts.engagement = 0; updateNotificationCount((notificationSourceCounts.social || 0)); } })
            .catch(() => {});
        }
      })
      .catch(() => {
        list.setAttribute("aria-busy", "false");
        list.replaceChildren();
        const error = document.createElement("p");
        error.className = "muted";
        error.setAttribute("role", "alert");
        error.textContent = feedTranslate("Notifications could not be loaded.");
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "secondary";
        retry.textContent = feedTranslate("Retry");
        retry.addEventListener("click", () => renderWorkspace("Notifications"));
        list.append(error, retry);
      });
    return;
  }

  if (name === "Friends") {
    featureText.textContent = "" /* fix-it 18: no explanatory sub-line under the title */;
    workspace.classList.add("friends-directory-workspace");
    const toolbar = document.createElement("div");
    toolbar.className = "friends-directory-toolbar";
    const searchLabel = document.createElement("label");
    searchLabel.className = "friends-directory-search";
    const searchIcon = document.createElement("span");
    searchIcon.setAttribute("aria-hidden", "true");
    searchIcon.textContent = "⌕";
    const search = document.createElement("input");
    search.type = "search";
    search.autocomplete = "off";
    search.placeholder = feedTranslate("Search people");
    search.setAttribute("aria-label", feedTranslate("Search people"));
    searchLabel.append(searchIcon, search);
    const invite = document.createElement("button");
    invite.type = "button";
    invite.className = "invite-friend-button friends-heading-invite";
    invite.dataset.inviteFriend = "";
    invite.textContent = feedTranslate("Invite a friend");
    invite.setAttribute("aria-label", feedTranslate("Invite a friend"));
    toolbar.append(searchLabel);
    const friendsHeading = document.getElementById?.("featureTitle");
    if (friendsHeading) friendsHeading.insertAdjacentElement("afterend", invite);
    else toolbar.append(invite);
    globalThis.danzstakInvite?.bind(featurePanel);
    const tabs = document.createElement("div");
    tabs.className = "friends-directory-tabs";
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", feedTranslate("Friend lists"));
    const tabDefinitions = [
      ["all", "All friends"], ["online", "Online"], ["requests", "Requests"], ["find", "Find friends"]
    ];
    const tabButtons = new Map();
    for (const [value, label] of tabDefinitions) {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "friends-directory-tab";
      tab.dataset.tab = value;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", value === "all" ? "true" : "false");
      tab.tabIndex = value === "all" ? 0 : -1;
      tab.textContent = feedTranslate(label);
      tabs.appendChild(tab);
      tabButtons.set(value, tab);
    }
    const status = document.createElement("p");
    status.className = "friends-directory-status muted";
    status.setAttribute("role", "status");
    status.textContent = feedTranslate("Loading friends…");
    const list = document.createElement("div");
    list.className = "friends-workspace-list";
    list.id = "friendsDirectoryPanel";
    list.setAttribute("role", "tabpanel");
    list.setAttribute("aria-label", feedTranslate("All friends"));
    list.setAttribute("aria-live", "polite");
    list.setAttribute("aria-busy", "true");
    workspace.append(toolbar, tabs, status, list);
    const friendsController = new AbortController();
    const friendsTimeout = setTimeout(() => friendsController.abort(), 10000);
    let friends = [], incoming = [], outgoing = [], directoryUsers = [], presenceAvailable = false, activeTab = "all";
    const validMemberId = value => /^[a-f0-9-]{36}$/.test(String(value || ""));
    const emptyState = (message, actionLabel = "", action = null) => {
      const empty = document.createElement("div");
      empty.className = "friends-directory-empty";
      const copy = document.createElement("p");
      copy.className = "muted";
      copy.textContent = feedTranslate(message);
      empty.appendChild(copy);
      if (actionLabel && action) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "secondary";
        button.textContent = feedTranslate(actionLabel);
        button.addEventListener("click", action);
        empty.appendChild(button);
      }
      return empty;
    };
    const personRow = (person, relationship = "friend") => {
      const memberId = String(person.memberId || "");
      const displayName = person.name || feedTranslate("DanzStak member");
      const row = document.createElement("article");
      row.className = "friend-workspace-row";
      if (validMemberId(memberId)) row.dataset.memberId = memberId;
      const identity = document.createElement(validMemberId(memberId) ? "a" : "div");
      identity.className = "friend-card friend-card-large";
      if (identity.tagName === "A") identity.href = "profile.html?member=" + encodeURIComponent(memberId);
      const avatar = document.createElement(person.picture ? "img" : "span");
      avatar.className = "friend-avatar";
      if (person.picture) { avatar.src = person.picture; avatar.alt = ""; avatar.loading = "lazy"; avatar.referrerPolicy = "no-referrer"; window.danzstakIdentityMedia?.install(avatar, person); }
      else { avatar.textContent = displayName.charAt(0).toUpperCase(); avatar.setAttribute("aria-hidden", "true"); }
      const details = document.createElement("span");
      details.className = "friend-details";
      const display = document.createElement("strong");
      display.textContent = displayName;
      const presence = directoryUsers.find(item => String(item.email || "").toLowerCase() === String(person.email || "").toLowerCase());
      const detail = document.createElement("small");
      detail.textContent = relationship === "incoming" ? feedTranslate("Wants to be friends") : relationship === "outgoing" ? feedTranslate("Request sent") : presenceAvailable ? feedTranslate(presence?.online ? "Online" : "Offline") : feedTranslate("Friend");
      details.append(display, detail);
      identity.dataset.friendName = displayName;
      if (identity.tagName === "A") identity.setAttribute("aria-label", `${displayName}, ${detail.textContent}. ${feedTranslate("Open profile")}`);
      const presenceDot = document.createElement("span");
      presenceDot.className = presence?.online === true ? "friend-presence online" : "friend-presence";
      presenceDot.setAttribute("aria-hidden", "true");
      presenceDot.title = detail.textContent;
      identity.append(avatar, details, presenceDot);
      const actions = document.createElement("div");
      actions.className = "friend-workspace-actions";
      if (relationship === "incoming") {
        for (const [accept, label] of [[true, "Accept"], [false, "Decline"]]) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = accept ? "friend-request-accept" : "friend-request-decline";
          button.textContent = feedTranslate(label);
          button.addEventListener("click", async () => {
            button.disabled = true;
            try {
              const response = await friendActionFetch("/friends/respond", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: person.email, accept }) });
              const result = await response.json().catch(() => ({}));
              if (!response.ok) throw new Error(result.error || feedTranslate("Friend request could not be updated."));
              window.danzstakShowFeedback?.(feedTranslate(accept ? "You are now friends." : "Friend request declined."));
              renderWorkspace("Friends");
            } catch (error) { button.disabled = false; window.danzstakShowFeedback?.(error.message, { urgent: true }); }
          });
          actions.appendChild(button);
        }
      } else if (relationship === "outgoing") {
        const pending = document.createElement("span");
        pending.className = "friend-request-pending";
        pending.textContent = feedTranslate("Pending");
        actions.appendChild(pending);
      } else {
        const message = document.createElement("button");
        message.type = "button";
        message.className = "friend-message-action";
        message.textContent = feedTranslate("Message");
        message.dataset.icon = "chat";
        message.setAttribute("aria-label", `${feedTranslate("Message")}: ${displayName}`);
        message.title = message.getAttribute("aria-label");
        message.addEventListener("click", () => openMessageDrawer(person.email));
        const more = document.createElement("details");
        more.className = "friend-more-menu";
        const summary = document.createElement("summary");
        summary.setAttribute("aria-label", feedFormat("More options for {name}", { name: displayName }));
        summary.title = summary.getAttribute("aria-label");
        summary.textContent = "•••";
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "friend-remove-action";
        remove.textContent = feedTranslate("Remove friend");
        remove.addEventListener("click", () => removeAcceptedFriend(memberId, remove));
        more.append(summary, remove);
        actions.append(message, more);
      }
      row.append(identity, actions);
      return row;
    };
    const renderTab = () => {
      if (!isCurrentWorkspace()) return;
      list.replaceChildren();
      list.setAttribute("aria-busy", "false");
      list.setAttribute("aria-label", feedTranslate(tabDefinitions.find(([value]) => value === activeTab)?.[1] || "Friends"));
      for (const [value, button] of tabButtons) {
        const selected = value === activeTab;
        button.setAttribute("aria-selected", String(selected));
        button.tabIndex = selected ? 0 : -1;
      }
      const query = search.value.trim().toLocaleLowerCase();
      if (activeTab === "find") {
        status.textContent = query.length < 2 ? feedTranslate("Type at least 2 letters to find someone.") : "";
        const finderHost = document.createElement("div");
        finderHost.className = "friend-finder-host";
        list.appendChild(finderHost);
        window.danzstakMountPeopleFinder?.(finderHost, { compact: true, searchInput: search });
        return;
      }
      const directoryByEmail = new Map(directoryUsers.map(person => [String(person.email || "").toLowerCase(), person]));
      let people = activeTab === "requests" ? [...incoming.map(person => ({ ...person, relationship: "incoming" })), ...outgoing.map(person => ({ ...person, relationship: "outgoing" }))] : friends.map(person => ({ ...directoryByEmail.get(String(person.email || "").toLowerCase()), ...person, relationship: "friend" }));
      if (activeTab === "online") people = people.filter(person => directoryByEmail.get(String(person.email || "").toLowerCase())?.online === true);
      if (query) people = people.filter(person => `${person.name || ""} ${person.handle || ""}`.toLocaleLowerCase().includes(query));
      if (!people.length) {
        const messages = { all: query ? "No friends match that search." : "No accepted friends yet.", online: presenceAvailable ? "No friends are online right now." : "Online status is unavailable right now.", requests: "No pending friend requests.", find: "No people found." };
        list.appendChild(emptyState(messages[activeTab], activeTab === "all" && !query ? "Find friends" : "", () => { activeTab = "find"; search.value = ""; search.focus(); renderTab(); }));
      } else people.forEach(person => list.appendChild(personRow(person, person.relationship)));
      const noun = activeTab === "requests" ? "request" : "friend";
      status.textContent = feedFormat(`{count} ${noun}${people.length === 1 ? "" : "s"}.`, { count: people.length });
    };
    tabs.addEventListener("click", event => {
      const button = event.target.closest("[data-tab]");
      if (!button) return;
      activeTab = button.dataset.tab;
      search.value = "";
      renderTab();
      if (activeTab === "find") search.focus();
    });
    tabs.addEventListener("keydown", event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const values = tabDefinitions.map(([value]) => value);
      const next = (values.indexOf(activeTab) + (event.key === 'ArrowRight' ? 1 : -1) + values.length) % values.length;
      activeTab = values[next];
      search.value = "";
      renderTab();
      tabButtons.get(activeTab)?.focus();
    });
    search.addEventListener("input", () => { if (activeTab !== "find") renderTab(); });
    Promise.resolve(typeof refreshPresenceHeartbeat === "function" ? refreshPresenceHeartbeat() : null)
      .then(() => Promise.allSettled([
        fetch("https://api.danzstak.com/friends", { credentials: "include", cache: "no-store", signal: friendsController.signal }),
        fetch("https://api.danzstak.com/calls/directory", { credentials: "include", cache: "no-store", signal: friendsController.signal })
      ])).then(async ([friendsResult, directoryResult]) => {
      const friendsResponse = friendsResult.status === "fulfilled" ? friendsResult.value : null;
      const directoryResponse = directoryResult.status === "fulfilled" ? directoryResult.value : null;
      presenceAvailable = directoryResponse?.ok === true;
      if (presenceAvailable) {
        try { directoryUsers = (await directoryResponse.json()).users || []; }
        catch { presenceAvailable = false; }
      }
      if (!isCurrentWorkspace()) return;
      if (!friendsResponse?.ok) {
        list.replaceChildren();
        list.setAttribute("aria-busy", "false");
        const failure = document.createElement("p");
        failure.className = "muted";
        failure.setAttribute("role", "alert");
        failure.textContent = friendsResult.status === "rejected" && friendsResult.reason?.name === "AbortError"
          ? feedTranslate("Friends took too long to load.")
          : feedTranslate("Friends could not be loaded.");
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "secondary";
        retry.textContent = feedTranslate("Retry friends");
        retry.addEventListener("click", () => renderWorkspace("Friends"));
        list.append(failure, retry);
        return;
      }
      const friendData = await friendsResponse.json();
      friends = Array.isArray(friendData.friends) ? friendData.friends : [];
      incoming = Array.isArray(friendData.incoming) ? friendData.incoming : [];
      outgoing = Array.isArray(friendData.outgoing) ? friendData.outgoing : [];
      if (!isCurrentWorkspace()) return;
      tabButtons.get("all").textContent = `${feedTranslate("All friends")} ${friends.length}`;
      tabButtons.get("online").textContent = `${feedTranslate("Online")} ${friends.filter(friend => directoryUsers.find(item => String(item.email || "").toLowerCase() === String(friend.email || "").toLowerCase())?.online === true).length}`;
      tabButtons.get("requests").textContent = `${feedTranslate("Requests")} ${incoming.length + outgoing.length}`;
      renderTab();
    }).catch(error => {
      if (!isCurrentWorkspace()) return;
      list.setAttribute("aria-busy", "false");
      list.replaceChildren();
      const failure = document.createElement("p");
      failure.className = "muted";
      failure.setAttribute("role", "alert");
      failure.textContent = error.name === "AbortError" ? feedTranslate("Friends took too long to load.") : error.message;
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "secondary";
      retry.textContent = feedTranslate("Retry");
      retry.addEventListener("click", () => renderWorkspace("Friends"));
      list.append(failure, retry);
    }).finally(() => clearTimeout(friendsTimeout));
    return;
  }

  if (["Photos", "Videos"].includes(name)) {
    // Audit A10 (2026-11-19): Photos and Videos are YOUR media, never other members' posts copied out of Mix. They live
    // on your profile as the 3-column grids with the full-screen viewer (and albums, 5a2). Replace this history entry so
    // Back returns to where the member came from, not to an empty workspace.
    location.replace(`profile.html#${name.toLowerCase()}`);
    return;
  }

  if (name === "Messages") {
    document.getElementById("messagesNav")?.click();
    featureText.textContent = "Messages opened.";
    return;
  }

  if (name === "Events") {
    // Task 14-D (owner 2026-11-17): search, My tickets, tonight, and the flyer-first creator live in events-page.js.
    featureText.textContent = "" /* fix-it 18: no explanatory sub-line under the title */;
    workspace.classList.add("events-workspace");
    if (typeof window.danzstakEvents?.render !== "function") { featureText.textContent = "Events could not load. Reload and try again."; return; }
    window.danzstakEvents.render(workspace, { isCurrent: isCurrentWorkspace, postActionFetch });
    // OWN-SHOWS (owner 21 Dec 2026: "I don't see a calendar"): the calendar tab opens Events, so its first line takes the
    // member to their gig calendar in Music HQ (one calendar, one store; Events stays where tickets and nights live).
    const calendarLink = document.createElement("a");
    calendarLink.className = "events-my-calendar";
    calendarLink.href = "feed.html?view=hq#hq-calendar";
    calendarLink.textContent = feedTranslate("My calendar");
    calendarLink.addEventListener("click", event => {
      const hqTab = document.querySelector('.topnav [data-feature="HQ"]');
      if (!hqTab) return;
      event.preventDefault();
      window.danzstakOpenGigCalendar = true;
      hqTab.click();
    });
    workspace.prepend(calendarLink);
    return;
  }

  if (name === "Settings") {
    featureText.textContent = "" /* fix-it 18: no explanatory sub-line under the title */;
    workspace.classList.add("settings-workspace");
    async function settingsFetch(options = {}, retryColdStart = false) {
      const attempts = retryColdStart ? 2 : 1;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        try { return await fetch("https://api.danzstak.com/settings/presence", { ...options, signal: controller.signal }); }
        catch (error) {
          if (error.name !== "AbortError") throw new Error("DanzStak cannot load account settings right now. Check your connection and try again.");
          if (attempt + 1 >= attempts) throw new Error("Account settings took too long to respond.");
        } finally { clearTimeout(timeout); }
      }
      throw new Error("Account settings could not be loaded.");
    }
    const heading = document.createElement("h3");
    heading.className = "settings-heading";
    heading.textContent = window.danzstakTranslate?.("Settings and privacy") || "Settings and privacy";
    const settingRow = (icon, title, control) => {
      const row = document.createElement("div"); row.className = "settings-row";
      if (control?.matches?.(".secondary")) row.classList.add("settings-action-row");
      const symbol = document.createElement("span"); symbol.className = "settings-icon"; symbol.setAttribute("aria-hidden", "true");
      const iconSvg = window.danzstakIcons?.create(icon);
      if (iconSvg) symbol.append(iconSvg); else symbol.textContent = "•";
      const label = document.createElement("strong"); label.textContent = title;
      row.append(symbol, label, control); return row;
    };
    const notifications = document.createElement("label");
    notifications.style.display = "flex";
    notifications.style.gap = "10px";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.setAttribute("aria-label", "Show activity notification badges on this device");
    checkbox.checked = saved.Settings?.notifications !== false;
    checkbox.addEventListener("change", () => {
      saved.Settings = { ...(saved.Settings || {}), notifications: checkbox.checked };
      writeSections(saved);
      refreshNotificationCount();
    });
    notifications.append(checkbox, document.createTextNode("Show activity notification badges on this device"));
    const presence = document.createElement("label");
    presence.style.display = "flex";
    presence.style.gap = "10px";
    presence.style.marginTop = "12px";
    const presenceCheckbox = document.createElement("input");
    presenceCheckbox.type = "checkbox";
    presenceCheckbox.checked = true;
    presenceCheckbox.setAttribute("aria-label", "Show me online to other users");
    presence.append(presenceCheckbox, document.createTextNode("Show me online to other users"));
    const tagsCheckbox = document.createElement("input"); tagsCheckbox.type = "checkbox"; tagsCheckbox.checked = true; tagsCheckbox.id = "allowTags"; tagsCheckbox.setAttribute("aria-label", "Allow friends to tag me in photos and videos");
    const motionCheckbox = document.createElement("input");
    motionCheckbox.type = "checkbox";
    motionCheckbox.checked = document.documentElement.classList.contains("reduce-motion");
    motionCheckbox.setAttribute("aria-label", "Reduce interface motion");
    motionCheckbox.addEventListener("change", () => {
      document.documentElement.classList.toggle("reduce-motion", motionCheckbox.checked);
      cacheDevicePreference("danzstak_reduce_motion", motionCheckbox.checked ? "1" : "0");
    });
    const dataSaverCheckbox = document.createElement("input");
    dataSaverCheckbox.type = "checkbox";
    dataSaverCheckbox.checked = readDevicePreference("danzstak_data_saver") === "1";
    dataSaverCheckbox.setAttribute("aria-label", "Use less mobile data");
    dataSaverCheckbox.addEventListener("change", () => applyDataSaver(dataSaverCheckbox.checked));
    const language = document.createElement("select");
    language.setAttribute("aria-label", "DanzStak language");
    for (const [value, label] of (window.danzstakLanguages || [["en", "English"]])) {
      const option = document.createElement("option"); option.value = value; option.textContent = label; option.setAttribute("data-no-translate", ""); language.appendChild(option);
    }
    language.value = readDevicePreference("danzstak_language") || "en";
    language.addEventListener("change", () => { cacheDevicePreference("danzstak_language", language.value); if (window.danzstakSetLanguage) window.danzstakSetLanguage(language.value); else document.documentElement.lang = language.value; });
    const appSettings = document.createElement("button");
    appSettings.type = "button";
    appSettings.className = "secondary";
    appSettings.textContent = "Manage";
    appSettings.setAttribute("aria-label", "Manage app and device settings");
    appSettings.addEventListener("click", () => {
      window.danzstakOpenDeviceSettings(appSettings);
    });
    const activityButton = document.createElement("button");
    activityButton.type = "button";
    activityButton.className = "secondary";
    activityButton.textContent = "View";
    activityButton.setAttribute("aria-label", "View your DanzStak activity");
    activityButton.addEventListener("click", () => openAccountActivity(activityButton));
    const profilePermissions = document.createElement("a");
    profilePermissions.className = "secondary";
    profilePermissions.href = "profile.html?edit=privacy";
    profilePermissions.textContent = "Manage";
    profilePermissions.setAttribute("aria-label", "Manage profile posting and tagging permissions");
    const editProfile = document.createElement("a");
    editProfile.className = "secondary";
    editProfile.href = "profile.html?edit=identity";
    editProfile.textContent = "Manage";
    editProfile.setAttribute("aria-label", "Edit your name, username, and profile");
    const exportButton = document.createElement("button");
    exportButton.type = "button";
    exportButton.className = "secondary";
    exportButton.textContent = "Download";
    exportButton.setAttribute("aria-label", "Download my DanzStak data");
    exportButton.addEventListener("click", async () => {
      exportButton.disabled = true;
      const original = exportButton.textContent;
      exportButton.textContent = "Preparing…";
      try {
        await window.danzstakDownloadAccountData(message => { if (isCurrentWorkspace()) featureText.textContent = message; });
      } catch { /* The exporter reports an actionable status message. */ }
      finally { exportButton.disabled = false; exportButton.textContent = original; }
    });
    const alertSettings = document.createElement("div");
    alertSettings.className = "alert-preferences";
    const blockedMembers = document.createElement("div");
    blockedMembers.className = "blocked-members";
    blockedMembers.setAttribute("aria-label", feedTranslate("Blocked members"));
    const callAlertsCheckbox = document.createElement("input");
    callAlertsCheckbox.type = "checkbox";
    callAlertsCheckbox.checked = true;
    callAlertsCheckbox.setAttribute("aria-label", "Notify me about incoming calls");
    const callAlertsLabel = document.createElement("label");
    callAlertsLabel.append(callAlertsCheckbox, document.createTextNode("Incoming calls"));
    const messageAlertsCheckbox = document.createElement("input");
    messageAlertsCheckbox.type = "checkbox";
    messageAlertsCheckbox.checked = true;
    messageAlertsCheckbox.setAttribute("aria-label", "Notify me about new messages");
    const messageAlertsLabel = document.createElement("label");
    messageAlertsLabel.append(messageAlertsCheckbox, document.createTextNode("New messages"));
    const activityAlertsCheckbox = document.createElement("input");
    activityAlertsCheckbox.type = "checkbox";
    activityAlertsCheckbox.checked = true;
    activityAlertsCheckbox.setAttribute("aria-label", "Posts, orders, tickets and gifts");
    const activityAlertsLabel = document.createElement("label");
    activityAlertsLabel.append(activityAlertsCheckbox, document.createTextNode("Posts, orders, tickets and gifts"));
    alertSettings.append(callAlertsLabel, messageAlertsLabel, activityAlertsLabel);
    const legalLinks = document.createElement("span");
    legalLinks.className = "settings-links";
    const privacyLink = document.createElement("a"); privacyLink.href = "privacy.html"; privacyLink.textContent = "Privacy";
    const termsLink = document.createElement("a"); termsLink.href = "terms.html"; termsLink.textContent = "Terms";
    // Fix-it 18: the © line left the bottom of every signed-in page; it lives here with Privacy and Terms.
    const ownership = document.createElement("span"); ownership.className = "settings-ownership"; ownership.textContent = "© 2026 DanzStak LLC. User content belongs to its creators.";
    legalLinks.append(privacyLink, termsLink, ownership);
    const sessionInfo = document.createElement("span");
    sessionInfo.className = "settings-detail";
    sessionInfo.textContent = feedTranslate("Sessions expire 30 days after sign-in");
    const securityButton = document.createElement("button");
    securityButton.type = "button";
    securityButton.className = "secondary";
    securityButton.textContent = feedTranslate("Review");
    securityButton.setAttribute("aria-expanded", "false");
    securityButton.setAttribute("aria-controls", "accountSecurityPanel");
    securityButton.setAttribute("aria-label", feedTranslate("Review signed-in devices"));
    const securityPanel = document.createElement("section");
    securityPanel.id = "accountSecurityPanel";
    securityPanel.className = "account-security-panel";
    securityPanel.hidden = true;
    securityPanel.setAttribute("aria-labelledby", "accountSecurityHeading");
    const securityHeading = document.createElement("h4");
    securityHeading.id = "accountSecurityHeading";
    securityHeading.textContent = feedTranslate("Signed-in devices");
    const securityStatus = document.createElement("p");
    securityStatus.className = "account-security-status";
    securityStatus.setAttribute("role", "status");
    securityStatus.setAttribute("aria-live", "polite");
    const securityDevices = document.createElement("div");
    securityDevices.className = "account-security-devices";
    const signOutOthers = document.createElement("button");
    signOutOthers.type = "button";
    signOutOthers.className = "secondary account-security-signout-all";
    signOutOthers.textContent = feedTranslate("Sign out other devices");
    signOutOthers.hidden = true;
    securityPanel.append(securityHeading, securityStatus, securityDevices, signOutOthers);
    // Sigmund sign-in (spec 64 section 5): AI apps connected to this account. Shown only once the API offers it (a 404
    // while sign-in is switched off keeps it hidden). Disconnect ends the app's access at once.
    const appsSection = document.createElement("div");
    appsSection.className = "account-connected-apps";
    appsSection.hidden = true;
    const appsHeading = document.createElement("h4");
    appsHeading.textContent = feedTranslate("Connected apps");
    const appsStatus = document.createElement("p");
    appsStatus.className = "account-security-status";
    appsStatus.setAttribute("role", "status");
    appsStatus.setAttribute("aria-live", "polite");
    const appsList = document.createElement("div");
    appsList.className = "account-security-devices";
    appsSection.append(appsHeading, appsStatus, appsList);
    securityPanel.append(appsSection);
    async function loadConnectedApps() {
      let response, data;
      try {
        response = await fetch("https://api.danzstak.com/auth/connected-apps", { credentials: "include", cache: "no-store" });
        data = await response.json().catch(() => ({}));
      } catch { return; }
      if (response.status === 404) { appsSection.hidden = true; return; }
      appsSection.hidden = false;
      appsList.replaceChildren();
      if (!response.ok) { appsStatus.textContent = data.error || feedTranslate("Account security could not be updated."); return; }
      const apps = Array.isArray(data.apps) ? data.apps : [];
      appsStatus.textContent = apps.length ? "" : feedTranslate("No apps connected.");
      for (const app of apps) {
        const row = document.createElement("div");
        row.className = "account-security-device";
        const copy = document.createElement("span");
        copy.className = "account-security-device-copy";
        const name = document.createElement("strong");
        name.textContent = String(app.app || feedTranslate("An AI app"));
        const detail = document.createElement("small");
        const when = app.connectedAt ? new Date(app.connectedAt).toLocaleDateString(document.documentElement.lang || undefined) : "";
        detail.textContent = [app.host, when && feedFormat("Connected {date}", { date: when })].filter(Boolean).join(" · ");
        copy.append(name, detail);
        const disconnect = document.createElement("button");
        disconnect.type = "button";
        disconnect.className = "secondary";
        disconnect.textContent = feedTranslate("Disconnect");
        disconnect.addEventListener("click", async () => {
          if (!(await window.danzstakConfirm(feedFormat("{app} won't be able to use your DanzStak account any more.", { app: String(app.app || feedTranslate("This app")) }), {
            title: feedTranslate("Disconnect this app?"),
            confirmLabel: feedTranslate("Disconnect"),
            danger: true
          }))) return;
          disconnect.disabled = true;
          try {
            await accountSecurityFetch("/auth/connected-apps/revoke", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: String(app.id || "") }) });
            await loadConnectedApps();
          } catch (error) { appsStatus.textContent = error.message; disconnect.disabled = false; }
        });
        row.append(copy, disconnect);
        appsList.append(row);
      }
    }

    async function accountSecurityFetch(path, options = {}) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(`https://api.danzstak.com${path}`, { credentials: "include", cache: "no-store", ...options, signal: controller.signal });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const error = new Error(data.error || feedTranslate("Account security could not be updated."));
          error.reauthenticationRequired = data.reauthenticationRequired === true;
          error.reauthenticationUrl = data.reauthenticationUrl || "";
          throw error;
        }
        return data;
      } catch (error) {
        if (error.name === "AbortError") throw new Error(feedTranslate("Account security took too long to respond."));
        throw error;
      } finally { clearTimeout(timeout); }
    }

    function showSecurityError(error) {
      securityStatus.replaceChildren(document.createTextNode(error.message));
      if (error.reauthenticationRequired && /^https:\/\/api\.danzstak\.com\/auth\/reauth$/.test(error.reauthenticationUrl)) {
        const reauthenticate = document.createElement("a");
        reauthenticate.className = "secondary";
        reauthenticate.href = error.reauthenticationUrl;
        reauthenticate.textContent = feedTranslate("Sign in again");
        securityStatus.append(document.createTextNode(" "), reauthenticate);
      }
    }

    async function loadAccountSessions() {
      securityStatus.textContent = feedTranslate("Loading signed-in devices…");
      securityDevices.replaceChildren();
      signOutOthers.hidden = true;
      try {
        const data = await accountSecurityFetch("/auth/sessions");
        const devices = Array.isArray(data.devices) ? data.devices : [];
        securityStatus.textContent = devices.length
          ? feedFormat(devices.length === 1 ? "{count} signed-in device." : "{count} signed-in devices.", { count: devices.length })
          : feedTranslate("No active devices were returned.");
        for (const device of devices) {
          const row = document.createElement("div");
          row.className = "account-security-device";
          const copy = document.createElement("span");
          copy.className = "account-security-device-copy";
          const name = document.createElement("strong");
          name.textContent = device.label || feedTranslate("DanzStak session");
          const detail = document.createElement("small");
          const locale = document.documentElement.lang || undefined;
          const lastUsed = Number(device.lastUsedAt) > 0 ? new Date(Number(device.lastUsedAt) * 1000).toLocaleString(locale) : feedTranslate("Unknown");
          const expires = Number(device.expiresAt) > 0 ? new Date(Number(device.expiresAt) * 1000).toLocaleDateString(locale) : feedTranslate("Unknown");
          detail.textContent = feedFormat(device.current ? "This device · Last active {lastUsed} · Expires {expires}" : "Last active {lastUsed} · Expires {expires}", { lastUsed, expires });
          copy.append(name, detail);
          row.append(copy);
          if (!device.current && /^[0-9a-f-]{36}$/i.test(device.deviceId || "")) {
            const revoke = document.createElement("button");
            revoke.type = "button";
            revoke.className = "secondary";
            revoke.textContent = feedTranslate("Sign out");
            revoke.setAttribute("aria-label", feedFormat("Sign out {device}", { device: device.label || feedTranslate("this device") }));
            revoke.addEventListener("click", async () => {
              if (!(await window.danzstakConfirm(feedFormat("This ends the DanzStak session on {device}.", { device: device.label || feedTranslate("this device") }), {
                title: feedTranslate("Sign out this device?"),
                confirmLabel: feedTranslate("Sign out device"),
                danger: true
              }))) return;
              revoke.disabled = true;
              try {
                await accountSecurityFetch(`/auth/sessions/${encodeURIComponent(device.deviceId)}`, { method: "DELETE" });
                await loadAccountSessions();
              } catch (error) { showSecurityError(error); revoke.disabled = false; }
            });
            row.append(revoke);
          }
          securityDevices.append(row);
        }
        signOutOthers.hidden = devices.filter(device => !device.current).length === 0;
      } catch (error) { showSecurityError(error); }
    }

    securityButton.addEventListener("click", () => {
      securityPanel.hidden = !securityPanel.hidden;
      securityButton.setAttribute("aria-expanded", String(!securityPanel.hidden));
      if (!securityPanel.hidden) { loadAccountSessions(); loadConnectedApps(); }
    });
    signOutOthers.addEventListener("click", async () => {
      if (!(await window.danzstakConfirm(feedTranslate("This ends every other active DanzStak session. Your current session stays signed in."), {
        title: feedTranslate("Sign out every other device?"),
        confirmLabel: feedTranslate("Sign out other devices"),
        danger: true
      }))) return;
      signOutOthers.disabled = true;
      try {
        await accountSecurityFetch("/auth/sessions/revoke-others", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        await loadAccountSessions();
      } catch (error) { showSecurityError(error); }
      finally { signOutOthers.disabled = false; }
    });
    const logout = document.createElement("button");
    logout.type = "button"; logout.className = "secondary"; logout.dataset.logout = ""; logout.textContent = "Logout"; logout.setAttribute("aria-label", "Log out of DanzStak");
    const button = document.createElement("button");
    button.className = "primary";
    button.type = "button";
    button.disabled = true;
    button.textContent = "Loading Settings…";
    const accountPreferenceControls = [presenceCheckbox, tagsCheckbox, callAlertsCheckbox, messageAlertsCheckbox, activityAlertsCheckbox];
    accountPreferenceControls.forEach(control => { control.disabled = true; });
    settingsFetch({ credentials: "include", cache: "no-store" }, true)
      .then(response => {
        if (!response.ok) throw new Error("Account settings could not be loaded.");
        return response.json();
      })
      .then(data => {
        if (!isCurrentWorkspace()) return;
        accountPreferenceControls.forEach(control => { control.disabled = false; });
        presenceCheckbox.checked = data.onlineVisible !== false;
        tagsCheckbox.checked = data.allowTags !== false;
        callAlertsCheckbox.checked = data.callAlerts !== false;
        messageAlertsCheckbox.checked = data.messageAlerts !== false;
        activityAlertsCheckbox.checked = data.activityAlerts !== false;
        if (typeof data.reduceMotion === "boolean") {
          motionCheckbox.checked = data.reduceMotion;
          document.documentElement.classList.toggle("reduce-motion", data.reduceMotion);
          cacheDevicePreference("danzstak_reduce_motion", data.reduceMotion ? "1" : "0");
        }
        if (typeof data.dataSaver === "boolean") {
          dataSaverCheckbox.checked = data.dataSaver;
          applyDataSaver(data.dataSaver);
        }
        if ((window.danzstakLanguages || [["en", "English"]]).some(([code]) => code === data.language)) {
          language.value = data.language;
          document.documentElement.lang = data.language;
          cacheDevicePreference("danzstak_language", data.language);
        }
        button.disabled = false;
        button.textContent = "Save Settings";
      })
      .catch(error => {
        if (isCurrentWorkspace()) featureText.textContent = error.message + " Retry before changing privacy preferences.";
        button.disabled = false;
        button.dataset.mode = "retry";
        button.textContent = "Retry Settings";
      });
    button.addEventListener("click", async () => {
      if (button.dataset.mode === "retry") { renderWorkspace("Settings"); return; }
      button.disabled = true;
      saved.Settings = { ...(saved.Settings || {}), notifications: checkbox.checked, reduceMotion: motionCheckbox.checked, dataSaver: dataSaverCheckbox.checked };
      writeSections(saved);
      try {
        const response = await settingsFetch({
          method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
          body: JSON.stringify({ onlineVisible: presenceCheckbox.checked, allowTags: tagsCheckbox.checked, callAlerts: callAlertsCheckbox.checked, messageAlerts: messageAlertsCheckbox.checked, activityAlerts: activityAlertsCheckbox.checked, darkMode: false, reduceMotion: motionCheckbox.checked, dataSaver: dataSaverCheckbox.checked, language: language.value })
        });
        if (!response.ok) throw new Error("Account settings could not be saved.");
        if (isCurrentWorkspace()) featureText.textContent = "Settings saved to your DanzStak account.";
        refreshNotificationCount();
        if (typeof loadOnlineUsers === "function") loadOnlineUsers();
      } catch (error) { if (isCurrentWorkspace()) featureText.textContent = error.message; }
      finally { button.disabled = false; }
    });
    const accountSecurityRow = settingRow("shield", "Account security", securityButton);
    // ACCT (owner 2026-11-30): Delete my account opens its own sheet (assets/account-delete.js).
    const deleteAccountButton = document.createElement("button");
    deleteAccountButton.type = "button";
    deleteAccountButton.className = "secondary settings-delete-account";
    deleteAccountButton.textContent = feedTranslate("Delete");
    deleteAccountButton.setAttribute("aria-label", feedTranslate("Delete my account"));
    deleteAccountButton.addEventListener("click", () => window.danzstakDeleteAccount?.(deleteAccountButton));
    workspace.append(
      heading,
      settingRow("user", "Edit Profile", editProfile),
      settingRow("settings", "Account settings", notifications),
      settingRow("lock", "Privacy center", presence),
      settingRow("edit", "Profile posting and tagging", profilePermissions),
      settingRow("tag", "Allow friends to tag me", tagsCheckbox),
      settingRow("sparkles", "Reduce motion", motionCheckbox),
      settingRow("wifi", "Data saver", dataSaverCheckbox),
      settingRow("globe", "Language", language),
      settingRow("bell", "Phone alerts", alertSettings),
      settingRow("lock", feedTranslate("Blocked members"), blockedMembers),
      settingRow("smartphone", "App and device settings", appSettings),
      settingRow("activity", "Your DanzStak activity", activityButton),
      settingRow("download", "Download my data", exportButton),
      ...(window.danzstakDataDownloadInfo ? [window.danzstakDataDownloadInfo()] : []),
      accountSecurityRow,
      securityPanel,
      settingRow("clock", "Session", sessionInfo),
      settingRow("file", "Legal and privacy", legalLinks),
      settingRow("logout", "Account", logout),
      settingRow("trash", "Delete my account", deleteAccountButton),
      button
    );
    renderBlockedMembers(blockedMembers);
    if (new URLSearchParams(location.search).get("security") === "1") queueMicrotask(() => securityButton.click());
  }
}

const friendsLink = document.querySelector('.menu [data-feature="Friends"]');
if (friendsLink && !document.querySelector('[data-feature="Groups"]')) {
  const groupsLink = document.createElement("a");
  groupsLink.href = "#groups";
  groupsLink.dataset.feature = "Groups";
  groupsLink.textContent = "\uD83D\uDC65 Tribes";
  groupsLink.setAttribute("aria-label", "Tribes");
  friendsLink.insertAdjacentElement("afterend", groupsLink);
}

const workspaceRoutes = new Map(["HQ", "Friends", "Groups", "Photos", "Videos", "Events", "Saved", "Settings", "Notifications"].map(name => [name.toLowerCase(), name]));
const mobileMenuControl = document.querySelector(".mobile-menu-control");
const mobileNavMenu = document.getElementById("mobileNavMenu");
const directMobileDestinations = new Set(["Friends", "Notifications", "HQ", "Events"]);
document.querySelectorAll(".topnav [data-nav-href]").forEach(control => control.addEventListener("click", () => { location.href = control.dataset.navHref; }));
function syncMobileMenuCurrent(menuOpen = document.body.classList.contains("mobile-menu-open")) {
  const workspaceName = featurePanel.dataset.workspaceName || "";
  const representsCurrentScreen = menuOpen || (!featurePanel.hidden && !directMobileDestinations.has(workspaceName));
  if (representsCurrentScreen) mobileMenuControl?.setAttribute("aria-current", "page");
  else mobileMenuControl?.removeAttribute("aria-current");
  mobileMenuControl?.setAttribute("aria-pressed", String(representsCurrentScreen));
}
globalThis.danzstakSyncMobileMenuCurrent = syncMobileMenuCurrent;
// Fix-it 18 (owner 2026-11-17): every screen inside feed.html gets its own browser title, like a real screen change.
const screenTitles = { HQ: "Music HQ", Groups: "Tribes" };
let titleBeforeMenu = "";
function setScreenTitle(name) { const label = screenTitles[name] || name || "Your Mix"; document.title = "DanzStak | " + (window.danzstakTranslate?.(label) || label); }
// Focus goes back to the Menu control the member can see: on phones the tab bar's Menu tab (app-tabs.js), elsewhere the
// header button.
function visibleMenuControl() {
  return [...document.querySelectorAll('[aria-controls="mobileNavMenu"]')].find(control => control.getClientRects().length) || mobileMenuControl;
}
function setMobileMenu(open, { updateHistory = true, fromHistory = false } = {}) {
  const shouldOpen = Boolean(open && matchMedia("(max-width: 700px)").matches);
  if (shouldOpen) globalThis.danzstakActivateMobileScreen?.("menu", { preserveMenu: true });
  const wasOpen = document.body.classList.contains("mobile-menu-open");
  document.body.classList.toggle("mobile-menu-open", shouldOpen);
  if (shouldOpen && !wasOpen) { titleBeforeMenu = document.title; setScreenTitle("Menu"); } else if (!shouldOpen && wasOpen && titleBeforeMenu) { document.title = titleBeforeMenu; titleBeforeMenu = ""; }
  mobileMenuControl?.setAttribute("aria-expanded", String(shouldOpen));
  globalThis.danzstakSyncMobileMenuCurrent?.(shouldOpen);
  if (shouldOpen && updateHistory && history.state?.danzstakMenuOpen !== true) {
    const currentState = history.state && typeof history.state === "object" ? history.state : {};
    history.pushState({ ...currentState, danzstakMenuOpen: true }, "");
  } else if (!shouldOpen && !fromHistory && history.state?.danzstakMenuOpen === true) {
    const nextState = { ...history.state };
    delete nextState.danzstakMenuOpen;
    history.replaceState(nextState, "");
  }
  if (shouldOpen) {
    const focusMenu = () => {
      if (!document.body.classList.contains("mobile-menu-open") || mobileNavMenu?.contains(document.activeElement)) return;
      (mobileNavMenu?.querySelector("[data-menu-close]") || mobileNavMenu?.querySelector("a"))?.focus({ preventScroll: true });
    };
    focusMenu();
    // Route restoration and icon enhancement can finish after the drawer opens.
    // Re-assert focus on the next frame so those startup tasks cannot strand it
    // on the page underneath the modal mobile menu.
    requestAnimationFrame(focusMenu);
  }
  else if (wasOpen) visibleMenuControl()?.focus({ preventScroll: true });
}
function closeMobileMenuFromControl() {
  if (history.state?.danzstakMenuOpen === true) history.back();
  else setMobileMenu(false);
}
mobileMenuControl?.addEventListener("click", () => {
  if (document.body.classList.contains("mobile-menu-open")) closeMobileMenuFromControl();
  else setMobileMenu(true);
});
mobileNavMenu?.querySelector("[data-menu-close]")?.addEventListener("click", closeMobileMenuFromControl);
mobileNavMenu?.addEventListener("click", event => {
  if (document.body.classList.contains("mobile-menu-open") && event.target.closest("a")) setMobileMenu(false);
});
// Any Menu control toggles the menu instead of counting as a tap outside it: the header button and, on phones, the
// shared tab bar's Menu tab (app-tabs.js), which carries aria-controls="mobileNavMenu".
const isMenuControl = target => Boolean(mobileMenuControl?.contains(target) || target?.closest?.('[aria-controls="mobileNavMenu"]'));
document.addEventListener("click", event => {
  if (document.body.classList.contains("mobile-menu-open") && !mobileNavMenu?.contains(event.target) && !isMenuControl(event.target)) closeMobileMenuFromControl();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && document.body.classList.contains("mobile-menu-open")) closeMobileMenuFromControl();
});
const desktopMenuQuery = matchMedia("(min-width: 701px)");
const closeMobileMenuOnDesktop = event => { if (event.matches) setMobileMenu(false); };
if (desktopMenuQuery.addEventListener) desktopMenuQuery.addEventListener("change", closeMobileMenuOnDesktop);
else desktopMenuQuery.addListener(closeMobileMenuOnDesktop);
if (new URLSearchParams(location.search).get("menu") === "1" && matchMedia("(max-width: 700px)").matches) {
  requestAnimationFrame(() => setMobileMenu(true));
}
let notificationDrawerPreviousFocus = null;
let notificationDrawer = null;
let notificationUnderlyingWorkspace = "";
let notificationWorkspacePlaceholder = null;
const notificationFeedView = document.getElementById("newsFeedView");
const usesMobileNotificationHistory = () => matchMedia("(max-width: 700px)").matches;

function closeNotificationDrawer(restoreFocus = true, { fromHistory = false } = {}) {
  if (!notificationDrawer || notificationDrawer.hidden) return false;
  if (!fromHistory && restoreFocus && usesMobileNotificationHistory() && history.state?.danzstakNotificationsOpen === true) {
    history.back();
    return true;
  }
  notificationDrawer.hidden = true;
  dispatchEvent(new CustomEvent("danzstak:notification-drawer", { detail: { open: false } }));
  notificationFeedView.before(featurePanel);
  notificationWorkspacePlaceholder?.remove();
  notificationWorkspacePlaceholder = null;
  const workspaceToRestore = notificationUnderlyingWorkspace;
  notificationUnderlyingWorkspace = "";
  if (workspaceToRestore) openWorkspaceRoute(workspaceToRestore, false);
  else {
    featurePanel.hidden = true;
    notificationFeedView.hidden = false;
    setScreenTitle("");
  }
  notificationControls.forEach(control => {
    control.setAttribute("aria-expanded", "false");
    control.setAttribute("aria-pressed", "false");
  });
  if (location.hash.toLowerCase() === "#notifications") history.replaceState(null, "", location.pathname + location.search);
  else if (history.state?.danzstakNotificationsOpen === true) {
    const nextState = { ...history.state };
    delete nextState.danzstakNotificationsOpen;
    history.replaceState(nextState, "");
  }
  if (restoreFocus) (notificationDrawerPreviousFocus || notificationControls[0])?.focus({ preventScroll: true });
  notificationDrawerPreviousFocus = null;
  return true;
}

function openNotificationDrawer(opener, { updateHistory = true } = {}) {
  setScreenTitle("Notifications");
  document.getElementById("messageDrawer")?.querySelector(".message-drawer-close")?.click();
  setMobileMenu(false);
  document.body.classList.remove("content-only");
  notificationUnderlyingWorkspace = !featurePanel.hidden && featurePanel.dataset.workspaceName !== "Notifications"
    ? featurePanel.dataset.workspaceName || ""
    : "";
  if (notificationUnderlyingWorkspace) {
    notificationWorkspacePlaceholder = featurePanel.cloneNode(true);
    notificationWorkspacePlaceholder.id = "notificationWorkspacePlaceholder";
    notificationWorkspacePlaceholder.setAttribute("aria-hidden", "true");
    notificationWorkspacePlaceholder.setAttribute("inert", "");
    notificationWorkspacePlaceholder.querySelectorAll("[id]").forEach(element => element.removeAttribute("id"));
    featurePanel.before(notificationWorkspacePlaceholder);
    notificationFeedView.hidden = true;
  } else notificationFeedView.hidden = false;
  if (!notificationDrawer) {
    notificationDrawer = document.createElement("section");
    notificationDrawer.id = "notificationDrawer";
    notificationDrawer.className = "notification-drawer";
    notificationDrawer.setAttribute("role", "dialog");
    notificationDrawer.setAttribute("aria-label", feedTranslate("Notifications"));
    notificationDrawer.innerHTML = '<div class="notification-drawer-bar"><strong></strong><button type="button" class="notification-drawer-close">×</button></div><div class="notification-drawer-content"></div>';
    notificationDrawer.querySelector(".notification-drawer-bar strong").textContent = feedTranslate("Notifications");
    notificationDrawer.querySelector(".notification-drawer-close").setAttribute("aria-label", feedTranslate("Close notifications"));
    notificationDrawer.querySelector(".notification-drawer-close").addEventListener("click", () => closeNotificationDrawer());
    notificationDrawer.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); closeNotificationDrawer(); }
    });
    document.body.appendChild(notificationDrawer);
  }
  notificationDrawer.setAttribute("aria-label", feedTranslate("Notifications"));
  notificationDrawer.querySelector(".notification-drawer-bar strong").textContent = feedTranslate("Notifications");
  notificationDrawer.querySelector(".notification-drawer-close").setAttribute("aria-label", feedTranslate("Close notifications"));
  notificationDrawerPreviousFocus = opener || document.activeElement;
  featureHeading.textContent = "Notifications";
  featurePanel.dataset.workspaceName = "Notifications";
  featurePanel.hidden = false;
  notificationDrawer.querySelector(".notification-drawer-content").appendChild(featurePanel);
  notificationDrawer.hidden = false;
  if (updateHistory && usesMobileNotificationHistory() && history.state?.danzstakNotificationsOpen !== true) {
    const currentState = history.state && typeof history.state === "object" ? history.state : {};
    history.pushState({ ...currentState, danzstakNotificationsOpen: true }, "");
  }
  dispatchEvent(new CustomEvent("danzstak:notification-drawer", { detail: { open: true } }));
  notificationControls.forEach(control => {
    control.setAttribute("aria-expanded", "true");
    control.setAttribute("aria-pressed", "true");
  });
  renderWorkspace("Notifications");
  requestAnimationFrame(() => notificationDrawer.querySelector(".notification-drawer-close")?.focus({ preventScroll: true }));
}

function closeMessageDrawerForMobileNavigation() {
  const drawer = document.getElementById("messageDrawer");
  if (!drawer || drawer.hidden || drawer.classList.contains("is-video-call")) return;
  drawer.querySelector(".message-drawer-close")?.click();
}

function activateMobileScreen(screen, { preserveMenu = false } = {}) {
  if (!matchMedia("(max-width: 700px)").matches) return false;
  const nextScreen = String(screen || "home").toLowerCase();
  document.body.dataset.mobileScreen = nextScreen;
  if (!preserveMenu && nextScreen !== "menu" && document.body.classList.contains("mobile-menu-open")) {
    setMobileMenu(false, { fromHistory: true });
  }
  if (nextScreen !== "notifications" && notificationDrawer && !notificationDrawer.hidden) {
    closeNotificationDrawer(false, { fromHistory: true });
  }
  if (nextScreen !== "chat") closeMessageDrawerForMobileNavigation();
  return true;
}
globalThis.danzstakActivateMobileScreen = activateMobileScreen;

document.addEventListener("click", event => {
  if (!notificationDrawer || notificationDrawer.hidden) return;
  if (notificationDrawer.contains(event.target) || notificationControls.some(control => control.contains(event.target))) return;
  closeNotificationDrawer(false);
});

const messageDrawerOpenClicks = new WeakSet();
document.addEventListener("click", event => {
  const drawer = document.getElementById("messageDrawer");
  if (drawer && !drawer.hidden) messageDrawerOpenClicks.add(event);
}, true);
document.addEventListener("click", event => {
  if (!messageDrawerOpenClicks.has(event)) return;
  const drawer = document.getElementById("messageDrawer");
  const launcher = document.getElementById("messagesNav");
  if (!drawer || drawer.hidden || drawer.classList.contains("is-video-call")) return;
  if (drawer.contains(event.target) || launcher?.contains(event.target)) return;
  const clickedControl = event.target.closest?.("a,button,input,select,textarea,[tabindex]");
  if (clickedControl instanceof HTMLElement) messageDrawerPreviousFocus = clickedControl;
  drawer.querySelector(".message-drawer-close")?.click();
});

function openWorkspaceRoute(name, pushHistory = true) {
  if (!workspaceRoutes.has(String(name).toLowerCase())) return false;
  const canonicalName = workspaceRoutes.get(String(name).toLowerCase());
  if (canonicalName === "Notifications" && !usesMobileNotificationHistory()) {
    openNotificationDrawer(notificationControls[0], { updateHistory: pushHistory });
    return true;
  }
  activateMobileScreen(canonicalName);
  if (typeof closeNotificationDrawer === "function") closeNotificationDrawer(false);
  document.body.classList.add("content-only");
  const homeControl = document.querySelector('[data-route="home"]');
  homeControl?.removeAttribute("aria-current");
  homeControl?.setAttribute("aria-pressed", "false");
  document.getElementById("newsFeedView").hidden = true;
  featurePanel.hidden = false;
  const visibleName = screenTitles[canonicalName] || canonicalName; // audit 36 C5: "Music HQ", not "HQ"; Groups → Tribes
  setScreenTitle(canonicalName);
  featureHeading.textContent = visibleName;
  const pageHeading = document.getElementById("pageHeading");
  if (pageHeading) pageHeading.textContent = visibleName;
  featurePanel.dataset.workspaceName = canonicalName;
  globalThis.danzstakSyncMobileMenuCurrent?.(false);
  document.querySelectorAll(".menu a").forEach(link => link.classList.toggle("active", link.dataset.feature === canonicalName));
  document.querySelectorAll("[data-feature]").forEach(control => {
    const active = control.dataset.feature === canonicalName;
    if (control.matches("button")) control.setAttribute("aria-pressed", String(active));
    else if (active) control.setAttribute("aria-current", "page");
    else control.removeAttribute("aria-current");
  });
  renderWorkspace(canonicalName);
  const nextHash = "#" + canonicalName.toLowerCase();
  if (pushHistory && location.hash !== nextHash) history.pushState({ workspace: canonicalName }, "", nextHash);
  featurePanel.scrollIntoView({ behavior: pushHistory ? "smooth" : "auto", block: "start" });
  featureHeading.tabIndex = -1;
  requestAnimationFrame(() => featureHeading.focus({ preventScroll: true }));
  return true;
}

document.querySelectorAll("[data-feature]").forEach(control => {
  const name = control.dataset.feature;
  if (control.matches("a") && workspaceRoutes.has(name.toLowerCase())) control.href = "#" + name.toLowerCase();
  control.addEventListener("click", event => {
    if (!workspaceRoutes.has(name.toLowerCase())) return;
    event.preventDefault();
    if (name === "Notifications" && !usesMobileNotificationHistory() && notificationDrawer && !notificationDrawer.hidden) {
      closeNotificationDrawer();
      return;
    }
    openWorkspaceRoute(name);
  });
});

document.querySelector('[data-route="home"]')?.addEventListener("click", () => closeNotificationDrawer(false), { capture: true });
document.querySelector('[data-route="home"]')?.addEventListener("click", () => { activateMobileScreen("home"); globalThis.danzstakSyncMobileMenuCurrent?.(false); setTimeout(() => setScreenTitle(""), 0); }, { capture: true }); // Fix-it 18: Mix tab leaves Friends/HQ/Events and its title
document.getElementById("messagesNav")?.addEventListener("click", () => activateMobileScreen("chat"), { capture: true });

function restoreWorkspaceRoute() {
  // Back from the Events composer screen closes it and keeps the draft (fix-it 18).
  if (globalThis.danzstakEvents?.closeCreatorFromHistory?.()) return;
  if (matchMedia("(max-width: 700px)").matches && history.state?.danzstakMenuOpen === true) {
    if (!document.body.classList.contains("mobile-menu-open")) setMobileMenu(true, { updateHistory: false, fromHistory: true });
    return;
  }
  if (document.body.classList.contains("mobile-menu-open")) setMobileMenu(false, { fromHistory: true });
  if (usesMobileNotificationHistory() && history.state?.danzstakNotificationsOpen === true) {
    if (!notificationDrawer || notificationDrawer.hidden) openNotificationDrawer(notificationControls[0], { updateHistory: false });
    return;
  }
  if (notificationDrawer && !notificationDrawer.hidden) closeNotificationDrawer(true, { fromHistory: true });
  const requestedView = new URLSearchParams(location.search).get("view")?.trim().toLowerCase() || "";
  const name = workspaceRoutes.get(location.hash.slice(1).toLowerCase()) || workspaceRoutes.get(requestedView);
  if (name) openWorkspaceRoute(name, false);
  else if (!location.hash || location.hash === "#feed" || location.hash.startsWith("#post-")) {
    activateMobileScreen("home");
    setScreenTitle("");
    // The regular Home URL must keep the familiar desktop rails visible.
    // Focused deep links may still remove the rails so a specific post can
    // use the available width, but `?view=feed` is the ordinary Home route.
    document.body.classList.toggle("content-only", location.hash === "#feed" || location.hash.startsWith("#post-"));
    // A post opened from a link keeps a post-sized column on a computer (it was as wide as the window: owner 2026-11-30).
    document.body.classList.toggle("post-link-view", location.hash.startsWith("#post-"));
    const home = document.querySelector('[data-route="home"]');
    home?.setAttribute("aria-pressed", "true");
    if (document.body.classList.contains("content-only")) home?.removeAttribute("aria-current");
    else home?.setAttribute("aria-current", "page");
    featurePanel.hidden = true;
    featurePanel.dataset.workspaceName = "";
    globalThis.danzstakSyncMobileMenuCurrent?.(false);
    document.getElementById("newsFeedView").hidden = false;
    const pageHeading = document.getElementById("pageHeading");
    if (pageHeading) pageHeading.textContent = "Your Mix";
    document.querySelectorAll(".menu a").forEach(link => link.classList.toggle("active", link.getAttribute("href") === "feed.html?view=feed"));
    document.querySelectorAll("[data-feature]").forEach(control => {
      control.removeAttribute("aria-current");
      if (control.matches("button")) control.setAttribute("aria-pressed", "false");
    });
  }
}
addEventListener("popstate", restoreWorkspaceRoute);
restoreWorkspaceRoute();

refreshNotificationCount();
setInterval(refreshNotificationCount, 30000);
window.addEventListener("focus", refreshNotificationCount);

const search = document.querySelector(".search");
search.type = "search";
search.setAttribute("inputmode", "search");
search.setAttribute("aria-label", "Search posts and users");
const compactSearchQuery = typeof matchMedia === "function"
  ? matchMedia("(max-width: 700px)")
  : { matches: false, addEventListener() {} };
function syncSearchPlaceholder() {
  search.placeholder = compactSearchQuery.matches ? "Search" : "Search posts and users";
}
syncSearchPlaceholder();
compactSearchQuery.addEventListener?.("change", syncSearchPlaceholder);
search.setAttribute("aria-controls", "feed");
search.setAttribute("enterkeyhint", "search");
const requestedSearch = new URLSearchParams(location.search).get("q")?.trim() || "";
if (requestedSearch) search.value = requestedSearch.slice(0, 120);
const searchFeedback = document.createElement("p");
searchFeedback.className = "muted feed-search-feedback";
searchFeedback.setAttribute("role", "status");
searchFeedback.hidden = true;
document.getElementById("feed").insertAdjacentElement("beforebegin", searchFeedback);
function filterFeedPosts() {
  const query = search.value.trim().toLowerCase();
  let matchingPosts = 0;
  document.querySelectorAll("#feed .post").forEach(post => {
    const content = post.querySelector(".post-content");
    const author = post.querySelector(".post-header");
    const searchable = content ? `${author?.textContent || ""} ${content.textContent} ${post.querySelector(".shared-post-card")?.textContent || ""}` : post.textContent;
    post.hidden = Boolean(query) && !searchable.toLowerCase().includes(query);
    if (!post.hidden) matchingPosts += 1;
  });
  searchFeedback.hidden = !query;
  searchFeedback.textContent = query
    ? matchingPosts ? `${matchingPosts} matching result${matchingPosts === 1 ? "" : "s"} in Your Mix.` : "No matching posts in Your Mix. Try another search or clear the search box."
    : "";
}
search.addEventListener("input", filterFeedPosts);
window.addEventListener("danzstak:posts-loaded", filterFeedPosts);
window.addEventListener("danzstak:show-search", () => {
  if (!search.value.trim()) return;
  const url = new URL(location.href); url.hash = ""; url.searchParams.set("view", "feed");
  history.replaceState({}, "", url.pathname + url.search); restoreWorkspaceRoute();
});
filterFeedPosts();
if (requestedSearch) {
  requestAnimationFrame(() => search.focus({ preventScroll: true }));
  window.addEventListener("load", () => search.focus({ preventScroll: true }), { once: true });
}

document.querySelector('[data-feature="Music"]')?.remove();
document.querySelectorAll(".story span").forEach(label => {
  if (label.textContent.trim() === "Music Spotlight") label.textContent = "Creator Spotlight";
});
const uploadNotice = document.querySelector(".composer-actions .muted");
if (uploadNotice) uploadNotice.textContent = "Original content only — videos may contain your original music; standalone audio uploads are blocked";

const composerActions = document.querySelector(".composer-actions");
const publishButton = document.getElementById("publishBtn");
if (composerActions && publishButton) {
  const composerPanel = document.getElementById("postComposer");
  const composerText = document.getElementById("postText");
  const applyCollapsedDesktopSizing = collapsed => {
    if (!composerText) return;
    const compact = collapsed && matchMedia("(min-width: 701px)").matches;
    if (compact) {
      composerText.style.setProperty("min-height", "46px", "important");
      composerText.style.setProperty("height", "46px", "important");
    } else {
      composerText.style.removeProperty("min-height");
      composerText.style.removeProperty("height");
    }
  };
  const expandComposer = () => { composerPanel?.classList.add("is-expanded"); applyCollapsedDesktopSizing(false); };
  const collapseComposer = () => {
    if (!composerText?.value.trim() && !window.danzstakSelectedMedia) {
      composerPanel?.classList.remove("is-expanded");
      applyCollapsedDesktopSizing(true);
    }
  };
  composerText?.addEventListener("focus", expandComposer);
  composerText?.addEventListener("input", expandComposer);
  if (composerText?.value.trim()) expandComposer(); else collapseComposer();
  addEventListener("resize", () => applyCollapsedDesktopSizing(!composerPanel?.classList.contains("is-expanded")), { passive: true });
  composerPanel?.querySelector(".post-location-picker")?.addEventListener("toggle", event => {
    if (event.currentTarget.open) expandComposer();
  });

  const certification = document.createElement("label");
  certification.className = "original-content-certification";
  certification.style.display = "flex";
  certification.style.alignItems = "flex-start";
  certification.style.gap = "9px";
  certification.style.marginTop = "12px";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.id = "originalContentCertification";
  certification.append(checkbox, document.createTextNode("I certify this is entirely my original content, including any music inside a video, and authorize sharing through DanzStak."));
  const certificationError = document.createElement("p");
  certificationError.className = "certification-error";
  certificationError.textContent = "Required: confirm that you own this content before posting.";
  certificationError.hidden = true;
  composerActions.parentElement.insertBefore(certification, composerActions);
  composerActions.parentElement.insertBefore(certificationError, composerActions);
  checkbox.addEventListener("change", () => {
    certificationError.hidden = checkbox.checked;
    certification.classList.toggle("certification-required", !checkbox.checked);
  });
  publishButton.addEventListener("click", event => {
    if (checkbox.checked) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    certificationError.hidden = false;
    certification.classList.add("certification-required");
    certification.scrollIntoView({ behavior: "smooth", block: "center" });
    checkbox.focus();
  }, true);

  const mediaTools = document.createElement("div");
  mediaTools.className = "composer-media-tools";
  mediaTools.style.display = "flex";
  mediaTools.style.gap = "10px";
  mediaTools.style.flexWrap = "wrap";
  mediaTools.style.marginTop = "12px";
  const preview = document.createElement("div");
  preview.className = "composer-media-preview";
  preview.style.marginTop = "12px";
  let selectedMedia = null;

  function mediaPicker(label, accept, kind, maxBytes) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary";
    button.classList.add("composer-media-button", `composer-media-${kind}`);
    // Owner 2026-11-25 ("baby proof": an Italian tester couldn't find how to post a video; "The picture and video icons
    // need to change as well"): a picture (green) and a video camera (orange), each with its word under it.
    button.innerHTML = kind === "image"
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></svg><span class="composer-media-word">Photo</span>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg><span class="composer-media-word">Video</span>';
    button.setAttribute("aria-label", label);
    button.title = label;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.hidden = true;
    if (kind === "image") input.dataset.trimScreenshots = ""; // spec 46: a screenshot becomes the photo inside it
    // Owner 2026-11-22: several photos at once, up to 20 in one post (post-photos.js).
    if (kind === "image") input.multiple = true;
    button.addEventListener("click", () => { expandComposer(); input.click(); });
    input.addEventListener("change", () => {
      let file = input.files[0], more = [];
      if (!file) return;
      if (kind === "image" && input.files.length > 1 && window.danzstakPostPhotos) {
        const { photos, dropped } = window.danzstakPostPhotos.pick(input.files);
        if (dropped) showAppFeedback(window.danzstakPostPhotos.tooMany());
        if (photos.length) [file, ...more] = photos;
      }
      if (!file.type.startsWith(kind + "/") || (maxBytes && file.size > maxBytes)) {
        input.value = "";
        showAppFeedback(maxBytes
          ? `${label} must be a supported ${kind} file smaller than ${Math.round(maxBytes / 1048576)} MB.`
          : `${label} must be a supported ${kind} file.`, { urgent: true });
        return;
      }
      if (selectedMedia?.url) URL.revokeObjectURL(selectedMedia.url);
      selectedMedia?.more?.forEach(item => URL.revokeObjectURL(item.url));
      selectedMedia = { file, kind, url: URL.createObjectURL(file), more: more.map(photo => ({ file: photo, url: URL.createObjectURL(photo) })) };
      window.danzstakSelectedMedia = selectedMedia;
      const storyToggle = document.getElementById("shareToStory");
      if (storyToggle) {
        storyToggle.disabled = false;
        storyToggle.checked = true;
        storyToggle.dataset.hasMedia = "true";
        storyToggle.closest("label")?.removeAttribute("title");
      }
      const reelsToggle = document.getElementById("shareToReels");
      if (reelsToggle) {
        reelsToggle.disabled = kind !== "video";
        reelsToggle.checked = kind === "video";
        if (kind === "video") reelsToggle.closest("label")?.removeAttribute("title");
      }
      const media = document.createElement(kind === "image" ? "img" : "video");
      media.src = selectedMedia.url;
      media.style.maxWidth = "100%";
      media.style.maxHeight = "420px";
      media.style.borderRadius = "10px";
      if (kind === "video") media.controls = true;
      preview.replaceChildren(media);
      if (selectedMedia.more.length) {
        // Several photos: one row of squares with the count (they post as one swipeable photo post).
        const strip = document.createElement("div");
        strip.className = "post-photos-picked";
        for (const url of [selectedMedia.url, ...selectedMedia.more.map(item => item.url)]) {
          const thumb = document.createElement("img");
          thumb.src = url; thumb.alt = "";
          strip.append(thumb);
        }
        const count = document.createElement("p");
        count.className = "post-photos-picked-count";
        count.textContent = (window.danzstakTranslate?.("{count} photos") || "{count} photos").replace("{count}", String(selectedMedia.more.length + 1));
        preview.replaceChildren(strip, count);
      }
      if (kind === "video") {
        const scanStatus = document.createElement("p");
        scanStatus.className = "copyright-scan-status";
        scanStatus.textContent = isLocalHost() ? "Rights certification: local preview only" : "Rights certification required; automated content matching is not currently available.";
        preview.appendChild(scanStatus);
      }
      // Owner 2026-11-22: the member chooses the album the photos or video go into (default: Mobile/Computer uploads).
      const albumChoice = window.danzstakPostPhotos?.albumChoice?.();
      if (albumChoice) { selectedMedia.albumChoice = albumChoice; preview.appendChild(albumChoice.element); }
      const aiChoice = kind === "image" ? window.danzstakPostPhotos?.aiChoice?.() : null;
      if (aiChoice) { selectedMedia.aiChoice = aiChoice; preview.appendChild(aiChoice.element); }
    });
    mediaTools.append(button, input);
  }

  mediaPicker("Photo", "image/jpeg,image/png,image/webp,image/gif", "image", null);
  mediaPicker("Video", "video/mp4,video/webm,video/quicktime", "video", 100 * 1024 * 1024);
  composerActions.parentElement.insertBefore(mediaTools, certification);
  composerActions.parentElement.insertBefore(preview, certification);

  window.addEventListener("danzstak:post-published", event => {
    if (isLocalHost() || !selectedMedia || selectedMedia.url !== event.detail?.mediaUrl) return;
    preview.replaceChildren();
    selectedMedia = null;
    window.danzstakSelectedMedia = null;
    const storyToggle = document.getElementById("shareToStory");
    if (storyToggle) {
      storyToggle.checked = false;
      storyToggle.disabled = true;
      storyToggle.dataset.hasMedia = "false";
    }
    const reelsToggle = document.getElementById("shareToReels");
    if (reelsToggle) { reelsToggle.checked = false; reelsToggle.disabled = true; }
    collapseComposer();
  });

  if (isLocalHost()) {
    publishButton.addEventListener("click", event => {
      if (!checkbox.checked) return;
      const composer = document.getElementById("postText");
      const text = composer.value.trim();
      if (!text && !selectedMedia) {
        event.preventDefault();
        event.stopImmediatePropagation();
        composer.focus();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      const post = document.createElement("article");
      post.className = "post";
      post.dataset.audience = "public";
      post.dataset.postId = crypto.randomUUID();
      post.dataset.isOwner = "true";
      const header = document.createElement("div");
      header.className = "post-header";
      header.textContent = "You";
      const time = document.createElement("div");
      time.className = "post-time";
      time.textContent = "Just now";
      header.appendChild(time);
      const body = document.createElement("p");
      body.className = "post-content";
      body.textContent = text;
      const mediaForPost = selectedMedia;
      let mediaElement = null;
      let mediaBadge = null;
      if (mediaForPost) {
        mediaElement = document.createElement(mediaForPost.kind === "image" ? "img" : "video");
        mediaElement.src = mediaForPost.url;
        mediaElement.style.width = "100%";
        mediaElement.style.maxHeight = "560px";
        mediaElement.style.objectFit = "contain";
        mediaElement.style.borderRadius = "10px";
        if (mediaForPost.kind === "video") {
          mediaElement.controls = true;
          mediaBadge = document.createElement("p");
          mediaBadge.className = "copyright-scan-status";
          mediaBadge.textContent = "Rights certification: local preview only";
        }
      }
      const actions = document.createElement("div");
      actions.className = "post-actions";
      const like = document.createElement("button");
      like.type = "button";
      like.className = "likeBtn";
      // Owner 12 Dec ("you find a funky button change it"): the kit's drawn icons, as in Mix, not ♡ and 💬 text.
      const drawn = name => { const span = document.createElement("span"); span.className = "reaction-icon"; span.setAttribute("aria-hidden", "true"); if (window.danzstakPostIcon) span.append(window.danzstakPostIcon(name)); return span; };
      like.append(drawn("thumbs-up"));
      like.setAttribute("aria-label", "Like post");
      like.setAttribute("aria-pressed", "false");
      like.title = "Like post";
      const comment = document.createElement("button");
      comment.type = "button";
      comment.className = "commentBtn";
      comment.append(drawn("message-circle"));
      comment.setAttribute("aria-label", "Comment on post");
      comment.title = "Comment on post";
      actions.append(like, comment);
      const comments = document.createElement("div");
      comments.className = "comments";
      comments.hidden = true;
      const commentInput = document.createElement("input");
      commentInput.type = "text";
      commentInput.setAttribute("inputmode", "text");
      commentInput.setAttribute("aria-label", "Write a comment");
      commentInput.setAttribute("enterkeyhint", "send");
      commentInput.placeholder = "Write a comment and press Enter";
      const commentList = document.createElement("div");
      commentList.className = "commentList";
      comments.append(commentInput, commentList);
      post.append(header, body);
      if (mediaElement) post.appendChild(mediaElement);
      if (mediaBadge) post.appendChild(mediaBadge);
      post.append(actions, comments);
      document.getElementById("feed").prepend(post);
      preview.replaceChildren();
      selectedMedia = null;
      window.danzstakSelectedMedia = null;
      const storyToggle = document.getElementById("shareToStory");
      if (storyToggle) {
        storyToggle.checked = false;
        storyToggle.disabled = true;
        storyToggle.dataset.hasMedia = "false";
      }
      composer.value = "";
      checkbox.checked = false;
      document.getElementById("feedStatus").textContent = "Saved in local development mode.";
    }, true);
  }
}

// A Save from the full-screen rail (media-actions.js, directive F1a) shows on the post's own Save in Mix too.
addEventListener("danzstak:post-saved", event => {
  const post = document.querySelector(`.post[data-post-id="${CSS.escape(String(event.detail?.postId || ""))}"]`);
  if (!post) return;
  post.dataset.saved = String(event.detail.saved === true);
  paintPostSaveButton(post);
});

function addShareButton(post) {
  const actions = post.querySelector(".post-actions");
  if (!actions || actions.querySelector(".shareBtn")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "shareBtn";
  const shareIcon = document.createElement("span");
  shareIcon.className = "reaction-icon";
  shareIcon.setAttribute("aria-hidden", "true");
  const shareSvg = window.danzstakIcons?.create?.("share");
  if (shareSvg) shareIcon.appendChild(shareSvg); else shareIcon.textContent = "↗";
  const shareCount = document.createElement("span");
  shareCount.className = "reaction-count";
  shareCount.setAttribute("aria-hidden", "true");
  shareCount.textContent = String(Math.max(0, Number(post.dataset.shareCount) || 0));
  // Owner 13 Dec 2026: "I have shared this a couple of times and the share count doesn't go up". The number follows the
  // post's data-share-count, which the server's count fills and each share raises (post-sharing.js).
  if (typeof MutationObserver === "function") new MutationObserver(() => { shareCount.textContent = String(Math.max(0, Number(post.dataset.shareCount) || 0)); }).observe(post, { attributes: true, attributeFilter: ["data-share-count"] });
  button.appendChild(shareIcon);
  button.appendChild(shareCount);
  button.setAttribute("aria-label", "Share post");
  button.title = "Share post";
  button.addEventListener("click", async () => {
    if ((post.dataset.audience || "public") !== "public") {
      showAppFeedback("Only Public posts can be shared outside DanzStak.", { urgent: true });
      return;
    }
    if (window.danzstakSharePost) { window.danzstakSharePost(post); return; }
    const content = post.querySelector(".post-content")?.textContent.trim() || "DanzStak post";
    const shareUrl = postPermalink(post);
    const shareData = { title: "DanzStak", text: content.slice(0, 200), url: shareUrl };
    button.disabled = true;
    let status = post.querySelector(".post-share-status");
    if (!status) { status = document.createElement("p"); status.className = "post-share-status"; status.setAttribute("role", "status"); actions.after(status); }
    const showLink = () => {
      status.textContent = "Copy this link to share: ";
      const link = document.createElement("a"); link.href = shareUrl; link.textContent = shareUrl; status.appendChild(link);
    };
    showLink();
    try {
      if (navigator.share) {
        try { await navigator.share(shareData); return; }
        catch (error) { if (error.name === "AbortError") return; }
      }
      let copyTimer;
      try {
        await Promise.race([navigator.clipboard.writeText(shareUrl), new Promise((_, reject) => { copyTimer = setTimeout(() => reject(new Error("Clipboard timed out")), 3000); })]);
        status.textContent = "Link copied. Paste it wherever you want to share.";
      } catch { showLink(); }
      finally { clearTimeout(copyTimer); }
    } finally { button.disabled = false; }
  });
  actions.appendChild(button);
}

function paintPostSaveButton(post) {
  const button = post.querySelector(".saveBtn");
  if (!button) return;
  const saved = post.dataset.saved === "true";
  button.textContent = saved ? "Saved" : "Save";
  button.setAttribute("aria-label", saved ? "Remove post from Saved" : "Save post");
  button.setAttribute("aria-pressed", String(saved));
  button.title = saved ? "Remove from Saved" : "Save post";
  button.dataset.icon = "bookmark";
  window.danzstakIcons?.upgrade?.(button);
}

function addSaveButton(post) {
  const actions = post.querySelector(".post-actions");
  if (!actions || actions.querySelector(".saveBtn")) return;
  const preferences = readPostPreferences()[String(post.dataset.postId || "")] || {};
  post.dataset.saved = String(preferences.saved === true);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "saveBtn";
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    const next = post.dataset.saved !== "true";
    button.disabled = true;
    try {
      await updatePostPreference(post, { saved: next });
      post.dataset.saved = String(next);
      paintPostSaveButton(post);
      const savedList = featurePanel.querySelector(".saved-posts");
      if (!featurePanel.hidden && savedList) renderSavedPosts(savedList);
      let status = post.querySelector(".post-save-status");
      if (!status) { status = document.createElement("p"); status.className = "post-save-status"; status.setAttribute("role", "status"); actions.after(status); }
      status.textContent = next ? "Post saved. Find it under Saved." : "Post removed from Saved.";
    } catch (error) {
      let status = post.querySelector(".post-save-status");
      if (!status) { status = document.createElement("p"); status.className = "post-save-status"; status.setAttribute("role", "status"); actions.after(status); }
      status.textContent = error.message || "This post could not be saved. Try again.";
    } finally { button.disabled = false; }
  });
  actions.appendChild(button);
  paintPostSaveButton(post);
}

function postPermalink(post) {
  const url = new URL("feed.html", location.href);
  url.search = "";
  url.hash = post.dataset.postId ? "post-" + post.dataset.postId : "";
  return url.href;
}

async function postActionFetch(path, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch("https://api.danzstak.com" + path, { ...options, signal: controller.signal }); }
  catch (error) {
    if (error.name === "AbortError") throw new Error("DanzStak is taking too long to respond. Try again.");
    throw new Error("DanzStak cannot update this post right now. Check your connection and try again.");
  } finally { clearTimeout(timeout); }
}


const changedPostPreferenceFields = new Map();
// Audit A4 (2026-11-19): `var`, not `let`. restoreWorkspaceRoute() runs at load (above) and can open Saved, which
// reads post preferences before this line has run; a `let` was still in its temporal dead zone and Saved crashed.
// eslint-disable-next-line no-var
var volatilePostPreferences;
volatilePostPreferences = volatilePostPreferences || {};
function mergeRemotePostPreferences(postId, current, remote) {
  const merged = { ...(current || {}) };
  const changed = changedPostPreferenceFields.get(postId);
  for (const [name, values] of Object.entries(remote)) {
    if (!changed?.has(name)) merged[name] = values.has(postId);
  }
  return merged;
}

function readPostPreferences() {
  try { return { ...JSON.parse(localStorage.getItem(postPreferencesKey) || "{}"), ...volatilePostPreferences }; }
  catch { return { ...volatilePostPreferences }; }
}

async function updatePostPreference(post, changes) {
  const postId = String(post.dataset.postId || "");
  if (!postId) return;
  if (!isLocalHost()) {
    const remoteNames = { pinned: "pinned", saved: "saved", notificationsOff: "muted" };
    for (const [name, enabled] of Object.entries(changes)) {
      if (!remoteNames[name] || typeof enabled !== "boolean") continue;
      const response = await postActionFetch("/settings/posts", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, preference: remoteNames[name], enabled })
      });
      if (!response.ok) throw new Error("This post preference could not be saved. Please try again.");
    }
  }
  const preferences = readPostPreferences();
  const changed = changedPostPreferenceFields.get(postId) || new Set();
  Object.keys(changes).forEach(name => changed.add(name));
  changedPostPreferenceFields.set(postId, changed);
  preferences[postId] = { ...(preferences[postId] || {}), ...changes };
  try { localStorage.setItem(postPreferencesKey, JSON.stringify(preferences)); volatilePostPreferences = {}; }
  catch { volatilePostPreferences = preferences; }
}

const hiddenPostKey = "danzstak-hidden-posts";
const recentlyHiddenPostIds = new Set();
let hiddenPostIds;
try { hiddenPostIds = new Set(JSON.parse(localStorage.getItem(hiddenPostKey) || "[]").map(String)); }
catch { hiddenPostIds = new Set(); }

function applyHiddenPosts(root = document) {
  root.querySelectorAll?.(".post[data-post-id]").forEach(post => {
    if (hiddenPostIds.has(String(post.dataset.postId))) post.remove();
  });
}

async function hidePostForAccount(post) {
  const postId = String(post.dataset.postId || "");
  if (!postId) { post.remove(); return; }
  if (!isLocalHost()) {
    const response = await postActionFetch("/settings/posts", {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId, preference: "hidden", enabled: true })
    });
    if (!response.ok) throw new Error("This post could not be hidden from your account. Please try again.");
  }
  hiddenPostIds.add(postId);
  recentlyHiddenPostIds.add(postId);
  try { localStorage.setItem(hiddenPostKey, JSON.stringify([...hiddenPostIds])); } catch {}
  post.remove();
  window.dispatchEvent(new CustomEvent("danzstak:posts-loaded", { detail: { posts: window.danzstakLoadedPosts || [] } }));
}

// After signing in, this list is only on the server: a failed try is asked again, or removed posts come back into Mix.
async function loadPostSettings(tries = 3) {
  for (let left = tries; left > 0; left -= 1) {
    const response = await postActionFetch("/settings/posts", { credentials: "include", cache: "no-store" }).catch(() => null);
    if (response?.ok) return response.json();
    if (left > 1) await new Promise(done => setTimeout(done, 2000));
  }
  return null;
}
if (!isLocalHost()) loadPostSettings()
  .then(data => {
    if (!data) return;
    hiddenPostIds = new Set([...(data.hidden || data.postIds || []).map(String), ...recentlyHiddenPostIds]);
    try { localStorage.setItem(hiddenPostKey, JSON.stringify([...hiddenPostIds])); } catch { /* Account settings still apply when browser storage is unavailable. */ }
    const preferences = readPostPreferences();
    const remote = { pinned: new Set((data.pinned || []).map(String)), saved: new Set((data.saved || []).map(String)), notificationsOff: new Set((data.muted || []).map(String)) };
    const preferenceIds = new Set([
      ...Object.keys(preferences),
      ...Object.values(remote).flatMap(ids => [...ids]),
      ...[...document.querySelectorAll(".post[data-post-id]")].map(post => String(post.dataset.postId))
    ]);
    for (const postId of preferenceIds) preferences[postId] = mergeRemotePostPreferences(postId, preferences[postId], remote);
    try { localStorage.setItem(postPreferencesKey, JSON.stringify(preferences)); volatilePostPreferences = {}; }
    catch { volatilePostPreferences = preferences; }
    applyHiddenPosts();
    window.dispatchEvent(new CustomEvent("danzstak:posts-loaded", { detail: { posts: window.danzstakLoadedPosts || [] } }));
    document.querySelectorAll(".post[data-post-id]").forEach(post => {
      post.querySelector(".post-menu-toggle")?.remove();
      post.querySelector(".post-options-menu")?.remove();
      addPostDeleteButton(post);
    });
    const savedList = featurePanel.querySelector(".saved-posts");
    if (!featurePanel.hidden && savedList) renderSavedPosts(savedList);
  })
  .catch(() => {});

function openPostReportDialog(post, opener) {
  document.querySelector(".post-report-dialog")?.remove();
  const dialog = document.createElement("dialog");
  dialog.className = "post-report-dialog";
  const titleId = "postReportTitle-" + crypto.randomUUID();
  dialog.setAttribute("aria-labelledby", titleId);
  dialog.innerHTML = `
    <form method="dialog">
      <h2 id="${titleId}">Report post</h2>
      <p>Tell DanzStak about a copyright or safety concern. Reports are saved for moderation review.</p>
      <label>Reason
        <select name="reason" required>
          <option value="copyright">Copyright infringement</option>
          <option value="hate_speech">Hate speech</option>
          <option value="harassment">Harassment</option>
          <option value="violence">Violence or threats</option>
          <option value="spam">Spam or deception</option>
          <option value="other">Other concern</option>
        </select>
      </label>
      <label>Details <small>(optional)</small>
        <textarea name="details" maxlength="500" rows="4" placeholder="Describe the concern without including private information."></textarea>
      </label>
      <p class="post-report-status" role="status" aria-live="polite"></p>
      <div class="post-report-actions"><button value="cancel">Cancel</button><button type="button" class="primary post-report-submit">Submit report</button></div>
    </form>`;
  document.body.appendChild(dialog);
  dialog.addEventListener("close", () => { dialog.remove(); if (opener?.isConnected) opener.focus({ preventScroll: true }); }, { once: true });
  dialog.querySelector(".post-report-submit").addEventListener("click", async event => {
    const button = event.currentTarget, status = dialog.querySelector(".post-report-status");
    button.disabled = true;
    status.textContent = "Submitting report…";
    try {
      const response = await postActionFetch("/reports", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId: post.dataset.postId, reason: dialog.querySelector('[name="reason"]').value, details: dialog.querySelector('[name="details"]').value.trim() })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "The report could not be submitted.");
      dialog.querySelector("form").innerHTML = `<h2 id="${titleId}">Report submitted</h2><p>Thank you. DanzStak saved your report for moderation review.</p><div class="post-report-actions"><button value="done" class="primary">Done</button></div>`;
      dialog.querySelector("button[value=done]").focus();
    } catch (error) {
      status.textContent = error.message;
      button.disabled = false;
    }
  });
  dialog.showModal();
  dialog.querySelector('[name="reason"]').focus();
}

function updateLoadedPost(postId, changes) {
  if (!postId || !Array.isArray(window.danzstakLoadedPosts)) return;
  window.danzstakLoadedPosts = window.danzstakLoadedPosts.map(post => post.postId === postId ? { ...post, ...changes } : post);
  window.dispatchEvent(new CustomEvent("danzstak:posts-loaded", { detail: { posts: window.danzstakLoadedPosts } }));
}

function addPostDeleteButton(post) {
  const actions = post.querySelector(".post-actions");
  if (!actions || post.querySelector(".post-menu-toggle")) return;
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "post-menu-toggle";
  toggle.dataset.icon = "more";
  toggle.setAttribute("aria-label", "Post options");
  toggle.setAttribute("aria-expanded", "false");
  const menu = document.createElement("div");
  menu.className = "post-options-menu";
  menu.id = "post-options-" + (post.dataset.postId || crypto.randomUUID());
  menu.setAttribute("role", "menu");
  toggle.setAttribute("aria-controls", menu.id);
  toggle.setAttribute("aria-haspopup", "menu");
  menu.hidden = true;
  const handle = document.createElement("div");
  handle.className = "post-options-handle";
  handle.setAttribute("aria-hidden", "true");
  menu.appendChild(handle);
    let history = (() => { try { const value = JSON.parse(post.dataset.editHistory || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } })();
    const preferences = readPostPreferences()[String(post.dataset.postId || "")] || {};
    const owner = post.dataset.isOwner === "true";
    const audienceBadge = post.querySelector(".post-audience");
    // The badge's text is in the member's language, so read the audience from its data attribute (LANG sweep).
    const audienceKey = audienceBadge?.dataset.audience || post.dataset.audience || "public";
    post.dataset.privacySetting = String(audienceKey === "private" ? 0 : audienceKey === "friends" ? 1 : 2);
  post.dataset.pinned = String(preferences.pinned === true);
  post.dataset.saved = String(preferences.saved === true);
  paintPostSaveButton(post);
  post.dataset.notificationsOff = String(preferences.notificationsOff === true);
  const serverCommentSetting = Number(post.dataset.commentSetting);
  post.dataset.commentSetting = String(Number.isInteger(serverCommentSetting) ? serverCommentSetting : Number(preferences.commentSetting) || 0);
  if (Number(post.dataset.commentSetting) === 2) post.querySelector(".commentBtn")?.setAttribute("disabled", "");
  if (preferences.pinned === true && post.parentElement) post.parentElement.prepend(post);

  function removePostFromThisFeed() {
    return hidePostForAccount(post);
  }

  const optionIcons = {
    "Pin post": "⌖", "Save post": "♡", "View edit history": "↶", "Edit post": "✎",
    "Who can comment?": "◯", "Edit privacy": "◉", "Move to archive": "▰",
    "Move to trash": "🗑️", "Delete post": "🗑️", "Remove from My Mix": "🗑️", "Turn off notifications": "♧", "Copy link": "⧉"
  };

  function option(title, description, handler) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "post-option-row";
    button.setAttribute("role", "menuitem");
    button.setAttribute("aria-label", title);
    if (title === "Delete post") button.classList.add("post-option-danger");
    const icon = document.createElement("span");
    icon.className = "post-option-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = optionIcons[title] || "•";
    const copy = document.createElement("span");
    copy.className = "post-option-copy";
    const strong = document.createElement("strong");
    strong.textContent = title;
    copy.appendChild(strong);
    if (description) {
      const small = document.createElement("small");
      small.textContent = description;
      copy.appendChild(small);
    }
    button.append(icon, copy);
    button.addEventListener("click", async () => {
      if (button.disabled) return;
      button.disabled = true;
      try {
        await handler(button);
        if (openPostMenu?.menu === menu) closePostMenu({ focus: menu.contains(document.activeElement) });
      } catch (error) { showAppFeedback(error.message || "This action could not be saved. Please try again.", { urgent: true }); }
      finally { button.disabled = false; }
    });
    menu.appendChild(button);
    return button;
  }

  const pinOption = option("Pin post", "Keep this post at the top of Your Mix.", async button => {
    const pinned = post.dataset.pinned === "true";
    await updatePostPreference(post, { pinned: !pinned });
    post.dataset.pinned = String(!pinned);
    button.querySelector("strong").textContent = pinned ? "Pin post" : "Unpin post";
    if (!pinned) post.parentElement.prepend(post);
  });
  const saveOption = option("Save post", "Add this to your saved items.", async button => {
    const saved = post.dataset.saved === "true";
    await updatePostPreference(post, { saved: !saved });
    post.dataset.saved = String(!saved);
    button.querySelector("strong").textContent = saved ? "Save post" : "Unsave post";
    paintPostSaveButton(post);
  });
  if (preferences.pinned === true) pinOption.querySelector("strong").textContent = "Unpin post";
  if (preferences.saved === true) saveOption.querySelector("strong").textContent = "Unsave post";
  option("View edit history", "See changes made to this post.", () => {
    openInfoDialog({
      title: "Edit history",
      content: history.length ? history.map((item, index) => `${index + 1}. ${new Date(item.editedAt).toLocaleString()}\n${item.content}`).join("\n\n") : "This post has not been edited."
    });
  });
  option("Edit post", "Change your post text.", () => {
    const body = post.querySelector(".post-content");
    if (!body) return;
    let editor = post.querySelector(".post-inline-editor");
    if (!editor) {
      editor = document.createElement("div");
      editor.className = "post-inline-editor";
      const textarea = document.createElement("textarea");
      textarea.setAttribute("aria-label", "Edit post text");
      const placeInput = document.createElement("input"); placeInput.type = "text"; placeInput.maxLength = 120; placeInput.className = "edit-post-location"; placeInput.setAttribute("aria-label", "Location (optional)"); placeInput.placeholder = "Location (optional)";
      const controls = document.createElement("div");
      controls.className = "post-inline-editor-actions";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = "Cancel";
      const save = document.createElement("button");
      save.type = "button";
      save.className = "primary";
      save.textContent = "Save changes";
      cancel.addEventListener("click", () => { editor.hidden = true; });
      save.addEventListener("click", async () => {
        const updated = textarea.value.trim();
        if (!updated) {
          textarea.setCustomValidity("Post text cannot be empty.");
          textarea.reportValidity();
          return;
        }
        textarea.setCustomValidity("");
        const updatedLocation = placeInput.value.trim();
        if (updated === body.textContent.trim() && updatedLocation === (post.dataset.location || "")) { editor.hidden = true; return; }
        save.disabled = true;
        const postId = post.dataset.postId;
        if (postId && !location.hostname.match(/^(127\.0\.0\.1|localhost)$/)) {
          try {
            const response = await postActionFetch("/secure-posts/" + encodeURIComponent(postId), {
              method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ content: updated, location: updatedLocation })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error();
            history = Array.isArray(data.editHistory) ? data.editHistory : history;
            post.dataset.editHistory = JSON.stringify(history);
          } catch {
            showAppFeedback("The edited post could not be saved. Please try again.", { urgent: true });
            save.disabled = false;
            return;
          }
        }
        body.textContent = updated;
        window.danzstakLinkifyUserText?.(body);
        updateLoadedPost(postId, { content: updated, location: updatedLocation, editHistory: history });
        post.dataset.location = updatedLocation;
        let place = post.querySelector(".post-location");
        if (updatedLocation) { const fresh = window.danzstakPostPlace?.(updatedLocation); if (fresh) { if (place) place.replaceWith(fresh); else post.querySelector(".post-author-details")?.appendChild(fresh); } }
        else place?.remove();
        post.dataset.edited = "true";
        editor.hidden = true;
        save.disabled = false;
      });
      controls.append(cancel, save);
      editor.append(textarea, placeInput, controls);
      body.insertAdjacentElement("afterend", editor);
    }
    const textarea = editor.querySelector("textarea");
    textarea.value = body.textContent.trim();
    editor.querySelector(".edit-post-location").value = post.dataset.location || "";
    editor.hidden = false;
    requestAnimationFrame(() => { textarea.focus(); textarea.setSelectionRange(textarea.value.length, textarea.value.length); });
  });
  const commentOption = option("Who can comment?", "Everyone", async button => {
    const values = ["Everyone", "Friends", "Comments off"];
    const policies = ["everyone", "friends", "off"];
    const current = Number(post.dataset.commentSetting || 0);
    const next = (current + 1) % values.length;
    const postId = post.dataset.postId;
    button.disabled = true;
    if (postId && !isLocalHost()) {
      try {
        const response = await postActionFetch("/secure-posts/" + encodeURIComponent(postId), {
          method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ commentPolicy: policies[next] })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Comment setting could not be saved");
      } catch (error) { showAppFeedback(error.message, { urgent: true }); button.disabled = false; return; }
    }
    post.dataset.commentSetting = String(next);
    await updatePostPreference(post, { commentSetting: next });
    button.querySelector("small").textContent = values[next];
    post.querySelector(".commentBtn").disabled = next === 2;
    button.disabled = false;
  });
  commentOption.querySelector("small").textContent = ["Everyone", "Friends", "Comments off"][Number(post.dataset.commentSetting) || 0];
    const privacyOption = option("Edit privacy", ["Just me", "Friends", "Public"][Number(post.dataset.privacySetting) || 0], async button => {
      const values = ["Just me", "Friends", "Public"];
      const audiences = ["private", "friends", "public"];
      const current = Number(post.dataset.privacySetting || 0);
      const selected = await openChoiceDialog({
        title: "Edit privacy",
        description: "Choose who can see this post.",
        selected: audiences[current],
        choices: values.map((label, index) => ({ label, value: audiences[index] }))
      });
      if (!selected) return;
      const next = audiences.indexOf(selected);
      if (next === current) return;
      const postId = post.dataset.postId;
      button.disabled = true;
      if (postId && !location.hostname.match(/^(127\.0\.0\.1|localhost)$/)) {
        try {
          const response = await postActionFetch("/secure-posts/" + encodeURIComponent(postId), {
            method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content: post.querySelector(".post-content")?.textContent.trim() || "Shared media", audience: audiences[next] })
          });
          if (!response.ok) throw new Error("Privacy could not be saved");
        } catch (error) { showAppFeedback(error.message, { urgent: true }); button.disabled = false; return; }
      }
      post.dataset.privacySetting = String(next);
      post.dataset.audience = audiences[next];
      updateLoadedPost(postId, { audience: audiences[next] });
      button.querySelector("small").textContent = values[next];
      if (audienceBadge) {
        const word = ["Just me", "Friends", "Public"][next], text = document.createElement("span");
        text.dataset.i18n = word;
        text.textContent = window.danzstakTranslate?.(word) || word;
        audienceBadge.dataset.audience = audiences[next];
        audienceBadge.replaceChildren(["🔒", "👥", "🌎"][next] + " ", text);
        audienceBadge.setAttribute("aria-label", "Post audience: " + word);
      }
      button.disabled = false;
      showAppFeedback(`Post privacy changed to ${values[next]}.`);
    });
    option("Move to archive", "Hide this post from your account.", () => hidePostForAccount(post));
  const deleteTitle = owner ? "Delete post" : "Remove from My Mix";
  const deleteOption = option(deleteTitle, owner ? "Choose whether to remove this placement or delete your post everywhere." : "Hide this member's post from Your Mix.", async () => {
    const postId = post.dataset.postId;
    if (post.dataset.isOwner !== "true") {
      if (await window.danzstakConfirm("You did not create this post. It will only be removed from Your Mix.", { title: "Remove this post from Your Mix?", confirmLabel: "Remove from My Mix", danger: true })) await removePostFromThisFeed();
      return;
    }
    if (!postId && !location.hostname.match(/^(127\.0\.0\.1|localhost)$/)) {
      showAppFeedback("This post is missing its server ID. Refresh the page and try again.", { urgent: true });
      return;
    }
    let deletionMode = "remove_here";
    if (post.dataset.sharedPostId) {
      if (!(await window.danzstakConfirm("This removes only your share. The creator's original stays on DanzStak.", { title: "Remove this share?", confirmLabel: "Remove from here", danger: true }))) return;
    } else {
      deletionMode = await window.danzstakChoose("Remove from here hides this original placement but keeps existing DanzStak shares. Delete everywhere removes the original, every DanzStak share, its media, links, and embeds. Screenshots or downloads made outside DanzStak cannot be recalled.", {
        title: "What should DanzStak remove?",
        choices: [
          { value: "remove_here", label: "Remove from here" },
          { value: "delete_everywhere", label: "Delete everywhere", danger: true }
        ]
      });
      if (!deletionMode) return;
    }
    if (postId && !location.hostname.match(/^(127\.0\.0\.1|localhost)$/)) {
      try {
        const response = await postActionFetch("/secure-posts/" + encodeURIComponent(postId), { method: "DELETE", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: deletionMode }) });
        if (response.status === 403) {
          post.dataset.isOwner = "false";
          if (await window.danzstakConfirm("You did not create this post. It will only be removed from Your Mix.", { title: "Remove this post from Your Mix?", confirmLabel: "Remove from My Mix", danger: true })) await removePostFromThisFeed();
          return;
        }
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "The post could not be deleted from the server.");
      } catch (error) { showAppFeedback(error.message || "The post could not be deleted from the server.", { urgent: true }); return; }
    }
    post.remove();
    if (postId && Array.isArray(window.danzstakLoadedPosts)) {
      window.danzstakLoadedPosts = window.danzstakLoadedPosts.filter(item => String(item.postId) !== String(postId) && !(deletionMode === "delete_everywhere" && String(item.sharedPostId) === String(postId)));
      if (deletionMode === "delete_everywhere") document.querySelectorAll(`.post[data-shared-post-id="${CSS.escape(String(postId))}"]`).forEach(item => item.remove());
      window.dispatchEvent(new CustomEvent("danzstak:posts-loaded", { detail: { posts: window.danzstakLoadedPosts } }));
    }
  });
    const notificationsOption = option("Turn off notifications", "Stop updates for this post.", async button => {
    const off = post.dataset.notificationsOff === "true";
    await updatePostPreference(post, { notificationsOff: !off });
    post.dataset.notificationsOff = String(!off);
    button.querySelector("strong").textContent = off ? "Turn off notifications" : "Turn on notifications";
  });
  if (preferences.notificationsOff === true) notificationsOption.querySelector("strong").textContent = "Turn on notifications";
  if (owner && ["image","video"].includes(post.dataset.mediaType)) option("Tag people or location", "Tag accepted friends or add a place to this photo or video.", () => window.danzstakOpenMediaTags?.(post));
    option("Copy link", "Copy a shareable link to this post.", async () => {
    try { await navigator.clipboard.writeText(postPermalink(post)); showAppFeedback("Link copied."); }
    catch { showAppFeedback("Copying is unavailable in this browser.", { urgent: true }); }
  });

  if (!owner) {
    for (const row of menu.querySelectorAll(".post-option-row")) {
      if (["Edit post", "Who can comment?", "Edit privacy"].includes(row.querySelector("strong")?.textContent || "")) row.remove();
    }
    option("Report post", "Tell DanzStak about copyright or safety concerns.", () => openPostReportDialog(post, toggle));
  }
  // Owner 2026-11-22: "put delete post under edit post".
  const editRow = [...menu.querySelectorAll(".post-option-row")].find(row => row.querySelector("strong")?.textContent === "Edit post");
  if (editRow) editRow.after(deleteOption);

  toggle.addEventListener("click", () => {
    if (openPostMenu?.menu === menu) closePostMenu();
    else showPostMenu(menu, toggle);
  });
  menu.addEventListener("keydown", event => {
    const items = [...menu.querySelectorAll('[role="menuitem"]:not(:disabled)')];
    if (event.key === "Escape") {
      event.preventDefault();
      closePostMenu({ focus: true });
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) || !items.length) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  });
  post.append(toggle, menu);
}

// One post ⋯ menu open at a time. Owner 2026-11-22: "when users hit back on their device it goes back to the mix"
// (before, Back left the app): opening the menu adds a history step, so the phone's Back closes the menu and stays on
// the Mix; closing it any other way takes that step back off.
let openPostMenu = null;
function showPostMenu(menu, toggle) {
  const previous = openPostMenu;
  if (previous) { previous.menu.hidden = true; previous.toggle.setAttribute("aria-expanded", "false"); }
  let pushed = previous?.history === true && history.state?.danzstakPostMenu === true;
  if (!pushed) { try { history.pushState({ ...(history.state || {}), danzstakPostMenu: true }, ""); pushed = true; } catch {} }
  openPostMenu = { menu, toggle, history: pushed, focus: false };
  menu.hidden = false;
  toggle.setAttribute("aria-expanded", "true");
  menu.querySelector('[role="menuitem"]')?.focus({ preventScroll: true });
}
function closePostMenu({ fromHistory = false, focus = false } = {}) {
  const open = openPostMenu;
  if (!open) return;
  open.focus = open.focus || focus;
  if (!fromHistory && open.history && history.state?.danzstakPostMenu === true) { history.back(); return; } // popstate closes it
  openPostMenu = null;
  open.menu.hidden = true;
  open.toggle.setAttribute("aria-expanded", "false");
  if (open.focus && open.toggle.isConnected) open.toggle.focus({ preventScroll: true });
}
addEventListener("popstate", () => { if (openPostMenu && history.state?.danzstakPostMenu !== true) closePostMenu({ fromHistory: true }); });
document.addEventListener("click", event => {
  if (event.target.closest(".post-menu-toggle, .post-options-menu")) return;
  closePostMenu();
});

const engagementApi = "https://api.danzstak.com";
const reactionEmoji = { Like:"\uD83D\uDC4D\uFE0E", Dislike:"\uD83D\uDC4E\uFE0E", Love:"\u2764\uFE0F", Laugh:"\uD83D\uDE02", Wow:"\uD83D\uDE2E", Sad:"\uD83D\uDE22", Fire:"\uD83D\uDD25" };

function engagementPostId(post) {
  const value = String(post?.dataset.postId || "");
  return /^[a-f0-9-]{36}$/.test(value) ? value : "";
}

function describePostControls(post) {
  const postId = engagementPostId(post);
  if (!postId) return;
  const author = post.querySelector(".post-author");
  const content = post.querySelector(".post-content");
  const descriptionIds = [];
  if (author) {
    author.id ||= `post-${postId}-author`;
    descriptionIds.push(author.id);
  }
  if (content?.textContent.trim()) {
    content.id ||= `post-${postId}-content`;
    descriptionIds.push(content.id);
  }
  if (!descriptionIds.length) return;
  const describedBy = descriptionIds.join(" ");
  post.querySelectorAll(".post-actions button, .post-menu-toggle, .comments input").forEach(control => {
    control.setAttribute("aria-describedby", describedBy);
  });
}

function paintActionCount(button, iconText, count = 0, { showZero = true } = {}) {
  const icon = document.createElement("span");
  icon.className = "reaction-icon";
  icon.setAttribute("aria-hidden", "true");
  const iconName = String(iconText || "").startsWith("icon:") ? String(iconText).slice(5) : "";
  const iconSvg = iconName ? window.danzstakIcons?.create?.(iconName) : null;
  if (iconSvg) icon.appendChild(iconSvg); else if (!globalThis.danzstakEmoji?.paint(icon, iconText, 20)) icon.textContent = iconText; // a chosen reaction in DanzStak's own emoji (assets/ds-emoji.js)
  const children = [icon];
  if (showZero || Number(count) > 0) {
    const value = document.createElement("span");
    value.className = "reaction-count";
    value.setAttribute("aria-hidden", "true");
    value.textContent = String(Number(count));
    children.push(value);
  }
  button.replaceChildren(...children);
}

function paintReactionControls(up, down, reaction, counts = {}, noun = "post") {
  const positive = Boolean(reaction) && reaction !== "Dislike";
  const total = Object.entries(counts).filter(([kind]) => kind !== "Dislike").reduce((sum, [, count]) => sum + Number(count || 0), 0);
  paintActionCount(up, positive && reaction !== "Like" ? reactionEmoji[reaction] : "icon:thumbs-up", total);
  up.dataset.liked = String(positive); up.dataset.reaction = reaction || "";
  const upLabel = positive ? "Remove " + reaction.toLowerCase() + " reaction" : "Like " + noun;
  up.setAttribute("aria-label", upLabel); up.setAttribute("aria-pressed", String(positive)); up.title = upLabel;
  if (down) { paintActionCount(down, "icon:thumbs-down", counts.Dislike); down.setAttribute("aria-label", reaction === "Dislike" ? "Remove dislike reaction" : "Dislike " + noun); down.setAttribute("aria-pressed", String(reaction === "Dislike")); down.dataset.selected = String(reaction === "Dislike"); }
}
function setReactionAppearance(post, reaction, counts = {}) {
  const like = post.querySelector(".likeBtn"); if (!like) return;
  paintReactionControls(like, post.querySelector(".dislikeBtn"), reaction, counts);
}
function updateCommentPreview(post) {
  const list = post.querySelector(".commentList"); if (!list) return;
  const composer = post.querySelector(".comments"); if (composer && list.parentElement === composer) composer.before(list);
  const items = [...list.querySelectorAll(".comment")];
  const commentButton = post.querySelector(".commentBtn");
  if (commentButton) paintActionCount(commentButton, "icon:chat", items.length);
  const byId = new Map(items.map(item => [item.dataset.commentId || "",item])), children = new Map();
  for (const item of items) if (item.dataset.parentCommentId && byId.has(item.dataset.parentCommentId)) {
    const group = children.get(item.dataset.parentCommentId) || []; group.push(item); children.set(item.dataset.parentCommentId,group);
  }
  const roots = items.filter(item => !item.dataset.parentCommentId || !byId.has(item.dataset.parentCommentId));
  // Directive F1a: comments by time only, Newest (default) or Oldest, as in the comments sheet; never ranked by reactions.
  const oldest = post.dataset.commentSort === "oldest";
  roots.sort((a,b) => (oldest ? 1 : -1) * String(a.dataset.createdAt || "").localeCompare(String(b.dataset.createdAt || "")));
  const ordered = [], rootIndex = new Map(), appendThread = (item,index) => { ordered.push(item); rootIndex.set(item,index); for (const reply of (children.get(item.dataset.commentId || "") || []).sort((a,b) => String(a.dataset.createdAt || "").localeCompare(String(b.dataset.createdAt || "")))) appendThread(reply,index); };
  roots.forEach((item,index) => appendThread(item,index));
  const expanded = post.dataset.commentsExpanded === "true";
  ordered.forEach(item => { list.appendChild(item); item.hidden = !expanded && (rootIndex.get(item) ?? 0) >= 2; });
  // The thread line (owner 2026-11-25 reference: replies hang off their comment by a line, like the familiar apps):
  // a comment with replies draws a line down from its photo, and each reply but the last carries it on.
  ordered.forEach((item, at) => {
    if (!item.classList) return;
    const next = ordered[at + 1], sameThread = next && rootIndex.get(next) === rootIndex.get(item) && next.classList?.contains("comment-reply");
    item.classList.toggle("comment-has-replies", !item.classList.contains("comment-reply") && Boolean(sameThread));
    item.classList.toggle("comment-thread-continues", item.classList.contains("comment-reply") && Boolean(sameThread));
  });
  let more = post.querySelector(".comments-more");
  if (!more) { more = document.createElement("button"); more.type = "button"; more.className = "comments-more"; more.addEventListener("click", () => { post.dataset.commentsExpanded = String(post.dataset.commentsExpanded !== "true"); updateCommentPreview(post); }); list.after(more); }
  placeReplyComposer(post, list);
  more.hidden = items.length <= 2; const moreLabel = expanded ? "Show fewer comments" : "Show " + (items.length - 2) + " more comments"; more.textContent = expanded ? "−" : "+" + (items.length - 2); more.setAttribute("aria-label", moreLabel); more.title = moreLabel; more.setAttribute("aria-expanded", String(expanded));
}
// The reply box sits right under the thread being answered (owner 2026-11-25: "Need replies to comments under the
// comment that I am replying to", "just reply in the comment"); otherwise it goes back under the list.
function placeReplyComposer(post, list = post.querySelector(".commentList")) {
  const section = post.querySelector(".comments"), input = section?.querySelector("input");
  if (!list || !section) return;
  const id = input?.dataset.replyToCommentId || "";
  const target = id ? list.querySelector(`.comment[data-comment-id="${CSS.escape(id)}"]`) : null;
  if (!target) { section.classList.remove("comments-inline-reply"); if (section.parentElement === list || section.previousElementSibling !== list) list.after(section); return; }
  const byId = new Map([...list.querySelectorAll(".comment")].map(item => [item.dataset.commentId || "", item]));
  const rootOf = item => { let at = item, guard = 0; while (at?.dataset.parentCommentId && byId.has(at.dataset.parentCommentId) && guard++ < 20) at = byId.get(at.dataset.parentCommentId); return at; };
  const root = rootOf(target);
  let last = root;
  for (const item of byId.values()) if (rootOf(item) === root && !item.hidden) last = item;
  section.classList.add("comments-inline-reply");
  section.hidden = false;
  last.after(section);
}
function attachReactionPicker(container, up, down, current, choose) {
  const palette = document.createElement("div"); palette.className = "reaction-palette"; palette.hidden = true; palette.setAttribute("role", "toolbar"); palette.setAttribute("aria-label", "Choose a reaction");
  let held = false, moved = false, timer, origin, opener = up;
  const hide = () => { palette.hidden = true; };
  const show = button => { opener = button; const rect = button.getBoundingClientRect(); const width = Math.min(320, document.documentElement.clientWidth - 24); palette.style.width = width + "px"; palette.style.left = Math.max(12,Math.min(rect.left,document.documentElement.clientWidth-width-12)) + "px"; palette.style.top = Math.max(12,rect.top-64) + "px"; palette.hidden = false; };
  for (const [label,emoji] of Object.entries(reactionEmoji)) { const choice = document.createElement("button"); choice.type = "button"; if (!globalThis.danzstakEmoji?.paint(choice, emoji, 30)) choice.textContent = emoji; choice.setAttribute("aria-label",label); choice.title = label; choice.addEventListener("click", event => { event.stopPropagation(); choose(current() === label ? "" : label); hide(); opener.focus(); }); palette.appendChild(choice); }
  container.appendChild(palette);
  for (const [button,label] of [[up,"Like"],[down,"Dislike"]]) {
    const cancel = () => { clearTimeout(timer); timer = null; };
    button.addEventListener("pointerdown", event => { cancel(); held = false; moved = false; origin = {x:event.clientX,y:event.clientY}; timer = setTimeout(() => { held = true; show(button); },500); });
    button.addEventListener("pointermove", event => { if (origin && Math.hypot(event.clientX-origin.x,event.clientY-origin.y)>10) { cancel(); moved = true; hide(); } });
    for (const name of ["pointerup","pointerleave","pointercancel"]) button.addEventListener(name,cancel);
    button.addEventListener("contextmenu", event => { event.preventDefault(); cancel(); held = true; show(button); });
    button.addEventListener("keydown", event => { if (event.shiftKey && event.key === "F10") { event.preventDefault(); show(button); palette.querySelector("button")?.focus(); } });
    button.addEventListener("click", event => { event.preventDefault(); event.stopImmediatePropagation(); if (held || moved) { held = false; moved = false; return; } const value = current(); choose(label === "Like" && value && value !== "Dislike" ? "" : value === label ? "" : label); },true);
  }
  palette.addEventListener("keydown",event => { if (event.key === "Escape") { event.preventDefault(); hide(); opener.focus(); } });
}
function createCommentReactions(post, item, comment) {
  const controls = document.createElement("div"); controls.className = "comment-reactions";
  const up = document.createElement("button"), down = document.createElement("button"); up.type = down.type = "button"; up.className = "comment-like"; down.className = "comment-dislike"; controls.append(up,down);
  let current = comment.myReaction || ""; paintReactionControls(up,down,current,comment.reactionCounts || {},"comment");
  attachReactionPicker(item,up,down,() => current,value => { current = value; paintReactionControls(up,down,current,comment.reactionCounts || {},"comment"); saveReaction(post,value,comment.commentId).catch(() => { post.dataset.engagementLoaded = ""; loadEngagement(post); }); });
  const reactors = [...(comment.reactors || [])].sort((a,b) => Number(b.isFriend)-Number(a.isFriend));
  if (reactors.length) {
    const names = document.createElement("details"); names.className = "comment-reactors";
    const summary = document.createElement("summary"), onlyLikes = reactors.every(person => person.reaction === "Like");
    const prefix = onlyLikes ? "Liked by " : reactors.length === 1 ? "Reaction from " : "Reactions from ";
    summary.textContent = prefix + reactors.slice(0,2).map(person => person.name + (person.isFriend ? " (Friend)" : "")).join(", ") + (reactors.length > 2 ? " and " + (reactors.length-2) + " others" : "");
    names.appendChild(summary);
    for (const person of reactors) { const memberId = String(person.memberId || ""), linked = /^[a-f0-9-]{36}$/.test(memberId), name = document.createElement(linked ? "a" : "div"); if (linked) name.href = `profile.html?member=${encodeURIComponent(memberId)}`; { const who = person.name + (person.isFriend ? " (Friend)" : ""), face = globalThis.danzstakEmoji?.img(reactionEmoji[person.reaction], 18); if (face) { name.textContent = " " + who; name.insertBefore(face, name.firstChild); } else name.textContent = (reactionEmoji[person.reaction] || "") + " " + who; } name.setAttribute("data-no-translate", ""); names.appendChild(name); }
    controls.appendChild(names);
  }
  item.appendChild(controls);
}

function formatCommentTimestamp(time) {
  if (!window.danzstakTimeLabel?.paint(time, time?.dateTime)) time.textContent = feedTranslate("now"); // B4: one time label everywhere
}

function refreshCommentInterfaceLanguage(root = document) {
  for (const input of root.querySelectorAll?.(".comment-composer input") || []) input.placeholder = input.dataset.replyToName ? feedTranslate("Reply to " + input.dataset.replyToName + "…") : feedTranslate("Write a comment…");
  for (const button of root.querySelectorAll?.(".comment-emoji-toggle") || []) button.setAttribute("aria-label", feedTranslate("Add emoji to comment"));
  for (const button of root.querySelectorAll?.(".comment-send") || []) button.setAttribute("aria-label", feedTranslate("Post comment"));
  for (const sort of root.querySelectorAll?.(".comment-sort") || []) {
    paintCommentSort(sort, sort.closest("article")?.dataset.commentSort === "oldest");
  }
  for (const button of root.querySelectorAll?.(".comment-reply-button") || []) {
    const name = button.dataset.replyName || "this comment";
    button.textContent = feedTranslate("Reply");
    button.setAttribute("aria-label", feedTranslate("Reply to " + (name === "this comment" ? feedTranslate(name) : name)));
  }
  for (const label of root.querySelectorAll?.(".comment-reply-context[data-reply-name], .comment-replying-label[data-reply-name]") || []) label.textContent = feedTranslate("Replying to " + label.dataset.replyName);
  for (const button of root.querySelectorAll?.(".comment-reply-cancel[data-reply-name]") || []) {
    button.textContent = feedTranslate("Cancel");
    button.setAttribute("aria-label", feedTranslate("Cancel reply to " + button.dataset.replyName));
  }
  for (const time of root.querySelectorAll?.(".comment-time") || []) formatCommentTimestamp(time);
}

if (typeof MutationObserver === "function") new MutationObserver(() => refreshCommentInterfaceLanguage()).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

function clearCommentReply(input) {
  if (!input) return;
  delete input.dataset.replyToCommentId;
  delete input.dataset.replyToName;
  input.placeholder = feedTranslate("Write a comment…");
  const composer = input.closest(".comment-composer");
  composer?.querySelector(".comment-replying")?.remove();
  const post = input.closest("article, .post");
  if (post) placeReplyComposer(post);
}

function beginCommentReply(post, comment, item) {
  const input = post.querySelector(".comments input");
  if (!input) return;
  const name = comment.authorName || "DanzStak member";
  input.dataset.replyToCommentId = comment.commentId;
  input.dataset.replyToName = name;
  input.placeholder = feedTranslate("Reply to " + name + "…");
  const composer = input.closest(".comment-composer");
  composer?.querySelector(".comment-replying")?.remove();
  if (composer) {
    const replying = document.createElement("div");
    replying.className = "comment-replying";
    const targetAvatar = item?.querySelector(".comment-avatar")?.cloneNode(true);
    if (targetAvatar) {
      targetAvatar.classList.add("comment-replying-avatar");
      replying.appendChild(targetAvatar);
    }
    const label = document.createElement("span");
    label.className = "comment-replying-label";
    label.dataset.replyName = name;
    label.textContent = feedTranslate("Replying to " + name);
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "comment-reply-cancel";
    cancel.dataset.replyName = name;
    cancel.textContent = feedTranslate("Cancel");
    cancel.setAttribute("aria-label", feedTranslate("Cancel reply to " + name));
    cancel.addEventListener("click", () => { clearCommentReply(input); input.focus(); });
    replying.append(label, cancel);
    composer.prepend(replying);
  }
  post.querySelector(".comments").hidden = false;
  placeReplyComposer(post);
  input.closest(".comments")?.scrollIntoView?.({ block: "nearest" });
  input.focus();
}

let commentViewerProfilePromise = null;
function localViewerProfile() {
  let profile = {};
  let media = {};
  try { profile = JSON.parse(localStorage.getItem("danzstak_profile_draft") || "{}"); } catch { /* Ignore corrupt local profile drafts. */ }
  try { media = JSON.parse(localStorage.getItem("danzstak_profile_media") || "{}"); } catch { /* Ignore corrupt local profile media. */ }
  return {
    ...profile,
    picture: String(profile.picture || media.avatar || "")
  };
}

function loadCommentViewerProfile() {
  if (!commentViewerProfilePromise) {
    const localProfile = localViewerProfile();
    commentViewerProfilePromise = engagementFetch("/profiles", { credentials: "include", cache: "no-store" })
      .then(async response => {
        const cloudProfile = response.ok ? (await response.json()).profile || {} : {};
        return {
          ...localProfile,
          ...cloudProfile,
          picture: String(cloudProfile.picture || localProfile.picture || "")
        };
      })
      .catch(() => localProfile);
  }
  return commentViewerProfilePromise;
}

function setViewerProfilePicture(profile = {}) {
  if (typeof document.querySelector !== "function") return;
  const avatar = document.querySelector(".composer-avatar");
  if (!avatar) return;
  const initial = String(profile.name || profile.authorName || "D").trim().charAt(0).toUpperCase() || "D";
  const picture = String(profile.picture || profile.authorPicture || "").trim();
  if (!avatar.dataset.viewerPicture || picture) {
    avatar.textContent = initial;
    avatar.style.backgroundImage = "";
  }
  if (!picture) return;
  avatar.dataset.viewerPicture = picture;
  const image = new Image();
  image.referrerPolicy = "no-referrer";
  // Fix-it 18: never an empty black circle. The photo replaces the initial only after it decodes with real pixels;
  // a photo that fails (expired link, blocked, zero-size) leaves or restores the member's initial.
  const restoreInitial = () => {
    if (!avatar.isConnected || avatar.dataset.viewerPicture !== picture) return;
    avatar.style.backgroundImage = "";
    avatar.textContent = initial;
    delete avatar.dataset.viewerPicture;
  };
  image.onload = () => {
    if (!avatar.isConnected || avatar.dataset.viewerPicture !== picture) return;
    if (!image.naturalWidth || !image.naturalHeight) return restoreInitial();
    avatar.style.backgroundImage = `url("${picture}")`;
    avatar.textContent = "";
  };
  image.onerror = restoreInitial;
  image.src = picture;
}

function setDailyCreatorPicture(profile = {}) {
  if (typeof document.querySelector !== "function") return;
  const dailyAvatar = document.querySelector(".story-create-avatar");
  if (!dailyAvatar?.isConnected) return;
  const identity = dailyAvatar.closest(".story-create-identity");
  const initial = String(profile.name || profile.authorName || "D").trim().charAt(0).toUpperCase() || "D";
  const picture = String(profile.picture || profile.authorPicture || "").trim();
  if (dailyAvatar.tagName !== "IMG" && !dailyAvatar.dataset.viewerPicture) dailyAvatar.textContent = initial; // Fix-it 18: own initial, not "D"
  if (!picture) {
    identity?.querySelector("img.story-create-avatar-pending")?.remove();
    if (identity) delete identity.dataset.pendingPicture;
    if (dailyAvatar.tagName !== "IMG" && !dailyAvatar.dataset.viewerPicture) dailyAvatar.textContent = initial;
    return;
  }
  if (dailyAvatar.tagName === "IMG" && dailyAvatar.dataset.viewerPicture === picture && dailyAvatar.complete && dailyAvatar.naturalWidth > 0) return;
  if (!identity) return;
  const previousCandidate = identity.querySelector("img.story-create-avatar-pending");
  if (previousCandidate?.dataset.viewerPicture === picture) return;
  previousCandidate?.remove();
  identity.dataset.pendingPicture = picture;
  const dailyImage = document.createElement("img");
  dailyImage.className = "story-create-avatar-pending";
  dailyImage.alt = "";
  dailyImage.dataset.viewerPicture = picture;
  dailyImage.referrerPolicy = "no-referrer";
  dailyImage.hidden = true;
  dailyImage.onload = () => {
    const currentAvatar = identity.querySelector(".story-create-avatar");
    if (!dailyImage.isConnected || !currentAvatar || identity.dataset.pendingPicture !== dailyImage.dataset.viewerPicture) {
      dailyImage.remove();
      return;
    }
    dailyImage.className = "story-create-avatar story-create-avatar-image";
    dailyImage.hidden = false;
    currentAvatar.replaceWith(dailyImage);
    delete identity.dataset.pendingPicture;
  };
  window.danzstakIdentityMedia?.install(dailyImage, profile, {
    onFailure: () => {
      if (identity.dataset.pendingPicture === dailyImage.dataset.viewerPicture) delete identity.dataset.pendingPicture;
      dailyImage.remove();
    }
  });
  identity.appendChild(dailyImage);
  dailyImage.src = picture;
}

function hydratePostComposerAvatar() {
  if (typeof document === "undefined" || typeof document.querySelector !== "function" || !document.querySelector(".composer-avatar")) return;
  loadCommentViewerProfile().then(profile => {
    setViewerProfilePicture(profile);
    hydrateViewerPictureFromPosts(window.danzstakLoadedPosts || []);
  });
}

function hydrateDailyCreatorPicture() {
  if (typeof document === "undefined" || typeof document.querySelector !== "function") return;
  loadCommentViewerProfile().then(setDailyCreatorPicture);
}

hydratePostComposerAvatar();
hydrateDailyCreatorPicture();

// Older accounts can have a visible profile picture on their saved posts even
// when the profile endpoint has no picture yet. Reuse that authoritative post
// identity so Mix and Dailies never fall back to a generic D for that member.
function hydrateViewerPictureFromPosts(posts = []) {
  const ownerPost = posts.find(post => post?.isOwner === true && String(post.authorPicture || "").trim());
  if (!ownerPost) return;
  setViewerProfilePicture({
    memberId: String(ownerPost.userId || ""),
    name: ownerPost.authorName || ownerPost.name || "DanzStak member",
    picture: ownerPost.authorPicture
  });
  setDailyCreatorPicture({
    memberId: String(ownerPost.userId || ""),
    name: ownerPost.authorName || ownerPost.name || "DanzStak member",
    picture: ownerPost.authorPicture
  });
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("danzstak:posts-loaded", event => {
    hydrateViewerPictureFromPosts(event.detail?.posts || []);
  });
  if (Array.isArray(window.danzstakLoadedPosts)) {
    hydrateViewerPictureFromPosts(window.danzstakLoadedPosts);
  }
}

// Audit 36 B5: your own posts show your photo and your name, also when the post arrived without them: a post you have
// just published (the server's reply carries neither), or one whose author lookup found no picture. Your initial only
// when you have no photo.
function fillOwnAuthor(post) {
  if (post.dataset.isOwner !== "true" || post.dataset.ownAuthorFilled === "true") return;
  post.dataset.ownAuthorFilled = "true";
  loadCommentViewerProfile().then(profile => {
    if (!post.isConnected) return;
    const avatar = post.querySelector(".post-header .post-avatar"), author = post.querySelector(".post-header .post-author");
    const name = String(profile.name || "").trim(), picture = String(profile.picture || "").trim();
    if (name && author?.textContent.trim() === "You") {
      author.textContent = name;
      avatar?.setAttribute("aria-label", feedTranslate("Open {name} profile").replace("{name}", name));
      const media = post.querySelector("img.post-media");
      if (media) media.alt = feedTranslate("Photo shared by {name}").replace("{name}", name);
    }
    if (!avatar || avatar.querySelector("img")) return;
    if (!picture) { if (name) avatar.textContent = name.charAt(0).toUpperCase(); return; }
    const image = document.createElement("img"); image.src = picture; image.alt = ""; image.referrerPolicy = "no-referrer";
    window.danzstakIdentityMedia?.install(image, { memberId: post.dataset.authorMemberId || "", name, picture });
    avatar.replaceChildren(image);
  });
}

function ensureCommentComposer(post) {
  const comments = post.querySelector(".comments"), input = comments?.querySelector(":scope > input, .comment-composer input");
  if (!comments || !input || input.closest(".comment-composer")) return;
  input.placeholder = feedTranslate("Write a comment…");
  const composer = document.createElement("div");
  composer.className = "comment-composer";
  const avatar = document.createElement("span");
  avatar.className = "comment-composer-avatar";
  avatar.setAttribute("aria-hidden", "true"); // B5: no DanzStak "D" while your profile loads; your photo or initial below
  loadCommentViewerProfile().then(profile => {
    if (!avatar.isConnected) return;
    if (profile.picture) {
      const image = document.createElement("img"); image.className = "comment-composer-avatar"; image.src = profile.picture; image.alt = ""; image.referrerPolicy = "no-referrer"; window.danzstakIdentityMedia?.install(image, profile); avatar.replaceWith(image);
    } else avatar.textContent = String(profile.name || "").trim().charAt(0).toUpperCase();
  });
  const field = document.createElement("div");
  field.className = "comment-composer-field";
  const tools = document.createElement("div");
  tools.className = "comment-composer-tools";
  const emoji = document.createElement("button");
  emoji.type = "button";
  emoji.className = "comment-emoji-toggle";
  emoji.textContent = "☺";
  emoji.setAttribute("aria-label", feedTranslate("Add emoji to comment"));
  emoji.setAttribute("aria-expanded", "false");
  const emojiMenu = document.createElement("div");
  emojiMenu.className = "comment-emoji-menu";
  emojiMenu.hidden = true;
  for (const symbol of ["👍", "❤️", "😂", "😮", "😢", "🔥"]) {
    const choice = document.createElement("button");
    choice.type = "button";
    choice.dataset.symbol = symbol;
    if (!globalThis.danzstakEmoji?.paint(choice, symbol, 26)) choice.textContent = symbol;
    choice.setAttribute("aria-label", "Add " + symbol);
    choice.addEventListener("click", () => {
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? start;
      input.value = input.value.slice(0, start) + symbol + input.value.slice(end);
      input.setSelectionRange(start + symbol.length, start + symbol.length);
      emojiMenu.hidden = true;
      emoji.setAttribute("aria-expanded", "false");
      input.focus();
    });
    emojiMenu.appendChild(choice);
  }
  emoji.addEventListener("click", () => {
    // DanzStak's own emoji (ds-emoji.js) may load after this box was drawn: paint any plain choice as it opens.
    for (const choice of emojiMenu.querySelectorAll("button")) if (!choice.querySelector("img.ds-emoji") && choice.dataset.symbol) globalThis.danzstakEmoji?.paint(choice, choice.dataset.symbol, 26);
    emojiMenu.hidden = !emojiMenu.hidden;
    emoji.setAttribute("aria-expanded", String(!emojiMenu.hidden));
  });
  tools.append(emoji, emojiMenu);
  const send = document.createElement("button");
  send.type = "button";
  send.className = "comment-send";
  send.textContent = "➤";
  send.setAttribute("aria-label", feedTranslate("Post comment"));
  send.addEventListener("click", () => saveComment(post, input));
  input.replaceWith(composer);
  field.append(input, tools, send);
  composer.append(avatar, field);

  if (!post.querySelector(".comment-sort")) {
    const sort = document.createElement("button");
    sort.type = "button";
    sort.className = "comment-sort";
    paintCommentSort(sort, false);
    sort.addEventListener("click", () => {
      const oldest = post.dataset.commentSort !== "oldest";
      post.dataset.commentSort = oldest ? "oldest" : "newest";
      paintCommentSort(sort, oldest);
      updateCommentPreview(post);
    });
    post.querySelector(".commentList")?.before(sort);
  }
}

function paintCommentSort(sort, oldest) {
  sort.textContent = feedTranslate(oldest ? "Oldest ▾" : "Newest ▾");
  sort.setAttribute("aria-label", feedTranslate(oldest ? "Comment order: oldest first. Activate for newest first." : "Comment order: newest first. Activate for oldest first."));
}

function renderPersistentComment(post, comment) {
  const list = post.querySelector(".commentList");
  if (!list || list.querySelector(`[data-comment-id="${CSS.escape(comment.commentId)}"]`)) return;
  const item = document.createElement("div");
  item.className = "comment";
  item.dataset.commentId = comment.commentId;
  item.dataset.canDelete = String(comment.canDelete === true);
  if (comment.parentCommentId) { item.dataset.parentCommentId = comment.parentCommentId; item.classList.add("comment-reply"); }
  const memberId = String(comment.authorMemberId || "").trim();
  const profileUrl = memberId ? `profile.html?member=${encodeURIComponent(memberId)}` : "";
  const avatar = document.createElement(memberId ? "a" : "span");
  avatar.className = "comment-avatar";
  if (memberId) { avatar.href = profileUrl; avatar.setAttribute("aria-label", "Open " + (comment.authorName || "member") + " profile"); }
  if (comment.authorPicture) { const image = document.createElement("img"); image.src = comment.authorPicture; image.alt = ""; image.referrerPolicy = "no-referrer"; window.danzstakIdentityMedia?.install(image, { memberId, name: comment.authorName, picture: comment.authorPicture }); avatar.appendChild(image); }
  else { avatar.textContent = String(comment.authorName || "D").charAt(0).toUpperCase(); if (!memberId) avatar.setAttribute("aria-hidden", "true"); }
  const bubble = document.createElement("div"); bubble.className = "comment-bubble";
  const author = document.createElement(memberId ? "a" : "strong");
  author.className = "comment-author";
  if (memberId) author.href = profileUrl;
  author.textContent = comment.authorName || "DanzStak member";
  const time = document.createElement("time"); time.className = "comment-time"; time.dateTime = comment.createdAt || "";
  formatCommentTimestamp(time);
  const body = document.createElement("div"); body.className = "comment-content"; body.textContent = comment.content;
  item.dataset.reactionTotal = String(comment.reactionTotal || 0); item.dataset.createdAt = comment.createdAt || "";
  // A reply starts with the name it answers, in the link colour (owner 2026-11-25 reference), not a "Replying to" line.
  if (comment.replyToName) { const mention = document.createElement("span"); mention.className = "comment-mention"; mention.textContent = comment.replyToName; body.prepend(mention, " "); }
  const head = document.createElement("div"); head.className = "comment-head"; head.append(author, time);
  bubble.append(head, body);
  item.append(avatar, bubble);
  createCommentReactions(post,item,comment);
  const actionRow = document.createElement("div");
  actionRow.className = "comment-action-row";
  const actionLeft = document.createElement("div");
  actionLeft.className = "comment-action-left";
  const reactions = item.querySelector(".comment-reactions");
  reactions?.replaceWith(actionRow);
  const reply = document.createElement("button");
  reply.type = "button";
  reply.className = "comment-reply-button";
  // Owner 2026-11-25 ("Need to change the icons to something users will understand or just reply in the comment"): the
  // word Reply (Rispondi, Répondre…), never a bare arrow, and the reply box opens right under this comment's thread.
  reply.dataset.iconLayout = "label";
  reply.dataset.replyName = comment.authorName || "this comment";
  reply.textContent = feedTranslate("Reply");
  reply.setAttribute("aria-label", feedTranslate("Reply to " + (comment.authorName || feedTranslate("this comment"))));
  reply.addEventListener("click", () => beginCommentReply(post, comment, item));
  actionLeft.appendChild(reply);
  // Reply (and Delete for your own) on the left, like/dislike on the right, as in the familiar apps.
  actionRow.appendChild(actionLeft);
  if (reactions) actionRow.appendChild(reactions);
  list.appendChild(item);
  addCommentDelete(item);
  // Edit your own comment or reply in place (assets/comment-edit.js); "Edited" after the time once changed.
  item.dataset.content = comment.content || "";
  if (comment.editedAt) window.danzstakCommentEdit?.markEdited(time);
  if (comment.canEdit === true && window.danzstakCommentEdit) {
    const edit = window.danzstakCommentEdit.button({
      postId: engagementPostId(post), commentId: comment.commentId, contentEl: body, timeAnchor: time, request: engagementFetch,
      text: () => item.dataset.content || "",
      show: words => { item.dataset.content = words; body.textContent = words; if (comment.replyToName) { const mention = document.createElement("span"); mention.className = "comment-mention"; mention.textContent = comment.replyToName; body.prepend(mention, " "); } },
      onSaved: () => { post.dataset.engagementVersion = String(Number(post.dataset.engagementVersion || 0) + 1); }
    });
    actionLeft.insertBefore(edit, actionLeft.querySelector(".deleteCommentBtn"));
  }
  updateCommentPreview(post);
}

async function engagementFetch(path, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${engagementApi}${path}`, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") throw new Error("DanzStak is taking too long to update this post. Try again.");
    throw new Error("DanzStak cannot update this post right now. Check your connection and try again.");
  } finally {
    clearTimeout(timeout);
  }
}

async function loadEngagement(post) {
  const postId = engagementPostId(post);
  if (!postId || post.dataset.engagementLoaded === "true") return;
  const version = post.dataset.engagementVersion || "0";
  post.dataset.engagementLoaded = "true";
  try {
    const response = await engagementFetch(`/engagement?postId=${encodeURIComponent(postId)}`, { credentials: "include", cache: "no-store" });
    if (!response.ok) { if (version === (post.dataset.engagementVersion || "0")) post.dataset.engagementLoaded = ""; return; }
    const data = await response.json();
    if (version !== (post.dataset.engagementVersion || "0")) return;
    post.dataset.reactionCounts = JSON.stringify(data.reactionCounts || {});
    setReactionAppearance(post, data.myReaction || "", data.reactionCounts || {});
    const list = post.querySelector(".commentList");
    if (list) list.replaceChildren();
    for (const comment of data.comments || []) renderPersistentComment(post, comment);
    updateCommentPreview(post);
  } catch { if (version === (post.dataset.engagementVersion || "0")) post.dataset.engagementLoaded = ""; }
}

const pendingReactionSaves = new WeakMap();
async function saveReaction(post, reaction, commentId = "") {
  const postId = engagementPostId(post);
  if (!postId) return;
  const previous = pendingReactionSaves.get(post) || Promise.resolve();
  const pending = previous.catch(() => {}).then(async () => {
    const response = await engagementFetch("/reactions", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId, reaction, ...(commentId ? {commentId} : {}) }) });
    if (!response.ok) throw new Error("Reaction could not be saved");
    post.dataset.engagementVersion = String(Number(post.dataset.engagementVersion || 0) + 1);
    post.dataset.engagementLoaded = "";
    await loadEngagement(post);
  });
  pendingReactionSaves.set(post, pending);
  try { await pending; }
  finally { if (pendingReactionSaves.get(post) === pending) pendingReactionSaves.delete(post); }
}

async function saveComment(post, input) {
  const postId = engagementPostId(post), content = input.value.trim();
  if (!postId || !content) return;
  input.disabled = true;
  const submit = input.closest?.(".comment-composer")?.querySelector(".comment-send");
  if (submit) submit.disabled = true;
  try {
    const parentCommentId = String(input.dataset?.replyToCommentId || "");
    const response = await engagementFetch("/comments", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId, content, ...(parentCommentId ? { parentCommentId } : {}) }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Comment could not be saved");
    if (parentCommentId && data.comment?.parentCommentId !== parentCommentId) throw new Error("The reply service needs the latest server update. Your reply is still here—please try again after deployment.");
    post.dataset.engagementVersion = String(Number(post.dataset.engagementVersion || 0) + 1);
    input.value = "";
    if (typeof clearCommentReply === "function") clearCommentReply(input);
    renderPersistentComment(post, data.comment);
    post.dataset.engagementLoaded = "";
    await loadEngagement(post);
  } catch (error) { showAppFeedback(error.message, { urgent: true }); }
  finally { input.disabled = false; if (submit) submit.disabled = false; input.focus(); }
}

function addCommentDelete(comment) {
  if (comment.querySelector(".deleteCommentBtn")) return;
  if (comment.dataset.canDelete === "false") return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "deleteCommentBtn";
  button.dataset.icon = "trash";
  button.textContent = "🗑️";
  button.title = "Delete comment";
  button.setAttribute("aria-label", "Delete comment");
  button.addEventListener("click", async () => {
    if (!(await window.danzstakConfirm("This comment will be permanently removed.", { title: "Delete this comment?", confirmLabel: "Delete comment", danger: true }))) return;
    const post = comment.closest(".post"), postId = engagementPostId(post), commentId = comment.dataset.commentId;
    if (postId && commentId) {
      button.disabled = true;
      const response = await engagementFetch(`/comments/${encodeURIComponent(commentId)}?postId=${encodeURIComponent(postId)}`, { method: "DELETE", credentials: "include" }).catch(() => null);
      if (!response?.ok) { button.disabled = false; showAppFeedback("Comment could not be deleted.", { urgent: true }); return; }
      post.dataset.engagementVersion = String(Number(post.dataset.engagementVersion || 0) + 1);
      post.dataset.engagementLoaded = "";
    }
    comment.remove();
    if (post) updateCommentPreview(post);
  });
  const left = comment.querySelector(".comment-action-left"), actionRow = comment.querySelector(".comment-action-row");
  if (left) left.appendChild(button);
  else if (actionRow) actionRow.appendChild(button);
  else comment.appendChild(button);
}

function addReactionButton(post) {
  const like = post.querySelector(".likeBtn"); if (!like || like.dataset.reactionsReady === "true") return;
  like.dataset.reactionsReady = "true";
  const down = document.createElement("button"); down.type = "button"; down.className = "dislikeBtn"; like.after(down);
  setReactionAppearance(post, "");
  ensureCommentComposer(post);
  attachReactionPicker(post,like,down,() => like.dataset.reaction || "",reaction => { setReactionAppearance(post,reaction); saveReaction(post,reaction).catch(() => { post.dataset.engagementLoaded = ""; loadEngagement(post); }); });
  updateCommentPreview(post);
  if (window.danzstakWhenNear) danzstakWhenNear(post, () => loadEngagement(post)); else loadEngagement(post);
}
document.addEventListener("pointerdown", event => { if (!event.target.closest(".reaction-palette,.likeBtn,.dislikeBtn,.comment-like,.comment-dislike")) document.querySelectorAll(".reaction-palette").forEach(palette => { palette.hidden = true; }); });

const reelsStorageKey = "danzstak_external_reels";
let cloudReels = null;
let internalReels = [];
const reelsRail = document.createElement("section");
reelsRail.className = "reels-rail post";
reelsRail.setAttribute("aria-label", "The Roll");
const reelsHeading = document.createElement("div");
reelsHeading.className = "reels-heading";
const reelsTitle = document.createElement("h3");
reelsTitle.id = "rollTitle";
reelsTitle.textContent = "The Roll";
const reelsSourceNote = document.createElement("span");
reelsSourceNote.textContent = "Externally hosted videos";
const rollOpen = document.createElement("button");
rollOpen.type = "button";
rollOpen.className = "roll-open";
rollOpen.dataset.icon = "expand";
rollOpen.textContent = "Open fullscreen";
rollOpen.setAttribute("aria-label", "Open The Roll fullscreen");
const rollClose = document.createElement("button");
rollClose.type = "button";
rollClose.className = "roll-close";
rollClose.dataset.icon = "close";
rollClose.textContent = "Close";
rollClose.setAttribute("aria-label", "Close The Roll fullscreen");
rollClose.hidden = true;
const reelAddToggle = document.createElement("button");
reelAddToggle.type = "button";
reelAddToggle.className = "roll-add-toggle";
reelAddToggle.dataset.icon = "plus";
reelAddToggle.setAttribute("aria-label", "Add a video to The Roll");
reelAddToggle.setAttribute("aria-expanded", "false");
reelAddToggle.setAttribute("aria-controls", "rollAddForm");
let rollPlaceholder = null;
let rollBackgroundState = [];
const rollSessionStatus = document.createElement("p");
rollSessionStatus.className = "roll-session-status";
rollSessionStatus.setAttribute("role", "status");
rollSessionStatus.setAttribute("aria-live", "polite");
rollSessionStatus.hidden = true;
function isolateRollFullscreen() {
  if (rollPlaceholder) return;
  rollPlaceholder = document.createComment("The Roll feed position");
  reelsRail.replaceWith(rollPlaceholder);
  document.body.appendChild(reelsRail);
  rollBackgroundState = [...document.body.children]
    .filter(element => element !== reelsRail)
    .map(element => ({ element, wasInert: element.inert }));
  rollBackgroundState.forEach(({ element }) => { element.inert = true; });
  reelsRail.setAttribute("role", "dialog");
  reelsRail.setAttribute("aria-modal", "true");
  reelsRail.setAttribute("aria-labelledby", reelsTitle.id);
}
function restoreRollBackground() {
  rollBackgroundState.forEach(({ element, wasInert }) => { if (element.isConnected) element.inert = wasInert; });
  rollBackgroundState = [];
  if (rollPlaceholder?.isConnected) rollPlaceholder.replaceWith(reelsRail);
  rollPlaceholder = null;
  reelsRail.removeAttribute("role");
  reelsRail.removeAttribute("aria-modal");
  reelsRail.removeAttribute("aria-labelledby");
}
function setRollFullscreen(open, { updateHistory = true, fromHistory = false, startCard = null } = {}) {
  const shouldOpen = Boolean(open);
  if (!shouldOpen && !fromHistory && history.state?.danzstakRollOpen === true) {
    history.back();
    return;
  }
  if (shouldOpen) isolateRollFullscreen();
  reelsRail.classList.toggle("roll-fullscreen", shouldOpen);
  rollClose.hidden = !shouldOpen;
  document.body.classList.toggle("roll-view-open", shouldOpen);
  rollOpen.setAttribute("aria-expanded", String(shouldOpen));
  if (shouldOpen && updateHistory && history.state?.danzstakRollOpen !== true) {
    const currentState = history.state && typeof history.state === "object" ? history.state : {};
    history.pushState({ ...currentState, danzstakRollOpen: true }, "");
  }
  if (shouldOpen) {
    const targetCard = startCard?.isConnected && reelsList.contains(startCard)
      ? startCard
      : reelsList.querySelector(".reel-card");
    reelsList.scrollTop = targetCard?.offsetTop || 0;
    if (targetCard) mountRollActions(targetCard);
    const first = targetCard?.querySelector("video.reel-player,iframe.reel-player")
      || reelsList.querySelector("video.reel-player,iframe.reel-player");
    const started = window.danzstakMediaCoordinator?.startSession?.(reelsList, first, { sound: !dataSaverEnabled() });
    if (!started && first?.tagName === "VIDEO" && !dataSaverEnabled()) { first.muted = true; first.play().catch(() => {}); }
    rollClose.focus({ preventScroll: true });
  } else {
    window.danzstakMediaActions?.closeComments?.({ fromHistory: true });
    window.danzstakMediaCoordinator?.endSession?.(reelsList);
    rollSessionStatus.hidden = true;
    restoreRollBackground();
    if (reelsRenderPending) renderPlayableReels();
    rollOpen.focus({ preventScroll: true });
  }
}
rollOpen.addEventListener("click", () => setRollFullscreen(true));
rollClose.addEventListener("click", () => setRollFullscreen(false));
document.addEventListener("keydown", event => { if (event.key === "Escape" && reelsRail.classList.contains("roll-fullscreen")) { event.preventDefault(); setRollFullscreen(false); } });
reelsRail.addEventListener("keydown", event => {
  if (event.key !== "Tab" || !reelsRail.classList.contains("roll-fullscreen")) return;
  const focusable = [...reelsRail.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
    .filter(element => element.getClientRects().length && element.getAttribute("aria-hidden") !== "true");
  if (!focusable.length) return;
  const first = focusable[0], last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});
reelsHeading.append(reelsTitle, rollSessionStatus, rollClose);
// Owner 2026-11-16: no + or fullscreen icon on The Roll — tap a tile to open it; videos join The Roll from the post composer.
const reelsList = document.createElement("div");
reelsList.className = "reels-list";
// Directive F1a: in full screen each DanzStak video gets the shared rail (like, comment, save, share) and caption once it
// is on screen (media-actions.js); the comments sheet keeps the video in the top 40%, so the card re-snaps when it opens
// and closes, and the video loops instead of moving on while comments are open.
const rollCardPosts = new WeakMap();
const mountRollActions = card => {
  const post = rollCardPosts.get(card);
  if (!post || !reelsRail.classList.contains("roll-fullscreen") || card.classList.contains("ds-ma-host") || !window.danzstakMediaActions?.mount?.(card, post, { layer: reelsRail })) return;
  // Like the viewer: no native control bar under the caption; a tap on the video plays or pauses it.
  const video = card.querySelector("video.reel-player");
  if (video) video.controls = false;
};
reelsList.addEventListener("click", event => {
  if (!reelsRail.classList.contains("roll-fullscreen") || event.target.closest(".ds-ma,button,a")) return;
  const video = event.target.closest(".ds-ma-host")?.querySelector("video.reel-player");
  if (!video || video.controls) return;
  if (video.paused) video.play().catch(() => {}); else video.pause();
});
const rollActionsObserver = "IntersectionObserver" in window
  ? new IntersectionObserver(entries => entries.forEach(entry => { if (entry.intersectionRatio >= .6) mountRollActions(entry.target); }), { threshold: [.6] })
  : null;
addEventListener("danzstak:comments", event => {
  if (event.detail?.layer !== reelsRail) return;
  const card = event.detail.host?.closest?.(".reel-card");
  if (card) reelsList.scrollTop = card.offsetTop;
});
function restoreRollFullscreenFromHistory(event) {
  if (event.state?.danzstakRollOpen === true) {
    if (!reelsRail.classList.contains("roll-fullscreen")) setRollFullscreen(true, { updateHistory: false, fromHistory: true });
  } else if (reelsRail.classList.contains("roll-fullscreen")) setRollFullscreen(false, { updateHistory: false, fromHistory: true });
}
addEventListener("popstate", restoreRollFullscreenFromHistory);
restoreRollFullscreenFromHistory({ state: history.state });
function advanceRollCard(media) {
  if (!reelsRail.classList.contains("roll-fullscreen")) return;
  if (reelsRail.classList.contains("ds-commenting")) { media.currentTime = 0; media.play?.().catch(() => {}); return; }
  const card = media?.closest?.(".reel-card"), next = card?.nextElementSibling;
  if (!next?.classList.contains("reel-card")) {
    rollSessionStatus.textContent = feedTranslate("End of The Roll");
    rollSessionStatus.hidden = false;
    return;
  }
  next.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
addEventListener("danzstak:media-ended", event => {
  const media = event.detail?.media;
  if (media && reelsList.contains(media)) advanceRollCard(media);
});
addEventListener("danzstak:media-sound-blocked", event => {
  if (!reelsRail.classList.contains("roll-fullscreen") || !reelsList.contains(event.detail?.media)) return;
  rollSessionStatus.textContent = feedTranslate("Tap the speaker to turn sound on.");
  rollSessionStatus.hidden = false;
});
const reelForm = document.createElement("div");
reelForm.className = "reel-import-form";
reelForm.id = "rollAddForm";
reelForm.hidden = true;
const reelUrl = document.createElement("input");
reelUrl.type = "url";
  reelUrl.placeholder = "Paste a supported video link";
reelUrl.setAttribute("aria-label", "External video URL");
const reelPermission = document.createElement("label");
const reelPermissionCheck = document.createElement("input");
reelPermissionCheck.type = "checkbox";
reelPermission.append(reelPermissionCheck, document.createTextNode("I own this video or have permission to share its external link."));
const addReel = document.createElement("button");
addReel.type = "button";
addReel.className = "primary";
addReel.textContent = "Add to The Roll";
const reelStatus = document.createElement("p");
reelStatus.className = "muted reel-status";
reelForm.append(reelUrl, reelPermission, addReel, reelStatus);
reelsRail.append(reelsHeading, reelsList, reelForm);
function setReelFormOpen(open) {
  const shouldOpen = Boolean(open);
  reelForm.hidden = !shouldOpen;
  reelsRail.classList.toggle("is-adding", shouldOpen);
  reelAddToggle.setAttribute("aria-expanded", String(shouldOpen));
  reelAddToggle.dataset.icon = shouldOpen ? "close" : "plus";
  reelAddToggle.setAttribute("aria-label", shouldOpen ? "Cancel adding a video" : "Add a video to The Roll");
  reelAddToggle.title = reelAddToggle.getAttribute("aria-label");
  window.danzstakIcons?.upgrade(reelAddToggle);
  if (shouldOpen) reelUrl.focus({ preventScroll: true });
}
reelAddToggle.addEventListener("click", () => setReelFormOpen(reelForm.hidden));

function getLocalReels() {
  try { return JSON.parse(localStorage.getItem(reelsStorageKey) || "[]"); }
  catch { return []; }
}

function getReels() {
  const external = Array.isArray(cloudReels) ? cloudReels : getLocalReels();
  return [...internalReels, ...external];
}

async function reelFetch(path, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch("https://api.danzstak.com" + path, { ...options, signal: controller.signal }); }
  catch (error) {
    if (error.name === "AbortError") throw new Error(feedTranslate("DanzStak is taking too long to respond. Try again."));
    throw new Error(feedTranslate("DanzStak cannot load The Roll right now. Check your connection and try again."));
  } finally { clearTimeout(timeout); }
}

let internalReelsVersion = 0;
async function requestInternalReelMedia(reel) {
  if (!reel?.mediaKey) return "";
  const response = await reelFetch("/stories", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "view", mediaKey: reel.mediaKey, mediaType: "video" })
  }).catch(() => null);
  if (!response?.ok) return "";
  return (await response.json().catch(() => ({}))).mediaUrl || "";
}
async function loadInternalReels(posts = []) {
  const version = ++internalReelsVersion;
  const videos = posts.filter(post => !hiddenPostIds.has(String(post.postId)) && post.reel === true && post.mediaType === "video" && post.mediaKey);
  // A video you have just posted arrives without your name (the server's reply carries none): take it from your profile, never "DanzStak member" (owner 8 Dec).
  const viewer = videos.some(post => !post.authorName) ? await loadCommentViewerProfile().catch(() => ({})) : {};
  const resolved = await Promise.all(videos.map(async post => {
    if (!post.authorName && String(viewer.name || "").trim() && (post.isOwner === true || !post.userId || String(post.userId) === String(viewer.memberId || viewer.userId || ""))) {
      post = { ...post, authorName: String(viewer.name).trim(), authorPicture: post.authorPicture || viewer.picture || "" };
    }
    const reel = { id: post.postId, postId: post.postId, mediaKey: post.mediaKey, mediaUrl: post.mediaUrl || "", platform: "DanzStak", memberId: post.userId || "", authorName: post.authorName || "DanzStak member", content: post.content || "Shared video", internal: true, isOwner: post.isOwner === true };
    if (!reel.mediaUrl) reel.mediaUrl = await requestInternalReelMedia(reel);
    return reel;
  }));
  if (version !== internalReelsVersion) return;
  internalReels = resolved;
  renderPlayableReels();
  placeReelsRail();
}

function reelPlatform(hostname) {
  const host = hostname.replace(/^www\./, "").toLowerCase();
  if (host.includes("tiktok.com")) return "TikTok";
  if (host.includes("facebook.com") || host === "fb.watch") return "Social";
  if (host.includes("instagram.com")) return "Instagram";
  if (host.includes("youtube.com") || host === "youtu.be") return "YouTube";
  if (host.includes("vimeo.com")) return "Vimeo";
  if (host.includes("twitch.tv")) return "Twitch";
  if (host.includes("dailymotion.com") || host === "dai.ly") return "Dailymotion";
  if (host.includes("rumble.com")) return "Rumble";
  if (host.includes("streamable.com")) return "Streamable";
  if (host.includes("kick.com")) return "Kick";
  if (host.includes("snapchat.com")) return "Snapchat";
  if (host === "x.com" || host.endsWith(".x.com") || host.includes("twitter.com")) return "X";
  return "External Video";
}

function reelSourceLabel(url) {
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  if (host.endsWith(".amazonaws.com") && host.includes("danzstak")) return "DanzStak video";
  const platform = reelPlatform(host);
  return platform === "External Video" ? "External video" : platform + " video";
}

function isApprovedVideoUrl(url) {
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  const videoHosts = ["tiktok.com", "facebook.com", "fb.watch", "instagram.com", "youtube.com", "youtu.be", "vimeo.com", "twitch.tv", "dailymotion.com", "dai.ly", "rumble.com", "streamable.com", "kick.com", "snapchat.com", "x.com", "twitter.com"];
  const trustedHost = videoHosts.some(allowed => host === allowed || host.endsWith("." + allowed));
  const directVideo = /\.(?:mp4|webm|mov|m4v)(?:$|[?#])/i.test(url.pathname + url.search + url.hash);
  return trustedHost || directVideo;
}

function approvedVideoUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return isApprovedVideoUrl(url) && reelPlayer(url) ? url : null;
  } catch {
    return null;
  }
}

function reelPlayer(url) {
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  const path = url.pathname;
  if (/\.(?:mp4|webm|mov|m4v)$/i.test(path)) return { kind: "video", src: url.href };
  let match;
  if (host === "youtu.be") match = path.match(/^\/([^/?#]+)/);
  else if (host.endsWith("youtube.com")) match = [null, url.searchParams.get("v") || path.match(/^\/(?:shorts|embed)\/([^/?#]+)/)?.[1]];
  if (match?.[1]) {
    const videoId = encodeURIComponent(match[1]);
    const portrait = path.startsWith("/shorts/");
    return { kind: "iframe", provider: "youtube", layout: portrait ? "portrait" : "landscape", aspect: portrait ? "9/16" : "16/9", src: "https://www.youtube-nocookie.com/embed/" + videoId + "?autoplay=0&mute=1&playsinline=1&enablejsapi=1&loop=0" };
  }
  if (host.endsWith("vimeo.com") && (match = path.match(/\/(\d+)/))) return { kind: "iframe", provider: "vimeo", layout: "landscape", aspect: "16/9", src: "https://player.vimeo.com/video/" + match[1] + "?autoplay=0&muted=1&playsinline=1" };
  if (host.endsWith("tiktok.com") && (match = path.match(/\/video\/(\d+)/))) return { kind: "iframe", provider: "tiktok", layout: "portrait", aspect: "9/16", src: "https://www.tiktok.com/player/v1/" + match[1] + "?autoplay=0&loop=1&muted=1" };
  if (host.endsWith("instagram.com") && (match = path.match(/^\/(reel|p|tv)\/([^/?#]+)/))) return { kind: "iframe", provider: "instagram", layout: match[1] === "p" ? "square" : "portrait", aspect: match[1] === "p" ? "1/1" : "9/16", src: "https://www.instagram.com/" + match[1] + "/" + encodeURIComponent(match[2]) + "/embed/" };
  if (host.endsWith("facebook.com") || host === "fb.watch") return { kind: "iframe", provider: "facebook", layout: "landscape", aspect: "16/9", src: "https://www.facebook.com/plugins/video.php?show_text=false&autoplay=false&href=" + encodeURIComponent(url.href) };
  if ((host.endsWith("dailymotion.com") && (match = path.match(/\/video\/([^/?#]+)/))) || (host === "dai.ly" && (match = path.match(/^\/([^/?#]+)/)))) return { kind: "iframe", provider: "dailymotion", layout: "landscape", aspect: "16/9", src: "https://www.dailymotion.com/embed/video/" + encodeURIComponent(match[1]) + "?autoplay=0&mute=1" };
  if (host.endsWith("streamable.com") && (match = path.match(/^\/([^/?#]+)/))) return { kind: "iframe", provider: "streamable", layout: "landscape", aspect: "16/9", src: "https://streamable.com/e/" + encodeURIComponent(match[1]) + "?autoplay=0" };
  if (host === "clips.twitch.tv" && (match = path.match(/^\/([^/?#]+)/))) return { kind: "iframe", provider: "twitch", layout: "landscape", aspect: "16/9", src: "https://clips.twitch.tv/embed?autoplay=false&muted=true&clip=" + encodeURIComponent(match[1]) + "&parent=" + encodeURIComponent(location.hostname) };
  if (host.endsWith("twitch.tv") && (match = path.match(/^\/videos\/(\d+)/))) return { kind: "iframe", provider: "twitch", layout: "landscape", aspect: "16/9", src: "https://player.twitch.tv/?autoplay=false&muted=true&video=" + match[1] + "&parent=" + encodeURIComponent(location.hostname) };
  return null;
}

// Owner 2026-11-19: "every 3rd video the sound goes off in the roll". Rebuilding The Roll replaced every video, the one
// playing too: it stopped and nothing played (reproduced by Mix reloading its posts during full-screen playback, which a
// phone does after its connection drops and comes back). The Roll now keeps its cards when its list of videos hasn't
// changed, and while it is full screen a real change waits until it closes. Adding, removing and data saver still rebuild.
var renderedReelIds = null, reelsRenderPending = false; // var: the data-saver switch can call the Roll before this line runs
function renderPlayableReels({ force = false } = {}) {
  const reels = getReels(), ids = reels.map(reel => String(reel.id || reel.url || "")).join("|"), shown = Boolean(reelsList.querySelector(".reel-card"));
  if (!force && shown && ids === renderedReelIds) return;
  if (!force && shown && reelsRail.classList.contains("roll-fullscreen")) { reelsRenderPending = true; return; }
  renderedReelIds = ids; reelsRenderPending = false;
  window.danzstakMediaCoordinator?.endSession?.(reelsList);
  reelsList.replaceChildren();
  reelsRail.classList.toggle("has-reels", reels.length > 0);
  rollOpen.disabled = reels.length === 0;
  rollOpen.hidden = reels.length === 0;
  if (!reels.length) {
    const empty = document.createElement("p");
    empty.className = "muted reels-empty";
    empty.textContent = "Videos shared to The Roll will appear here.";
    reelsList.appendChild(empty);
    return;
  }
  for (const reel of reels) {
    const reelUrlValue = reel.internal ? null : approvedVideoUrl(reel.url);
    if (!reel.internal && !reelUrlValue) continue;
    const card = document.createElement("article");
    card.className = "reel-card";
    if (reel.internal && reel.postId) { rollCardPosts.set(card, { postId: String(reel.postId), authorMemberId: reel.memberId, authorName: reel.authorName, isOwner: reel.isOwner === true, content: reel.content }); rollActionsObserver?.observe(card); }
    const fullscreenTrigger = document.createElement("button");
    fullscreenTrigger.type = "button";
    fullscreenTrigger.className = "reel-fullscreen-trigger";
    fullscreenTrigger.setAttribute("aria-label", feedTranslate("Open this video in The Roll"));
    fullscreenTrigger.title = feedTranslate("Open this video in The Roll");
    fullscreenTrigger.innerHTML = '<span aria-hidden="true">&#x26F6;</span>';
    fullscreenTrigger.addEventListener("click", () => setRollFullscreen(true, { startCard: card }));
    const playerInfo = reel.internal ? (reel.mediaUrl ? { kind: "video", src: reel.mediaUrl } : null) : reelPlayer(reelUrlValue);
    const createInternalRecovery = () => {
      const recovery = document.createElement("div");
      recovery.className = "reel-player-fallback reel-media-recovery";
      recovery.setAttribute("role", "status");
      const status = document.createElement("span");
      status.textContent = feedTranslate("Media is temporarily unavailable.");
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "secondary";
      retry.textContent = feedTranslate("Retry media");
      retry.addEventListener("click", async () => {
        retry.disabled = true;
        status.textContent = feedTranslate("Loading media…");
        const mediaUrl = await requestInternalReelMedia(reel);
        if (!mediaUrl) {
          status.textContent = feedTranslate("Media is temporarily unavailable.");
          retry.disabled = false;
          return;
        }
        reel.mediaUrl = mediaUrl;
        recovery.replaceWith(createInternalVideo());
      });
      recovery.append(status, retry);
      return recovery;
    };
    const createInternalVideo = () => {
      const video = document.createElement("video");
      video.className = "reel-player";
      video.src = reel.mediaUrl;
      video.controls = true;
      video.playsInline = true;
      const rollLabel = "Video in The Roll from " + (reel.authorName || "a DanzStak member");
      video.setAttribute("aria-label", window.danzstakTranslate?.(rollLabel) || rollLabel);
      video.autoplay = false;
      video.muted = true;
      video.loop = false;
      video.preload = "none";
      video.addEventListener("ended", () => advanceRollCard(video));
      video.addEventListener("error", () => {
        reel.mediaUrl = "";
        video.replaceWith(createInternalRecovery());
      }, { once: true });
      return video;
    };
    const mediaStage = document.createElement("div");
    mediaStage.className = "reel-media-stage";
    if (playerInfo?.layout) mediaStage.dataset.videoLayout = playerInfo.layout;
    if (playerInfo?.aspect) mediaStage.style.setProperty("--ds-media-aspect", playerInfo.aspect);
    mediaStage.appendChild(fullscreenTrigger);
    if (playerInfo?.kind === "video") {
      mediaStage.appendChild(reel.internal ? createInternalVideo() : (() => {
        const video = document.createElement("video");
        video.className = "reel-player";
        video.src = playerInfo.src;
        video.controls = true;
        video.playsInline = true;
        video.setAttribute("aria-label", "Video in The Roll");
        video.autoplay = false;
        video.muted = true;
        video.loop = false;
        video.preload = "none";
        video.addEventListener("ended", () => advanceRollCard(video));
        return video;
      })());
    } else if (playerInfo?.kind === "iframe") {
      const createFrame = () => {
        const frame = document.createElement("iframe");
        frame.className = "reel-player";
        frame.src = playerInfo.src;
        frame.dataset.provider = playerInfo.provider || "external";
        frame.dataset.videoLayout = playerInfo.layout || "landscape";
        frame.style.setProperty("--ds-media-aspect", playerInfo.aspect || "16/9");
        frame.title = reel.platform + " reel player";
        frame.loading = "lazy";
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
        frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox");
        frame.setAttribute("allowfullscreen", "");
        return frame;
      };
      if (dataSaverEnabled()) {
        const load = document.createElement("button");
        load.type = "button";
        load.className = "reel-player reel-load-button";
        load.textContent = "Load " + reel.platform + " video";
        load.addEventListener("click", () => load.replaceWith(createFrame()));
        mediaStage.appendChild(load);
      } else mediaStage.appendChild(createFrame());
    } else if (reel.internal) {
      mediaStage.appendChild(createInternalRecovery());
    } else {
      const unavailable = document.createElement("div");
      unavailable.className = "reel-player-fallback";
      unavailable.textContent = "This source does not provide an embeddable player.";
      mediaStage.appendChild(unavailable);
    }
    card.appendChild(mediaStage);
    const details = document.createElement("div");
    details.className = "reel-details";
    const platform = document.createElement("strong");
    platform.textContent = reel.internal ? reel.authorName : reel.platform;
    const source = document.createElement("small");
    source.textContent = reel.internal ? reel.content : feedTranslate(reelSourceLabel(reelUrlValue));
    details.append(platform, source);
    const reelMemberId = String(reel.memberId || "");
    const reelAuthorName = String(reel.authorName || reel.displayName || "").trim();
    if (reelAuthorName && (reel.isOwner === true || /^[a-f0-9-]{36}$/.test(reelMemberId))) {
      const author = document.createElement("a");
      author.className = "reel-author-link";
      author.href = reel.isOwner === true ? "profile.html" : "profile.html?member=" + encodeURIComponent(reelMemberId);
      author.textContent = reelAuthorName;
      author.setAttribute("aria-label", "Open " + reelAuthorName + " profile");
      details.insertBefore(author, source);
      if (reel.internal) platform.hidden = true;
    }
    if (reel.internal) {
      const open = document.createElement("a"); open.href = "#post-" + encodeURIComponent(reel.postId); open.textContent = window.danzstakTranslate?.("View post") || "View post";
      open.addEventListener("click", event => {
        const post = document.getElementById("post-" + reel.postId);
        if (!post) return;
        event.preventDefault();
        openPostInFeed(post);
      });
      details.appendChild(open);
    } else {
      const open = document.createElement("a"); open.href = reelUrlValue.href; open.target = "_blank"; open.rel = "noopener noreferrer nofollow ugc"; open.textContent = window.danzstakTranslate?.(playerInfo ? "Open on source" : "Play on source") || (playerInfo ? "Open on source" : "Play on source"); details.appendChild(open);
    }
    if (!reel.internal && (!Array.isArray(cloudReels) || reel.isOwner === true)) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "reel-delete";
      remove.textContent = "🗑️";
      remove.title = "Delete from The Roll";
      remove.setAttribute("aria-label", "Delete from The Roll");
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        if (Array.isArray(cloudReels)) {
          const response = await reelFetch("/stories/" + encodeURIComponent(reel.id), { method: "DELETE", credentials: "include" }).catch(() => null);
          if (!response?.ok) { remove.disabled = false; reelStatus.textContent = "Video could not be removed from The Roll."; return; }
          cloudReels = cloudReels.filter(item => item.id !== reel.id);
        } else localStorage.setItem(reelsStorageKey, JSON.stringify(getLocalReels().filter(item => item.id !== reel.id)));
        renderPlayableReels();
      });
      details.appendChild(remove);
    }
    card.appendChild(details);
    reelsList.appendChild(card);
  }
}

window.addEventListener("danzstak:posts-loaded", event => loadInternalReels(event.detail?.posts || []));
if (Array.isArray(window.danzstakLoadedPosts)) loadInternalReels(window.danzstakLoadedPosts);

function placeReelsRail() {
  if (rollPlaceholder || reelsRail.classList.contains("roll-fullscreen")) return;
  const feedElement = document.getElementById("feed");
  const posts = [...feedElement.children].filter(child => child.classList.contains("post") && child !== reelsRail);
  if (posts.length >= 4) posts[3].insertAdjacentElement("afterend", reelsRail);
  else feedElement.insertBefore(reelsRail, feedElement.querySelector(":scope > .feed-caught-up, :scope > .feed-more-marker")); // F15c: the end line stays last
}

// Composer offers The Roll for a pasted video link too (owner 2026-11-16), not only uploaded videos.
(() => {
  // T0-A1 (owner 2026-11-18): automatic, like uploaded videos — no checkbox. A post with an approved video link adds it.
  const text = document.getElementById("postText"), publish = document.getElementById("publishBtn");
  if (!text || !publish) return;
  const linkedVideo = () => { for (const token of text.value.split(/\s+/)) { const url = approvedVideoUrl(token.replace(/[),.!?]+$/, "")); if (url) return url; } return null; };
  let pending = null;
  publish.addEventListener("click", () => { pending = !window.danzstakSelectedMedia && document.getElementById("originalContentCertification")?.checked ? linkedVideo() : null; }, true);
  window.addEventListener("danzstak:post-published", async event => {
    const url = pending; pending = null;
    if (!url || event.detail?.mediaUrl) return;
    try {
      const response = await reelFetch("/stories", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reel", url: url.href, rightsCertified: true }) });
      const result = await response.json().catch(() => ({}));
      const saved = result.reel && approvedVideoUrl(result.reel.url);
      if (!response.ok || !saved) throw new Error(result.error || "Video could not be saved to The Roll.");
      cloudReels = Array.isArray(cloudReels) ? cloudReels : [];
      cloudReels.unshift({ ...result.reel, url: saved.href, platform: reelPlatform(saved.hostname) });
      renderPlayableReels();
    } catch (error) { showAppFeedback(error.message || "Video could not be saved to The Roll.", { urgent: true }); }
  });
})();

addReel.addEventListener("click", async () => {
  let parsed;
  try { parsed = new URL(reelUrl.value.trim()); }
  catch { reelStatus.textContent = "Enter a valid video link."; reelUrl.focus(); return; }
  if (!isApprovedVideoUrl(parsed)) { reelStatus.textContent = "Use a recognized video platform or a direct HTTPS video-file link."; reelUrl.focus(); return; }
  if (!reelPlayer(parsed)) { reelStatus.textContent = "This link cannot play inside DanzStak. Use a supported public video or direct HTTPS video-file link."; reelUrl.focus(); return; }
  if (!reelPermissionCheck.checked) { reelStatus.textContent = "Confirm ownership or permission before sharing."; reelPermissionCheck.focus(); return; }
  addReel.disabled = true;
  try {
    const response = await reelFetch("/stories", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reel", url: parsed.href, rightsCertified: true }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.reel) throw new Error(result.error || "Video could not be saved to The Roll.");
    const reel = result.reel;
    cloudReels = Array.isArray(cloudReels) ? cloudReels : [];
    const savedUrl = approvedVideoUrl(reel.url);
    if (!savedUrl) throw new Error("The saved video link was not safe to open.");
    cloudReels.unshift({ ...reel, url: savedUrl.href, platform: reelPlatform(savedUrl.hostname) });
    reelUrl.value = "";
    reelPermissionCheck.checked = false;
    reelStatus.textContent = "Video saved to The Roll.";
    renderPlayableReels();
    setReelFormOpen(false);
  } catch (error) {
    reelStatus.textContent = error.message || "Video could not be saved to The Roll.";
  } finally {
    addReel.disabled = false;
  }
});

async function loadCloudReels() {
  try {
    const response = await reelFetch("/stories", { credentials: "include", cache: "no-store" });
    if (!response.ok) throw new Error(feedTranslate("The Roll could not be loaded. Check your connection and try again."));
    const data = await response.json();
    if (!Array.isArray(data.reels)) return;
    cloudReels = data.reels.flatMap(reel => {
      const url = approvedVideoUrl(reel.url);
      return url ? [{ ...reel, url: url.href, platform: reelPlatform(url.hostname) }] : [];
    });
    const pending = getLocalReels();
    const remaining = [];
    const existingUrls = new Set(cloudReels.map(reel => reel.url));
    for (const local of pending) {
      const localUrl = approvedVideoUrl(local.url);
      if (!localUrl || existingUrls.has(localUrl.href)) continue;
      const saved = await reelFetch("/stories", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reel", url: localUrl.href, rightsCertified: true }) }).catch(() => null);
      if (!saved?.ok) { remaining.push(local); continue; }
      const result = await saved.json();
      if (result.reel) {
        const resultUrl = approvedVideoUrl(result.reel.url);
        if (resultUrl) { cloudReels.push({ ...result.reel, url: resultUrl.href, platform: reelPlatform(resultUrl.hostname) }); existingUrls.add(resultUrl.href); }
      }
    }
    localStorage.setItem(reelsStorageKey, JSON.stringify(remaining));
    cloudReels.sort((a, b) => String(b.sharedAt).localeCompare(String(a.sharedAt)));
    renderPlayableReels();
    reelStatus.textContent = "";
  } catch (error) {
    reelStatus.textContent = error.message || feedTranslate("The Roll could not be loaded. Check your connection and try again.");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "secondary reel-retry";
    retry.textContent = feedTranslate("Try again");
    retry.addEventListener("click", () => { reelStatus.replaceChildren(); loadCloudReels(); });
    reelStatus.append(" ", retry);
  }
}

renderPlayableReels();
loadCloudReels();
placeReelsRail();
document.addEventListener("visibilitychange", () => {
  reelsList.querySelectorAll("video.reel-player").forEach(video => {
    if (document.hidden || video.dataset.inView !== "true") video.pause();
  });
});
document.getElementById("feed").addEventListener("keydown", event => {
  if (event.key !== "Enter" || event.isComposing || event.keyCode === 229 || !event.target.matches(".comments input")) return;
  const post = event.target.closest(".post");
  if (!engagementPostId(post)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  saveComment(post, event.target);
}, true);
document.querySelectorAll("#feed .post").forEach(post => { if (post !== reelsRail && !hiddenPostIds.has(String(post.dataset.postId || ""))) { addReactionButton(post); addShareButton(post); addSaveButton(post); addPostDeleteButton(post); describePostControls(post); fillOwnAuthor(post); } else if (post !== reelsRail) post.remove(); });

function applyFriendWorkspacePresence(users) {
  if (!Array.isArray(users)) return;
  const states = new Map(users
    .filter(member => /^[a-f0-9-]{36}$/.test(String(member?.memberId || "")))
    .map(member => [String(member.memberId), member.online === true]));
  document.querySelectorAll(".friend-workspace-row[data-member-id]").forEach(row => {
    if (!states.has(row.dataset.memberId)) return;
    const online = states.get(row.dataset.memberId);
    const status = row.querySelector(".friend-details small");
    const dot = row.querySelector(".friend-presence");
    const presenceLabel = feedTranslate(online ? "Online" : "Offline");
    if (status) status.textContent = presenceLabel;
    const profileLink = row.querySelector("a.friend-card-large");
    if (profileLink) profileLink.setAttribute("aria-label", `${profileLink.dataset.friendName || feedTranslate("DanzStak member")}, ${presenceLabel}. ${feedTranslate("Open profile")}`);
    if (dot) {
      dot.classList.toggle("online", online);
      dot.title = presenceLabel;
    }
  });
}
window.addEventListener("message", event => {
  if (event.origin !== location.origin || event.source === window || event.data?.type !== "danzstak-presence-update" || !Array.isArray(event.data.users)) return;
  applyFriendWorkspacePresence(event.data.users);
});
let friendPresenceRefresh = null;
window.addEventListener("danzstak-presence-updated", () => {
  if (!document.querySelector(".friend-workspace-row[data-member-id]") || friendPresenceRefresh) return;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  friendPresenceRefresh = fetch("https://api.danzstak.com/calls/directory", {
    credentials: "include",
    cache: "no-store",
    signal: controller.signal
  }).then(response => response.ok ? response.json() : Promise.reject(new Error("Presence unavailable")))
    .then(data => applyFriendWorkspacePresence(data.users || []))
    .catch(() => {})
    .finally(() => {
      clearTimeout(timeout);
      friendPresenceRefresh = null;
    });
});
function linkifyUserText(element) {
  return window.danzstakLinkifyUserText?.(element);
}

function linkifyFeedContent(root = document) {
  if (root?.nodeType === 1 && root.matches(".post-content, .comment-content, .comment")) linkifyUserText(root);
  root.querySelectorAll?.(".post-content, .comment-content, .comment").forEach(linkifyUserText);
}

linkifyFeedContent();
new MutationObserver(records => {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node.nodeType === 1) linkifyFeedContent(node);
    }
  }
}).observe(document.getElementById("feed") || document.body, { childList: true, subtree: true });

function refreshFeedMediaWorkspace(records) {
  const workspaceName = featurePanel.dataset?.workspaceName || featureHeading.textContent;
  if (featurePanel.hidden || !["Events", "Saved"].includes(workspaceName)) return;
  const feed = document.getElementById("feed");
  if (records.some(record => record.target === feed && (record.addedNodes.length || record.removedNodes.length))) {
    if (workspaceName === "Saved") {
      const savedList = featurePanel.querySelector(".saved-posts");
      if (savedList) renderSavedPosts(savedList);
    } else if (workspaceName === "Events") {
      const publishedEvents = featurePanel.querySelector(".published-events");
      if (publishedEvents) renderPublishedEvents(publishedEvents);
    } else renderWorkspace(workspaceName);
  }
}
new MutationObserver(records => {
  for (const record of records) {
    record.addedNodes.forEach(node => {
      if (node.nodeType === Node.ELEMENT_NODE && node.matches?.(".post") && node !== reelsRail) { if (hiddenPostIds.has(String(node.dataset.postId || ""))) { node.remove(); return; } addReactionButton(node); addShareButton(node); addSaveButton(node); addPostDeleteButton(node); describePostControls(node); fillOwnAuthor(node); placeReelsRail(); }
      if (node.nodeType === Node.ELEMENT_NODE && node.matches?.(".comment")) addCommentDelete(node);
      if (node.nodeType === Node.ELEMENT_NODE) node.querySelectorAll?.(".comment").forEach(addCommentDelete);
    });
  }
  filterFeedPosts();
  refreshFeedMediaWorkspace(records);
}).observe(document.getElementById("feed"), { childList: true, subtree: true });

})();
