"use strict";
// Follow (owner 2026-11-29: "and have a way to follow", then "you can use an icon instead of words for follow and
// followers"; CLAUDE.md F18). On another member's profile the action row gets a Follow icon button after Add friend:
// a radio tunes in with one tap (no request to answer), moving sound bars show you follow, and a tap on them stops. Under the row, on
// every profile that has any, the counts as icons with numbers; they open the Following tab of the Friends screen.
// Nothing is drawn until GET /follows has answered, so it is never a dead button.
(() => {
  const API = "https://api.danzstak.com";
  const MEMBER = /^[a-f0-9-]{36}$/;
  let installedFor = "";
  let parsed = document.readyState === "complete"; document.addEventListener("DOMContentLoaded", () => { parsed = true; }, { once: true });
  const t = (text, values = {}) => String(window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);

  async function api(path, options = {}) {
    const response = await fetch(API + path, { credentials: "include", cache: "no-store", ...options, ...(options.body ? { headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || ""), { status: response.status });
    return data;
  }

  // The counts, under the action row, as icons with numbers (owner 2026-11-29: "you can use an icon instead of words
  // for follow and followers"): headphones = who listens to you (followers), a radio = who you are tuned in to (following). The words stay for screen readers.
  function showCounts(actions, profile, data) {
    // In the action row itself, after the buttons and friends (owner 12 Dec: "get five in one row"); when a row has no room
    // left it wraps to the next line instead of running off the screen.
    let row = actions.querySelector(":scope > .profile-follow-row") || actions.parentElement?.querySelector(":scope > .profile-follow-row");
    if (!data.followers && !data.following) { row?.remove(); return; }
    if (!row) row = document.createElement("a");
    row.className = "profile-follow-row profile-follow-counts"; if (row.parentElement !== actions) actions.append(row);
    row.href = (profile.isOwner ? "friends.html" : `friends.html?member=${encodeURIComponent(profile.memberId)}`) + "#following";
    const label = `${t(data.followers === 1 ? "1 follower" : "{count} followers", { count: data.followers })} · ${t("{count} following", { count: data.following })}`;
    row.setAttribute("aria-label", label); row.title = label;
    const part = (icon, count, kind) => { const span = document.createElement("span"); span.className = "profile-follow-count"; span.dataset.kind = kind; span.append(window.danzstakIcon?.(icon, { size: "sm" }) || "", document.createTextNode(String(count))); return span; };
    row.replaceChildren(part("headphones", data.followers, "followers"), part("radio", data.following, "following"));
  }

  async function install(profile, target) {
    const actions = target || document.querySelector(".profile-actions");
    // A fast profile load can finish before profile-editor.js builds the action row; try again once the page is parsed.
    if (!actions && !target && !parsed) { document.addEventListener("DOMContentLoaded", () => install(profile), { once: true }); return; }
    if (!actions || !profile || !MEMBER.test(profile.memberId || "")) return;
    const key = `${profile.memberId}|${target ? "locked" : "open"}`;
    if (installedFor === key) return;
    installedFor = key;
    let data;
    try { data = await api(profile.isOwner ? "/follows" : `/follows?member=${encodeURIComponent(profile.memberId)}`); } catch { installedFor = ""; return; }
    // Only a real answer draws anything: never a dead button.
    if (!actions.isConnected || typeof data.followers !== "number" || typeof data.following !== "number") return;
    actions.querySelectorAll(".profile-follow-action").forEach(el => el.remove());
    if (!profile.isOwner) {
      const name = profile.name || t("this member");
      const button = document.createElement("button");
      button.type = "button"; button.className = "profile-follow-action";
      // A kit icon button like the rest of the row, music first: a radio to tune in (follow); once you follow, orange
      // sound bars that move. The words are its name for screen readers.
      const draw = () => {
        const on = data.isFollowing === true;
        window.danzstakIconButton?.(button, on ? "audio-lines" : "radio", t(on ? "Stop following {name}" : "Follow {name}", { name }), "quiet");
        button.dataset.state = on ? "following" : "none"; button.dataset.icon = on ? "following" : "follow";
        button.setAttribute("aria-pressed", String(on));
      };
      draw();
      button.addEventListener("click", async () => {
        const on = data.isFollowing === true;
        button.disabled = true;
        try {
          const result = on ? await api(`/follows/${encodeURIComponent(profile.memberId)}`, { method: "DELETE" }) : await api("/follows", { method: "POST", body: JSON.stringify({ memberId: profile.memberId }) });
          data = { ...data, isFollowing: result.isFollowing === true, followers: Number(result.followers) || 0 };
          draw(); showCounts(actions, profile, data);
          if (!on && data.isFollowing) window.dispatchEvent(new CustomEvent("danzstak:connected", { detail: { memberId: profile.memberId, kind: "follow" } }));
        } catch (error) {
          window.danzstakShowFeedback?.(window.danzstakFriendlyError?.(error, t("That didn't go through. Try again in a moment.")) || t("That didn't go through. Try again in a moment."), { urgent: true });
        } finally { button.disabled = false; }
      });
      // Right after Add friend (the row's first button), before Message.
      const friend = actions.querySelector(".profile-friend-action");
      if (friend) friend.insertAdjacentElement("afterend", button); else actions.prepend(button);
    }
    showCounts(actions, profile, data);
  }

  // A locked profile (not friends yet) still offers Follow next to Add friend: profile-friend.js builds that row first.
  window.addEventListener("danzstak:profile-locked", event => {
    const { memberId } = event.detail || {}, holder = document.querySelector(".profile-locked-friend");
    if (holder) install({ memberId, name: "", isOwner: false }, holder);
  });
  window.addEventListener("danzstak:profile-loaded", event => install(event.detail || window.danzstakCurrentProfile));
  if (window.danzstakCurrentProfile) install(window.danzstakCurrentProfile);
})();
