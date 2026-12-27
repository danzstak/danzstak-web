"use strict";

if (new URLSearchParams(location.search).get("embedded") === "1") {
  document.body.classList.add("embedded-messages");
}

const returnControl = document.querySelector("[data-chat-return]");
const requestedReturn = new URLSearchParams(location.search).get("return") || "";
if (returnControl && requestedReturn.startsWith("/") && !requestedReturn.startsWith("//")) {
  try {
    const safeReturn = new URL(requestedReturn, location.origin);
    if (safeReturn.origin === location.origin) returnControl.href = safeReturn.pathname + safeReturn.search + safeReturn.hash;
  } catch {}
}

const directApi = "https://api.danzstak.com";
const contactInput = document.getElementById("contactEmail");
const onlineUsers = document.getElementById("onlineUsers");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const messageMedia = document.getElementById("messageMedia");
const messageCamera = document.getElementById("messageCamera");
const messageCameraVideo = document.getElementById("messageCameraVideo");
const messageCameraButton = document.getElementById("messageCameraButton");
const messageCaptureMenu = document.getElementById("messageCaptureMenu");
const messageMediaPreview = document.getElementById("messageMediaPreview");
const messageList = document.getElementById("messageList");
const messageSelectionToolbar = document.getElementById("messageSelectionToolbar");
const messageSelectionCount = document.getElementById("messageSelectionCount");
const copySelectedMessagesButton = document.getElementById("copySelectedMessages");
const cancelMessageSelectionButton = document.getElementById("cancelMessageSelection");
const messageCopyFallbackLabel = document.getElementById("messageCopyFallbackLabel");
const messageCopyFallback = document.getElementById("messageCopyFallback");
const contactDetailsDialog = document.getElementById("contactDetailsDialog");
const contactDetailsName = document.getElementById("contactDetailsName");
const contactDetailsAvatar = document.getElementById("contactDetailsAvatar");
const contactDetailsPresence = document.getElementById("contactDetailsPresence");
const contactDetailsProfile = document.getElementById("contactDetailsProfile");
const contactDetailsBlock = document.getElementById("contactDetailsBlock");
const contactDetailsStatus = document.getElementById("contactDetailsStatus");
const sendButton = messageForm?.querySelector('button[type="submit"]');
const textButton = document.getElementById("startText");
const conversationActions = [textButton, document.getElementById("startPhone"), document.getElementById("startVideo")].filter(Boolean);
const callStatus = document.getElementById("callStatus");
const messageTranslate = value => window.danzstakTranslate?.(value) || value;
const messageFormat = (key, values = {}) => Object.entries(values).reduce(
  (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
  messageTranslate(key)
);

function createCallActionIcon(kind) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "call-action-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  if (kind === "phone") {
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", "M6.6 10.8a15.5 15.5 0 0 0 6.6 6.6l2.2-2.2a1.5 1.5 0 0 1 1.5-.36c1.1.36 2.28.56 3.5.56a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1-1.5 1.5A18.3 18.3 0 0 1 2.1 3.6a1.5 1.5 0 0 1 1.5-1.5h3.5a1.5 1.5 0 0 1 1.5 1.5c0 1.23.2 2.4.56 3.5.17.54.04 1.13-.36 1.53z");
    svg.appendChild(path);
  } else {
    const body = document.createElementNS(svg.namespaceURI, "rect");
    body.setAttribute("x", "2.5"); body.setAttribute("y", "5"); body.setAttribute("width", "13"); body.setAttribute("height", "14"); body.setAttribute("rx", "2.5");
    const lens = document.createElementNS(svg.namespaceURI, "path");
    lens.setAttribute("d", "m15.5 10 5-3v10l-5-3z");
    svg.append(body, lens);
  }
  return svg;
}
const conversationUsers = document.getElementById("conversationUsers");
const chatContacts = document.getElementById("chatContacts");
const deleteChat = document.getElementById("deleteChat");
const chatSearch = document.getElementById("chatSearch");
const conversationHeader = document.getElementById("conversationHeader");
const conversationPresence = document.getElementById("conversationPresence");
const conversationName = document.getElementById("conversationName");
const conversationAvatar = document.getElementById("conversationAvatar");
const conversationHeaderActions = {
  phone: document.getElementById("headerPhone"),
  video: document.getElementById("headerVideo"),
  minimize: document.getElementById("minimizeConversation"),
  more: document.getElementById("conversationMore"),
  close: document.getElementById("closeConversation")
};
if (conversationHeader && conversationAvatar && conversationHeaderActions.close) {
  conversationHeaderActions.close.classList.add("conversation-back");
  conversationHeaderActions.close.dataset.icon = "back";
  conversationHeaderActions.close.title = messageTranslate("Back to chats");
  conversationHeaderActions.close.setAttribute("aria-label", messageTranslate("Back to chats"));
  window.danzstakIcons?.upgrade(conversationHeaderActions.close);
  conversationHeader.insertBefore(conversationHeaderActions.close, conversationAvatar);
}
const conversationMenu = document.getElementById("conversationMenu");
const headerMakePlansMenu = document.getElementById("headerMakePlansMenu");
const headerDeleteChat = document.getElementById("headerDeleteChat");
let directContact = "";
let activeContactName = messageTranslate("Contact");
let currentEmail = "";
let loadingMessages = false;
let conversationVersion = 0;
let conversationFeedbackVersion = 0;
let availabilityNoticePending = false;
const pendingMessageSends = new Set();
let retryMessageSend = null;
let nextMessageCursor = "";
const shownMessages = new Set();
const selectedMessages = new Map();
let cachedConversations = [];
let activeCanContact = false;
let reactionTimer = null;
// How still and how long a finger must be before SYNC acts (owner 2026-12-09: the controls were "very sensitive").
const SYNC_LONG_PRESS_MS = 600, SYNC_PRESS_SLOP = 10, SYNC_SWIPE_START = 20, SYNC_ROW_SWIPE_OPEN = 72;
let lastPointerType = "";
document.addEventListener?.("pointerdown", event => { lastPointerType = event.pointerType || ""; }, { capture: true, passive: true });
let selectedMessageMedia = null;
let selectedMessageMediaUrl = "";
let mobileHistoryConversation = null;
let activeConversation = null;
let lastChatContactSignature = "";
let lastConversationListSignature = "";

function stableIdentityPicture(value) {
  const picture = String(value || "").trim();
  if (!picture) return "";
  try {
    const parsed = new URL(picture, location.origin);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return `${parsed.origin}${parsed.pathname}`;
  } catch {}
  return picture;
}

function conversationVisualState(conversation) {
  return {
    contactEmail: String(conversation?.contactEmail || "").toLowerCase(),
    memberId: String(conversation?.memberId || ""),
    name: String(conversation?.name || "DanzStak member"),
    picture: stableIdentityPicture(conversation?.picture),
    preview: String(conversation?.preview || ""),
    updatedAt: String(conversation?.updatedAt || ""),
    online: conversation?.online === true,
    canContact: conversation?.canContact !== false,
    unread: Math.max(0, Number(conversation?.unread || 0)),
    hasConversation: conversation?.hasConversation === true,
    sharedGroup: conversation?.sharedGroup === true,
    typing: conversation?.typing === true,
    pinned: conversation?.pinned === true,
    muted: conversation?.muted === true,
    archived: conversation?.archived === true
  };
}

function usesMobileConversationHistory() {
  return window.parent === window && window.matchMedia?.("(max-width: 760px)").matches === true;
}

function rememberMobileConversation(conversation, ordersPath = null) {
  if (!usesMobileConversationHistory()) return;
  mobileHistoryConversation = { ...conversation };
  if (history.state?.danzstakChatOpen === true && !ordersPath) return;
  // Each folder inside Orders is its own step, so Back goes up one folder (orders-sync.js).
  const currentState = { ...(history.state && typeof history.state === "object" ? history.state : {}), danzstakOrdersPath: ordersPath || undefined };
  history.pushState({ ...currentState, danzstakChatOpen: true }, "");
}

function closeConversationFromControl() {
  if (usesMobileConversationHistory() && history.state?.danzstakChatOpen === true) {
    history.back();
    return;
  }
  if (window.danzstakOrdersUp?.()) return;
  closeConversation({ focusList: true });
}

function populateContactDetails() {
  if (!activeConversation || !contactDetailsDialog) return;
  const name = activeConversation.name || messageTranslate("DanzStak member");
  const profileHref = activeConversation.memberId ? "profile.html?member=" + encodeURIComponent(activeConversation.memberId) : "profile.html";
  contactDetailsName.textContent = name;
  contactDetailsPresence.textContent = messageTranslate(activeConversation.online === true ? "Online" : "Offline");
  contactDetailsProfile.href = profileHref;
  contactDetailsProfile.setAttribute("aria-label", `${messageTranslate("View profile")}: ${name}`);
  contactDetailsAvatar.textContent = name.charAt(0).toUpperCase();
  contactDetailsAvatar.style.backgroundImage = activeConversation.picture ? `url("${activeConversation.picture}")` : "";
  contactDetailsAvatar.classList.toggle("has-photo", Boolean(activeConversation.picture));
  contactDetailsBlock.disabled = !activeConversation.memberId;
  for (const id of ["contactDetailsPhone", "contactDetailsVideo"]) {
    const button = document.getElementById(id);
    if (button) button.disabled = !activeCanContact;
  }
  contactDetailsStatus.textContent = activeConversation.memberId ? "" : messageTranslate("This contact cannot be blocked from this saved chat.");
}

function openContactDetails({ updateHistory = true } = {}) {
  if (!activeConversation || !contactDetailsDialog) return;
  populateContactDetails();
  if (!contactDetailsDialog.open) contactDetailsDialog.showModal();
  if (document.body?.dataset) document.body.dataset.syncScreen = "contact-details";
  if (updateHistory && usesMobileConversationHistory() && history.state?.danzstakContactDetails !== true) {
    const currentState = history.state && typeof history.state === "object" ? history.state : {};
    history.pushState({ ...currentState, danzstakContactDetails: true }, "");
  }
  document.getElementById("closeContactDetails")?.focus();
}

function closeContactDetails({ fromHistory = false, restoreFocus = true } = {}) {
  if (!contactDetailsDialog?.open) return;
  if (!fromHistory && usesMobileConversationHistory() && history.state?.danzstakContactDetails === true) {
    history.back();
    return;
  }
  contactDetailsDialog.close();
  if (document.body?.dataset) document.body.dataset.syncScreen = "conversation";
  if (restoreFocus) conversationName?.focus();
}

function startCallFromContactDetails(controlId) {
  const startCall = () => document.getElementById(controlId)?.click();
  if (usesMobileConversationHistory() && history.state?.danzstakContactDetails === true) {
    window.addEventListener("popstate", startCall, { once: true });
    closeContactDetails();
    return;
  }
  closeContactDetails({ fromHistory: true });
  startCall();
}

async function blockActiveContact() {
  if (!activeConversation?.memberId || contactDetailsBlock.disabled) return;
  const name = activeConversation.name || messageTranslate("DanzStak member");
  const confirmed = await window.danzstakConfirm(messageTranslate("Blocking stops this member from finding and contacting you. They will not be notified."), {
    title: messageFormat("Block {name}?", { name }),
    confirmLabel: messageTranslate("Block member"),
    danger: true
  });
  if (!confirmed) return;
  contactDetailsBlock.disabled = true;
  contactDetailsStatus.textContent = messageTranslate("Blocking…");
  try {
    const response = await directFetch("/friends/block", {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: activeConversation.memberId })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || messageTranslate("Member could not be blocked."));
    contactDetailsStatus.textContent = messageTranslate("Member blocked.");
    closeContactDetails({ fromHistory: true, restoreFocus: false });
    closeConversation({ focusList: true });
    if (usesMobileConversationHistory() && history.state?.danzstakContactDetails === true) history.go(-2);
    loadConversations();
  } catch (error) {
    contactDetailsStatus.textContent = error.message;
    contactDetailsBlock.disabled = false;
  }
}
function setConversationActionsEnabled(enabled) {
  for (const button of conversationActions) button.disabled = !enabled;
  for (const button of [conversationHeaderActions.phone, conversationHeaderActions.video]) {
    if (!button) continue;
    button.disabled = !enabled;
    button.setAttribute("aria-disabled", String(!enabled));
  }
  if (messageMedia) messageMedia.disabled = !enabled;
  for (const control of [messageCamera, messageCameraVideo, messageCameraButton]) if (control) control.disabled = !enabled;
  if (!enabled) closeCaptureMenu();
}

