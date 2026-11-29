"use strict";
// Follow (owner 2026-11-29: "and have a way to follow"; CLAUDE.md F18). One row under the profile's action row: on
// another member's profile a Follow pill (one tap follows, with no request to answer; a tap on "Following" stops),
// then, on every profile that has any, "N followers · N following", which opens the Following tab of the Friends
// screen. The action row itself stays icon buttons only.
// The button appears only once GET /follows has answered, so it is never a dead button.
(() => {
  const API = "https://api.danzstak.com";
  const MEMBER = /^[a-f0-9-]{36}$/;
  let installedFor = "";
  const t = (text, values = {}) => String(window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  // The pill's word once you follow. English says "Following"; the Friends tab uses the same English word as a noun
  // ("Seguiti", "Abonnements"), so the button has its own key.
  const followingWord = () => { const word = t("Following|button"); return word === "Following|button" ? "Following" : word; };

  async function api(path, options = {}) {
    const response = await fetch(API + path, { credentials: "include", cache: "no-store", ...options, ...(options.body ? { headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || ""), { status: response.status });
    return data;
  }

  // One row under the action row: the Follow pill (on someone else's profile), then the counts.
  function rowFor(actions) {
    let row = actions.parentElement?.querySelector(":scope > .profile-follow-row");
    if (!row) { row = document.createElement("div"); row.className = "ds ds--day profile-follow-row"; actions.insertAdjacentElement("afterend", row); }
    return row;
  }
  function showCounts(row, profile, data) {
    let line = row.querySelector(".profile-follow-counts");
    if (!data.followers && !data.following) { line?.remove(); row.hidden = !row.childElementCount; return; }
    if (!line) { line = document.createElement("a"); line.className = "profile-follow-counts"; row.append(line); }
    line.href = (profile.isOwner ? "friends.html" : `friends.html?member=${encodeURIComponent(profile.memberId)}`) + "#following";
    line.textContent = `${t(data.followers === 1 ? "1 follower" : "{count} followers", { count: data.followers })} · ${t("{count} following", { count: data.following })}`;
    row.hidden = false;
  }

  async function install(profile, target) {
    const actions = target || document.querySelector(".profile-actions");
    if (!actions || !profile || !MEMBER.test(profile.memberId || "")) return;
    const key = `${profile.memberId}|${target ? "locked" : "open"}`;
    if (installedFor === key) return;
    installedFor = key;
    let data;
    try { data = await api(profile.isOwner ? "/follows" : `/follows?member=${encodeURIComponent(profile.memberId)}`); } catch { installedFor = ""; return; }
    // Only a real answer draws anything: never a dead button.
    if (!actions.isConnected || typeof data.followers !== "number" || typeof data.following !== "number") return;
    const row = rowFor(actions);
    row.replaceChildren();
    if (!profile.isOwner) {
      const name = profile.name || t("this member");
      const button = document.createElement("button");
      button.type = "button"; button.className = "ds-btn profile-follow-action";
      const draw = () => {
        const on = data.isFollowing === true;
        button.classList.toggle("ds-btn--go", !on); button.classList.toggle("ds-btn--quiet", on);
        button.dataset.state = on ? "following" : "none";
        button.setAttribute("aria-pressed", String(on));
        button.setAttribute("aria-label", t(on ? "Stop following {name}" : "Follow {name}", { name }));
        button.replaceChildren(window.danzstakIcon?.(on ? "check" : "plus", { size: "sm" }) || "", document.createTextNode(on ? followingWord() : t("Follow")));
      };
      draw();
      button.addEventListener("click", async () => {
        const on = data.isFollowing === true;
        button.disabled = true;
        try {
          const result = on ? await api(`/follows/${encodeURIComponent(profile.memberId)}`, { method: "DELETE" }) : await api("/follows", { method: "POST", body: JSON.stringify({ memberId: profile.memberId }) });
          data = { ...data, isFollowing: result.isFollowing === true, followers: Number(result.followers) || 0 };
          draw(); showCounts(row, profile, data);
          window.danzstakShowFeedback?.(t(data.isFollowing ? "You follow {name}." : "You no longer follow {name}.", { name }));
        } catch (error) {
          window.danzstakShowFeedback?.(window.danzstakFriendlyError?.(error, t("That didn't go through. Try again in a moment.")) || t("That didn't go through. Try again in a moment."), { urgent: true });
        } finally { button.disabled = false; }
      });
      row.append(button);
    }
    showCounts(row, profile, data);
    row.hidden = !row.childElementCount;
  }

  // A locked profile (not friends yet) still offers Follow next to Add friend: profile-friend.js builds that row first.
  window.addEventListener("danzstak:profile-locked", event => {
    const { memberId } = event.detail || {}, holder = document.querySelector(".profile-locked-friend");
    if (holder) install({ memberId, name: "", isOwner: false }, holder);
  });
  window.addEventListener("danzstak:profile-loaded", event => install(event.detail || window.danzstakCurrentProfile));
  if (window.danzstakCurrentProfile) install(window.danzstakCurrentProfile);
})();
