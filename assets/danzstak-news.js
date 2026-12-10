"use strict";
// DanzStak News (owner 9 Dec 2026: "danzstak should be putting out a newsletter every 7-10 days"; chose opted-in only,
// Sigmund drafts and the owner sends). DanzStak's official account has a fan list like any member's
// (fan-list.mjs, member "danzstak"): a member says yes in one tap, here, and can stop any time.
// - NEWS-ALL (owner 9 Dec: "every member gets a newsletter", "every member receives DanzStak's"): on by default. Outside
//   Europe a member who was never on the list is added on their next visit to Mix and told once, with how to stop.
//   In Europe (the EU, UK and Switzerland need a yes; a Europe/ time zone counts) Mix asks once instead
//   ("Get DanzStak news?" Yes / Not now). Anyone who stopped stays off: the server never adds them back.
// - Edit profile: a "DanzStak news" switch (any [data-danzstak-news] element), on or off at once.
(() => {
  const API = "https://api.danzstak.com", SOURCE = { member: "danzstak" }, ASKED = "danzstak_news_asked";
  const t = text => String(window.danzstakTranslate?.(text) || text);
  async function api(path, options = {}) {
    const response = await fetch(API + path, { credentials: "include", cache: "no-store", ...options, ...(options.body ? { headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || ""), { status: response.status });
    return data;
  }
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const language = () => (document.documentElement.lang || navigator.language || "en").slice(0, 2);
  const status = () => api(`/fans/me?member=${SOURCE.member}`);
  const join = () => api("/fans/join", { method: "POST", body: JSON.stringify({ ...SOURCE, language: language() }) });
  const leave = () => api("/fans/me", { method: "POST", body: JSON.stringify(SOURCE) });
  const autoJoin = () => api("/fans/join", { method: "POST", body: JSON.stringify({ ...SOURCE, language: language(), auto: true }) });
  // Europe asks first: any Europe/ time zone, plus the Atlantic islands that belong to EU countries.
  const inEurope = () => { try { return /^(Europe\/|Atlantic\/(Canary|Madeira|Azores|Faroe|Reykjavik))/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ""); } catch { return true; } };
  const asked = () => { try { return localStorage.getItem(ASKED) === "1"; } catch { return false; } };
  const markAsked = () => { try { localStorage.setItem(ASKED, "1"); } catch { /* private mode: asked again next visit */ } };
  const WHAT = "Every 7-10 days: new on DanzStak, stories from The Signal, shows and finds from the Bazaar. Stop any time.";

  // The card arrives a moment after Mix, above the posts. Never move the page under a finger: once the member has
  // touched, scrolled or typed, it waits for the next visit (not marked as asked).
  let touched = false;
  for (const type of ["pointerdown", "touchstart", "keydown", "wheel", "scroll"]) addEventListener(type, () => { touched = true; }, { once: true, passive: true, capture: true });
  async function mixCard() {
    const feed = document.getElementById("feed");
    if (!feed || asked()) return;
    let me;
    try { me = await status(); } catch { return; } // signed out or offline: nothing
    if (me.joined || me.own || me.off) { markAsked(); return; }
    if (!inEurope()) { await autoNote(feed); return; }
    if (touched) return;
    const card = el("section", "ds-news-card");
    card.setAttribute("aria-labelledby", "dsNewsTitle");
    const title = el("h2", "ds-news-card__title", t("Get DanzStak news?")); title.id = "dsNewsTitle";
    const note = el("p", "ds-news-card__note", t(WHAT));
    const row = el("div", "ds-news-card__row");
    const yes = el("button", "ds-btn ds-btn--go ds-news-card__yes", t("Yes, send me DanzStak news")); yes.type = "button";
    const no = el("button", "ds-btn ds-btn--quiet ds-news-card__no", t("Not now")); no.type = "button";
    const line = el("p", "ds-news-card__line"); line.setAttribute("role", "status");
    row.append(yes, no);
    card.append(title, note, row, line);
    yes.addEventListener("click", async () => {
      yes.disabled = no.disabled = true;
      try { await join(); markAsked(); row.remove(); note.remove(); title.textContent = t("You're on DanzStak's list."); line.textContent = t("Stop any time: Edit profile → DanzStak news, or the link in every email."); }
      catch (error) { yes.disabled = no.disabled = false; line.textContent = window.danzstakFriendlyError?.(error, t("That didn't go through. Try again in a moment.")) || t("That didn't go through. Try again in a moment."); }
    });
    no.addEventListener("click", () => { markAsked(); card.remove(); });
    // Never move what is on screen: above the posts only when none have drawn yet; otherwise just below the bottom
    // edge of the screen, before the first post that starts there, or after Mix when every post is in view.
    const below = [...feed.querySelectorAll(".post")].find(post => post.getBoundingClientRect().top > innerHeight);
    if (!feed.querySelector(".post")) feed.before(card);
    else if (below) below.before(card);
    else feed.after(card);
  }

  // Outside Europe: added once, then told once how to stop. A failed join tries again next visit.
  async function autoNote(feed) {
    let done;
    try { done = await autoJoin(); } catch { return; }
    markAsked();
    if (!done.joined) return;
    const card = el("section", "ds-news-card ds-news-card--note"); card.setAttribute("role", "status");
    card.append(el("p", "ds-news-card__title", t("You get DanzStak news")), el("p", "ds-news-card__note", t("Every 7-10 days: new on DanzStak, stories from The Signal, shows and finds from the Bazaar. Stop any time: Edit profile → DanzStak news, or the link in every email.")));
    const ok = el("button", "ds-btn ds-btn--quiet ds-news-card__no", t("OK")); ok.type = "button";
    ok.addEventListener("click", () => card.remove());
    card.append(ok);
    const below = [...feed.querySelectorAll(".post")].find(post => post.getBoundingClientRect().top > innerHeight);
    if (!feed.querySelector(".post")) feed.before(card); else if (below) below.before(card); else feed.after(card);
  }

  async function paintSwitch(box) {
    if (box.dataset.ready) return;
    box.dataset.ready = "1";
    const note = el("p", "ds-news-switch__note", t(WHAT));
    const button = el("button", "ds-btn-tonal ds-news-switch__button"); button.type = "button";
    const line = el("p", "ds-news-switch__line"); line.setAttribute("role", "status");
    box.replaceChildren(note, button, line);
    let on = false;
    const draw = () => { button.textContent = t(on ? "Stop DanzStak news" : "Get DanzStak news"); button.setAttribute("aria-pressed", String(on)); };
    button.disabled = true; button.textContent = "…";
    try { on = Boolean((await status()).joined); } catch { line.textContent = t("That didn't go through. Try again in a moment."); }
    button.disabled = false; draw();
    button.addEventListener("click", async () => {
      button.disabled = true;
      try { if (on) await leave(); else await join(); on = !on; markAsked(); line.textContent = t(on ? "You're on DanzStak's list." : "Done. No more DanzStak news."); }
      catch (error) { line.textContent = window.danzstakFriendlyError?.(error, t("That didn't go through. Try again in a moment.")) || t("That didn't go through. Try again in a moment."); }
      button.disabled = false; draw();
    });
  }
  const switches = () => document.querySelectorAll("[data-danzstak-news]").forEach(paintSwitch);
  new MutationObserver(switches).observe(document.documentElement, { childList: true, subtree: true });
  const start = () => { mixCard(); switches(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