function clearSelectedMessageMedia() {
  selectedMessageMedia = null;
  if (messageMedia) messageMedia.value = "";
  if (messageCamera) messageCamera.value = "";
  if (messageCameraVideo) messageCameraVideo.value = "";
  if (selectedMessageMediaUrl) URL.revokeObjectURL(selectedMessageMediaUrl);
  selectedMessageMediaUrl = "";
  if (messageMediaPreview) { messageMediaPreview.replaceChildren(); messageMediaPreview.hidden = true; }
}

function previewSelectedMessageMedia(file) {
  clearSelectedMessageMedia();
  if (!file) return;
  const allowed = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime))$/i;
  if (!allowed.test(file.type)) { callStatus.textContent = messageTranslate("Choose a photo or video. Standalone audio files are not supported."); return; }
  selectedMessageMedia = file;
  selectedMessageMediaUrl = URL.createObjectURL(file);
  const media = document.createElement(file.type.startsWith("video/") ? "video" : "img");
  media.src = selectedMessageMediaUrl;
  media.alt = file.type.startsWith("image/") ? messageTranslate("Photo ready to send") : "";
  if (media.tagName === "VIDEO") { media.controls = true; media.preload = "metadata"; media.setAttribute("aria-label", messageTranslate("Video ready to send")); }
  const remove = document.createElement("button");
  remove.type = "button"; remove.className = "message-media-remove"; remove.textContent = "×"; remove.setAttribute("aria-label", messageTranslate("Remove attachment")); remove.addEventListener("click", clearSelectedMessageMedia);
  messageMediaPreview.append(media, remove); messageMediaPreview.hidden = false;
}

async function uploadSelectedMessageMedia(file) {
  const ticketResponse = await directFetch("/stories", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contentType: file.type, purpose: "message" }) });
  const ticket = await ticketResponse.json().catch(() => ({}));
  if (!ticketResponse.ok || !ticket.uploadUrl || !ticket.mediaKey) throw new Error(ticket.error || messageTranslate("Attachment upload could not start"));
  try {
    const upload = await directFetch(ticket.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file }, Math.max(30000, Math.min(300000, Math.ceil(file.size / 20000))));
    if (!upload.ok) throw new Error(messageTranslate("Attachment upload failed"));
  } catch (error) {
    await discardMessageMedia(ticket.mediaKey);
    if (/taking too long/i.test(error.message)) throw new Error(messageTranslate("Attachment upload took too long. Try again on a stronger connection."));
    throw error;
  }
  return { mediaKey: ticket.mediaKey, mediaType: file.type.startsWith("video/") ? "video" : "image" };
}
async function discardMessageMedia(mediaKey) {
  if (!mediaKey) return;
  await directFetch("/stories", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "discard", mediaKey })
  }).catch(() => null);
}
function labelConversationHeaderActions(name = "") {
  const labels = { phone: "Phone call", video: "Video call", minimize: "Minimize chat", more: "More chat options", close: "Close chat" };
  for (const [key, button] of Object.entries(conversationHeaderActions)) {
    if (!button) continue;
    const translated = messageTranslate(labels[key]);
    const label = name ? `${translated}: ${name}` : translated;
    button.setAttribute("aria-label", label);
    button.title = label;
  }
}
function closeConversationMenu({ restoreFocus = false } = {}) {
  if (!conversationMenu || !conversationHeaderActions.more) return;
  conversationMenu.hidden = true;
  conversationHeaderActions.more.setAttribute("aria-expanded", "false");
  if (restoreFocus) conversationHeaderActions.more.focus();
}
async function directFetch(path, options = {}, timeoutMs = 10000) {
  const target = path.startsWith("/") ? directApi + path : new URL(path);
  if (typeof target !== "string" && target.origin !== "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com") throw new Error(messageTranslate("Unexpected upload destination"));
  const sameApi = typeof target === "string";
  const headers = { ...(options.headers || {}), ...(sameApi ? await globalThis.danzstakCallingDeviceHeaders?.() : {}) };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(String(target), { ...options, headers, signal: controller.signal });
  }
  catch (error) {
    if (error.name === "AbortError") throw Object.assign(new Error(messageTranslate("DanzStak is taking too long to respond. Try again.")), { network: true });
    throw Object.assign(new Error(messageTranslate("DanzStak cannot connect right now. Check your connection and try again.")), { network: true });
  }
  finally { clearTimeout(timer); }
}
let activeFilter = "chats";
let showArchivedChats = false; // task 16-A: archived chats live behind one "Archived" row, like the phone's messenger
const chatReadKey = "danzstak_chat_read";
const chatDraftKey = "danzstak_chat_drafts";
let memoryChatDrafts = {};

function readChatDrafts() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(chatDraftKey) || "{}");
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch { return { ...memoryChatDrafts }; }
}

function saveChatDraft(email, content) {
  if (!email) return;
  const drafts = readChatDrafts();
  const draft = String(content || "").slice(0, 2000);
  if (draft.trim()) drafts[email] = draft;
  else delete drafts[email];
  memoryChatDrafts = { ...drafts };
  try { sessionStorage.setItem(chatDraftKey, JSON.stringify(drafts)); }
  catch { /* Drafts remain available in memory when storage is blocked. */ }
}

function restoreChatDraft(email) {
  messageInput.value = String(readChatDrafts()[email] || "");
}

function readChatTimes() {
  try { return JSON.parse(localStorage.getItem(chatReadKey) || "{}"); }
  catch { return {}; }
}

function markChatRead(email, timestamp = new Date().toISOString()) {
  const times = readChatTimes();
  times[email] = timestamp;
  try { localStorage.setItem(chatReadKey, JSON.stringify(times)); }
  catch { /* Messaging remains usable when browser storage is unavailable. */ }
}

function updateMessageReactionBadge(item, message) {
  item.querySelector(".message-reaction")?.remove();
  const entries = Object.entries(message.reactionCounts || {}).filter(([, count]) => Number(count) > 0);
  if (!entries.length) return;
  const badge = document.createElement("span");
  badge.className = "message-reaction";
  badge.textContent = entries.map(([emoji, count]) => emoji + (Number(count) > 1 ? ` ${count}` : "")).join("  ");
  badge.setAttribute("aria-label", entries.map(([emoji, count]) => `${count} ${emoji} reaction${Number(count) === 1 ? "" : "s"}`).join(", "));
  item.appendChild(badge);
}

async function saveMessageReaction(item, message, emoji) {
  const reaction = message.myReaction === emoji ? "" : emoji;
  const response = await directFetch("/messages", {
    method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "reaction", contactEmail: directContact, messageId: message.messageId, reaction })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || messageTranslate("Reaction could not be saved"));
  const counts = { ...(message.reactionCounts || {}) };
  if (message.myReaction) counts[message.myReaction] = Math.max(0, Number(counts[message.myReaction] || 0) - 1);
  if (reaction) counts[reaction] = Number(counts[reaction] || 0) + 1;
  message.reactionCounts = counts;
  message.myReaction = reaction;
  updateMessageReactionBadge(item, message);
}

function isReactionKeyboardShortcut(event) {
  return event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");
}

function cancelMessageEditor(item, message) {
  item.replaceWith(directMessageItem(message));
}

function openMessageEditor(item, message) {
  if (message.senderEmail !== currentEmail || !message.content || item.querySelector(".message-edit-form")) return;
  document.querySelector(".message-reaction-palette")?.remove();
  const text = item.querySelector(".message-text");
  const form = document.createElement("form");
  const input = document.createElement("textarea");
  const actions = document.createElement("div");
  const cancel = document.createElement("button");
  const save = document.createElement("button");
  form.className = "message-edit-form";
  input.value = message.content;
  input.maxLength = 2000;
  input.rows = Math.min(6, Math.max(2, String(message.content).split("\n").length));
  input.setAttribute("aria-label", messageTranslate("Edit message text"));
  actions.className = "message-edit-actions";
  cancel.type = "button";
  cancel.textContent = messageTranslate("Cancel");
  save.type = "submit";
  save.textContent = messageTranslate("Save");
  actions.append(cancel, save);
  form.append(input, actions);
  if (text) text.hidden = true;
  item.insertBefore(form, item.querySelector(".message-meta"));
  cancel.addEventListener("click", () => cancelMessageEditor(item, message));
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); cancelMessageEditor(item, message); }
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const content = input.value.trim();
    if (!content || content === message.content) {
      if (!content) { input.setCustomValidity(messageTranslate("Message text cannot be empty")); input.reportValidity(); }
      else cancelMessageEditor(item, message);
      return;
    }
    input.setCustomValidity("");
    input.disabled = cancel.disabled = save.disabled = true;
    try {
      const response = await directFetch("/messages", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "edit", contactEmail: directContact, messageId: message.messageId, content })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || messageTranslate("Message could not be edited"));
      Object.assign(message, data.message || {}, { content });
      item.replaceWith(directMessageItem(message));
    } catch (error) {
      callStatus.textContent = error.message;
      input.disabled = cancel.disabled = save.disabled = false;
      input.focus();
    }
  });
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}

async function deleteDirectMessage(item, message, scope) {
  const response = await directFetch("/messages", {
    method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "delete", contactEmail: directContact, messageId: message.messageId, scope })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || messageTranslate("Message could not be deleted"));
  item.remove();
  callStatus.textContent = messageTranslate(scope === "everyone" ? "Message deleted for everyone." : "Message deleted for you.");
}

function openMessageDeleteChoices(item, message, palette) {
  palette.replaceChildren();
  palette.classList.add("message-delete-choices");
  const addChoice = (label, scope, danger = false) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.className = danger ? "message-delete-danger" : "";
    button.addEventListener("click", async () => {
      button.disabled = true;
      try { await deleteDirectMessage(item, message, scope); palette.remove(); }
      catch (error) { callStatus.textContent = error.message; button.disabled = false; }
    });
    palette.appendChild(button);
  };
  addChoice(messageTranslate("Remove for me"), "me");
  if (message.senderEmail === currentEmail) addChoice(messageTranslate("Remove for everyone"), "everyone", true);
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = messageTranslate("Cancel");
  cancel.addEventListener("click", () => palette.remove());
  palette.appendChild(cancel);
  palette.querySelector("button")?.focus();
}

async function copyDirectMessage(item, message) {
  const content = String(message.content || "");
  if (!content) return;
  let timeout;
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
    await Promise.race([
      navigator.clipboard.writeText(content),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error("Clipboard unavailable")), 3000); })
    ]);
    callStatus.textContent = messageTranslate("Copied.");
  } catch {
    const text = item.querySelector(".message-text");
    const selection = window.getSelection?.();
    if (text && selection && typeof document.createRange === "function") {
      const range = document.createRange();
      range.selectNodeContents(text);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    callStatus.textContent = messageTranslate("Select the message text and copy it.");
  } finally { clearTimeout(timeout); }
}

function updateMessageSelection() {
  const count = selectedMessages.size;
  if (messageSelectionToolbar) messageSelectionToolbar.hidden = count === 0;
  if (messageSelectionCount) messageSelectionCount.textContent = messageFormat("{count} selected", { count });
  if (messageCopyFallbackLabel) messageCopyFallbackLabel.hidden = true;
  if (messageCopyFallback) messageCopyFallback.value = "";
  for (const item of messageList?.querySelectorAll(".message[data-message-id]") || []) {
    const selected = selectedMessages.has(item.dataset.messageId);
    item.classList.toggle("is-selected", selected);
    const baseLabel = item.dataset.baseAriaLabel || item.getAttribute("aria-label") || "";
    item.dataset.baseAriaLabel = baseLabel;
    item.setAttribute("aria-label", selected ? `${messageTranslate("Selected")}. ${baseLabel}` : baseLabel);
  }
}

