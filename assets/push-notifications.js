"use strict";

(() => {
  const API = "https://api.danzstak.com";
  // Every word in the member's own language (owner 2026-11-16; Italian tester 2026-11-19).
  const t = value => window.danzstakTranslate?.(value) || value;
  // The language this app is showing (i18n.js: the member's choice, else the phone's), as the server's codes.
  const pushLanguage = () => {
    let code = (typeof document !== "undefined" && document.documentElement?.lang) || "";
    try { code = localStorage.getItem("danzstak_language") || code || (navigator.languages && navigator.languages[0]) || navigator.language || "en"; } catch (_) {}
    const known = (window.danzstakLanguages || []).map(([value]) => value);
    if (known.includes(code)) return code;
    const lower = String(code).toLowerCase();
    if (/^zh-(hant|tw|hk|mo)/.test(lower)) return "zh-Hant";
    if (lower.startsWith("zh")) return "zh-Hans";
    if (lower.startsWith("tl")) return "fil";
    const base = lower.split("-")[0];
    return known.includes(base) ? base : "en";
  };

  function applicationServerKey(value) {
    const padding = "=".repeat((4 - value.length % 4) % 4);
    const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, character => character.charCodeAt(0));
  }

  async function withDeadline(promise, timeoutMs, message) {
    let timeout;
    return Promise.race([
      promise,
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error(message)), timeoutMs); })
    ]).finally(() => clearTimeout(timeout));
  }

  async function api(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response = await fetch(API + path, {
        credentials: "include",
        cache: "no-store",
        ...options,
        signal: controller.signal,
        headers: { "Content-Type": "application/json", ...(await globalThis.danzstakCallingDeviceHeaders?.()), ...(options.headers || {}) }
      });
    } catch (error) {
      if (error.name === "AbortError") throw new Error("Notification setup took too long. Try again.");
      throw new Error("DanzStak cannot connect right now. Check your connection and try again.");
    } finally { clearTimeout(timeout); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Notification setup failed");
    return data;
  }

  async function state() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
    if (Notification.permission === "denied") return "blocked";
    if (Notification.permission !== "granted") return "prompt";
    const registration = await withDeadline(navigator.serviceWorker.ready, 10000, "Notification service is not ready. Try again.");
    return await withDeadline(registration.pushManager.getSubscription(), 10000, "Notification status took too long.") ? "enabled" : "incomplete";
  }

  async function enable() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      throw new Error("Background alerts are not supported by this browser.");
    }
    let permission = Notification.permission;
    if (permission === "default") permission = await Notification.requestPermission();
    if (permission !== "granted") throw new Error("Notifications must be allowed for background alerts.");
    const registration = await withDeadline(navigator.serviceWorker.ready, 10000, "Notification service is not ready. Try again.");
    const key = await api("/push/key");
    const existing = await withDeadline(registration.pushManager.getSubscription(), 10000, "Notification status took too long.");
    const subscription = existing || await withDeadline(registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey(key.publicKey)
    }), 15000, "Notification permission setup took too long. Try again.");
    const serialized = subscription.toJSON();
    const linked = await api("/push/subscribe", {
      method: "POST",
      body: JSON.stringify({ endpoint: serialized.endpoint, keys: serialized.keys, language: pushLanguage() })
    });
    try { sessionStorage.setItem(SYNC_KEY, linked.callingDeviceLinked ? "linked" : "1"); sessionStorage.setItem("danzstak_push_language", pushLanguage()); localStorage.setItem("danzstak_push_endpoint", serialized.endpoint); } catch (_) {}
    dispatchEvent(new CustomEvent("danzstak:push-enabled"));
    return subscription;
  }

  window.danzstakPushState = state;
  window.danzstakEnablePush = enable;

  // A call push only rings devices whose subscription is linked to a registered SYNC device (the server
  // checks the device headers sent with /push/subscribe). Owner 2026-11-19: "it's not ringing the device":
  // a subscription saved before this device registered (or before its headers were ready) stayed unlinked
  // for the whole session. So "synced" is only final once the server says the device is linked, and a
  // device that becomes registered re-links straight away.
  const SYNC_KEY = "danzstak_push_synced";
  const syncedState = () => { try { return sessionStorage.getItem(SYNC_KEY) || ""; } catch (_) { return ""; } };
  // Owner 2026-11-25 (Italian testers): "Italian has to be Italian the whole thing". The lock-screen call and message
  // notifications are written by the server, so every save tells it the language this app is showing (the member's
  // choice, else the phone's); a change of language saves again.
  const LANGUAGE_KEY = "danzstak_push_language";
  const syncedLanguage = () => { try { return sessionStorage.getItem(LANGUAGE_KEY) || ""; } catch (_) { return ""; } };
  const markLanguage = () => { try { sessionStorage.setItem(LANGUAGE_KEY, pushLanguage()); } catch (_) {} };
  const ENDPOINT_KEY = "danzstak_push_endpoint";
  const sentEndpoint = () => { try { return localStorage.getItem(ENDPOINT_KEY) || ""; } catch (_) { return ""; } };
  let syncing = null;
  async function renewExistingSubscription({ force = false } = {}) {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window) || Notification.permission !== "granted") return;
    if (syncing) return syncing;
    syncing = (async () => {
      try {
        const registration = await withDeadline(navigator.serviceWorker.ready, 10000, "Notification service is not ready.");
        // Owner 2026-12-26 (missed calls, then it rang): the phone's ring link had gone dead (the push service answered
        // 410 and the server dropped it), and nothing made a new one until alerts were switched on again by hand. With
        // alerts allowed, a phone that has no link now gets a fresh one, and a link that changed is sent again.
        let subscription = await withDeadline(registration.pushManager.getSubscription(), 10000, "Notification status took too long.");
        if (!subscription) {
          const key = await api("/push/key");
          subscription = await withDeadline(registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey(key.publicKey) }), 15000, "Notification permission setup took too long.");
          force = true;
        }
        const serialized = subscription.toJSON();
        if (sentEndpoint() !== serialized.endpoint) force = true;
        if (syncedLanguage() === pushLanguage() && (syncedState() === "linked" || (!force && syncedState() === "1"))) return;
        const result = await api("/push/subscribe", {
          method: "POST",
          body: JSON.stringify({ endpoint: serialized.endpoint, keys: serialized.keys, language: pushLanguage() })
        });
        try { sessionStorage.setItem(SYNC_KEY, result.callingDeviceLinked ? "linked" : "1"); localStorage.setItem(ENDPOINT_KEY, serialized.endpoint); } catch (_) {}
        markLanguage();
        dispatchEvent(new CustomEvent("danzstak:push-enabled"));
      } catch (_) { /* Retry on the next page load without disturbing the signed-in experience. */ }
      finally { syncing = null; }
    })();
    return syncing;
  }
  addEventListener("danzstak:call-device-ready", event => { if (event.detail?.registered === true) renewExistingSubscription({ force: true }); });
  addEventListener("danzstak:call-device-registered", () => renewExistingSubscription({ force: true }));
  if (typeof MutationObserver === "function" && document.documentElement) new MutationObserver(() => { if (syncedLanguage() && syncedLanguage() !== pushLanguage()) renewExistingSubscription({ force: true }); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  window.danzstakRenewPushSubscription = renewExistingSubscription;
  // L4: true when the server says this phone's subscription is linked to its registered SYNC device (calls ring with SYNC
  // closed), false when it saved it unlinked, null when unknown (no subscription, offline).
  window.danzstakPushLinked = async () => {
    await renewExistingSubscription({ force: true });
    const synced = syncedState();
    return synced === "linked" ? true : synced === "1" ? false : null;
  };

  async function showPermissionPrompt() {
    if (new URLSearchParams(location.search).get("embedded") === "1") return;
    if (document.body.classList.contains("messages-page")) return;
    try {
      if (sessionStorage.getItem("danzstak_push_prompt_dismissed") === "1") return;
    } catch (_) {}
    const current = await state().catch(() => "unsupported");
    if (!['prompt', 'incomplete'].includes(current) || document.querySelector('.push-alert-prompt')) return;
    const prompt = document.createElement('aside');
    prompt.className = 'push-alert-prompt';
    prompt.setAttribute('role', 'status');
    const copy = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = t('Get all DanzStak alerts');
    const detail = document.createElement('span');
    detail.textContent = t('Calls, messages, sales, tickets, gifts and activity, even while DanzStak is closed. Turn any of them off in Settings.');
    copy.append(title, detail);
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'primary';
    action.textContent = t(current === 'incomplete' ? 'Finish setup' : 'Turn on');
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'push-alert-dismiss';
    dismiss.textContent = t('Not now');
    dismiss.addEventListener('click', () => {
      try { sessionStorage.setItem('danzstak_push_prompt_dismissed', '1'); } catch (_) {}
      prompt.remove();
    });
    action.addEventListener('click', async () => {
      action.disabled = true;
      action.textContent = t('Turning on…');
      try {
        await enable();
        prompt.remove();
      } catch (error) {
        detail.textContent = t(error.message);
        action.textContent = t('Try again');
        action.disabled = false;
      }
    });
    prompt.append(copy, action, dismiss);
    prompt.hidden = document.getElementById('messageDrawer')?.hidden === false
      || document.getElementById('notificationDrawer')?.hidden === false;
    document.body.appendChild(prompt);
  }

  addEventListener('danzstak:push-enabled', () => document.querySelector('.push-alert-prompt')?.remove());
  function syncPromptDrawerVisibility() {
    const prompt = document.querySelector('.push-alert-prompt');
    if (prompt) prompt.hidden = document.getElementById('messageDrawer')?.hidden === false
      || document.getElementById('notificationDrawer')?.hidden === false;
  }
  addEventListener('danzstak:message-drawer', syncPromptDrawerVisibility);
  addEventListener('danzstak:notification-drawer', syncPromptDrawerVisibility);
  setTimeout(renewExistingSubscription, 2000);
  setTimeout(showPermissionPrompt, 12000);

  // Owner 2026-11-17: let members check that SYNC can reach their devices when the app is closed.
  document.addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("pushTestButton"), status = document.getElementById("pushTestStatus");
    if (!button || !status) return;
    button.addEventListener("click", async () => {
      button.disabled = true; status.textContent = t("Sending…");
      try {
        if (typeof window.danzstakEnablePush === "function") await window.danzstakEnablePush();
        const result = await api("/push/test", { method: "POST", body: "{}" });
        status.textContent = !result.sent ? t("No device has notifications on yet. Allow notifications and try again.")
          : `${result.sent === 1 ? t("Sent to 1 device.") : t("Sent to {count} devices.").replace("{count}", String(result.sent))} ${result.thisDeviceRings ? t("This device will ring for calls when SYNC is closed.") : t("This device gets messages; register it to ring for calls when SYNC is closed.")}`;
      } catch (error) { status.textContent = t(error.message); }
      finally { button.disabled = false; }
    });
  });
})();
