"use strict";

const api = "https://api.danzstak.com";
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const resetPasswordBtn = document.getElementById("resetPasswordBtn");
const status = document.getElementById("sessionStatus");
const signupBtn = document.getElementById("signupBtn");
const legalConsent = document.getElementById("legalConsent");
const legalAgreement = document.getElementById("legalAgreement");
const legalVersion = "2026-10-26";

async function homeFetch(path, options = {}, timeoutMs = 10000) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(api + path, { ...options, signal: controller.signal }); }
  catch (error) { if (error?.name === "AbortError") throw new Error("DanzStak took too long to respond. Check your connection and try again."); throw new Error("DanzStak cannot connect right now. Check your connection and try again."); }
  finally { clearTimeout(timer); }
}

legalAgreement.addEventListener("change", () => {
  signupBtn.disabled = !legalAgreement.checked;
});

// GROWTH part 3 (owner 2026-12-06): where a visitor came from (?src=, or ?from= on older links) is kept for this visit
// only (sessionStorage, no cookie) and goes with Sign Up and the waitlist, where the server adds 1 to that tag's count.
const visitSource = (() => {
  const params = new URLSearchParams(location.search), tag = String(params.get("src") || params.get("from") || "").trim().toLowerCase();
  if (/^[a-z0-9-]{1,24}$/.test(tag)) { try { sessionStorage.setItem("danzstak_src", tag); } catch { /* counted for this page only */ } return tag; }
  try { const kept = sessionStorage.getItem("danzstak_src") || ""; return /^[a-z0-9-]{1,24}$/.test(kept) ? kept : ""; } catch { return ""; }
})();
const withSource = href => { if (!visitSource || !href) return href; const url = new URL(href, location.href); url.searchParams.set("src", visitSource); return url.href; };

signupBtn.addEventListener("click", async () => {
  if (!legalAgreement.checked) {
    status.textContent = "You must agree to the Terms of Service and acknowledge the Privacy Policy before signing up.";
    status.hidden = false;
    legalAgreement.focus();
    return;
  }

  signupBtn.disabled = true;
  status.textContent = "Saving your agreement securely...";
  status.hidden = false;
  try {
    const response = await homeFetch("/auth/legal-acceptance", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: legalVersion, termsAccepted: true, privacyAcknowledged: true })
    });
    if (!response.ok) throw new Error("Agreement could not be saved");
    try { localStorage.setItem("danzstak_legal_acceptance", JSON.stringify({ version: legalVersion, acceptedAt: new Date().toISOString() })); }
    catch { /* The server cookie carries the confirmed agreement. */ }
    window.location.assign(withSource(signupBtn.dataset.signupUrl));
  } catch {
    status.textContent = "Your agreement could not be saved. Please try again.";
    signupBtn.disabled = false;
  }
});