function clearMessageSelection({ focusMessage = false } = {}) {
  const firstId = selectedMessages.keys().next().value;
  selectedMessages.clear();
  updateMessageSelection();
  if (focusMessage && firstId) messageList?.querySelector(`[data-message-id="${CSS.escape(firstId)}"]`)?.focus();
}

function toggleMessageSelection(item, message) {
  if (!message.content) return;
  if (selectedMessages.has(message.messageId)) selectedMessages.delete(message.messageId);
  else selectedMessages.set(message.messageId, message);
  document.querySelector(".message-reaction-palette")?.remove();
  updateMessageSelection();
  if (selectedMessages.size) item.focus();
}

function selectedMessageCopyText() {
  return [...selectedMessages.values()]
    .sort((left, right) => String(left.createdAt || "").localeCompare(String(right.createdAt || "")) || String(left.messageId).localeCompare(String(right.messageId)))
    .map(message => {
      const speaker = message.senderEmail === currentEmail ? messageTranslate("You") : activeContactName;
      const time = new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      return `${speaker} · ${time}\n${String(message.content || "")}`;
    })
    .join("\n\n");
}

async function copySelectedDirectMessages() {
  const count = selectedMessages.size;
  const content = selectedMessageCopyText();
  if (!count || !content) return;
  let timeout;
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
    await Promise.race([
      navigator.clipboard.writeText(content),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error("Clipboard unavailable")), 3000); })
    ]);
    clearMessageSelection();
    callStatus.textContent = messageFormat("Copied {count} messages.", { count });
  } catch {
    if (messageCopyFallback && messageCopyFallbackLabel) {
      messageCopyFallback.value = content;
      messageCopyFallbackLabel.hidden = false;
      messageCopyFallback.focus();
      messageCopyFallback.select();
    }
    callStatus.textContent = messageTranslate("Copy is unavailable. The selected messages are ready for manual copying.");
  } finally { clearTimeout(timeout); }
}

function openMessageReactions(item, message, x, y, focusFirst = false) {
  document.querySelector(".message-reaction-palette")?.remove();
  const palette = document.createElement("div"); palette.className = "message-reaction-palette"; palette.style.left = Math.max(8, Math.min(x - 110, innerWidth - 248)) + "px"; palette.style.top = Math.max(8, y - 64) + "px";
  for (const emoji of (globalThis.danzstakSyncPrefs?.reactions?.() || ["👍","❤️","😂","😮","😢","😡"])) { /* 16-H: the member's 6 quick reactions */ const button = document.createElement("button"); button.type = "button"; if (!globalThis.danzstakEmoji?.paint(button, emoji, 28)) button.textContent = emoji; button.setAttribute("aria-label", messageFormat(message.myReaction === emoji ? "Remove {emoji}" : "React with {emoji}", { emoji })); button.classList.toggle("selected", message.myReaction === emoji); button.addEventListener("click", async () => { button.disabled = true; try { await saveMessageReaction(item, message, emoji); palette.remove(); } catch (error) { callStatus.textContent = error.message; button.disabled = false; } }); palette.appendChild(button); }
  if (message.content) {
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "message-copy-choice";
    copy.dataset.icon = "copy";
    copy.textContent = messageTranslate("Copy message");
    copy.title = messageTranslate("Copy message");
    copy.setAttribute("aria-label", messageTranslate("Copy message"));
    copy.addEventListener("click", async () => { await copyDirectMessage(item, message); palette.remove(); item.focus(); });
    palette.appendChild(copy);
    const select = document.createElement("button");
    select.type = "button";
    select.className = "message-select-choice";
    select.textContent = messageTranslate("Select message");
    select.title = messageTranslate("Select message");
    select.setAttribute("aria-label", messageTranslate("Select message"));
    select.addEventListener("click", () => toggleMessageSelection(item, message));
    palette.appendChild(select);
  }
  globalThis.danzstakSyncReply?.paletteActions?.(palette, item, message, () => palette.remove(), { me: currentEmail, contactName: activeContactName, chats: () => cachedConversations }); // 16-E
  if (message.senderEmail === currentEmail && message.content && !message.forwarded && Date.now() - Date.parse(message.createdAt) < 15 * 60 * 1000) { // 16-E: edit for 15 minutes
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "message-edit-choice";
    edit.dataset.icon = "edit";
    edit.textContent = "✎ " + messageTranslate("Edit message");
    edit.title = messageTranslate("Edit message");
    edit.setAttribute("aria-label", messageTranslate("Edit message"));
    edit.addEventListener("click", () => openMessageEditor(item, message));
    palette.appendChild(edit);
  }
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "message-delete-choice";
  remove.dataset.icon = "trash";
  remove.textContent = "🗑️";
  remove.title = messageTranslate("Delete message");
  remove.setAttribute("aria-label", messageTranslate("Delete message"));
  remove.addEventListener("click", () => openMessageDeleteChoices(item, message, palette));
  palette.appendChild(remove);
  palette.addEventListener("keydown", event => { if (event.key === "Escape") { event.preventDefault(); palette.remove(); item.focus(); } });
  document.body.appendChild(palette);
  const paletteBox = palette.getBoundingClientRect();
  if (paletteBox.right > innerWidth - 8) palette.style.left = Math.max(8, innerWidth - paletteBox.width - 8) + "px";
  if (focusFirst) palette.querySelector("button")?.focus();
}

// 16-D: "last seen today at 22:41" / "yesterday" / a date; nothing when the member hides it.
function lastSeenText(iso) {
  const at = new Date(iso);
  if (!iso || Number.isNaN(at.getTime())) return "";
  const time = at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), today = new Date(), yesterday = new Date(today.getTime() - 86400000);
  if (at.toDateString() === today.toDateString()) return messageFormat("last seen today at {time}", { time });
  if (at.toDateString() === yesterday.toDateString()) return messageFormat("last seen yesterday at {time}", { time });
  return messageFormat("last seen {date}", { date: at.toLocaleDateString([], { day: "numeric", month: "short" }) });
}
let contactTyping = false;
function updateConversationPresence(conversation) {
  if (!conversationPresence) return;
  const isOnline = conversation?.online === true;
  const contactName = conversation?.name || conversationName?.textContent || "DanzStak member";
  const translatedPresence = contactTyping ? messageTranslate("typing…") : isOnline ? messageTranslate("Online") : lastSeenText(conversation?.lastSeenAt);
  conversationPresence.hidden = !translatedPresence;
  conversationPresence.textContent = translatedPresence;
  conversationPresence.classList.toggle("is-offline", !isOnline && !contactTyping);
  conversationPresence.classList.toggle("is-typing", contactTyping);
  conversationPresence.setAttribute("aria-label", translatedPresence ? `${contactName}: ${translatedPresence}` : contactName);
}

function openConversation(conversation, { updateHistory = true } = {}) {
  closeConversation();
  conversationFeedbackVersion += 1;
  availabilityNoticePending = true;
  activeConversation = { ...conversation };
  document.body.classList.add("is-conversation-open");
  if (document.body?.dataset) {
    const callMode = document.body.dataset.callMode;
    document.body.dataset.syncScreen = callMode === "video" ? "video-call" : callMode === "phone" ? "voice-call" : "conversation";
  }
  if (updateHistory) rememberMobileConversation(conversation);
  if (window.parent !== window) window.parent.postMessage({ type: "danzstak-chat-view", open: true }, location.origin);
  contactInput.value = conversation.contactEmail;
  window.danzstakActiveContactName = conversation.name || "DanzStak member";
  if (typeof CustomEvent === "function") window.dispatchEvent?.(new CustomEvent("danzstak:sync-conversation-opened")); // 16-B: the per-chat wallpaper follows the open chat
  activeCanContact = conversation.canContact !== false;
  setConversationActionsEnabled(activeCanContact);
  directContact = "";
  conversationHeader.hidden = false;
  conversationName.textContent = conversation.name || "DanzStak member";
  const profileHref = conversation.memberId ? "profile.html?member=" + encodeURIComponent(conversation.memberId) : "profile.html";
  conversationName.href = profileHref;
  conversationName.setAttribute("aria-label", `${messageTranslate("Open contact profile")}: ${conversationName.textContent}`);
  conversationAvatar.href = profileHref;
  conversationAvatar.setAttribute("aria-label", `${messageTranslate("Open contact profile")}: ${conversationName.textContent}`);
  labelConversationHeaderActions(conversationName.textContent);
  updateConversationPresence(conversation);
  activeContactName = conversation.name || messageTranslate("Contact");
  if (deleteChat) deleteChat.disabled = false;
  conversationAvatar.textContent = (conversation.name || "DanzStak member").charAt(0).toUpperCase();
  conversationAvatar.style.backgroundImage = "";
  if (conversation.picture) {
    const avatarContact = conversation.contactEmail;
    const image = new Image();
    image.addEventListener("load", () => {
      if (contactInput.value !== avatarContact) return;
      conversationAvatar.style.backgroundImage = `url("${conversation.picture}")`;
      conversationAvatar.textContent = "";
    }, { once: true });
    image.src = conversation.picture;
  }
  restoreChatDraft(contactInput.value);
  loadDirectMessages(true);
}

function closeConversation({ focusList = false, preserveDraft = true } = {}) {
  if (typeof window !== "undefined") window.danzstakLeaveOrders?.();
  closeContactDetails({ fromHistory: true, restoreFocus: false });
  clearMessageSelection();
  const closingContact = contactInput.value.trim().toLowerCase();
  if (closingContact && preserveDraft) saveChatDraft(closingContact, messageInput.value);
  conversationVersion += 1;
  loadingMessages = false;
  document.querySelector(".message-reaction-palette")?.remove();
  if (document.body?.dataset) document.body.dataset.syncScreen = activeFilter;
  closeConversationMenu();
  conversationHeader.hidden = true;
  conversationName.href = "profile.html";
  conversationName.setAttribute("aria-label", messageTranslate("Open contact profile"));
  conversationAvatar.href = "profile.html";
  conversationAvatar.setAttribute("aria-label", messageTranslate("Open contact profile"));
  labelConversationHeaderActions();
  if (conversationPresence) conversationPresence.hidden = true;
  contactInput.value = "";
  directContact = "";
  activeContactName = messageTranslate("Contact");
  activeCanContact = false;
  activeConversation = null;
  setConversationActionsEnabled(false);
  nextMessageCursor = "";
  shownMessages.clear();
  messageList.replaceChildren();
  messageList.setAttribute("aria-busy", "false");
  messageInput.value = "";
  clearSelectedMessageMedia();
  messageInput.disabled = true;
  sendButton.disabled = true;
  if (deleteChat) deleteChat.disabled = true;
  document.body.classList.remove("is-conversation-open");
  if (window.parent !== window) window.parent.postMessage({ type: "danzstak-chat-view", open: false }, location.origin);
  if (focusList) conversationUsers?.querySelector(".conversation-user")?.focus();
}

function renderMessageLoadingState() {
  const status = document.createElement("p");
  status.className = "system-message message-loading-state";
  status.setAttribute("role", "status");
  status.textContent = messageFormat("Loading messages with {name}…", { name: activeContactName });
  messageList.replaceChildren(status);
}

function renderMessageLoadError(message) {
  const panel = document.createElement("div");
  const status = document.createElement("p");
  const retry = document.createElement("button");
  panel.className = "message-load-error";
  status.className = "system-message";
  status.setAttribute("role", "alert");
  status.textContent = message || messageTranslate("Messages could not be loaded");
  retry.type = "button";
  retry.className = "message-load-retry";
  retry.textContent = messageTranslate("Try loading messages again");
  retry.addEventListener?.("click", () => loadDirectMessages(true));
  panel.append(status, retry);
  messageList.replaceChildren(panel);
}

