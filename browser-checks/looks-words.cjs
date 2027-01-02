"use strict";
// Words you can read in Afterhours, Zine and Studio (owner 1 Jan 2027: "Fix EPK builder", with the faint words on other pages).
// A member can pick one of four looks. Backstage is read in Day and at Night by other checks; nobody had read the other three,
// and Support and SYNC had white words on white in Afterhours. This finds every page that loads the looks by itself, so a page
// added later is read too, and in each of the three looks holds that:
//   - every word on the page reads at 4.5:1 (3:1 for large type), what is typed in a field and its example text too, and so
//     does every pop-up and folded part, opened in turn;
//   - the icons and words of the top bar stand out from it at 3:1.
// On a phone and on a computer: The Stage shows a line on a computer that a phone leaves out, and it was dark on black.
// Signed out, with empty answers: signed-in pages are in night-highlights.cjs, the EPK builder in epk-builder-look.cjs.
// Run: DANZSTAK_BASE_URL=http://127.0.0.1:8017 node browser-checks/looks-words.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { reader } = require("../scripts/read-labels.cjs");

const base = (process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8017").replace(/\/$/, ""), channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge";
const root = path.join(__dirname, ".."), looks = ["afterhours", "zine", "studio"];
const pages = ["", "sync/"].flatMap(folder => fs.readdirSync(path.join(root, folder)).filter(name => name.endsWith(".html")).map(name => folder + name)).filter(name => /assets\/ds-looks\.js/.test(fs.readFileSync(path.join(root, name), "utf8")));
// Opened bare, these two go to another page at once: a shop needs its member, and the old store address is the Bazaar's.
const elsewhere = { "store.html": "/bazaar.html" }, asks = { "shop.html": "?member=11111111-1111-4111-8111-111111111111" };
assert.ok(pages.length >= 55, `the pages that load the looks were found (${pages.length})`);

const shop = { shop: { name: "Night Shift", description: "Tapes and shirts from the van.", published: true, products: [{ productId: "p1", title: "Tour shirt", priceCents: 2500, shippingCents: 500, available: true, description: "Black, all sizes." }] } };
// Runs in the page: the page's words, then each pop-up and folded part opened in turn, then the top bar's icons.
const readPage = () => {
  const shown = el => el.getClientRects().length && el.getBoundingClientRect().width > 3 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const worded = el => !el.closest("svg,option,script,style,noscript,:disabled,[aria-disabled=true],.epk-preview,.sigmund-panel,.ds-look-art") && [...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim());
  const faint = new Set(); let count = 0;
  const words = (scope, where) => { for (const el of scope.querySelectorAll("*")) { if (!worded(el) || !shown(el)) continue; const read = window.__worstLabel(el); if (!read) continue; count += 1; if (read.short > 0.005) faint.add(`${where}"${read.text}" (${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}) ${read.ratio.toFixed(2)}:1, ${read.ink} on rgb(${read.ground})`); }
    for (const el of scope.querySelectorAll("input,textarea,select")) {
      if (/^(checkbox|radio|file|hidden|range|color|submit|button|image)$/.test(el.type) || el.closest(":disabled,.epk-preview,.sigmund-panel") || !shown(el)) continue;
      for (const [part, colour] of [["typed", getComputedStyle(el).color], ["example", el.placeholder ? getComputedStyle(el, "::placeholder").color : ""]]) {
        if (!colour) continue; const stand = document.createElement("span"); stand.textContent = part; stand.style.cssText = `display:block;width:80px;height:20px;background:${getComputedStyle(el).backgroundColor};font-size:15px;font-weight:400`; stand.style.setProperty("color", colour, "important"); el.parentElement.append(stand);
        const read = window.__worstLabel(stand); stand.remove(); if (!read) continue; count += 1; if (read.short > 0.005) faint.add(`${where}${part} text in ${el.id ? `#${el.id}` : el.name || el.className || el.type} ${read.ratio.toFixed(2)}:1, ${read.ink} on rgb(${read.ground})`);
      }
    } };
  words(document.body, "");
  for (const part of document.querySelectorAll('dialog,details:not([open]),.edit-profile-panel,[role="dialog"]')) {
    if (part.closest(".epk-preview,.sigmund-panel")) continue;
    const back = []; for (let up = part; up && up !== document.body; up = up.parentElement) { if (up.hidden) { up.hidden = false; back.push(() => { up.hidden = true; }); } if (up.tagName === "DETAILS" && !up.open) { up.open = true; back.push(() => { up.open = false; }); } }
    if (part.tagName === "DIALOG" && !part.open) { part.showModal(); back.push(() => part.close()); }
    for (const inner of part.querySelectorAll("[hidden]")) { inner.hidden = false; back.push(() => { inner.hidden = true; }); }
    words(part, `${part.id ? `#${part.id}` : `${part.tagName.toLowerCase()}.${String(part.className).split(" ")[0]}`}: `);
    back.reverse().forEach(undo => undo());
  }
  const parts = colour => (colour.match(/[\d.]+/g) || []).map(Number), light = ([r, g, b]) => [.2126, .7152, .0722].reduce((sum, weight, at) => { const v = [r, g, b][at] / 255; return sum + weight * (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0);
  for (const el of document.querySelectorAll(":is(header.topbar,header.ds-app-bar,.profile-app-header,.ds-appbar,.chat-header) :is(a,button)")) {
    const icon = el.querySelector("svg"), label = el.textContent.trim(); if (!shown(el) || (!icon && !label) || el.querySelector("img")) continue;
    // What the icon sits on: the nearest painted ground, or both ends of a fade.
    let grounds = null; for (let up = el; up && !grounds; up = up.parentElement) { const css = getComputedStyle(up), fade = css.backgroundImage.match(/rgba?\([^)]+\)/g), solid = parts(css.backgroundColor); if (fade) grounds = fade.map(parts); else if (css.backgroundColor.startsWith("rgb") && (solid.length < 4 || solid[3] > .6)) grounds = [solid]; }
    count += 1; const ink = light(parts(getComputedStyle(icon && shown(icon) ? icon : el).color)), ratio = Math.min(...(grounds || [[255, 255, 255]]).map(ground => { const under = light(ground); return (Math.max(ink, under) + .05) / (Math.min(ink, under) + .05); }));
    if (ratio < 2.995) faint.add(`top bar: "${el.getAttribute("aria-label") || label}" ${ratio.toFixed(2)}:1`);
  }
  return { faint: [...faint], count };
};

(async () => {
  const browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true }), bad = []; let read = 0;
  const check = async name => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light", serviceWorkers: "block", reducedMotion: "reduce", locale: "en-US", bypassCSP: true }), page = await context.newPage();
    await page.route("**/*", route => {
      const at = new URL(route.request().url()); if (at.origin === new URL(base).origin) return route.continue();
      if (at.hostname !== "api.danzstak.com") return route.abort();
      const headers = { "access-control-allow-origin": new URL(base).origin, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE" };
      return route.fulfill(route.request().method() === "OPTIONS" ? { status: 204, headers } : { status: 200, contentType: "application/json", headers, body: JSON.stringify(at.pathname.startsWith("/marketplace/shop/") ? shop : {}) });
    });
    await page.addInitScript(() => { try { localStorage.setItem("danzstak_device_prompt_seen", "1"); if (!localStorage.getItem("danzstak_look")) localStorage.setItem("danzstak_look", "afterhours"); } catch {} });
    await page.goto(`${base}/${name}${asks[name] || ""}`, { waitUntil: "load" }); await page.waitForTimeout(350);
    const at = new URL(page.url()).pathname; assert.ok(at.endsWith(elsewhere[name] || `/${name}`), `${name} stayed open, got ${at}`); if (elsewhere[name]) return context.close();
    await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" }); await page.evaluate(reader);
    for (const look of looks) {
      // The same step as tapping the look in Edit profile, so one visit reads all three.
      assert.equal(await page.evaluate(id => { window.danzstakLooks.set(id); return document.documentElement.dataset.look; }, look), look, `${name} wears ${look}`);
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        const { faint, count } = await page.evaluate(readPage); read += count;
        assert.ok(count > 0, `${name} ${look} ${width}px: words were read`);
        for (const line of faint) bad.push(`${name} ${look}: ${line}`);
      }
    }
    await context.close();
  };
  try { const queue = [...pages]; await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await check(queue.shift()); })); }
  finally { await browser.close(); }
  assert.deepEqual([...new Set(bad)], [], "every word and every top bar icon reads in Afterhours, Zine and Studio");
  console.log(`Looks words checks passed: ${pages.length} pages in Afterhours, Zine and Studio, ${read} words and top bar icons read, pop-ups and folded parts opened.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
