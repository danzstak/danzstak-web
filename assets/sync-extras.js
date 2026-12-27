"use strict";
// SYNC extras (owner 2026-12-26: "need to have the notifactions in sync" → "Bell in SYNC top bar"; "and put sigmund in
// sync"; "make the bar auto hide").
// - A bell beside the ⋮ with the same count the bell on every other page shows (the social list, minus "X accepted your
//   friend request", plus the engagement list's unread). It opens the notifications page.
// - Sigmund is the first row in Chats, like a pinned chat. Tapping it opens his panel (assets/sigmund.js).
// - On a phone, the bottom tab bar slides away while the list scrolls down and comes back on the way up or at the top.
(() => {
  const t = value => window.danzstakTranslate?.(value) || value;
  const API = "https://api.danzstak.com";
  const phone = matchMedia("(max-width: 760px)");
  const BELL = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';

  // ---------- the bell ----------
  let bell = null, count = 0, loading = false;
  function paintBell() {
    if (!bell) return;
    const badge = bell.querySelector(".sync-bell-count");
    badge.hidden = !count;
    badge.textContent = count > 99 ? "99+" : String(count);
    const label = t("Notifications");
    bell.setAttribute("aria-label", count ? `${label}, ${count}` : label);
    bell.title = label;
  }
  function placeBell() {
    if (bell?.isConnected) return true;
    const actions = document.querySelector(".chat-heading-actions");
    if (!actions) return false;
    bell = document.createElement("a");
    bell.className = "sync-bell";
    bell.href = "feed.html#notifications";
    bell.innerHTML = `${BELL}<span class="sync-bell-count" hidden></span>`;
    const more = document.getElementById("syncSettings");
    if (more?.parentElement === actions) more.before(bell); else actions.append(bell);
    paintBell();
    return true;
  }
  async function refreshCount() {
    if (loading || document.hidden) return;
    loading = true;
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 10000);
    try {
      const results = await Promise.allSettled(["/notifications", "/engagement-notifications"].map(path =>
        fetch(API + path, { credentials: "include", cache: "no-store", signal: controller.signal }).then(response => (response.ok ? response.json() : null))));
      let total = 0, any = false;
      results.forEach((result, index) => {
        const notices = result.status === "fulfilled" && Array.isArray(result.value?.notifications) ? result.value.notifications : null;
        if (!notices) return;
        any = true;
        total += index === 0 ? notices.filter(notice => notice && notice.type !== "friend_accepted").length : notices.filter(notice => notice && notice.unread !== false).length;
      });
      if (any) { count = total; paintBell(); }
    } catch { /* the next refresh tries again */ }
    finally { clearTimeout(timer); loading = false; }
  }

  // ---------- Sigmund, pinned at the top of Chats ----------
  const inChats = () => (document.querySelector("[data-chat-filter].active")?.dataset.chatFilter || "chats") === "chats";
  function sigmundRow() {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "sync-sigmund-row";
    row.dataset.syncPinned = "sigmund";
    row.innerHTML = '<img class="sync-sigmund-face" src="assets/sigmund-face.jpg" alt="" width="52" height="52"><span class="sync-sigmund-copy"><strong></strong><span></span></span><span class="sync-sigmund-pin" aria-hidden="true">AI</span>';
    row.querySelector("strong").textContent = "Sigmund";
    row.querySelector(".sync-sigmund-copy > span").textContent = t("Ask about gigs, press and the music business");
    row.setAttribute("aria-label", t("Ask Sigmund"));
    row.addEventListener("click", () => window.danzstakSigmund?.open?.());
    return row;
  }
  function placeSigmund() {
    const list = document.getElementById("conversationUsers");
    if (!list) return;
    const current = list.querySelector(":scope > .sync-sigmund-row");
    const want = inChats() && list.getAttribute("aria-busy") !== "true" && !document.getElementById("chatSearch")?.value;
    if (!want) { current?.remove(); return; }
    if (current && list.firstElementChild === current) return;
    list.prepend(current || sigmundRow());
  }

  // ---------- the bottom tab bar hides while scrolling down ----------
  let lastY = 0, ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = Math.max(0, scrollY || document.scrollingElement?.scrollTop || 0);
      const listView = phone.matches && !document.body.classList.contains("is-conversation-open");
      if (!listView || y < 24) document.body.classList.remove("sync-bars-away");
      else if (y > lastY + 6) document.body.classList.add("sync-bars-away");
      else if (y < lastY - 6) document.body.classList.remove("sync-bars-away");
      lastY = y;
    });
  }

  function mount() {
    if (!placeBell()) {
      const watch = new MutationObserver(() => { if (placeBell()) watch.disconnect(); });
      watch.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => watch.disconnect(), 15000);
    }
    // The list is redrawn often (new messages, filters, search): put Sigmund back on top each time.
    const list = document.getElementById("conversationUsers");
    if (list) new MutationObserver(() => placeSigmund()).observe(list, { childList: true, attributes: true, attributeFilter: ["aria-busy"] });
    document.addEventListener("click", event => { if (event.target.closest?.("[data-chat-filter]")) setTimeout(placeSigmund, 0); });
    document.getElementById("chatSearch")?.addEventListener("input", placeSigmund);
    placeSigmund();
    addEventListener("scroll", onScroll, { passive: true });
    void refreshCount();
    setInterval(refreshCount, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) void refreshCount(); });
    addEventListener("pageshow", () => void refreshCount());
  }
  window.danzstakSyncExtras = Object.freeze({ refreshCount, placeSigmund, count: () => count });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true }); else mount();
})();