function messageAccessibleSummary(message, mine) {
  const actor = mine ? messageTranslate("You") : activeContactName;
  const content = String(message.content || "").trim();
  const lead = content
    ? messageFormat("{name}: {text}.", { name: actor, text: content })
    : message.mediaType === "video"
      ? messageFormat("{name} sent a video.", { name: actor })
      : message.mediaType === "image"
        ? messageFormat("{name} sent a photo.", { name: actor })
        : messageFormat("{name} sent a message.", { name: actor });
  const guidance = messageTranslate(mine && content
    ? "Long press or press Shift F10 for reactions and editing."
    : "Long press or press Shift F10 for reactions.");
  return `${lead} ${guidance}`;
}

async function refreshDirectMessageMedia(message) {
  const contact = contactInput?.value.trim().toLowerCase();
  if (!contact || !message?.messageId) return "";
  const response = await directFetch("/messages?contact=" + encodeURIComponent(contact) + "&message=" + encodeURIComponent(message.messageId), { credentials: "include", cache: "no-store" }).catch(() => null);
  if (!response?.ok) return "";
  const data = await response.json().catch(() => ({}));
  if (!data.message?.mediaUrl) return "";
  message.mediaUrl = data.message.mediaUrl;
  return message.mediaUrl;
}

function installDirectMessageMedia(item, message, mine) {
  const recovery = document.createElement("div");
  recovery.className = "message-attachment-recovery";
  const copy = document.createElement("span");
  copy.textContent = messageTranslate("Media is temporarily unavailable.");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = messageTranslate("Retry media");
  recovery.append(copy, retry);
  const showRecovery = () => {
    item.querySelector(".message-attachment")?.remove();
    if (!recovery.parentNode) item.prepend(recovery);
  };
  const install = async () => {
    retry.disabled = true;
    const mediaUrl = message.mediaUrl || await refreshDirectMessageMedia(message);
    retry.disabled = false;
    if (!mediaUrl) { showRecovery(); return; }
    recovery.remove();
    const media = document.createElement(message.mediaType === "video" ? "video" : "img");
    media.className = "message-attachment";
    media.addEventListener("error", () => { message.mediaUrl = ""; showRecovery(); }, { once: true });
    if (message.mediaType === "image") { media.alt = mine ? messageTranslate("Photo you sent") : messageFormat("Photo from {name}", { name: activeContactName }); media.loading = "lazy"; }
    else { media.controls = true; media.playsInline = true; media.preload = "metadata"; media.setAttribute("aria-label", mine ? messageTranslate("Video you sent") : messageFormat("Video from {name}", { name: activeContactName })); }
    media.src = mediaUrl;
    item.prepend(media);
  };
  retry.addEventListener("click", () => { message.mediaUrl = ""; void install(); });
  void install();
}

// Owner 2026-12-09 ("When a user has a missed call it should say missed call from ?"): a call that rang out sits in the
// thread as one centred line at the time it rang: "Missed voice call from Mary" with Call back for the person called,
// "Voice call · No answer" for the caller. It has no bubble, reactions or edit; Delete chat removes it with the rest.
function callLogItem(message) {
  const mine = message.senderEmail === currentEmail, video = message.callMode === "video";
  const item = document.createElement("div");
  item.className = "message call-log" + (mine ? " is-outgoing" : " is-missed");
  item.dataset.messageId = message.messageId;
  if (message.createdAt) item.dataset.createdAt = message.createdAt;
  const icon = createCallActionIcon(video ? "video" : "phone");
  const words = document.createElement("span");
  words.className = "call-log-text";
  words.textContent = mine
    ? messageTranslate(video ? "Video call · No answer" : "Voice call · No answer")
    : messageFormat(video ? "Missed video call from {name}" : "Missed voice call from {name}", { name: activeContactName });
  const time = document.createElement("time");
  time.className = "call-log-time";
  time.dateTime = message.createdAt || "";
  time.textContent = message.createdAt ? new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
  item.setAttribute("role", "note");
  item.setAttribute("aria-label", `${words.textContent}, ${time.textContent}`);
  item.append(icon, words, time);
  if (!mine) {
    const back = document.createElement("button");
    back.type = "button";
    back.className = "call-log-back";
    back.textContent = messageTranslate("Call back");
    back.addEventListener("click", () => document.getElementById(video ? "headerVideo" : "headerPhone")?.click());
    item.appendChild(back);
  }
  return item;
}

function directMessageItem(message) {
  if (message.callLog === "missed") return callLogItem(message);
  const mine = message.senderEmail === currentEmail;
  const item = document.createElement("div");
  item.className = "message" + (mine ? " mine" : "");
  item.tabIndex = 0;
  item.dataset.messageId = message.messageId;
  if (message.createdAt) item.dataset.createdAt = message.createdAt; // date chips (task 16-A)
  if (message.content) {
    const text = document.createElement("span");
    text.className = "message-text";
    window.danzstakRenderUserText?.(text, message.content) || (text.textContent = message.content);
    item.appendChild(text);
  }
  if (["image", "video"].includes(message.mediaType)) installDirectMessageMedia(item, message, mine);
  const sharedUrl = firstSafeMessageUrl(message.content);
  if (sharedUrl) item.appendChild(messageLinkPreview(sharedUrl));
  item.setAttribute("aria-label", messageAccessibleSummary(message, mine));
  item.dataset.baseAriaLabel = item.getAttribute("aria-label");
  const meta = document.createElement("span");
  meta.className = "message-meta";
  // Like familiar messengers: time (and "edited") inside the bubble; the sender is clear from the side and stays in
  // the message's accessible label.
  meta.textContent = (message.editedAt ? messageTranslate("edited") + " · " : "") + new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (mine) {
    const receipt = document.createElement("span");
    receipt.className = "message-receipt";
    meta.append(" ", receipt);
    updateDirectMessageReceipt(item, message, receipt);
  }
  item.appendChild(meta);
  globalThis.danzstakSyncReply?.decorate?.(item, message, { me: currentEmail, contactName: activeContactName }); // 16-E
  updateMessageReactionBadge(item, message);
  // Long-press anywhere on the bubble opens its actions (Copy included), like the phone's messenger (task 16-A).
  // Owner 2026-12-09 ("sync is kinda tweaky with the controls … very sensitive"): the menu opened while the finger was
  // scrolling the thread. It now needs a still finger (moving more than 10px cancels it) held for 600ms.
  let pressX = 0, pressY = 0;
  item.addEventListener("pointerdown", event => { if (event.target.closest?.("a,button,video,input,textarea")) return; pressX = event.clientX; pressY = event.clientY; clearTimeout(reactionTimer); reactionTimer = setTimeout(() => { reactionTimer = null; window.danzstakSyncBuzz?.(15); openMessageReactions(item, message, pressX, pressY); }, SYNC_LONG_PRESS_MS); });
  item.addEventListener("pointermove", event => { if (reactionTimer && Math.hypot(event.clientX - pressX, event.clientY - pressY) > SYNC_PRESS_SLOP) { clearTimeout(reactionTimer); reactionTimer = null; } });
  for (const type of ["pointerup","pointercancel","pointerleave"]) item.addEventListener(type, () => { clearTimeout(reactionTimer); reactionTimer = null; });
  // A phone's own long-press also sends contextmenu: the timer above decides for touch, so a moving finger never opens it.
  item.addEventListener("contextmenu", event => { if (event.target.closest?.("a,video")) return; event.preventDefault(); if (event.pointerType === "touch" || lastPointerType === "touch") return; clearTimeout(reactionTimer); openMessageReactions(item, message, event.clientX, event.clientY); });
  item.addEventListener("click", event => {
    if (!selectedMessages.size || event.target.closest?.("a,button,input,textarea,video")) return;
    event.preventDefault();
    toggleMessageSelection(item, message);
  });
  item.addEventListener("keydown", event => {
    if (selectedMessages.size && (event.key === " " || event.key === "Enter")) { event.preventDefault(); toggleMessageSelection(item, message); return; }
    if (mine && message.content && event.key.toLowerCase() === "e" && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); openMessageEditor(item, message); return; }
    if (!isReactionKeyboardShortcut(event)) return;
    event.preventDefault(); const rect = item.getBoundingClientRect(); openMessageReactions(item, message, rect.left + rect.width / 2, rect.top, true);
  });
  if (selectedMessages.has(message.messageId)) {
    item.classList.add("is-selected");
    item.setAttribute("aria-label", `${messageTranslate("Selected")}. ${item.dataset.baseAriaLabel}`);
  }
  return item;
}

// 16-D: ✓ sent, ✓✓ delivered (grey), ✓✓ read (blue) — server-side states, like familiar messengers.
function updateDirectMessageReceipt(item, message, given) {
  const receipt = given || item?.querySelector?.(".message-receipt");
  if (!receipt || message.senderEmail !== currentEmail) return;
  const read = message.read === true, delivered = read || message.delivered === true;
  receipt.classList.toggle("is-read", read);
  receipt.classList.toggle("is-delivered", delivered && !read);
  receipt.textContent = delivered ? "✓✓" : "✓";
  receipt.setAttribute("aria-label", messageTranslate(read ? "Read" : delivered ? "Delivered" : "Sent"));
}

function firstSafeMessageUrl(content) {
  const match = String(content || "").match(/\bhttps:\/\/[^\s<>"']+/i);
  if (!match) return null;
  const candidate = match[0].replace(/[),.!?;:]+$/, "");
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url;
  } catch { return null; }
}

function messageLinkPreview(url) {
  const card = document.createElement("a");
  const icon = document.createElement("span");
  const copy = document.createElement("span");
  const domain = document.createElement("strong");
  const detail = document.createElement("small");
  card.className = "message-link-preview";
  card.href = url.href;
  card.target = "_blank";
  card.rel = "noopener noreferrer nofollow ugc";
  card.referrerPolicy = "no-referrer";
  card.setAttribute("aria-label", messageFormat("Open shared link on {site}", { site: url.hostname }));
  icon.className = "message-link-icon";
  icon.textContent = "🔗";
  domain.textContent = url.hostname.replace(/^www\./, "");
  detail.textContent = (url.pathname === "/" ? messageTranslate("Open shared link") : url.pathname.replace(/%20/gi, " ").replace(/\/+$/, "").split("/").filter(Boolean).slice(-2).join(" / ")) || messageTranslate("Open shared link");
  copy.append(domain, detail);
  card.append(icon, copy);
  return card;
}

function pendingMessageItem(content, mediaFile) {
  const item = document.createElement("div");
  const text = content || messageTranslate(mediaFile?.type.startsWith("video/") ? "Video" : "Photo");
  const meta = document.createElement("span");
  item.className = "message mine message-pending";
  item.textContent = text;
  item.setAttribute("aria-label", messageFormat("You: {text}. Sending.", { text }));
  meta.className = "message-meta";
  meta.textContent = messageTranslate("Sending…");
  item.appendChild(meta);
  return item;
}

copySelectedMessagesButton?.addEventListener("click", copySelectedDirectMessages);
cancelMessageSelectionButton?.addEventListener("click", () => clearMessageSelection({ focusMessage: true }));
document.addEventListener?.("keydown", event => {
  if (event.key !== "Escape" || !selectedMessages.size || document.querySelector(".message-reaction-palette")) return;
  event.preventDefault();
  clearMessageSelection({ focusMessage: true });
});

function renderEarlierMessagesButton() {
  messageList.querySelector(".load-earlier-messages")?.remove();
  if (!nextMessageCursor) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "load-earlier-messages";
  button.textContent = messageTranslate("Load earlier messages");
  button.addEventListener("click", loadEarlierMessages);
  messageList.prepend(button);
}

