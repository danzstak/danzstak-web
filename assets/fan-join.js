"use strict";
// NEWS part 1 (owner 8 Dec 2026): "Get emails from <act>" on an act's public EPK and on an artist's profile.
// - A signed-in member joins in one tap (their account email) and can leave from the same place.
// - Anyone else types an email and gets one link to confirm it; nothing is sent to them before that.
// - The artist sees, in the same place on their own EPK, how many are on their list. Counts only, never an address.
// Nothing is drawn until the server has answered, so it is never a dead button; a page with no list shows nothing.
(() => {
  const API = "https://api.danzstak.com";
  const t = (text, values = {}) => String(window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const language = () => String(document.documentElement.lang || navigator.language || "en").slice(0, 2).toLowerCase();

  async function api(path, options = {}) {
    const response = await fetch(API + path, { credentials: "include", cache: "no-store", ...options, ...(options.body ? { headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || ""), { status: response.status });
    return data;
  }
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const sorry = error => window.danzstakFriendlyError?.(error, t("That didn't go through. Try again in a moment.")) || error?.message || t("That didn't go through. Try again in a moment.");

  // ---- The EPK block: a small DanzStak card right under the Book button (or the pitch).
  function epkBlock(source, data, signedIn) {
    const box = el("section", "ds-fan-join"); box.dataset.noTranslate = "";
    box.setAttribute("aria-label", t("Emails from {act}", { act: data.act }));
    const status = el("p", "ds-fan-join-status"); status.setAttribute("role", "status");
    const draw = () => {
      box.replaceChildren();
      if (data.own) {
        box.append(el("p", "ds-fan-join-line", t("Your email list")));
        const count = el("p", "ds-fan-join-count", "…"); box.append(count);
        api("/fans/count").then(c => { count.textContent = t(c.fans === 1 ? "1 fan on your list" : "{count} fans on your list", { count: c.fans }) + (c.thisWeek ? " · " + t(c.thisWeek === 1 ? "1 new this week" : "{count} new this week", { count: c.thisWeek }) : ""); }).catch(() => { count.remove(); });
        return;
      }
      if (data.joined) {
        box.append(el("p", "ds-fan-join-line", t("You're on {act}'s list.", { act: data.act })));
        const leave = el("button", "ds-fan-join-quiet", t("Stop emails")); leave.type = "button";
        leave.addEventListener("click", async () => { leave.disabled = true; try { data = { ...data, ...await api("/fans/me", { method: "POST", body: JSON.stringify(source) }) }; draw(); } catch (error) { status.textContent = sorry(error); leave.disabled = false; } });
        box.append(leave, status);
        return;
      }
      if (data.pending) { box.append(el("p", "ds-fan-join-line", t("Check your email to confirm. The link works for 48 hours."))); return; }
      const go = el("button", "ds-fan-join-go", t("Get emails from {act}", { act: data.act })); go.type = "button";
      go.prepend(window.danzstakIcon?.("mail", { size: "sm" }) || "");
      box.append(go);
      go.addEventListener("click", async () => {
        if (signedIn) {
          go.disabled = true;
          try { data = { ...data, ...await api("/fans/join", { method: "POST", body: JSON.stringify({ ...source, language: language() }) }) }; draw(); }
          catch (error) { if (error.status === 401) { signedIn = false; go.disabled = false; go.click(); return; } status.textContent = sorry(error); go.disabled = false; }
          return;
        }
        // Signed out: the email field, in place of the button.
        const form = el("form", "ds-fan-join-form"); form.noValidate = true;
        const label = el("label", "ds-fan-join-label", t("Your email")); const input = el("input", "ds-fan-join-input");
        Object.assign(input, { type: "email", name: "email", autocomplete: "email", inputMode: "email", required: true, id: "dsFanJoinEmail" }); label.htmlFor = input.id;
        const send = el("button", "ds-fan-join-go", t("Send me a link")); send.type = "submit";
        const note = el("p", "ds-fan-join-note", t("We'll email you one link to confirm. Every email from {act} has an unsubscribe link.", { act: data.act }));
        form.append(label, input, send, note);
        input.addEventListener("input", () => { status.textContent = ""; });
        form.addEventListener("submit", async event => {
          event.preventDefault();
          const email = input.value.trim();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = t("Enter a valid email address."); input.focus(); return; }
          send.disabled = true;
          try { data = { ...data, ...await api("/fans/join", { method: "POST", body: JSON.stringify({ ...source, email, language: language() }) }) }; draw(); }
          catch (error) { status.textContent = sorry(error); send.disabled = false; }
        });
        go.replaceWith(form); input.focus();
      });
      box.append(status);
    };
    draw();
    return box;
  }

  async function onEpk(detail) {
    const query = new URLSearchParams(location.search), id = query.get("id");
    if (!id || query.get("share") || query.get("outreach") || query.get("version") || detail?.bookingShare || detail?.private) return;
    if (document.querySelector(".ds-fan-join")) return;
    const source = { epk: id };
    let data, signedIn = true;
    try { data = await api(`/fans/me?epk=${encodeURIComponent(id)}`); }
    catch (error) {
      if (error.status !== 401) return; // no list for this page, or the server isn't there yet: draw nothing
      signedIn = false; data = { act: detail?.kit?.artistName || "", joined: false };
    }
    if (!data.act) return;
    const box = epkBlock(source, data, signedIn);
    const book = document.querySelector("#epkPreview .epk-lean-book"), pitch = document.querySelector("#epkPreview .lead");
    const after = book || pitch;
    if (after) after.after(box); else document.querySelector("#epkPreview")?.prepend(box);
  }
  // epk-lean.js draws the Book button on the same event: wait a frame so it is there.
  window.addEventListener("danzstak:epk-loaded", event => requestAnimationFrame(() => onEpk(event.detail)));
  if (window.danzstakEpkLoaded) requestAnimationFrame(() => onEpk(window.danzstakEpkLoaded));

  // ---- The profile: an icon button in the visitor's action row, only on an artist's profile (the server says).
  let profileFor = "";
  async function onProfile(profile) {
    if (!profile || profile.isOwner || !/^[a-f0-9-]{36}$/.test(profile.memberId || "") || profileFor === profile.memberId) return;
    profileFor = profile.memberId;
    const source = { member: profile.memberId };
    let data;
    try { data = await api(`/fans/me?member=${encodeURIComponent(profile.memberId)}`); } catch { profileFor = ""; return; }
    const actions = document.querySelector(".profile-actions");
    if (!actions || data.own || !data.act) return;
    actions.querySelector(".profile-fan-action")?.remove();
    const button = el("button", "profile-fan-action"); button.type = "button";
    const draw = () => {
      const on = data.joined === true;
      window.danzstakIconButton?.(button, on ? "mail-fill" : "mail", t(on ? "Stop emails from {act}" : "Get emails from {act}", { act: data.act }), "quiet");
      button.dataset.state = on ? "joined" : "none"; button.setAttribute("aria-pressed", String(on));
    };
    draw();
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const on = data.joined === true;
        data = { ...data, ...(on ? await api("/fans/me", { method: "POST", body: JSON.stringify(source) }) : await api("/fans/join", { method: "POST", body: JSON.stringify({ ...source, language: language() }) })) };
        draw();
        window.danzstakShowFeedback?.(t(data.joined ? "You're on {act}'s list." : "No more emails from {act}.", { act: data.act }));
      } catch (error) { window.danzstakShowFeedback?.(sorry(error), { urgent: true }); }
      finally { button.disabled = false; }
    });
    // After Follow (or Add friend), before Message.
    const after = actions.querySelector(".profile-follow-action") || actions.querySelector(".profile-friend-action");
    if (after) after.insertAdjacentElement("afterend", button); else actions.prepend(button);
  }
  window.addEventListener("danzstak:profile-loaded", event => onProfile(event.detail || window.danzstakCurrentProfile));
  if (window.danzstakCurrentProfile) onProfile(window.danzstakCurrentProfile);
})();
