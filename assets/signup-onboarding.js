"use strict";
// Owner directive 2026-11-16: no "DanzStak member" placeholder names. New members choose their name and
// username before using DanzStak, then are offered SYNC: save the app and verify the number. Without registering,
// SYNC works for text only (calls, video and voice messages need a registered device).
(() => {
  const API = "https://api.danzstak.com";
  const PLACEHOLDER_NAMES = new Set(["danzstak member", ""]);
  const DEVICE_PROMPT_KEY = "danzstak_device_prompt_seen", DEVICE_DUE_KEY = "danzstak_device_prompt_due";
  // Owner 2026-11-17: also any account with no @username, or whose "name" is really an email address, names itself on its next visit.
  const needsName = profile => profile?.isOwner === true && (PLACEHOLDER_NAMES.has(String(profile.name || "").trim().toLowerCase()) || String(profile.name || "").includes("@") || !String(profile.handle || "").trim() || /^danzstak-member/i.test(String(profile.handle || "")));
  const t = value => window.danzstakTranslate?.(value) || value;
  const suggestHandle = name => String(name || "").normalize("NFKD").replace(/[^\w.]+/g, "").replace(/_/g, "").toLowerCase().slice(0, 24);

  function style() {
    if (document.getElementById("dsOnboardStyle") || document.querySelector('link[href*="signup-onboarding.css"]')) return;
    const s = document.createElement("style"); s.id = "dsOnboardStyle";
    s.textContent = `.ds-onboard{max-width:min(420px,calc(100vw - 24px));width:100%;border:0;border-radius:16px;padding:22px 20px;background:#0b0b0c;color:#ededea;font:inherit}
.ds-onboard::backdrop{background:rgba(5,5,6,.82)}
.ds-onboard h2{margin:0 0 6px;font-size:1.35rem;font-weight:900;letter-spacing:-.02em}
.ds-onboard p{margin:0 0 14px;color:#b9bcc4;line-height:1.4}
.ds-onboard label{display:grid;gap:6px;margin:0 0 12px;font-weight:700;font-size:.9rem}
.ds-onboard input{min-height:46px;padding:0 12px;border:1px solid #2e2f34;border-radius:10px;background:#16171a;color:#fff;font:inherit;font-size:1rem}
.ds-onboard input:focus{outline:2px solid #ff5a1f;outline-offset:1px;border-color:#ff5a1f}
.ds-onboard .ds-news-tick{display:flex;align-items:center;gap:10px;min-height:44px;font-weight:500;font-size:.9rem;cursor:pointer}.ds-onboard .ds-news-tick input{width:22px;height:22px;margin:0;flex:none;accent-color:#15803d}
.ds-onboard .ds-at{display:flex;align-items:center;gap:0}.ds-onboard .ds-at span{padding:0 10px;color:#8b8f99}
.ds-onboard .ds-row{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:6px}
.ds-onboard button{min-height:46px;padding:0 18px;border-radius:10px;border:1px solid #2e2f34;background:transparent;color:#ededea;font:inherit;font-weight:800;cursor:pointer}
.ds-onboard button.ds-go{background:var(--ds-btn-go,#15803d);border-color:var(--ds-btn-go,#15803d);color:#fff}
.ds-onboard button:disabled{opacity:.5;cursor:wait}
.ds-onboard .ds-err{min-height:1.2em;margin:0 0 6px;color:#ff8a6b;font-size:.88rem}
.ds-onboard .ds-kicker{font:700 .72rem/1 ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;color:#ff5a1f;margin:0 0 10px}
.ds-onboard .ds-steps{display:grid;gap:10px;margin:0 0 16px;padding:0;list-style:none;counter-reset:ds-step}
.ds-onboard .ds-stays-on{margin:-4px 0 16px;padding:10px 12px;border-radius:12px;background:rgba(21,128,61,.1);color:inherit;font-size:14px;line-height:1.45}
.ds-onboard .ds-row--stack{flex-direction:column-reverse;align-items:stretch}
.ds-onboard .ds-steps li{display:flex;align-items:center;gap:12px;color:#ededea;font-weight:700;line-height:1.3;counter-increment:ds-step}
.ds-onboard .ds-steps li::before{content:counter(ds-step);display:grid;place-items:center;flex:0 0 28px;height:28px;border-radius:50%;background:#ff5a1f;color:#0b0b0c;font-weight:900}`;
    document.head.append(s);
  }

  // NEWS-ALL (owner 9 Dec: "every member receives DanzStak's"): a new member gets DanzStak News. In Europe (the EU, UK
  // and Switzerland need a yes) the name step shows one line, ticked, that they can untick; elsewhere it is on, and
  // Mix tells them once how to stop. Never blocks sign-up: a failed join is tried again from Mix.
  const europe = () => { try { return /^(Europe\/|Atlantic\/(Canary|Madeira|Azores|Faroe|Reykjavik))/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ""); } catch { return true; } };
  function news(choice) {
    const language = (document.documentElement.lang || navigator.language || "en").slice(0, 2);
    if (choice === false) { try { localStorage.setItem("danzstak_news_asked", "1"); } catch { /* asked again in Mix */ } return; }
    fetch(API + "/fans/join", { method: "POST", credentials: "include", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ member: "danzstak", language, ...(choice === "auto" ? { auto: true } : {}) }) }).catch(() => {});
  }
  function nameStep(profile) {
    return new Promise(resolve => {
      style();
      const d = document.createElement("dialog"); d.className = "ds-onboard"; d.setAttribute("aria-labelledby", "dsOnboardTitle");
      d.innerHTML = `<p class="ds-kicker">${t("Welcome to DanzStak")}</p><h2 id="dsOnboardTitle">${t("What should people call you?")}</h2>
<p>${t("Your name and username show on your posts, your EPK and in SYNC. People find you by them.")}</p>
<form method="dialog" novalidate><label>${t("Name")}<input name="name" autocomplete="name" maxlength="80" required></label>
<label>${t("Username")}<span class="ds-at"><span>@</span><input name="handle" autocomplete="username" maxlength="24" pattern="[A-Za-z0-9._]{3,24}" required></span></label>
${europe() ? `<label class="ds-news-tick"><input type="checkbox" name="news" checked> <span>${t("We'll email you DanzStak News every week or two. Untick if you don't want it.")}</span></label>` : ""}
<p class="ds-err" role="alert"></p><div class="ds-row"><button class="ds-go" type="submit">${t("Continue")}</button></div></form>`;
      document.body.append(d);
      const form = d.querySelector("form"), name = form.elements.name, handle = form.elements.handle, err = d.querySelector(".ds-err"), go = d.querySelector(".ds-go");
      let handleTouched = false;
      handle.addEventListener("input", () => { handleTouched = true; });
      name.addEventListener("input", () => { if (!handleTouched) handle.value = suggestHandle(name.value); });
      d.addEventListener("cancel", event => event.preventDefault()); // a name is required
      form.addEventListener("submit", async event => {
        event.preventDefault(); err.textContent = "";
        const chosen = name.value.trim(), user = handle.value.trim();
        if (chosen.length < 2 || chosen.toLowerCase() === "danzstak member" || chosen.includes("@")) { err.textContent = t("Enter the name you want people to see."); name.focus(); return; }
        if (!/^[A-Za-z0-9._]{3,24}$/.test(user) || /^danzstak[-_.]?member/i.test(user)) { err.textContent = t("Username: 3–24 letters, numbers, dots or underscores."); handle.focus(); return; }
        go.disabled = true;
        try {
          const response = await fetch(API + "/profiles", { method: "POST", credentials: "include", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: chosen, handle: user }) });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(t(data.error || "That didn't save. Try again."));
          window.danzstakCurrentProfile = data.profile || { ...profile, name: chosen, handle: user };
          news(form.elements.news ? form.elements.news.checked : "auto");
          window.dispatchEvent(new CustomEvent("danzstak:profile-name-chosen", { detail: window.danzstakCurrentProfile }));
          d.close(); d.remove(); resolve(true);
        } catch (error) { err.textContent = error.message; go.disabled = false; }
      });
      d.showModal(); name.focus();
    });
  }

  // DanzStak looks (owner 2026-12-02: "a couple different looks to danzstak that users can choose when signing up").
  // One tap changes the whole of DanzStak behind the dialog; Edit profile changes it any time.
  function lookStep() {
    if (!window.danzstakLooks) return Promise.resolve();
    return new Promise(resolve => {
      style();
      const d = document.createElement("dialog"); d.className = "ds-onboard ds-onboard--look"; d.setAttribute("aria-labelledby", "dsLookTitle");
      d.innerHTML = `<p class="ds-kicker"></p><h2 id="dsLookTitle"></h2><p></p><div data-look-slot></div><div class="ds-row"><button type="button" class="ds-go" data-look-done></button></div>`;
      d.querySelector(".ds-kicker").textContent = t("Your look");
      d.querySelector("h2").textContent = t("Pick your look");
      d.querySelector("h2 + p").textContent = t("It changes all of DanzStak. Change it any time in Edit profile.");
      d.querySelector("[data-look-slot]").replaceWith(window.danzstakLooks.picker());
      d.querySelector("[data-look-done]").textContent = t("Continue");
      document.body.append(d);
      const done = () => { d.close(); d.remove(); resolve(); };
      d.querySelector("[data-look-done]").addEventListener("click", done);
      d.addEventListener("cancel", event => { event.preventDefault(); done(); });
      d.showModal();
    });
  }

  // Owner 2026-11-19: "when users sign up they will be in their browsers the app should tell users to save sync to their
  // device and verify the number … it needs to be easy". One SYNC step with both parts and one button: SYNC's own page
  // offers the app first (where SYNC's manifest applies), then goes straight into "Text me a code". Inside the installed
  // SYNC app only the number is left to verify. Without it SYNC works for text only.
  function deviceStep() {
    try { if (localStorage.getItem(DEVICE_PROMPT_KEY) === "1") return; localStorage.setItem(DEVICE_PROMPT_KEY, "1"); } catch {}
    style();
    const inSyncIcon = location.pathname.startsWith("/sync/") && (window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true);
    const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "") || navigator.maxTouchPoints > 1;
    const steps = [...(inSyncIcon ? [] : [phone ? "Save the SYNC app to your home screen" : "Save the SYNC app to this computer"]), "Verify your number with a text code"];
    const d = document.createElement("dialog"); d.className = "ds-onboard"; d.setAttribute("aria-labelledby", "dsDeviceTitle");
    d.innerHTML = `<p class="ds-kicker">SYNC</p><h2 id="dsDeviceTitle"></h2><p></p><ol class="ds-steps"></ol><p class="ds-stays-on"></p>
<div class="ds-row ds-row--stack"><button type="button" data-later></button><button type="button" class="ds-go" data-now></button></div>`;
    d.querySelector("h2").textContent = t("Set up SYNC on this device");
    d.querySelector("h2 + p").textContent = t("Texting works right away. For calls, video calls and voice messages:");
    d.querySelector(".ds-steps").replaceChildren(...steps.map(step => { const item = document.createElement("li"); item.textContent = t(step); return item; }));
    // Owner 2026-12-02: "make it clear when signing up to export sync to its own app and let it stay awake".
    d.querySelector(".ds-stays-on").textContent = t(inSyncIcon ? "SYNC stays on: signed in and ringing for calls and messages, even when it's closed, until you log out." : "SYNC becomes its own app with its own icon. It stays on: signed in and ringing for calls and messages, even when it's closed, until you log out.");
    d.querySelector("[data-later]").textContent = t("Later — text only");
    d.querySelector("[data-now]").textContent = t("Set up SYNC");
    document.body.append(d);
    d.querySelector("[data-later]").addEventListener("click", () => { d.close(); d.remove(); });
    d.querySelector("[data-now]").addEventListener("click", () => { d.close(); d.remove(); location.href = `/sync/?${inSyncIcon ? "" : "install=1&"}device=register`; });
    d.showModal();
  }

  // Someone who has a name: SYNC's step left over from sign-up, else the first job, else Sigmund for Chrome. One of them a visit.
  async function later(name) {
    let due = false; try { due = localStorage.getItem(DEVICE_DUE_KEY) === "1"; } catch {}
    if (due && !/^\/epk(\.html)?\/?$/.test(location.pathname) && !/[?&](invite|invited)=/.test(location.search)) {
      try { localStorage.removeItem(DEVICE_DUE_KEY); } catch {}
      deviceStep(); return;
    }
    if (due || await (window.danzstakSigmundFirstJob?.offer(name) || "")) return;
    void window.danzstakSigmundStore?.offer();
  }

  async function start() {
    try {
      const response = await fetch(API + "/profiles", { credentials: "include", cache: "no-store" });
      if (!response.ok) return; // signed out: nothing to do
      const profile = (await response.json()).profile || {};
      if (!needsName(profile)) void later(profile.name); // a name already: only what's left to do or tell
      if (!needsName(profile)) return;
      // Rampify conversion (spec cd50acec): the account exists now, so count the sign-up once per browser, label only.
      try { if (!localStorage.getItem("danzstak_signup_counted") && window.danzstakConversion?.("signup")) localStorage.setItem("danzstak_signup_counted", "1"); } catch {}
      await nameStep(profile);
      await lookStep();
      // Answer to join (owner 2026-11-18): a call invitee is walked through device verification by call-invite.js.
      // The first job comes first (owner 27 Dec 2026: "somebody to open the box and get to work"); SYNC's step right after a "Not now", or on their
      // next visit when they went to do the job. Sigmund for Chrome waits for another visit: one ask from him at a time.
      const asked = await (window.danzstakSigmundFirstJob?.offer() || "");
      if (asked === "go") { try { localStorage.setItem(DEVICE_DUE_KEY, "1"); } catch {} return; }
      if (!/[?&](invite|invited)=/.test(location.search)) deviceStep();
      if (!asked) void window.danzstakSigmundStore?.offer(); // waits until the window above is closed
    } catch { /* never block the page on a network error */ }
  }
  window.danzstakSignupOnboarding = { needsName, suggestHandle, lookStep };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})();