async function loadEarlierMessages() {
  const version = conversationVersion;
  const contact = directContact;
  const cursor = nextMessageCursor;
  if (!contact || !cursor || loadingMessages) return;
  loadingMessages = true;
  const button = messageList.querySelector(".load-earlier-messages");
  if (button) { button.disabled = true; button.textContent = messageTranslate("Loading…"); }
  const previousHeight = messageList.scrollHeight;
  try {
    const response = await directFetch("/messages?contact=" + encodeURIComponent(contact) + "&before=" + encodeURIComponent(cursor), { credentials: "include", cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (version !== conversationVersion) return;
    if (!response.ok) throw new Error(data.error || messageTranslate("Earlier messages could not be loaded"));
    const fragment = document.createDocumentFragment();
    for (const message of data.messages || []) {
      if (shownMessages.has(message.messageId)) continue;
      shownMessages.add(message.messageId);
      fragment.appendChild(directMessageItem(message));
    }
    button?.remove();
    messageList.prepend(fragment);
    nextMessageCursor = data.nextCursor || "";
    renderEarlierMessagesButton();
    messageList.scrollTop += messageList.scrollHeight - previousHeight;
  } catch (error) {
    if (version !== conversationVersion) return;
    callStatus.textContent = error.message;
    if (button) { button.disabled = false; button.textContent = messageTranslate("Try loading earlier messages again"); }
  } finally { if (version === conversationVersion) loadingMessages = false; }
}

async function loadDirectMessages(reset = false) {
  const version = conversationVersion;
  const feedbackVersion = conversationFeedbackVersion;
  const showAvailability = reset && availabilityNoticePending;
  if (showAvailability) availabilityNoticePending = false;
  if (!document.body.classList.contains("is-conversation-open")) return;
  if (document.hidden && !reset) return;
  const contact = contactInput?.value.trim().toLowerCase();
  if (!contact || loadingMessages) return;
  if (contact !== directContact) { directContact = contact; reset = true; }
  loadingMessages = true;
  messageList.setAttribute("aria-busy", "true");
  if (reset) renderMessageLoadingState();
  try {
    const response = await directFetch("/messages?read=1&contact=" + encodeURIComponent(contact), { credentials: "include", cache: "no-store" });
    const data = await response.json();
    if (version !== conversationVersion) return;
    if (!response.ok) throw new Error(data.error || messageTranslate("Messages could not be loaded"));
    const distanceFromBottom = messageList.scrollHeight - messageList.scrollTop - messageList.clientHeight;
    const followNewest = reset || distanceFromBottom < 80;
    if (reset) { shownMessages.clear(); nextMessageCursor = data.nextCursor || ""; messageList.replaceChildren(); }
    let appended = 0, incomingArrived = false;
    for (const message of data.messages || []) {
      if (shownMessages.has(message.messageId)) {
        const existing = [...messageList.querySelectorAll(".message")].find(item => item.dataset.messageId === message.messageId);
        if (existing) {
          updateMessageReactionBadge(existing, message);
          updateDirectMessageReceipt(existing, message);
        }
        continue;
      }
      shownMessages.add(message.messageId);
      messageList.appendChild(directMessageItem(message));
      appended += 1;
      if (!reset && message.senderEmail !== currentEmail) incomingArrived = true;
    }
    if (incomingArrived) window.danzstakSyncTones?.messageArrived?.(contact); // 16-B2: the member's message tone, app open only
    if (reset) renderEarlierMessagesButton();
    const receivedMessages = data.messages || [];
    const newest = receivedMessages.length ? receivedMessages[receivedMessages.length - 1].createdAt : "";
    markChatRead(contact, newest || new Date().toISOString());
    if (window.parent !== window) window.parent.postMessage({ type: "danzstak-chat-read", contact }, location.origin);
    if (followNewest && appended) messageList.scrollTop = messageList.scrollHeight;
    activeCanContact = data.canContact !== false;
    if (contactTyping !== (data.typing === true)) { contactTyping = data.typing === true; updateConversationPresence(activeConversation); }
    setConversationActionsEnabled(activeCanContact);
    messageInput.disabled = !activeCanContact;
    sendButton.disabled = !activeCanContact;
    // Only the first load for this conversation may show availability, and
    // never after a newer user action has produced more useful feedback.
    if (showAvailability && feedbackVersion === conversationFeedbackVersion && !window.danzstakCallRegistrationRequired?.() && !document.body?.dataset?.callMode) {
      callStatus.textContent = activeCanContact
        ? messageFormat("You can message {name} directly.", { name: activeContactName })
        : messageTranslate("Saved chat. Become friends or join the same Tribe to send new messages or call.");
    }
  } catch (error) {
    if (version === conversationVersion) {
      const message = error.message || messageTranslate("Messages could not be loaded");
      if (!document.body?.dataset?.callMode) callStatus.textContent = message;
      if (reset) renderMessageLoadError(message);
    }
  } finally {
    if (version === conversationVersion) {
      loadingMessages = false;
      messageList.setAttribute("aria-busy", "false");
    }
  }
}

let loadingConversations = false;
const unreadSeen = new Map(); // 16-B2: unread counts from the last list refresh (message tone on increase)
let unreadPrimed = false;
async function readMessagingArrayResponse(response, key) {
  if (!response?.ok) return { available: false, items: [] };
  try {
    const data = await response.json();
    return { available: true, items: Array.isArray(data?.[key]) ? data[key] : [] };
  } catch {
    return { available: false, items: [] };
  }
}
function renderConversationLoadError() {
  if (!conversationUsers) return;
  lastConversationListSignature = "";
  lastChatContactSignature = "";
  if (typeof chatContacts !== "undefined" && chatContacts) {
    chatContacts.replaceChildren();
    chatContacts.hidden = true;
  }
  conversationUsers.replaceChildren();
  const panel = document.createElement("div");
  panel.className = "message-load-error contact-load-error";
  const status = document.createElement("p");
  status.className = "chat-note";
  status.setAttribute?.("role", "alert");
  status.textContent = messageTranslate("Contacts are temporarily unavailable");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "message-load-retry";
  retry.textContent = messageTranslate("Try loading messages again");
  retry.addEventListener("click", () => {
    retry.disabled = true;
    retry.textContent = messageTranslate("Loading…");
    loadConversations();
  });
  panel.append(status, retry);
  conversationUsers.appendChild(panel);
}
function openConversationFromInbox(conversation) {
  conversation.unread = 0;
  markChatRead(conversation.contactEmail, conversation.updatedAt || new Date().toISOString());
  openConversation(conversation);
}
function renderChatContactStrip(conversations) {
  if (typeof chatContacts === "undefined" || !chatContacts) return;
  const eligible = conversations
    .filter(conversation => conversation?.contactEmail && conversation.canContact !== false)
    .sort((left, right) => {
      const recent = String(right.updatedAt || "").localeCompare(String(left.updatedAt || ""));
      return recent || String(left.name || "").localeCompare(String(right.name || ""));
    });
  const signature = JSON.stringify(eligible.map(conversationVisualState));
  if (signature === lastChatContactSignature) return;
  lastChatContactSignature = signature;
  chatContacts.replaceChildren();
  chatContacts.hidden = eligible.length === 0;
  for (const conversation of eligible) {
    const name = conversation.name || "DanzStak member";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chat-contact";
    button.dataset.contactEmail = conversation.contactEmail;
    button.setAttribute("aria-label", `${messageTranslate("Chats")}: ${name}`);
    button.title = name;
    const avatarWrap = document.createElement("span");
    avatarWrap.className = "chat-contact-avatar-wrap";
    const avatar = conversation.picture ? document.createElement("img") : document.createElement("span");
    avatar.className = "chat-contact-avatar";
    if (conversation.picture) {
      avatar.src = conversation.picture;
      avatar.alt = "";
      window.danzstakIdentityMedia?.install(avatar, conversation);
    } else avatar.textContent = name.charAt(0).toUpperCase();
    avatarWrap.appendChild(avatar);
    if (conversation.online === true) {
      const onlineDot = document.createElement("span");
      onlineDot.className = "chat-contact-online";
      onlineDot.setAttribute("role", "img");
      onlineDot.setAttribute("aria-label", messageTranslate("Online"));
      onlineDot.title = messageTranslate("Online");
      avatarWrap.appendChild(onlineDot);
    }
    const label = document.createElement("span");
    label.className = "chat-contact-name";
    label.textContent = name;
    button.append(avatarWrap, label);
    button.addEventListener("click", () => openConversationFromInbox(
      cachedConversations.find(item => item.contactEmail === conversation.contactEmail) || conversation
    ));
    chatContacts.appendChild(button);
  }
}
function appendConversationAvailabilityWarning() {
  if (!conversationUsers) return;
  const panel = document.createElement("div");
  panel.className = "message-load-error contact-load-error message-partial-warning";
  const status = document.createElement("p");
  status.className = "chat-note";
  status.setAttribute("role", "status");
  status.textContent = messageTranslate("Some chats or online statuses are temporarily unavailable.");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "message-load-retry";
  retry.textContent = messageTranslate("Retry contacts");
  retry.addEventListener("click", () => loadConversations());
  panel.append(status, retry);
  conversationUsers.appendChild(panel);
}
// ---- Chat list like the phone's messenger (task 16-A, owner 2026-11-17) ----
// Time: "14:32" today, "Yesterday", weekday this week, then a short date.
// The server writes a missed call's chat-list line in English; only these exact lines are translated here.
const CALL_PREVIEWS = new Set(["Missed voice call", "Missed video call", "Voice call", "Video call"]);
function chatListTime(value) {
  const date = new Date(value);
  if (!value || !Number.isFinite(date.valueOf())) return "";
  const now = new Date(), day = 86400000, startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).valueOf();
  if (date.valueOf() >= startOfToday) return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (date.valueOf() >= startOfToday - day) return messageTranslate("Yesterday");
  if (date.valueOf() >= startOfToday - 6 * day) return date.toLocaleDateString([], { weekday: "short" });
  return date.toLocaleDateString([], { day: "numeric", month: "short", ...(date.getFullYear() === now.getFullYear() ? {} : { year: "2-digit" }) });
}
const chatIcons = {
  pinned: '<path fill="currentColor" d="M16 3v2h-1v6l2 3v2h-4v5l-1 1-1-1v-5H7v-2l2-3V5H8V3h8Z"/>',
  muted: '<path fill="currentColor" d="M16.5 12A4.5 4.5 0 0 0 14 8v2.2l2.4 2.4c.1-.2.1-.4.1-.6ZM19 12c0 .9-.2 1.8-.5 2.6l1.5 1.5A8.9 8.9 0 0 0 21 12c0-4.3-3-7.9-7-8.8v2.1c2.9.9 5 3.5 5 6.7ZM4.3 3 3 4.3 7.7 9H3v6h4l5 5v-6.7l4.3 4.3c-.7.5-1.4.9-2.3 1.2v2.1c1.4-.3 2.6-1 3.7-1.8l2 2 1.3-1.3-9-9L4.3 3ZM12 4 9.9 6.1 12 8.2V4Z"/>',
  archived: '<path fill="currentColor" d="M20.5 5.2 19.1 3.5A1.5 1.5 0 0 0 18 3H6c-.5 0-.9.2-1.2.5L3.5 5.2C3.2 5.6 3 6 3 6.5V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.5c0-.5-.2-.9-.5-1.3ZM12 17.5 6.5 12H10v-2h4v2h3.5L12 17.5ZM5.1 5l.8-1h12l.9 1H5.1Z"/>'
};
function chatSvg(kind) { return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' + chatIcons[kind] + "</svg>"; }
function chatMark(kind, label) { const mark = document.createElement("span"); mark.className = "conversation-mark is-" + kind; mark.setAttribute("role", "img"); mark.setAttribute("aria-label", label); mark.innerHTML = chatSvg(kind); return mark; }
function archivedChatsRow(count) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "conversation-archived-row";
  button.innerHTML = showArchivedChats ? '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20v-2Z"/></svg>' : chatSvg("archived");
  const label = document.createElement("span");
  label.textContent = showArchivedChats ? messageTranslate("Back to chats") : messageTranslate("Archived");
  button.appendChild(label);
  if (!showArchivedChats) { const total = document.createElement("span"); total.className = "conversation-archived-count"; total.textContent = String(count); button.appendChild(total); }
  button.addEventListener("click", () => { showArchivedChats = !showArchivedChats; lastConversationListSignature = ""; loadConversations(); });
  return button;
}
async function setChatPreference(conversation, changes) {
  try {
    const response = await directFetch("/conversations/prefs", { method: "POST", credentials: "include", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contactEmail: conversation.contactEmail, ...changes }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "That chat could not be changed.");
    const cached = cachedConversations.find(item => item.contactEmail === conversation.contactEmail);
    if (cached) Object.assign(cached, "pinned" in changes ? { pinned: changes.pinned, pinnedAt: changes.pinned ? new Date().toISOString() : "" } : {}, "muted" in changes ? { muted: changes.muted } : {}, "archived" in changes ? { archived: changes.archived, ...(changes.archived ? { pinned: false, pinnedAt: "" } : {}) } : {});
    window.danzstakSyncBuzz?.(8);
  } catch (error) { callStatus.textContent = messageTranslate(error.message); }
  lastConversationListSignature = "";
  loadConversations();
}
function closeChatRowActions(row) { row.dataset.swiped = "false"; row.style.removeProperty("--swipe"); }
function attachChatRowActions(row, button, conversation) {
  const actions = document.createElement("div");
  actions.className = "conversation-swipe-actions";
  for (const [kind, label, changes] of [
    ["pinned", messageTranslate(conversation.pinned ? "Unpin" : "Pin"), { pinned: !conversation.pinned }],
    ["muted", messageTranslate(conversation.muted ? "Unmute chat" : "Mute chat"), { muted: !conversation.muted }],
    ["archived", messageTranslate(conversation.archived ? "Unarchive" : "Archive"), { archived: !conversation.archived }]
  ]) {
    const action = document.createElement("button");
    action.type = "button";
    action.className = "conversation-swipe-action is-" + kind;
    action.innerHTML = chatSvg(kind);
    const text = document.createElement("span"); text.textContent = label; action.appendChild(text);
    action.setAttribute("aria-label", label + " · " + (conversation.name || ""));
    action.tabIndex = -1;
    action.addEventListener("click", event => { event.stopPropagation(); closeChatRowActions(row); setChatPreference(conversation, changes); });
    actions.appendChild(action);
  }
  row.classList.add("has-swipe-actions");
  row.prepend(actions);
  const open = () => { row.dataset.swiped = "true"; row.style.setProperty("--swipe", "-" + actions.offsetWidth + "px"); actions.querySelectorAll("button").forEach(item => { item.tabIndex = 0; }); };
  // Swipe left to reveal Pin / Mute / Archive; tap the row or swipe right to close.
  let startX = 0, startY = 0, dragging = false, pointer = null;
  button.addEventListener("pointerdown", event => { if (event.pointerType === "mouse") return; startX = event.clientX; startY = event.clientY; dragging = false; pointer = event.pointerId; });
  button.addEventListener("pointermove", event => {
    if (pointer !== event.pointerId) return;
    const dx = event.clientX - startX, dy = event.clientY - startY;
    // A clearly sideways drag (20px, twice as far across as down) before the row moves, so scrolling the list never nudges it.
    if (!dragging && Math.abs(dy) > SYNC_SWIPE_START && Math.abs(dy) > Math.abs(dx)) { pointer = null; return; }
    if (!dragging && Math.abs(dx) > SYNC_SWIPE_START && Math.abs(dx) > Math.abs(dy) * 2) { dragging = true; startX += Math.sign(dx) * SYNC_SWIPE_START; row.classList.add("is-dragging"); }
    if (dragging) { const base = row.dataset.swiped === "true" ? -actions.offsetWidth : 0, move = event.clientX - startX; row.style.setProperty("--swipe", Math.max(-actions.offsetWidth, Math.min(0, base + move)) + "px"); }
  });
  const end = event => {
    if (pointer !== event.pointerId) return;
    pointer = null; row.classList.remove("is-dragging");
    if (!dragging) return;
    const dx = event.clientX - startX;
    if (dx < -Math.max(SYNC_ROW_SWIPE_OPEN, actions.offsetWidth * 0.4)) open(); else closeChatRowActions(row);
    row.dataset.justSwiped = "1"; setTimeout(() => { delete row.dataset.justSwiped; }, 0);
  };
  button.addEventListener("pointerup", end);
  button.addEventListener("pointercancel", end);
  button.addEventListener("click", event => { if (row.dataset.justSwiped) { event.stopImmediatePropagation(); event.preventDefault(); } }, true);
  // Without a swipe (mouse, keyboard): right-click / long-press opens the same actions.
  button.addEventListener("contextmenu", event => { event.preventDefault(); row.dataset.swiped === "true" ? closeChatRowActions(row) : open(); });
}

async function loadConversations() {
  if (document.hidden || loadingConversations) return;
  loadingConversations = true;
  conversationUsers?.setAttribute?.("aria-busy", "true");
  try {
    await directFetch("/calls/presence", {
      method: "POST",
      credentials: "include"
    }).catch(() => null);
    const results = await Promise.allSettled([
      directFetch("/conversations", { credentials: "include", cache: "no-store" }),
      directFetch("/friends", { credentials: "include", cache: "no-store" }),
      directFetch("/calls/directory", { credentials: "include", cache: "no-store" })
    ]);
    const usableResponse = result => result.status === "fulfilled" && result.value.ok ? result.value : null;
    const conversationResponse = usableResponse(results[0]);
    const friendsResponse = usableResponse(results[1]);
    const directoryResponse = usableResponse(results[2]);
    const [conversationSource, friendsSource, directorySource] = await Promise.all([
      readMessagingArrayResponse(conversationResponse, "conversations"),
      readMessagingArrayResponse(friendsResponse, "friends"),
      readMessagingArrayResponse(directoryResponse, "users")
    ]);
    if (!conversationSource.available && !friendsSource.available && !directorySource.available) throw new Error(messageTranslate("Contacts are temporarily unavailable"));
    const sourcesComplete = conversationSource.available && friendsSource.available && directorySource.available;
    if (typeof window !== "undefined" && window.parent !== window && directorySource.available) {
      const users = directorySource.items.map(member => ({
        memberId: String(member.memberId || ""),
        online: member.online === true
      })).filter(member => /^[a-f0-9-]{36}$/.test(member.memberId));
      window.parent.postMessage({ type: "danzstak-presence-update", users }, location.origin);
    }
    const contacts = new Map();
    if (!sourcesComplete) {
      for (const conversation of cachedConversations) {
        const email = String(conversation.contactEmail || "").toLowerCase();
        if (email) contacts.set(email, { ...conversation, contactEmail: email });
      }
    }
    for (const conversation of conversationSource.items) {
      if (conversation.contactEmail) contacts.set(conversation.contactEmail.toLowerCase(), { ...conversation, hasConversation: true });
    }
    // 16-B2: a chat that is not open gained unread messages since the last refresh → one message tone.
    if (conversationSource.available) try {
      const openContact = document.body?.classList?.contains("is-conversation-open") ? String(document.getElementById?.("contactEmail")?.value || "").toLowerCase() : "";
      let toneFor = "";
      for (const conversation of conversationSource.items) {
        const email = String(conversation.contactEmail || "").toLowerCase(), unread = Math.max(0, Number(conversation.unread || 0));
        if (email && unreadSeen.has(email) && unread > unreadSeen.get(email) && email !== openContact) toneFor = toneFor || email;
        if (email) unreadSeen.set(email, unread);
      }
      if (toneFor && unreadPrimed) globalThis.danzstakSyncTones?.messageArrived?.(toneFor);
      unreadPrimed = true;
    } catch { /* a tone is never worth breaking the chat list */ }
    for (const friend of friendsSource.items) {
      const email = String(friend.email || "").toLowerCase();
      if (!email) continue;
      const existing = contacts.get(email) || {};
      contacts.set(email, {
        ...existing,
        contactEmail: email,
        memberId: friend.memberId || existing.memberId || "",
        name: friend.name || existing.name || "DanzStak member",
        picture: friend.picture || existing.picture || "",
        preview: existing.preview || messageTranslate("Start a conversation"),
        updatedAt: existing.updatedAt || "",
        isFriend: true,
        hasConversation: existing.hasConversation === true
      });
    }
    for (const member of directorySource.items) {
      const email = String(member.email || "").toLowerCase();
      const existing = contacts.get(email);
      if (!email || (!existing && !member.sharedGroup)) continue;
      contacts.set(email, {
        ...(existing || {}),
        contactEmail: email,
        name: existing?.name || member.name || "DanzStak member",
        memberId: existing?.memberId || member.memberId || "",
        picture: member.picture || existing?.picture || "",
        preview: existing?.preview || messageTranslate("Shared Tribe member"),
        updatedAt: existing?.updatedAt || "",
        sharedGroup: existing?.sharedGroup === true || member.sharedGroup === true,
        online: member.online === true,
        lastSeenAt: member.lastSeenAt || existing?.lastSeenAt || "",
        hasConversation: existing?.hasConversation === true
      });
    }
    cachedConversations = [...contacts.values()];
    if (activeFilter === "bookings" || activeFilter === "press") {
      lastConversationListSignature = "";
      return;
    }
    const focusedControl = document.activeElement?.closest?.(".conversation-user,.chat-contact");
    const focusedContact = focusedControl?.dataset.contactEmail || "";
    const focusedSelector = focusedControl?.classList.contains("chat-contact") ? ".chat-contact" : ".conversation-user";
    const activeContact = String(contactInput?.value || "").trim().toLowerCase();
    if (activeContact && !conversationHeader.hidden) {
      const activeConversation = cachedConversations.find(item => item.contactEmail === activeContact);
      if (activeConversation) updateConversationPresence(activeConversation);
    }
    renderChatContactStrip(cachedConversations);
    const query = chatSearch?.value.trim().toLowerCase() || "";
    const visible = cachedConversations.filter(item => {
      const matchesSearch = !query || (item.name + " " + item.contactEmail + " " + item.preview).toLowerCase().includes(query);
      const matchesFilter = activeFilter === "chats"
        ? item.hasConversation === true && (query ? true : item.archived === true ? showArchivedChats : !showArchivedChats)
        : activeFilter === "calls"
          ? item.canContact !== false
          : activeFilter === "contacts";
      return matchesSearch && matchesFilter;
    });
    if (activeFilter === "chats") visible.sort((a, b) => Number(b.pinned === true) - Number(a.pinned === true) || String(b.pinnedAt || "").localeCompare(String(a.pinnedAt || "")) || String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    const archivedCount = cachedConversations.filter(item => item.hasConversation === true && item.archived === true).length;
    const ordersRow = typeof window !== "undefined" && activeFilter === "chats" && !query && !showArchivedChats ? window.danzstakOrdersRow?.() || null : null; // orders-sync.js
    const listSignature = JSON.stringify({
      orders: ordersRow?.dataset.signature || "",
      activeFilter,
      showArchivedChats,
      archivedCount,
      query,
      activeContact,
      sourcesComplete,
      conversations: visible.map(conversationVisualState)
    });
    if (listSignature === lastConversationListSignature) return;
    lastConversationListSignature = listSignature;
    conversationUsers.replaceChildren();
    if (activeFilter === "chats" && !query && (archivedCount || showArchivedChats)) conversationUsers.appendChild(archivedChatsRow(archivedCount));
    if (ordersRow) conversationUsers.appendChild(ordersRow);
    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "chat-note";
      const emptyBySection = activeFilter === "chats"
        ? "No chats yet."
        : activeFilter === "calls"
          ? "No contacts are currently available to call."
          : "No permitted contacts are available yet.";
      empty.textContent = messageTranslate(query ? "No contacts match your search." : emptyBySection);
      conversationUsers.appendChild(empty);
      // Fix-it 18 (SYNC list): an empty chat list is one short line and a "Start a chat" action, no framed box.
      if (activeFilter === "chats" && !query) {
        empty.className = "chat-note sync-empty-line";
        const start = document.createElement("button");
        start.type = "button"; start.className = "sync-empty-start";
        start.textContent = messageTranslate("Start a chat");
        start.addEventListener("click", () => document.querySelector(".sync-new-chat")?.click());
        conversationUsers.appendChild(start);
      }
      if (!sourcesComplete) appendConversationAvailabilityWarning();
      return;
    }
    for (const conversation of visible) {
      const row = document.createElement("div"); row.className = "conversation-row"; row.dataset.syncSection = activeFilter;
      const button = document.createElement("button"); button.type = "button"; button.className = "conversation-user";
      button.dataset.contactEmail = conversation.contactEmail;
      const isActiveContact = activeContact && conversation.contactEmail === activeContact && !conversationHeader.hidden;
      button.classList.toggle("is-active", Boolean(isActiveContact));
      if (isActiveContact) button.setAttribute("aria-current", "true");
      const avatarWrap = document.createElement("span"); avatarWrap.className = "conversation-avatar-wrap";
      const avatar = conversation.picture ? document.createElement("img") : document.createElement("span"); avatar.className = "conversation-list-avatar";
      if (conversation.picture) {
        avatar.src = conversation.picture;
        avatar.alt = "";
        window.danzstakIdentityMedia?.install(avatar, conversation);
      } else avatar.textContent = (conversation.name || "DanzStak member").charAt(0).toUpperCase();
      avatarWrap.appendChild(avatar);
      if (conversation.online === true) {
        const onlineDot = document.createElement("span"); onlineDot.className = "conversation-online-dot"; onlineDot.setAttribute("role", "img"); onlineDot.setAttribute("aria-label", messageTranslate("Online")); onlineDot.title = messageTranslate("Online"); avatarWrap.appendChild(onlineDot);
      }
      const copy = document.createElement("span"); copy.className = "conversation-copy";
      const name = document.createElement("strong"); name.textContent = conversation.name || "DanzStak member";
      const preview = document.createElement("small"); preview.textContent = conversation.typing === true ? messageTranslate("typing…") : (CALL_PREVIEWS.has(conversation.preview) ? messageTranslate(conversation.preview) : conversation.preview) || messageTranslate("Open chat");
      preview.classList.toggle("is-typing", conversation.typing === true);
      const unread = Number(conversation.unread || 0) > 0;
      button.classList.toggle("is-unread", Boolean(unread));
      const meta = document.createElement("span"); meta.className = "conversation-list-meta";
      const time = document.createElement("time"); time.textContent = chatListTime(conversation.updatedAt); if (conversation.updatedAt) time.dateTime = conversation.updatedAt;
      meta.appendChild(time);
      const marks = document.createElement("span"); marks.className = "conversation-marks";
      if (conversation.muted) marks.appendChild(chatMark("muted", messageTranslate("Muted")));
      if (conversation.pinned) marks.appendChild(chatMark("pinned", messageTranslate("Pinned")));
      if (marks.childElementCount) meta.appendChild(marks);
      if (unread) {
        const badge = document.createElement("span");
        badge.className = "conversation-unread";
        badge.textContent = Number(conversation.unread) > 99 ? "99+" : String(Number(conversation.unread));
        badge.setAttribute("aria-label", messageFormat(Number(conversation.unread) === 1 ? "{count} unread message" : "{count} unread messages", { count: conversation.unread }));
        meta.appendChild(badge);
      }
      copy.append(name, preview); button.append(avatarWrap, copy, meta);
      // T2a (owner 2026-11-18): tapping the photo opens that member's profile; the rest of the row opens the chat.
      // (The row is a button, so the photo cannot be its own link; the thread header's photo is a real link.)
      const rowProfileHref = /^[a-f0-9-]{36}$/i.test(String(conversation.memberId || "")) ? "profile.html?member=" + encodeURIComponent(conversation.memberId) : "";
      if (rowProfileHref) { avatarWrap.dataset.profileHref = rowProfileHref; avatarWrap.title = messageFormat("Open {name} profile", { name: conversation.name || "DanzStak member" }); }
      button.addEventListener("click", event => { if (row.dataset.swiped === "true") { closeChatRowActions(row); return; } if (rowProfileHref && event.target?.closest?.(".conversation-avatar-wrap")) { location.href = rowProfileHref; return; } openConversationFromInbox(
        cachedConversations.find(item => item.contactEmail === conversation.contactEmail) || conversation
      ); });
      if (activeFilter === "chats" && conversation.hasConversation === true) attachChatRowActions(row, button, conversation);
      const calls = document.createElement("div"); calls.className = "conversation-call-actions";
      for (const [kind, targetId] of [["phone", "startPhone"], ["video", "startVideo"]]) {
        const call = document.createElement("button"), publicName = conversation.name || "DanzStak member"; call.type = "button"; call.className = "conversation-call"; call.dataset.callKind = kind; call.appendChild(createCallActionIcon(kind)); call.title = `${messageTranslate(targetId === "startPhone" ? "Phone call" : "Video call")}: ${publicName}`; call.setAttribute("aria-label", call.title);
        call.disabled = conversation.canContact === false;
        call.addEventListener("click", () => {
          openConversation(cachedConversations.find(item => item.contactEmail === conversation.contactEmail) || conversation);
          document.getElementById(targetId)?.click();
        });
        calls.appendChild(call);
      }
      row.append(button, calls); conversationUsers.appendChild(row);
    }
    if (!sourcesComplete) appendConversationAvailabilityWarning();
    if (focusedContact) {
      const focusTarget = [...document.querySelectorAll(focusedSelector)].find(button => button.dataset.contactEmail === focusedContact);
      focusTarget?.focus({ preventScroll: true });
    }
    const requested = contactInput.value.trim().toLowerCase();
    if (requested && conversationHeader.hidden) openConversation(cachedConversations.find(item => item.contactEmail === requested) || { contactEmail: requested, name: "DanzStak member", picture: "" });
  } catch {
    if (!cachedConversations.length) renderConversationLoadError();
  } finally {
    loadingConversations = false;
    conversationUsers?.setAttribute?.("aria-busy", "false");
  }
}

chatSearch?.addEventListener("input", () => activeFilter === "bookings" ? window.danzstakLoadBookingThreads?.() : activeFilter === "press" ? window.danzstakSearchPressThreads?.() : loadConversations());
document.getElementById("newChat")?.addEventListener("click", () => {
  activeFilter = "contacts";
  chatFilters.forEach(item => {
    const selected = item.dataset.chatFilter === "contacts";
    item.classList.toggle("active", selected);
    item.setAttribute("aria-selected", String(selected));
    item.tabIndex = selected ? 0 : -1;
  });
  if (chatSearch) chatSearch.value = "";
  document.body.classList.remove("is-conversation-open");
  loadConversations();
  chatSearch?.focus();
});
const chatFilters = [...document.querySelectorAll("[data-chat-filter]")];
const syncSectionNote = document.getElementById("syncSectionNote");
const inviteFriendContacts = document.getElementById("inviteFriendContacts");
const syncSectionCopy = {
  chats: "Your saved conversations.",
  bookings: "Replies from clubs and venues you contacted through Tour Manager.",
  press: "Replies from outlets to DanzStak's press releases.",
  calls: "Start a secure voice or video call with an available contact.",
  contacts: "Friends and shared Tribe members you are permitted to contact."
};
document.body.dataset.syncScreen = activeFilter;
const syncAuxiliaryActions = () => { if (inviteFriendContacts) inviteFriendContacts.hidden = activeFilter !== "contacts"; };
chatFilters.forEach(button => button.addEventListener("click", () => {
  if (document.body?.classList?.contains("is-orders-thread")) closeConversation(); // orders-sync.js
  chatFilters.forEach(item => { const selected = item === button; item.classList.toggle("active", selected); item.setAttribute("aria-selected", String(selected)); item.tabIndex = selected ? 0 : -1; });
  activeFilter = button.dataset.chatFilter;
  document.body.dataset.syncScreen = activeFilter;
  syncAuxiliaryActions();
  if (syncSectionNote) syncSectionNote.textContent = messageTranslate(syncSectionCopy[activeFilter] || syncSectionCopy.chats);
  if (activeFilter !== "press") window.danzstakLeavePressThreads?.();
  if (activeFilter === "bookings") window.danzstakLoadBookingThreads?.();
  else if (activeFilter === "press") { window.danzstakLeaveBookingThreads?.(); window.danzstakLoadPressThreads?.(); }
  else { window.danzstakLeaveBookingThreads?.(); loadConversations(); }
}));
document.getElementById("newVideoCall")?.addEventListener("click", () => {
  const calls = chatFilters.find(button => button.dataset.chatFilter === "calls");
  calls?.click();
  document.querySelector("#conversationUsers .conversation-user")?.focus();
});
document.querySelector(".chat-filters")?.addEventListener("keydown", event => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const current = chatFilters.indexOf(document.activeElement);
  if (current < 0) return;
  event.preventDefault();
  const next = event.key === "Home" ? 0 : event.key === "End" ? chatFilters.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + chatFilters.length) % chatFilters.length;
  chatFilters[next].focus(); chatFilters[next].click();
});
document.getElementById("headerPhone")?.addEventListener("click", () => document.getElementById("startPhone")?.click());
document.getElementById("headerVideo")?.addEventListener("click", () => document.getElementById("startVideo")?.click());
for (const trigger of [conversationAvatar, conversationName]) trigger?.addEventListener("click", event => { event.preventDefault(); openContactDetails(); });
document.getElementById("closeContactDetails")?.addEventListener("click", () => closeContactDetails());
document.getElementById("contactDetailsPhone")?.addEventListener("click", () => startCallFromContactDetails("headerPhone"));
document.getElementById("contactDetailsVideo")?.addEventListener("click", () => startCallFromContactDetails("headerVideo"));
contactDetailsBlock?.addEventListener("click", blockActiveContact);
contactDetailsDialog?.addEventListener("cancel", event => { event.preventDefault(); closeContactDetails(); });
document.getElementById("minimizeConversation")?.addEventListener("click", () => {
  if (window.parent === window) {
    closeConversationFromControl();
    return;
  }
  document.body.classList.remove("is-conversation-open");
  window.parent.postMessage({ type: "danzstak-chat-minimize" }, location.origin);
});
conversationHeaderActions.more?.addEventListener("click", event => {
  event.stopPropagation();
  const opening = conversationMenu.hidden;
  conversationMenu.hidden = !opening;
  conversationHeaderActions.more.setAttribute("aria-expanded", String(opening));
  if (opening) (headerMakePlansMenu || headerDeleteChat)?.focus();
});
headerMakePlansMenu?.addEventListener("click", () => { closeConversationMenu(); document.getElementById("makePlans")?.click(); });
headerDeleteChat?.addEventListener("click", () => { closeConversationMenu(); deleteChat?.click(); });
conversationMenu?.addEventListener("keydown", event => { if (event.key === "Escape") { event.preventDefault(); closeConversationMenu({ restoreFocus: true }); } });
document.addEventListener("click", event => { if (!conversationMenu?.hidden && !conversationHeader.contains(event.target)) closeConversationMenu(); });
document.getElementById("closeConversation")?.addEventListener("click", closeConversationFromControl);

