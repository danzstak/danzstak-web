"use strict";
// Owner 14 Dec, his profile at 360px with "Posts" cut to "sts": "you can get them all on one frame without having to scroll
// left and right"; then "info is info all over the world". At 320/360/390/430px in English, Italian, French and Spanish,
// with the Shop tab showing (the longest row) and for a visitor without one, plus 1280px:
// - the pill row never scrolls sideways and every pill sits inside the screen;
// - every word shows whole inside its pill (nothing clipped), on one line;
// - every pill is at least 44px high and 44px wide, and a tap on its centre selects it;
// - About reads Info in Italian, French and Spanish, and Shop is in the page's language.
// Run: DANZSTAK_BASE_URL=http://127.0.0.1:8135 node browser-checks/profile-tabs-fit.cjs   (CAPTURE=dir for screenshots)
const { chromium } = require("playwright");
const path = require("node:path");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8135").replace(/\/$/, "");
const me = "11111111-1111-4111-8111-111111111111", them = "22222222-2222-4222-8222-222222222222";
const locales = { en: "en-US", it: "it-IT", fr: "fr-FR", es: "es-ES" };
const about = { en: "About", it: "Info", fr: "Info", es: "Info" };
const shop = { en: "Shop", it: "Negozio", fr: "Boutique", es: "Tienda" };

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  const runs = [];
  for (const lang of Object.keys(locales)) for (const width of [320, 360, 390, 430]) runs.push({ owner: true, width, lang }, { owner: false, width, lang });
  runs.push({ owner: true, width: 1280, lang: "en" }, { owner: true, width: 1280, lang: "es" });
  try {
    for (const run of runs) {
      const { owner, width, lang } = run, label = `${owner ? "owner with a shop" : "visitor"} ${width}px ${lang}`;
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: width < 600, hasTouch: width < 600, locale: locales[lang], serviceWorkers: "block" });
      const page = await context.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://api.danzstak.com/**", route => {
        const p = new URL(route.request().url()).pathname;
        const body = p === "/auth/session" ? { authenticated: true, user: { sub: me, email: "a@example.test" } }
          : p === "/profiles" ? { profile: owner ? { memberId: me, name: "DanzStak", handle: "danzstak", isOwner: true, cloudProfile: true } : { memberId: them, name: "Night Shift", handle: "nightshift", isOwner: false, cloudProfile: true, friendStatus: "friends" } }
          : p === "/secure-posts" ? { posts: [] }
          : p === "/marketplace/shop" && owner ? { shop: { id: "member-shop", name: "DanzStak Shop", description: "Records.", status: "published", products: [] } }
          : p.startsWith("/marketplace/shop") ? null : {};
        if (body === null) return route.fulfill({ status: 404, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify({ error: "No shop yet" }) });
        return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
      });
      try {
        await page.goto(`${base}/profile.html${owner ? "" : "?member=" + them}`, { waitUntil: "domcontentloaded" });
        await page.locator('.profile-tabs [data-profile-tab="Posts"][aria-selected="true"]').waitFor({ timeout: 15000 });
        if (owner) await page.locator('.profile-tabs [data-profile-tab="More"]:not([hidden])').waitFor({ timeout: 10000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(600);
        const row = await page.evaluate(() => {
          const nav = document.querySelector(".profile-tabs");
          const pills = [...nav.querySelectorAll("[data-profile-tab]")].filter(el => el.getClientRects().length).map(el => {
            const box = el.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(el);
            const text = range.getBoundingClientRect(), lines = range.getClientRects().length;
            return { name: el.dataset.profileTab, word: el.textContent.trim(), left: box.left, right: box.right, width: box.width, height: box.height, textLeft: text.left, textRight: text.right, lines };
          });
          return { scroll: nav.scrollWidth - nav.clientWidth, pageOverflow: document.documentElement.scrollWidth > innerWidth, pills, viewport: innerWidth };
        });
        if (row.scroll > 0) failures.push(`${label}: the tab row scrolls sideways by ${row.scroll}px`);
        if (row.pageOverflow) failures.push(`${label}: the page scrolls sideways`);
        if (row.pills.length !== (owner ? 6 : 5)) failures.push(`${label}: ${row.pills.length} tabs showing`);
        for (const pill of row.pills) {
          if (pill.left < -0.5 || pill.right > row.viewport + 0.5) failures.push(`${label}: ${pill.word} runs off the screen (${Math.round(pill.left)}–${Math.round(pill.right)})`);
          if (pill.textLeft < pill.left - 0.5 || pill.textRight > pill.right + 0.5) failures.push(`${label}: "${pill.word}" is cut off in its pill`);
          if (pill.lines > 1) failures.push(`${label}: "${pill.word}" breaks onto ${pill.lines} lines`);
          if (pill.height < 44 || pill.width < 44 - 0.5) failures.push(`${label}: ${pill.word} is ${Math.round(pill.width)}x${Math.round(pill.height)}px, under 44px`);
        }
        const aboutWord = row.pills.find(p => p.name === "About")?.word;
        if (aboutWord !== about[lang]) failures.push(`${label}: About reads "${aboutWord}"`);
        if (owner) { const shopWord = row.pills.find(p => p.name === "More")?.word; if (shopWord !== shop[lang]) failures.push(`${label}: the Shop tab reads "${shopWord}"`); }
        if (process.env.CAPTURE && [320, 360, 1280].includes(width)) await page.screenshot({ path: path.join(process.env.CAPTURE, `profile-tabs-fit-${owner ? "owner" : "visitor"}-${lang}-${width}.png`), clip: { x: 0, y: 0, width, height: 844 } });
        // A tap on each pill's centre selects it (the last one too, at the right edge).
        for (const name of ["About", owner ? "More" : "Videos", "Posts"]) {
          const box = await page.locator(`.profile-tabs [data-profile-tab="${name}"]`).boundingBox();
          const x = box.x + box.width / 2, y = box.y + box.height / 2;
          const hit = await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest("[data-profile-tab]")?.dataset.profileTab || "", [x, y]);
          if (hit !== name) { failures.push(`${label}: the centre of ${name} is covered (${hit || "nothing"})`); continue; }
          if (width < 600) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
          await page.locator(`.profile-tabs [data-profile-tab="${name}"][aria-selected="true"]`).waitFor({ timeout: 5000 }).catch(() => failures.push(`${label}: a centre tap on ${name} didn't select it`));
          const scrolled = await page.evaluate(() => document.querySelector(".profile-tabs").scrollLeft);
          if (scrolled) failures.push(`${label}: the row slid ${scrolled}px after tapping ${name}`);
        }
      } catch (error) { failures.push(`${label}: ${String(error.message || error).split("\n")[0]}`); }
      if (errors.length) failures.push(`${label}: page errors ${errors.join(" | ")}`);
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(`Profile tabs in one frame: ${failures.length} problem(s)\n- ${failures.join("\n- ")}`); process.exit(1); }
  console.log("Profile tabs in one frame passed at 320/360/390/430px in English, Italian, French and Spanish, owner with a shop and visitor, and 1280px: no sideways scroll, every word whole on one line, 44px pills that select on a centre tap, About as Info and Shop in each language.");
})();