// Doors open for 250 accounts (owner 2026-11-29). When every place is taken, Sign Up gives way to the waitlist;
// members still log in.
const waitlist = document.getElementById("waitlist");
const waitlistStatus = document.getElementById("waitlistStatus");
function showWaitlist() {
  if (!waitlist) return;
  waitlist.hidden = false;
  signupBtn.hidden = true;
  legalConsent.hidden = true;
  loginBtn.hidden = false;
}
waitlist?.addEventListener("submit", async event => {
  event.preventDefault();
  const field = document.getElementById("waitlistEmail"), button = document.getElementById("waitlistJoin");
  const email = field.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { waitlistStatus.textContent = "Enter a valid email address."; field.focus(); return; }
  button.disabled = true;
  waitlistStatus.textContent = "Saving…";
  try {
    const response = await homeFetch("/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, language: document.documentElement.lang || navigator.language || "en", ...(visitSource ? { source: visitSource } : {}) }) });
    if (!response.ok) throw new Error("waitlist");
    waitlistStatus.textContent = "You're on the list. We'll write once when places open.";
    field.value = ""; field.disabled = true;
  } catch { waitlistStatus.textContent = "That didn't save. Check your connection and try again."; button.disabled = false; }
});
async function checkPlaces(params) {
  // A let-in link from the waitlist (spec 49 part 4) carries a one-time pass: Sign Up stays open and takes it along,
  // so the server lets this person in even when every place is taken.
  const pass = params.get("pass") || "";
  if (/^[a-f0-9]{48}$/.test(pass) && signupBtn.dataset.signupUrl) {
    const url = new URL(signupBtn.dataset.signupUrl, location.href);
    url.searchParams.set("pass", pass);
    signupBtn.dataset.signupUrl = url.href;
    return;
  }
  if (params.get("signup") === "full") { showWaitlist(); return; }
  try {
    const response = await homeFetch("/signup/status", { method: "GET", cache: "no-store" }, 6000);
    const places = response.ok ? await response.json() : null;
    if (places?.open === false) { showWaitlist(); return; }
    // Say how many places are left while there are some (owner 2026-12-03: "do what it takes to get users").
    const left = Number(places?.left), shown = document.getElementById("signupPlaces");
    if (shown && Number.isInteger(left) && left > 0 && left <= 250 && !signupBtn.hidden) {
      const say = value => window.danzstakTranslate?.(value) || value;
      shown.textContent = say(left === 1 ? "Last place of 250 left. Sign up free." : "{n} of 250 places left. Sign up free.").replace("{n}", left);
      shown.hidden = false;
    }
  } catch { /* Unknown: leave Sign Up as it is; the server checks again. */ }
}

function showSession(loggedIn, message) {
  loginBtn.hidden = loggedIn;
  logoutBtn.hidden = !loggedIn;
  resetPasswordBtn.hidden = loggedIn;
  signupBtn.hidden = loggedIn;
  legalConsent.hidden = loggedIn;
  status.textContent = message;
  status.hidden = !message;
  if (message) status.scrollIntoView?.({ block: "center", behavior: "instant" });
}

function signInMessage(params) {
  if (params.get("legal") === "required") {
    return "Agree to the Terms of Service and acknowledge the Privacy Policy before signing up.";
  }
  if (params.get("signin") === "expired") {
    return "Sign-in took too long to finish. Tap Log In to try again.";
  }
  if (params.get("signin") === "failed") {
    return "Email or password is incorrect. Check both and try again.";
  }
  if (params.get("signin") === "unavailable") {
    return "Sign-in is temporarily unavailable. Please try again.";
  }
  return "";
}

// L1: "Sign in again to keep going" (session-guard.js) brings the member back to the page they were on.
function returnPage() {
  let path = "";
  try { path = sessionStorage.getItem("danzstak_return_to") || ""; sessionStorage.removeItem("danzstak_return_to"); } catch { return ""; }
  return /^\/(?:[a-z0-9-]+\.html|sync\/(?:index\.html)?)(?:\?[\w=&%.\-]*)?$/.test(path) && !/^\/index\.html/.test(path) ? "." + path : "";
}

async function checkSession() {
  const params = new URLSearchParams(location.search);
  // A gift code link (?gift=, F24) goes to Redeem a code, which keeps the code while the person signs in or signs up.
  const gift = String(params.get("gift") || "").replace(/[^0-9A-Za-z-]/g, "").slice(0, 24);
  if (gift) { location.replace(`redeem.html?code=${encodeURIComponent(gift)}`); return; }
  const issue = signInMessage(params);
  try {
    const response = await homeFetch("/auth/session", {
      method: "GET",
      credentials: "include",
      cache: "no-store"
    });

    if (response.status === 200) {
      const data = await response.json();

      if (data.authenticated === true) {
        try { sessionStorage.removeItem("danzstak_install_prompt_shown"); } catch { /* Optional device hint must not block sign-in. */ }
        if (issue) {
          showSession(true, issue + " Log out to use a different account.");
          return;
        }
        showSession(true, "");
        // Profile first (owner 2026-12-02): under 75% done, signing in lands on the profile; from 75%, in Mix.
        const back = returnPage();
        window.location.replace(back || (window.danzstakProfileProgress ? await window.danzstakProfileProgress.landing() : "feed.html"));
        return;
      }
    }

    if (response.status === 401) {
      showSession(false, issue || ""); // signed out: the landing page opens at the top, no status box (owner 2026-11-18)
      await checkPlaces(params);
      return;
    }

    showSession(false, "Unable to verify your session. Please try again.");
  } catch (error) {
    showSession(false, "Unable to check login. Please try again.");
  }
}

logoutBtn.addEventListener("click", async () => {
  let syncHere = false; try { syncHere = localStorage.getItem("danzstak_sync_app_installed") === "1"; } catch {} // SYNC closes too (owner 2026-12-02)
  const say = value => window.danzstakTranslate?.(value) || value;
  if (!(await window.danzstakConfirm(say(syncHere ? "SYNC closes too: calls and messages stop ringing on this phone until you sign in again." : "You will need to sign in again on this device."), { title: say(syncHere ? "Log out of DanzStak and close SYNC?" : "Log out of DanzStak?"), confirmLabel: say(syncHere ? "Log out and close SYNC" : "Log out"), danger: true }))) return;

  logoutBtn.disabled = true;

  try {
    await window.danzstakDisablePush?.().catch(() => false);
    const response = await homeFetch("/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });

    if (!response.ok) throw new Error("Logout failed");

    window.danzstakClearAccountData?.();
    showSession(false, "Logged out of your secure session.");
  } catch (error) {
    status.textContent = "Logout failed. Please try again.";
  } finally {
    logoutBtn.disabled = false;
  }
});

checkSession();