window.addEventListener("popstate", event => {
  if (!usesMobileConversationHistory()) return;
  if (event.state?.danzstakContactDetails === true && activeConversation) {
    openContactDetails({ updateHistory: false });
    return;
  }
  if (contactDetailsDialog?.open) {
    closeContactDetails({ fromHistory: true });
    return;
  }
  if (event.state?.danzstakChatOpen === true && mobileHistoryConversation) {
    if (mobileHistoryConversation.orders) { window.danzstakOpenOrders?.(event.state.danzstakOrdersPath || []); return; }
    openConversation(mobileHistoryConversation, { updateHistory: false });
    return;
  }
  if (document.body.classList.contains("is-conversation-open")) closeConversation({ focusList: true });
});

window.addEventListener("message", event => { if (event.source === window.parent && event.origin === location.origin && event.data?.type === "danzstak-chat-hidden") document.body.classList.remove("is-conversation-open"); });

onlineUsers?.addEventListener("click", event => {
  if (!event.target.closest("button")) return;
  setTimeout(() => loadDirectMessages(true), 0);
});

textButton?.addEventListener("click", event => {
  event.stopImmediatePropagation();
  const email = contactInput.value.trim().toLowerCase();
  if (!email) { callStatus.textContent = messageTranslate("Select a friend or Tribe member first."); return; }
  openConversation(cachedConversations.find(item => item.contactEmail === email) || { contactEmail: email, name: "DanzStak member", picture: "" });
}, true);

