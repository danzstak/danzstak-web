"use strict";
// REFERRAL (owner 2026-12-17: "bring a 1 friend get 1 credit bring 3 get 5 credits. make a invite code").
// The Control Panel's Invite friends card and Menu → Invite friends at 320/360/390/430/1280px in English, and 390px in
// Italian: the code, the link, Copy and Share as 44px buttons that answer a tap at the centre of their icon, the
// owner's progress words ("1 of 3 friends · 4 more credits at 3"), words that read clearly, nothing sideways. The
// landing page carries ?ref= (and a typed code) through Sign Up, refuses a code that isn't one, and labels the field in
// the visitor's language. The bell says "Ana joined with your code: 1 booking email credit" and opens the card.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const me = "11111111-1111-4111-8111-111111111111", CODE = "K7M4QX", LINK = `https://danzstak.com/?ref=${CODE}`;
const state = { code: CODE, link: LINK, friends: 1, credits: 1, goal: 3, nextAt: 3, nextCredits: 4, done: false };
const want = {
  "en-US": { title: "Invite friends", count: "1 of 3 friends · 4 more credits at 3", copied: "Link copied.", label: "Invite code (optional)", bell: "Ana joined with your code: 1 booking email credit" },
  "it-IT": { title: "Invita amici", count: "1 di 3 amici · altri 4 crediti a 3", copied: "Link copiato.", label: "Codice invito (facoltativo)", bell: "Ana è entrato con il tuo codice: 1 credito email di booking" }
};
const widths = [320, 360, 390, 430, 1280];
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
// WCAG contrast of two "rgb(r, g, b)" colours.
const contrast = (a, b) => {
  const lum = rgb => { const [r, g, bl] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05);
};

