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
    window.location.assign(signupBtn.dataset.signupUrl);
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
    const response = await homeFetch("/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, language: document.documentElement.lang || navigator.language || "en" }) });
    if (!response.ok) throw new Error("waitlist");
    waitlistStatus.textContent = "You're on the list. We'll write once when places open.";
    field.value = ""; field.disabled = true;
  } catch { waitlistStatus.textContent = "That didn't save. Check your connection and try again."; button.disabled = false; }
});
// ACCT (owner 2026-11-30): a member who asked to delete the account lands here. Right after asking they see the day
// it is erased; when they log in during the 7 days they get a one-time pass (in the address after #) to keep it.
const accountLeaving = document.getElementById("accountLeaving");
function showAccountLeaving(params) {
  const mode = params.get("account");
  if (!accountLeaving || !["leaving", "requested"].includes(mode)) return false;
  const translate = text => window.danzstakTranslate?.(text) || text;
  const on = params.get("on") || "", date = /^\d{4}-\d{2}-\d{2}$/.test(on) ? new Date(on + "T12:00:00Z").toLocaleDateString(document.documentElement.lang || undefined, { day: "numeric", month: "long", year: "numeric" }) : "";
  const pass = (location.hash.match(/^#keep=([a-f0-9]{64})$/) || [])[1] || "";
  const note = document.getElementById("accountLeavingNote"), keep = document.getElementById("accountKeep"), state = document.getElementById("accountLeavingStatus");
  note.textContent = translate(mode === "requested" ? "You are signed out everywhere. Log in before {date} to keep your account." : "It will be erased on {date}. Keep it, or leave it and it goes.").replace("{date}", date || translate("the 7th day"));
  accountLeaving.hidden = false;
  requestAnimationFrame(() => accountLeaving.scrollIntoView({ block: "center" })); // it is the reason they are here: no hunting down the page
  if (pass) { history.replaceState(null, "", location.pathname + location.search); keep.hidden = false; }
  keep.addEventListener("click", async () => {
    keep.disabled = true; state.textContent = "";
    try {
      const response = await homeFetch("/account/deletion/keep", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pass }) });
      if (response.status === 410) { state.textContent = translate("That took too long. Log in again to keep your account."); keep.hidden = true; return; }
      if (!response.ok) throw new Error("keep");
      document.getElementById("accountLeavingTitle").textContent = translate("Your account is kept");
      note.textContent = translate("Nothing was erased. Log in to carry on."); keep.hidden = true;
    } catch { state.textContent = translate("That didn't save. Check your connection and try again."); keep.disabled = false; }
  });
  return true;
}

async function checkPlaces(params) {
  if (params.get("signup") === "full") { showWaitlist(); return; }
  try {
    const response = await homeFetch("/signup/status", { method: "GET", cache: "no-store" }, 6000);
    if (response.ok && (await response.json()).open === false) showWaitlist();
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
        window.location.replace(returnPage() || "feed.html");
        return;
      }
    }

    if (response.status === 401) {
      showSession(false, issue || ""); // signed out: the landing page opens at the top, no status box (owner 2026-11-18)
      showAccountLeaving(params);
      await checkPlaces(params);
      return;
    }

    showSession(false, "Unable to verify your session. Please try again.");
  } catch (error) {
    showSession(false, "Unable to check login. Please try again.");
  }
}

logoutBtn.addEventListener("click", async () => {
  if (!(await window.danzstakConfirm("You will need to sign in again on this device.", { title: "Log out of DanzStak?", confirmLabel: "Log out", danger: true }))) return;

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
