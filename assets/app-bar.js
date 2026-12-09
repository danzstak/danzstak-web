"use strict";
// One top bar on every page (fix-it 18, owner 2026-11-17): the same slim bar everywhere — logo, search, Pivot, bell, SYNC.
// - Tool pages (Bazaar, Booking, EPK, Record shops, shop, Moving Day): their header becomes that bar. The old desktop
//   link rows go; the Bazaar's "Bazaar / My Shop" links become tabs under the bar.
// - Mix / Music HQ / Events keep their search box and bell and gain the SYNC icon.
// - The orange install arrow leaves the header (Menu → Install DanzStak, only when the browser offers it).
// - Pivot (directive F15j, owner 2026-11-19: "the Pivot button has gone from the top header"): an orange icon between
//   Search and the bell on every page (Mix and Profile have it in their markup; it opens Moving Day there). On the other
//   pages it goes to Mix with ?pivot=open, which opens Moving Day (pivot.js). The Menu keeps its Pivot item too.
(() => {
  const t = value => window.danzstakTranslate?.(value) || value;
  const icons = {
    back: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>',
    bell: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    sync: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"/></svg>',
    // Lucide refresh-cw (ISC), the same paths as icon-buttons.js "refresh" (pages without icon-buttons.js need it inline).
    pivot: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
    download: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>'
  };
  function iconLink(className, href, label, svg) {
    const a = document.createElement("a");
    a.className = `ds-app-bar-icon ${className}`; a.href = href; a.innerHTML = svg;
    a.setAttribute("aria-label", t(label)); a.title = t(label);
    return a;
  }

  // ---- tool pages ----
  // Audit 36 B1 (directive F6): every page's header becomes the same bar: [← back] logo, search box, Pivot, bell, SYNC.
  // A page that needs Back marks its back link with data-app-back; its page title (an h1 in the header) moves below.
  function mountToolBar(header) {
    if (header.classList.contains("ds-app-bar")) return;
    header.classList.add("ds-app-bar");
    const back = header.querySelector("a[data-app-back]");
    if (back) {
      const label = back.getAttribute("aria-label") || back.textContent.trim() || "Back";
      back.className = "ds-app-bar-icon ds-app-bar-back"; back.innerHTML = icons.back;
      back.setAttribute("aria-label", t(label)); back.title = t(label);
      header.prepend(back);
    }
    let brand = header.querySelector("a[href*='feed.html']:not([data-app-back]), a.brand, a.market-brand, a.store-brand");
    if (!brand) { brand = document.createElement("a"); if (back) back.after(brand); else header.prepend(brand); }
    brand.className = "ds-app-bar-brand"; brand.setAttribute("href", "feed.html?view=feed"); brand.setAttribute("aria-label", t("DanzStak home"));
    brand.innerHTML = '<img src="assets/danzstak-d-icon.png" alt=""><span>DANZSTAK</span>'; // one logo on every bar
    header.querySelectorAll(":scope > h1").forEach(title => header.after(title));
    header.querySelectorAll(":scope > a.home").forEach(link => link.remove()); // the logo already goes home
    const nav = header.querySelector("nav");
    if (nav && /bazaar|store\.html/.test(nav.innerHTML) && document.body.matches(".bazaar-page, :has(.market-header)")) {
      nav.classList.add("ds-app-tabs"); nav.setAttribute("role", "tablist");
      nav.querySelectorAll("a").forEach(link => link.setAttribute("role", "tab"));
      header.after(nav);
    } else if (nav) nav.classList.add("ds-app-bar-links");
    // Any other loose header link (e.g. "Back to Settings") is replaced by the back arrow.
    header.querySelectorAll(":scope > a:not(.ds-app-bar-brand):not(.ds-app-bar-back)").forEach(link => link.remove());
    header.querySelectorAll(":scope > img").forEach(image => image.remove()); // a second, smaller logo (Tour Manager)
    const actions = document.createElement("div");
    actions.className = "ds-app-bar-actions";
    actions.append(iconLink("ds-app-bar-pivot", "feed.html?view=feed&pivot=open", "Pivot your data", icons.pivot), iconLink("ds-app-bar-bell", "feed.html#notifications", "Notifications", icons.bell), iconLink("ds-app-bar-sync", "messages.html", "SYNC", icons.sync));
    header.appendChild(actions);
    // top-search.js puts its search box in the header: it sits between the logo and the icons, like Mix's.
    const adoptSearch = () => { const search = header.querySelector(".ds-top-search-button, .top-search-toggle, [data-top-search]"); if (search && search.previousElementSibling !== brand) brand.after(search); return Boolean(search); };
    if (!adoptSearch()) new MutationObserver((records, observer) => { if (adoptSearch()) observer.disconnect(); }).observe(header, { childList: true, subtree: true });
  }

  // ---- Mix / Music HQ / Events (feed.html) ----
  function mountFeedBar(topbar) {
    if (topbar.querySelector(".ds-app-bar-sync")) return;
    topbar.classList.add("ds-feed-bar");
    const sync = iconLink("ds-app-bar-sync", "messages.html", "SYNC", icons.sync);
    sync.addEventListener("click", event => { const drawer = document.getElementById("messagesNav"); if (drawer) { event.preventDefault(); drawer.click(); } });
    const bell = topbar.querySelector(".header-notifications");
    (bell || topbar.lastElementChild).after(sync);
  }

  // ---- An in-page screen's ← (directive F13: an open Tribe has no "← Back to Tribes" box; the bar's arrow does it) ----
  // setBack(label, onBack, screen): the arrow sits first in the Mix bar while `screen` is on show and goes when it does
  // (a ResizeObserver sees the screen leave: closed, another tab, another workspace). System Back should do the same as
  // the arrow; that is the caller's history.
  // CI-FLAKE (2026-11-26, tribe-page.cjs): a Tribe opened straight from a link is drawn before this bar is mounted
  // (this script loads after feed-enhancements.js and mounts only after its session check), so setBack found no bar and
  // the ← never came. A request made too early is kept and applied when the bar mounts; feed-enhancements.js leaves one
  // in window.danzstakAppBarPending when this script hasn't run yet.
  let screenBack = null, screenWatch = null, pendingBack = null;
  function setBack(label, onBack, screen) {
    const bar = document.querySelector("header.topbar.ds-feed-bar");
    if (!bar) { pendingBack = { label, onBack, screen }; return; }
    pendingBack = null;
    if (!screenBack) {
      screenBack = document.createElement("button"); screenBack.type = "button";
      screenBack.className = "ds-app-bar-icon ds-app-bar-back ds-app-bar-screen-back"; screenBack.innerHTML = icons.back;
      screenBack.addEventListener("click", () => screenBack.onBack?.());
    }
    screenBack.onBack = onBack; screenBack.setAttribute("aria-label", t(label)); screenBack.title = t(label);
    if (screenBack.parentElement !== bar) bar.prepend(screenBack);
    screenWatch?.disconnect();
    const paint = () => { const shown = Boolean(screen?.isConnected && screen.getClientRects().length); screenBack.hidden = !shown; bar.classList.toggle("ds-has-screen-back", shown); };
    paint();
    if (screen) { screenWatch = new ResizeObserver(paint); screenWatch.observe(screen); }
  }
  function clearBack() {
    pendingBack = null;
    screenWatch?.disconnect(); screenWatch = null;
    screenBack?.parentElement?.classList.remove("ds-has-screen-back"); screenBack?.remove();
  }
  // Called once the Mix bar exists: a ← asked for before it (here or by a page script that ran first) goes on now.
  function applyPendingBack() {
    const early = pendingBack || window.danzstakAppBarPending;
    window.danzstakAppBarPending = null;
    if (early) setBack(early.label, early.onBack, early.screen);
  }
  window.danzstakAppBar = Object.freeze({ setBack, clearBack });

  // ---- Menu: Pivot (also in the bar) and Install ----
  function mountMenu() {
    const menu = document.getElementById("mobileNavMenu");
    if (!menu || menu.querySelector(".menu-pivot")) return;
    const anchor = menu.querySelector("a[data-feature='Settings']");
    const pivot = document.createElement("a");
    pivot.href = "#pivot"; pivot.className = "menu-pivot"; pivot.setAttribute("data-pivot-trigger", "");
    pivot.innerHTML = '<span class="menu-icon" data-menu-icon="refresh" aria-hidden="true"></span><span class="menu-label"></span>';
    pivot.querySelector(".menu-label").textContent = t("Pivot your data");
    pivot.addEventListener("click", event => event.preventDefault());
    const install = document.createElement("a");
    install.href = "#install"; install.className = "menu-install"; install.hidden = true;
    install.innerHTML = '<span class="menu-icon" aria-hidden="true">' + icons.download + '</span><span class="menu-label"></span>';
    install.querySelector(".menu-label").textContent = t("Install DanzStak");
    // One install item (owner 2026-11-18): the browser's one-tap install where offered, the Add to Home Screen steps on iPhone/iPad.
    install.addEventListener("click", event => {
      event.preventDefault();
      void (async () => {
        if (window.danzstakIsAppleMobile !== true && typeof window.danzstakRequestInstall === "function") {
          const result = await window.danzstakRequestInstall();
          if (result === "accepted" || result === "dismissed") return;
          if (result === "installed") { window.danzstakShowFeedback?.(t("DanzStak is already installed on this device."), { timeout: 4000 }); return; }
        }
        // No one-tap install here (iPhone/iPad, or the browser didn't offer it): show the steps.
        window.danzstakOpenInstallHelp?.();
      })();
    });
    if (anchor) { anchor.before(pivot); anchor.before(install); } else menu.append(pivot, install);
    window.danzstakIcons?.enhance?.(pivot);
    // Show "Install DanzStak" only while the browser offers installation (pwa.js toggles its own hidden button).
    // Only write when it changes: writing `hidden` fires this observer again (a same-value write still counts).
    const standalone = (() => { try { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch { return false; } })();
    const appleNeedsSteps = () => !standalone && window.danzstakIsAppleMobile === true && typeof window.danzstakOpenInstallHelp === "function";
    // Owner 2026-11-18: always offer "Install DanzStak" until it is installed, for members who don't know how to add a PWA.
    const sync = () => { const button = document.querySelector(".install-app-button"), next = standalone || ((!button || button.hidden) && !appleNeedsSteps() && typeof window.danzstakOpenInstallHelp !== "function"); if (install.hidden !== next) install.hidden = next; };
    sync();
    const button = document.querySelector(".install-app-button");
    if (button) new MutationObserver(sync).observe(button, { attributes: true, attributeFilter: ["hidden"] });
    else new MutationObserver((records, observer) => { if (document.querySelector(".install-app-button")) { observer.disconnect(); sync(); new MutationObserver(sync).observe(document.querySelector(".install-app-button"), { attributes: true, attributeFilter: ["hidden"] }); } }).observe(document.body, { childList: true });
  }

  // Public pages (Privacy, Terms) get the bar only for members who are signed in; visitors keep the plain legal header.
  const signedInOnly = document.currentScript?.hasAttribute("data-signed-in-only");
  async function signedIn() {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch("https://api.danzstak.com/auth/session", { credentials: "include", cache: "no-store", signal: controller.signal });
      return response.ok && (await response.json().catch(() => ({}))).authenticated === true;
    } catch { return false; }
    finally { clearTimeout(timer); }
  }

  // A public, pitch or past-version EPK is only the EPK: no search, bell or SYNC over it (owner 9 Dec: "the search bar should
  // not be there in the sent EPK").
  const epkOnly = () => document.body.dataset.topSearch === "epk" && [...new URLSearchParams(location.search).keys()].some(key => ["id", "share", "outreach", "version"].includes(key));
  async function start() {
    if (epkOnly()) { document.querySelector("body > header")?.remove(); return; }
    if (signedInOnly && !(await signedIn())) return;
    document.body.classList.add("ds-has-app-bar");
    const topbar = document.querySelector("header.topbar");
    if (topbar) { mountFeedBar(topbar); applyPendingBack(); mountMenu(); return; }
    const header = document.querySelector("body > header");
    if (header) mountToolBar(header);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => void start(), { once: true }); else void start();
})();