(async () => {
  const browser = await launch(), failures = [];
  const context = async (width, locale, extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, locale, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, ...extra });
    await ctx.addInitScript(l => {
      try { Object.defineProperty(navigator, "languages", { get: () => [l] }); localStorage.setItem("danzstak_device_reminder_seen", String(Date.now())); } catch {}
      window.__shared = []; window.__copied = [];
      Object.defineProperty(navigator, "share", { configurable: true, value: async data => { window.__shared.push(data); } });
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async text => { window.__copied.push(text); } } });
    }, locale);
    return ctx;
  };
  const tapCentre = async (page, selector, touch) => {
    // Bring it on screen first: the Control Panel card sits below the fold, and a tap off screen lands on nothing.
    const point = await page.$eval(selector, node => { node.scrollIntoView({ block: "center", inline: "nearest" }); const target = node.querySelector("svg") || node; const r = target.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (touch) await page.touchscreen.tap(point.x, point.y); else await page.mouse.click(point.x, point.y);
  };
  // What every panel must show, wherever it is.
  const checkPanel = async (page, root, label, words, width) => {
    const fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
    const seen = await page.evaluate(selector => {
      const panel = document.querySelector(selector), r = panel.getBoundingClientRect();
      const box = node => { const b = node.getBoundingClientRect(); return { w: b.width, h: b.height, left: b.left, right: b.right }; };
      const bg = getComputedStyle(panel).backgroundImage.match(/rgba?\([^)]+\)/g) || [getComputedStyle(panel).backgroundColor];
      const colour = sel => getComputedStyle(panel.querySelector(sel)).color;
      return {
        title: panel.querySelector(".referral__title")?.textContent, code: panel.querySelector(".referral__code-value")?.textContent, link: panel.querySelector(".referral__link")?.value,
        count: panel.querySelector(".referral__count")?.textContent, copy: box(panel.querySelector(".referral__copy")), share: box(panel.querySelector(".referral__share")),
        bar: panel.querySelector(".referral__bar")?.getAttribute("aria-valuenow"), inside: r.left >= -0.5 && r.right <= innerWidth + 0.5, sideways: document.documentElement.scrollWidth - innerWidth,
        stops: bg, colours: { title: colour(".referral__title"), lead: colour(".referral__lead"), count: colour(".referral__count"), note: colour(".referral__note"), code: colour(".referral__code-value") }
      };
    }, root);
    fail(seen.title === words.title, `title reads "${seen.title}"`);
    fail(seen.code === CODE && seen.link === LINK, `code ${seen.code}, link ${seen.link}`);
    fail(seen.count === words.count, `progress reads "${seen.count}"`);
    fail(seen.bar === "1", `the bar says ${seen.bar} of 3`);
    fail(seen.copy.h >= 44 && seen.share.h >= 44 && seen.copy.w >= 44 && seen.share.w >= 44, `Copy ${seen.copy.w}×${seen.copy.h}, Share ${seen.share.w}×${seen.share.h}`);
    fail(seen.copy.right <= width + 0.5 && seen.share.right <= width + 0.5, "the buttons stay on screen");
    fail(seen.inside && seen.sideways <= 0, `inside the screen, sideways ${seen.sideways}px`);
    for (const [name, colour] of Object.entries(seen.colours)) for (const stop of seen.stops) fail(contrast(colour, stop) >= 4.5, `${name} ${colour} on ${stop} is ${contrast(colour, stop).toFixed(2)}:1`);
    // A tap at the centre of each icon: Copy copies the link and says so; Share hands the link to the share sheet.
    await tapCentre(page, `${root} .referral__copy`, width < 760); await page.waitForTimeout(250);
    const copied = await page.evaluate(selector => ({ copied: window.__copied.slice(), status: document.querySelector(`${selector} .referral__status`)?.textContent }), root);
    fail(copied.copied.at(-1) === LINK && copied.status === words.copied, `Copy: ${JSON.stringify(copied)}`);
    await tapCentre(page, `${root} .referral__share`, width < 760); await page.waitForTimeout(250);
    const shared = await page.evaluate(() => window.__shared.slice());
    fail(shared.length === 1 && shared[0].url === LINK && shared[0].text.includes(CODE), `Share: ${JSON.stringify(shared)}`);
  };

  try {
    // ---- the Control Panel card ----
    for (const [locale, words] of Object.entries(want)) for (const width of widths) {
      if (locale === "it-IT" && width !== 390) continue;
      const label = `Control Panel ${locale} ${width}px`, ctx = await context(width, locale), page = await ctx.newPage(), errors = [];
      page.on("pageerror", error => errors.push(String(error)));
      await page.route("https://api.danzstak.com/**", route => {
        const p = new URL(route.request().url()).pathname;
        if (p === "/referral") return json(route, state);
        if (p === "/profiles") return json(route, { profile: { memberId: me, name: "Mary", handle: "mary", isOwner: true } });
        if (p === "/auth/session") return json(route, { authenticated: true, user: { sub: me } });
        return json(route, {});
      });
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      try { await page.waitForSelector("#dashInvite:not([hidden]) .referral__code-value", { timeout: 20000 }); }
      catch { failures.push(`${label}: no Invite friends card`); await ctx.close(); continue; }
      await checkPanel(page, "#dashInvite", label, words, width);
      if (errors.length) failures.push(`${label}: page errors ${errors.join(" | ")}`);
      await ctx.close();
    }
    // Signed out: no card. Server trouble: a plain line and Try again.
    for (const [status, expectCard] of [[401, false], [503, true]]) {
      const ctx = await context(390, "en-US"), page = await ctx.newPage();
      await page.route("https://api.danzstak.com/**", route => new URL(route.request().url()).pathname === "/referral" ? json(route, { error: "x" }, status) : json(route, {}));
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
      const shown = await page.$eval("#dashInvite", node => ({ hidden: node.hidden, text: node.textContent }));
      if (shown.hidden === expectCard) failures.push(`Control Panel ${status}: card ${shown.hidden ? "hidden" : "shown"}`);
      if (status === 503 && !/Try again/.test(shown.text)) failures.push("Control Panel 503: no Try again");
      await ctx.close();
    }

    // ---- Menu → Invite friends (Mix) ----
    for (const [locale, words] of Object.entries(want)) for (const width of widths) {
      if (locale === "it-IT" && width !== 390) continue;
      const label = `Menu ${locale} ${width}px`, ctx = await context(width, locale), page = await ctx.newPage(), errors = [];
      page.on("pageerror", error => errors.push(String(error)));
      await page.route("https://api.danzstak.com/**", route => {
        const p = new URL(route.request().url()).pathname;
        if (p === "/referral") return json(route, state);
        if (p === "/auth/session") return json(route, { authenticated: true, user: { sub: me, email: "me@example.test" } });
        if (p === "/profiles") return json(route, { profile: { memberId: me, name: "Mary", handle: "mary", isOwner: true, cloudProfile: true } });
        if (p === "/secure-posts") return json(route, { posts: [] });
        return json(route, {});
      });
      await page.goto(`${base}/feed.html`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(800);
      const opened = await page.evaluate(() => { const toggle = document.querySelector("[data-menu-toggle], .menu-toggle, #menuToggle, button[aria-controls='appMenu']"); toggle?.click(); return Boolean(toggle); });
      await page.waitForTimeout(400);
      const entry = await page.$("#menuInviteFriends");
      if (!entry) { failures.push(`${label}: no Invite friends in the menu`); await ctx.close(); continue; }
      const row = await page.$eval("#menuInviteFriends", node => { const r = node.getBoundingClientRect(); return { h: r.height, text: node.textContent.trim(), visible: r.width > 0 && r.height > 0 }; });
      const after = await page.$eval("#menuInviteFriends", node => { let prev = node.previousElementSibling; return prev ? prev.textContent.trim() : ""; });
      if (!/^(How DanzStak works|Come funziona DanzStak)/.test(after)) failures.push(`${label}: Invite friends isn't right under How DanzStak works (after "${after}")`);
      if (opened && row.visible) {
        if (row.h < 44) failures.push(`${label}: the menu row is ${row.h}px tall`);
        if (row.text !== words.title) failures.push(`${label}: the menu row reads "${row.text}"`);
        await tapCentre(page, "#menuInviteFriends .menu-label", width < 760);
      } else await page.evaluate(() => document.getElementById("menuInviteFriends").click());
      try { await page.waitForSelector("dialog.referral-dialog[open] .referral__code-value", { timeout: 15000 }); }
      catch { failures.push(`${label}: Invite friends didn't open`); await ctx.close(); continue; }
      await checkPanel(page, "dialog.referral-dialog[open] .referral", label, words, width);
      const close = await page.$eval("dialog.referral-dialog .referral__close", node => { const r = node.getBoundingClientRect(); return { w: r.width, h: r.height, label: node.getAttribute("aria-label") }; });
      if (close.w < 44 || close.h < 44) failures.push(`${label}: close is ${close.w}×${close.h}px`);
      await tapCentre(page, "dialog.referral-dialog .referral__close", width < 760); await page.waitForTimeout(300);
      if (await page.$("dialog.referral-dialog[open]")) failures.push(`${label}: a centre tap on close didn't close it`);
      if (errors.length) failures.push(`${label}: page errors ${errors.join(" | ")}`);
      await ctx.close();
    }

    // ---- the landing page: ?ref= and a typed code go with Sign Up ----
    for (const [locale, words] of Object.entries(want)) for (const width of widths) {
      if (locale === "it-IT" && width !== 390) continue;
      for (const how of ["link", "typed", "bad"]) {
        if (how !== "link" && width !== 390) continue;
        const label = `landing ${how} ${locale} ${width}px`, ctx = await context(width, locale), page = await ctx.newPage(), errors = [];
        page.on("pageerror", error => errors.push(String(error)));
        let signup = "";
        await page.route("https://api.danzstak.com/**", route => {
          const url = new URL(route.request().url()), p = url.pathname;
          if (p === "/auth/signup") { signup = url.href; return route.fulfill({ status: 200, contentType: "text/html", body: "<p>signup</p>" }); }
          if (p === "/auth/session") return json(route, { authenticated: false }, 401);
          if (p === "/auth/legal-acceptance") return json(route, { accepted: true }, 201);
          return json(route, p === "/signup/status" ? { open: true, left: 100 } : {});
        });
        await page.goto(`${base}/${how === "link" ? `?src=press&ref=${CODE.toLowerCase()}` : ""}`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector("#inviteCode", { timeout: 15000 });
        await page.waitForTimeout(600);
        const field = await page.evaluate(() => { const input = document.getElementById("inviteCode"), r = input.getBoundingClientRect(); return { value: input.value, label: document.querySelector('label[for="inviteCode"]')?.textContent.trim(), h: r.height, right: r.right, sideways: document.documentElement.scrollWidth - innerWidth }; });
        if (field.label !== words.label) failures.push(`${label}: the field is labelled "${field.label}"`);
        if (field.h < 44 || field.right > width + 0.5 || field.sideways > 0) failures.push(`${label}: field ${field.h}px tall, right ${field.right}, sideways ${field.sideways}`);
        if (how === "link" && field.value !== CODE) failures.push(`${label}: the link's code isn't in the field ("${field.value}")`);
        if (how === "typed") await page.fill("#inviteCode", "k7m4 qx");
        if (how === "bad") await page.fill("#inviteCode", "ABC");
        await page.check("#legalAgreement");
        await tapCentre(page, "#signupBtn", width < 760);
        await page.waitForTimeout(1200);
        if (how === "bad") {
          const status = await page.$eval("#sessionStatus", node => node.textContent);
          if (signup || !/invite code/i.test(status) && !/codice invito/i.test(status)) failures.push(`${label}: a code that isn't one went through (${signup}) or wasn't explained ("${status}")`);
        } else {
          const sent = signup ? new URL(signup).searchParams : null;
          if (!sent || sent.get("ref") !== CODE) failures.push(`${label}: Sign Up went to "${signup}" without ref=${CODE}`);
          if (how === "link" && sent?.get("src") !== "press") failures.push(`${label}: the src tag was lost`);
        }
        if (errors.length) failures.push(`${label}: page errors ${errors.join(" | ")}`);
        await ctx.close();
      }
    }

    // ---- the bell ----
    for (const [locale, words] of Object.entries(want)) {
      const label = `bell ${locale}`, ctx = await context(390, locale), page = await ctx.newPage();
      const notice = { type: "referral", quantity: 1, name: "Ana", memberId: "22222222-2222-4222-8222-222222222222", picture: "", preview: "", createdAt: new Date(Date.now() - 600e3).toISOString(), unread: true };
      await page.route("https://api.danzstak.com/**", route => {
        const p = new URL(route.request().url()).pathname;
        if (p === "/auth/session") return json(route, { authenticated: true, user: { sub: me, email: "me@example.test" } });
        if (p === "/engagement-notifications") return json(route, { notifications: [notice] });
        if (p === "/notifications") return json(route, { notifications: [] });
        if (p === "/profiles") return json(route, { profile: { memberId: me, name: "Mary", handle: "mary", isOwner: true, cloudProfile: true } });
        return json(route, {});
      });
      await page.goto(`${base}/feed.html#notifications`, { waitUntil: "domcontentloaded" });
      try { await page.waitForSelector('.notification-row[data-kind="referral"]', { timeout: 20000 }); }
      catch { failures.push(`${label}: no referral notice`); await ctx.close(); continue; }
      const row = await page.$eval('.notification-row[data-kind="referral"]', node => ({ text: node.querySelector(".ds-row__text")?.textContent.trim(), href: node.querySelector(".ds-row__target")?.getAttribute("href") || "", h: node.getBoundingClientRect().height }));
      if (row.text !== words.bell) failures.push(`${label}: reads "${row.text}"`);
      if (!/dashboard\.html#dashInvite$/.test(row.href)) failures.push(`${label}: opens "${row.href}"`);
      if (row.h < 44) failures.push(`${label}: row ${row.h}px tall`);
      await ctx.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("Referral: the Control Panel card and Menu → Invite friends at 320-1280px, English and Italian (code, link, 44px Copy and Share answering a centre tap, the owner's progress words, clear words); signed out no card, trouble gives Try again; ?ref= and a typed code go with Sign Up, a bad code is explained; the bell line opens the card.");
})().catch(error => { console.error(error.message || error); process.exit(1); });