window.addEventListener("danzstak-contact-selected", event => {
  const selected = event.detail;
  if (!selected?.contactEmail) return;
  openConversation(selected);
});

messageInput?.addEventListener("input", () => saveChatDraft(contactInput.value.trim().toLowerCase(), messageInput.value));
// 16-D: tell the other person "typing…" at most every 4 s; it fades by itself after 6 s on the server.
let typingSentAt = 0;
function sendTyping(typing) {
  const contact = String(contactInput?.value || "").trim().toLowerCase();
  if (!contact || !activeCanContact) return;
  if (typing && Date.now() - typingSentAt < 4000) return;
  typingSentAt = typing ? Date.now() : 0;
  directFetch("/messages/typing", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ contactEmail: contact, typing }) }).catch(() => {});
}
messageInput?.addEventListener("input", () => { if (messageInput.value.trim()) sendTyping(true); });
globalThis.danzstakStopTyping = () => { if (typingSentAt) sendTyping(false); };

// Mobile Return and physical Enter use the same guarded send path.
messageInput?.addEventListener("keydown", event => {
  if (event.key !== "Enter" || event.isComposing || event.keyCode === 229 || event.shiftKey) return;
  event.preventDefault();
  if (event.repeat || messageInput.disabled) return;
  messageForm.requestSubmit();
});

