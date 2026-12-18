"use strict";
// Profile first (owner 2026-12-02: "The first time after sign up users should land on their profile page and have them build
// their profiles after that every login should go to the mix but only if their profiles are more than 75% done … kind of
// force users to make their profiles"). Eight parts, 12.5% each: photo, cover, name, @username, bio, home town, story and
// a link. Signing in (or opening the app) lands on the profile under 75%, in Mix from 75% (6 of 8). On your own profile
// under 75%, a card says how far along it is, what's missing, and opens Edit profile.
(() => {
  const api = "https://api.danzstak.com";
  const say = value => window.danzstakTranslate?.(value) || value;
  const PARTS = [
    ["picture", "Profile photo"], ["cover", "Cover photo"], ["name", "Name"], ["handle", "Username"],
    ["bio", "Bio"], ["location", "Home town"], ["story", "Your story"], ["website", "A link"]
  ];
  const LAND_IN_MIX_AT = 75;
  const filled = (profile, key) => {
    const value = String(profile?.[key] ?? "").trim();
    if (key === "name") return value.length >= 2 && !/^danzstak member$/i.test(value);
    return Boolean(value);
  };
  function progress(profile) {
    const missing = PARTS.filter(([key]) => !filled(profile, key));
    const percent = Math.round(((PARTS.length - missing.length) / PARTS.length) * 100);
    return { percent, missing: missing.map(([key, label]) => ({ key, label })), landInMix: percent >= LAND_IN_MIX_AT };
  }
  async function ownProfile() {
    const response = await fetch(`${api}/profiles`, { credentials: "include", cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json().catch(() => null);
    return data?.profile || data;
  }
  // Where a sign-in lands: Mix when the profile is 75% done, else the profile with the card. A failure lands in Mix.
  async function landing() {
    try { const profile = await ownProfile(); if (profile && !progress(profile).landInMix) return "profile.html?finish=1"; } catch {}
    return "feed.html";
  }

  // ---- the card on your own profile ----
  function card(state) {
    const box = document.createElement("section"); box.className = "profile-progress"; box.setAttribute("aria-labelledby", "profileProgressTitle");
    const title = document.createElement("h2"); title.id = "profileProgressTitle"; title.textContent = say("Your profile is {percent}% done").replace("{percent}", state.percent);
    const bar = document.createElement("div"); bar.className = "profile-progress__bar"; bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100"); bar.setAttribute("aria-valuenow", String(state.percent));
    const fill = document.createElement("span"); fill.style.width = `${state.percent}%`; bar.append(fill);
    const note = document.createElement("p"); note.className = "profile-progress__note"; note.textContent = say("Finish it to 75% and you'll land in Mix when you sign in.");
    const list = document.createElement("ul"); list.className = "profile-progress__missing"; list.setAttribute("aria-label", say("Still missing"));
    // Three missing parts at most, then "+N": the card stays a few lines tall so the tabs above it keep their place.
    for (const part of state.missing.slice(0, 3)) { const item = document.createElement("li"); item.textContent = say(part.label); list.append(item); }
    if (state.missing.length > 3) { const more = document.createElement("li"); more.textContent = `+${state.missing.length - 3}`; more.setAttribute("aria-label", say("{n} more").replace("{n}", state.missing.length - 3)); list.append(more); }
    const go = document.createElement("button"); go.type = "button"; go.className = "profile-progress__go"; go.textContent = say("Finish my profile");
    go.addEventListener("click", () => { const edit = document.querySelector('button[data-icon="edit"]'); if (edit && !edit.hidden) edit.click(); else location.href = "profile.html?edit=1"; });
    box.append(title, bar, note, list, go);
    return box;
  }
  async function mountCard() {
    if (!/\/profile\.html$/.test(location.pathname)) return;
    const params = new URLSearchParams(location.search);
    if (params.get("member")) return; // someone else's profile
    let profile = null; try { profile = await ownProfile(); } catch { return; }
    if (!profile || profile.isOwner === false) return;
    const state = progress(profile);
    if (state.landInMix) { mountInvite(); return; }
    const started = Date.now();
    (function place() {
      // Under the tabs, above what they show (owner 2026-12-02 checks: above the tabs it pushed them off a small screen).
      const anchor = document.querySelector(".profile-tabs") || document.querySelector(".profile-actions");
      if (!anchor) { if (Date.now() - started < 10000) setTimeout(place, 200); return; }
      document.querySelector(".profile-progress")?.remove();
      anchor.insertAdjacentElement("afterend", card(state));
      if (params.get("finish") === "1") { try { const url = new URL(location.href); url.searchParams.delete("finish"); history.replaceState(history.state, "", url.pathname + url.search + url.hash); } catch {} }
    })();
  }
  // ---- LAUNCH-KIT: welcome steps end on inviting (owner 17 Dec) ----
  // Past 75%, one card on your own profile: "Bring the people who come to your shows", Share my invite link (the phone's
  // share sheet, or the link copied) and Not now. Either answer is kept on the account (POST /referral/welcome), so it is
  // asked once and never again, on any device.
  let inviteMounting = false;
  async function mountInvite() {
    if (inviteMounting || document.querySelector(".profile-invite")) return;
    inviteMounting = true;
    let data = null;
    try { const response = await fetch(`${api}/referral`, { credentials: "include", cache: "no-store" }); if (response.ok) data = await response.json(); } catch {}
    inviteMounting = false;
    if (!data || data.welcomed || !/^https:\/\/danzstak\.com\/\?ref=[A-HJ-NP-Z2-9]{6}$/.test(String(data.link || ""))) return;
    const box = document.createElement("section"); box.className = "profile-invite"; box.setAttribute("aria-labelledby", "profileInviteTitle");
    const title = document.createElement("h2"); title.id = "profileInviteTitle"; title.textContent = say("Bring the people who come to your shows");
    const note = document.createElement("p"); note.className = "profile-invite__note"; note.textContent = say("Your invite link is ready. Send it to the people who come to your shows.");
    const status = document.createElement("p"); status.className = "profile-invite__status"; status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    const actions = document.createElement("div"); actions.className = "profile-invite__actions";
    const share = document.createElement("button"); share.type = "button"; share.className = "profile-invite__share"; share.dataset.iconLayout = "label"; share.textContent = say("Share my invite link");
    const later = document.createElement("button"); later.type = "button"; later.className = "profile-invite__later"; later.dataset.iconLayout = "label"; later.textContent = say("Not now");
    const answer = async value => {
      try { await fetch(`${api}/referral/welcome`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answer: value }) }); } catch {}
      setTimeout(() => box.remove(), value === "shared" ? 1200 : 0);
    };
    share.addEventListener("click", async () => {
      status.textContent = "";
      if (navigator.share) {
        try { await navigator.share({ title: "DanzStak", text: say("Join me on DanzStak. My invite code: {code}").replace("{code}", data.code), url: data.link }); answer("shared"); }
        catch (error) { if (error?.name !== "AbortError") { try { await navigator.clipboard.writeText(data.link); status.textContent = say("Link copied."); answer("shared"); } catch {} } }
        return;
      }
      try { await navigator.clipboard.writeText(data.link); status.textContent = say("Link copied."); answer("shared"); } catch { status.textContent = data.link; }
    });
    later.addEventListener("click", () => answer("later"));
    actions.append(share, later);
    box.append(title, note, actions, status);
    const started = Date.now();
    (function place() {
      const anchor = document.querySelector(".profile-tabs") || document.querySelector(".profile-actions");
      if (!anchor) { if (Date.now() - started < 10000) setTimeout(place, 200); return; }
      if (!document.querySelector(".profile-invite")) anchor.insertAdjacentElement("afterend", box);
    })();
  }
  window.danzstakProfileProgress = { progress, landing, PARTS, LAND_IN_MIX_AT, askReferralCheck };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountCard); else mountCard();
  // REFERRAL: once your own profile passes 75%, the server is asked to count you for the friend whose invite code you
  // joined with (it reads your profile itself and counts you once; nothing happens if nobody brought you).
  let referralAsked = false;
  async function askReferralCheck() {
    if (referralAsked) return;
    try {
      const profile = await ownProfile();
      if (!profile || profile.isOwner === false || !progress(profile).landInMix) return;
      referralAsked = true;
      await fetch(`${api}/referral/check`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}" });
    } catch { referralAsked = false; }
  }
  // After Save in Edit profile the card catches up (or goes away at 75%).
  window.addEventListener("danzstak:profile-saved", () => { mountCard(); askReferralCheck(); });
})();