messageForm?.addEventListener("submit", async event => {
  event.preventDefault();
  event.stopImmediatePropagation();
  const content = messageInput.value.trim();
  const recipientEmail = contactInput.value.trim().toLowerCase();
  if ((!content && !selectedMessageMedia) || !recipientEmail || !activeCanContact || pendingMessageSends.has(conversationVersion)) return;
  globalThis.danzstakStopTyping?.(); // 16-D: "typing…" stops the moment the message goes
  conversationFeedbackVersion += 1;
  availabilityNoticePending = false;
  const mediaFile = selectedMessageMedia;
  const retry = retryMessageSend
    && retryMessageSend.recipientEmail === recipientEmail
    && retryMessageSend.content === content
    && retryMessageSend.mediaFile === mediaFile
    ? retryMessageSend
    : null;
  if (retryMessageSend && !retry) {
    retryMessageSend = null;
  }
  const clientMessageId = retry?.clientMessageId || `${String(Date.now()).padStart(13, "0")}#${crypto.randomUUID()}`;
  const replyToId = globalThis.danzstakSyncReply?.idFor?.(recipientEmail) || ""; // 16-E
  // Owner 2026-11-23: after a dropped call the phone reported itself offline, so Send didn't even try and said "Turn on
  // offline access in App and device settings first." until the app was reopened. Phones get navigator.onLine wrong after
  // a network change, so Send always tries for real; a send that really fails for want of a connection keeps the words
  // and goes again by itself when the connection is back (sendWhenBack).
  const version = conversationVersion;
  const pendingItem = pendingMessageItem(content, mediaFile);
  let attachment = retry?.attachment || {};
  pendingMessageSends.add(version);
  sendButton.disabled = true;
  messageList.appendChild(pendingItem);
  messageList.scrollTop = messageList.scrollHeight;
  if (content && messageInput.value.trim() === content) messageInput.value = "";
  try {
    if (mediaFile && !attachment.mediaKey) callStatus.textContent = messageTranslate("Uploading attachment…");
    if (mediaFile && !attachment.mediaKey) attachment = await uploadSelectedMessageMedia(mediaFile);
    const response = await directFetch("/messages", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recipientEmail, content, clientMessageId, ...attachment, ...(replyToId ? { replyToId } : {}) }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || messageTranslate("Message could not be sent"));
    }
    retryMessageSend = null;
    if (replyToId) globalThis.danzstakSyncReply?.clear?.();
    if (version !== conversationVersion) { await loadConversations(); return; }
    if (data.message?.messageId) {
      shownMessages.add(data.message.messageId);
      pendingItem.replaceWith(directMessageItem(data.message));
    } else {
      pendingItem.remove();
    }
    saveChatDraft(recipientEmail, "");
    if (selectedMessageMedia === mediaFile) clearSelectedMessageMedia();
    callStatus.textContent = messageTranslate("Sent");
    await loadConversations();
  } catch (error) {
    pendingItem.remove();
    if (version === conversationVersion) {
      retryMessageSend = { recipientEmail, content, mediaFile, clientMessageId, attachment };
      if (content && !messageInput.value.trim()) messageInput.value = content;
      saveChatDraft(recipientEmail, content);
      if (error.network) {
        callStatus.textContent = messageTranslate("No connection right now. Your message is still here and sends when you're back.");
        sendWhenBack();
      } else {
        callStatus.textContent = messageFormat("{error}. Your message is still in the composer.", { error: String(error.message || "").replace(/\.$/, "") });
        messageInput.focus();
      }
    }
  }
  finally { pendingMessageSends.delete(version); if (version === conversationVersion) sendButton.disabled = !activeCanContact; }
}, true);

// A message that couldn't go for want of a connection goes again by itself: when the phone says it's back online, when
// SYNC comes back to the front, and every 10 s while it's on screen (phones don't always say). Same message id, so it
// can never arrive twice. Stops when it's sent, the words change, or another chat opens.
let sendAgainTimer = 0;
function sendWhenBack() {
  clearTimeout(sendAgainTimer);
  const pending = retryMessageSend;
  const again = () => {
    clearTimeout(sendAgainTimer);
    window.removeEventListener("online", again);
    document.removeEventListener("visibilitychange", onFront);
    if (!pending || retryMessageSend !== pending || messageInput.value.trim() !== pending.content || contactInput.value.trim().toLowerCase() !== pending.recipientEmail) return;
    if (document.hidden) { document.addEventListener("visibilitychange", onFront); return; }
    messageForm.requestSubmit();
  };
  const onFront = () => { if (!document.hidden) again(); };
  window.addEventListener("online", again, { once: true });
  document.addEventListener("visibilitychange", onFront);
  sendAgainTimer = setTimeout(again, 10000);
}

messageMedia?.addEventListener("change", () => previewSelectedMessageMedia(messageMedia.files?.[0]));
messageCamera?.addEventListener("change", () => previewSelectedMessageMedia(messageCamera.files?.[0]));
messageCameraVideo?.addEventListener("change", () => previewSelectedMessageMedia(messageCameraVideo.files?.[0]));

// The camera button offers a choice (owner 2026-11-23: "with the camera i should be able to choose a video or the
// camera"): a photo or a video straight from the camera, or a photo or video already on the phone. One camera input
// holding both kinds opens the camera in photo mode on most phones, so each choice has its own input.
// browser-checks/sync-attach.cjs taps each choice.
const captureChoices = [
  ["photo", "Take a photo", "camera", () => messageCamera],
  ["video", "Record a video", "video", () => messageCameraVideo],
  ["library", "Choose from your phone", "image", () => messageMedia]
];
// While the menu is open, an invisible layer covers the rest of the screen: a tap outside closes the menu and never
// reaches what's underneath (a video's own controls would keep that tap to themselves, and a chat row would open).
const captureBackdrop = messageCaptureMenu ? Object.assign(document.createElement("div"), { className: "message-capture-backdrop", hidden: true }) : null;
// Both live at page level: inside the message form (its own stacking layer) the menu would sit under the layer.
if (captureBackdrop) { document.body.append(captureBackdrop, messageCaptureMenu); captureBackdrop.addEventListener("click", () => closeCaptureMenu()); }
function closeCaptureMenu() {
  if (!messageCaptureMenu || messageCaptureMenu.hidden) return;
  messageCaptureMenu.hidden = true;
  if (captureBackdrop) captureBackdrop.hidden = true;
  messageCameraButton?.setAttribute("aria-expanded", "false");
}
function openCaptureMenu() {
  if (!messageCaptureMenu || !messageCameraButton || messageCameraButton.disabled) return;
  messageCaptureMenu.setAttribute("aria-label", messageTranslate("Take a photo or video"));
  for (const [kind, label, icon] of captureChoices) {
    const item = messageCaptureMenu.querySelector(`[data-capture="${kind}"]`);
    if (!item) continue;
    const text = document.createElement("span");
    text.textContent = messageTranslate(label);
    item.replaceChildren(...[window.danzstakIcons?.create?.(icon)].filter(Boolean), text);
  }
  if (captureBackdrop) captureBackdrop.hidden = false;
  messageCaptureMenu.hidden = false;
  messageCameraButton.setAttribute("aria-expanded", "true");
  // Just above the camera button, inside the screen (the composer's own box clips anything drawn inside it).
  const button = messageCameraButton.getBoundingClientRect(), menu = messageCaptureMenu.getBoundingClientRect();
  messageCaptureMenu.style.left = `${Math.round(Math.max(8, Math.min(button.left, window.innerWidth - menu.width - 8)))}px`;
  messageCaptureMenu.style.bottom = `${Math.round(window.innerHeight - button.top + 8)}px`;
  messageCaptureMenu.querySelector("[data-capture]")?.focus({ preventScroll: true });
}
messageCameraButton?.addEventListener("click", event => {
  event.preventDefault();
  if (messageCaptureMenu?.hidden) openCaptureMenu(); else closeCaptureMenu();
});
messageCaptureMenu?.addEventListener("click", event => {
  const item = event.target.closest?.("[data-capture]");
  if (!item) return;
  const input = captureChoices.find(([kind]) => kind === item.dataset.capture)?.[3]();
  closeCaptureMenu();
  if (input && !input.disabled) input.click(); // still inside the tap, so the phone opens its camera or gallery
});
// Focus moves into the menu when it opens, so Escape is heard there.
messageCaptureMenu?.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  closeCaptureMenu();
  messageCameraButton?.focus();
});

deleteChat?.addEventListener("click", async () => {
  const contact = contactInput.value.trim().toLowerCase();
  if (!contact || !(await window.danzstakConfirm(messageTranslate("This removes the chat from your account. The other person will keep their message history."), { title: messageTranslate("Delete this chat?"), confirmLabel: messageTranslate("Delete chat"), danger: true }))) return;
  const version = conversationVersion;
  deleteChat.disabled = true;
  try {
    const response = await directFetch("/messages/delete?contact=" + encodeURIComponent(contact), { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}" });
    if (!response.ok) throw new Error(messageTranslate("Chat could not be deleted"));
    if (version === conversationVersion) {
      saveChatDraft(contact, "");
      closeConversation({ focusList: true, preserveDraft: false });
      callStatus.textContent = messageTranslate("Chat deleted from your account.");
    }
    await loadConversations();
  } catch (error) { callStatus.textContent = error.message; }
  finally {
    if (deleteChat && version === conversationVersion && contactInput.value.trim()) deleteChat.disabled = false;
  }
});

let sessionLoading = false;
async function loadCurrentSession() {
  if (sessionLoading || currentEmail) return;
  sessionLoading = true;
  try {
    const response = await directFetch("/auth/session", { credentials: "include", cache: "no-store" });
    if (response.status === 401) { location.replace("./"); return; }
    if (!response.ok) throw new Error(messageTranslate("Your account could not be loaded"));
    const data = await response.json().catch(() => ({}));
    const profile = data?.user || data?.claims || data?.profile || data || {};
    currentEmail = String(profile.email || profile.username || "").toLowerCase();
    if (contactInput.value) loadDirectMessages(true);
  } catch {
    setTimeout(loadCurrentSession, 5000);
  } finally { sessionLoading = false; }
}
loadCurrentSession();
setInterval(() => loadDirectMessages(), 3000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { loadDirectMessages(); loadConversations(); } });
window.danzstakSyncDeviceReady?.then(() => loadConversations());
setInterval(loadConversations, 15000);

window.addEventListener("danzstak-offline-synced", () => { loadConversations(); loadDirectMessages(true); });
window.addEventListener("danzstak:sync-device-registered", () => { loadCurrentSession(); loadConversations(); loadDirectMessages(true); });
