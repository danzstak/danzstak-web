"use strict";
// The EPK in chapters (owner 2026-12-06, with Def Nettle's EPK: "make the epk more like this"). A public EPK in the five
// looks at 320/390/430/1280 (390 in Italian):
// - every section (not the booking card) is a colour band, the tones cycling 0-3, edge to edge on a phone and a panel of
//   its own on a computer (rounded in the rounded looks), nothing wider than the screen;
// - the text keeps 4.5:1 on every band in every look (the band's colour worked out from the look's own colours);
// - the About heading says "Meet <act>" (Italian "Ecco <act>"), the headings are big (a long word steps down, never under 22px, and never runs off its band);
// - the members are cards, the socials big type, each link 44px.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const kit = (look, lineup = ["Ana - guitar", "Bo - bass", "Cy - drums"]) => ({
  artistName: "Night Shift", hometown: "Oakland", actType: "band", genres: ["punk"], look, shortPitch: "Oakland punk: loud and fast", shortBio: "Three people, one van, 400 shows since 2014.",
  lineup, releases: ["Record 1, LP, 2019, Label"], notableShows: ["Club 1, City - 2019", "Club 2, City - 2020"],
  musicLinks: [{ label: "Night Drive", url: "https://nightshift.bandcamp.com/track/night-drive" }], socialLinks: [{ label: "Instagram", url: "https://instagram.com/nightshift" }, { label: "Bandcamp", url: "https://nightshift.bandcamp.com" }],
  pressQuotes: [{ quote: "Loud and good.", source: "Mag" }], bookingName: "Ana", bookingEmail: "book@nightshift.example", publicDetails: { bookingEmail: true }
});
const luminance = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

(async () => {
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
  const failures = [];
  try {
    for (const look of ["techno", "punk", "metal", "house", "holiday"]) for (const [width, locale] of [[320, "en-US"], [390, "it-IT"], [430, "en-US"], [1280, "en-US"]]) {
      if (look !== "techno" && width !== 390 && width !== 1280) continue;
      const label = `${look} ${width}px ${locale}`;
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", hasTouch: width < 500, isMobile: width < 500, locale });
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.addInitScript(() => { try { sessionStorage.setItem("danzstak-epk-stinger-abc", "1"); } catch { /* no storage */ } });
      await page.route(`${baseUrl}/**`, route => {
        const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
      });
      await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit: kit(look), publicId: "abc" }, headers: { "access-control-allow-origin": baseUrl } }) : route.fulfill({ status: 401, json: {} }));
      try {
        await page.goto(`${baseUrl}/epk.html?id=abc`, { waitUntil: "domcontentloaded" });
        await page.locator(".epk-preview.epk-chapters section[data-chapter]").first().waitFor({ state: "visible", timeout: 15000 });
        const bands = await page.$$eval(".epk-preview .epk-body > section", (nodes) => {
          const preview = document.querySelector(".epk-preview").getBoundingClientRect();
          const rgb = value => (value.match(/[\d.]+/g) || []).slice(0, 3).map(Number).map(part => /^color\(/.test(value) ? Math.round(part * 255) : part); // color-mix() comes back as color(srgb 0-1 ...)
          return nodes.map(node => {
            const box = node.getBoundingClientRect(), style = getComputedStyle(node), tone = node.dataset.chapter;
            // The band's strongest colour, worked out the way the stylesheet mixes it.
            const probe = document.createElement("span"); node.append(probe);
            probe.style.backgroundColor = { 0: "var(--epk-ground)", 1: "color-mix(in srgb,var(--epk-accent) 34%,var(--epk-ground))", 2: "color-mix(in srgb,var(--epk-ink) 7%,var(--epk-ground))", 3: "color-mix(in srgb,var(--epk-accent) 22%,var(--epk-ground))" }[tone] || "transparent";
            const band = getComputedStyle(probe).backgroundColor; probe.remove();
            const h2 = node.querySelector(":scope > h2");
            return { key: node.dataset.epkSection, tone, left: Math.round(box.left - preview.left), right: Math.round(preview.right - box.right), width: Math.round(box.width), previewWidth: Math.round(preview.width), band: rgb(band), ink: rgb(style.color), padding: parseFloat(style.paddingLeft), gap: parseFloat(style.marginBottom), heading: h2?.textContent.trim() || "", headingFits: !h2 || h2.scrollWidth <= h2.clientWidth + 1 && h2.getBoundingClientRect().right <= box.right + 1, headingSize: h2 ? parseFloat(getComputedStyle(h2).fontSize) : 0 };
          });
        });
        const chapters = bands.filter(band => band.tone !== undefined);
        assert.ok(chapters.length >= 5, `${label}: ${chapters.length} chapters`);
        assert.deepEqual(chapters.slice(0, 4).map(band => band.tone), ["0", "1", "2", "3"], `${label}: the tones cycle (${chapters.map(band => band.tone)})`);
        assert.ok(!bands.find(band => band.key === "booking")?.tone, `${label}: the booking card keeps its own look`);
        for (const band of chapters) {
          if (width < 500) assert.ok(band.left <= 1 && band.right <= 1, `${label}: ${band.key} edge to edge (${band.left}/${band.right})`);
          else assert.ok(band.padding >= 32 && band.gap >= 12, `${label}: ${band.key} is a panel of its own (${band.padding}px in, ${band.gap}px apart; square looks stay square)`);
          const ratio = contrast(band.band, band.ink); assert.ok(ratio >= 4.5, `${label}: ${band.key} text ${ratio.toFixed(2)}:1 on its band (${band.band} / ${band.ink} tone ${band.tone})`);
          assert.ok(band.headingFits, `${label}: the ${band.key} heading fits its band`);
          assert.ok(band.headingSize >= 22, `${label}: ${band.key} heading is ${band.headingSize}px`);
        }
        assert.equal(chapters.find(band => band.key === "about")?.heading, locale === "it-IT" ? "Ecco Night Shift" : "Meet Night Shift", `${label}: About says Meet the act`);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: nothing wider than the screen`);
        const members = await page.$$eval('[data-epk-section="lineup"] li', items => items.map(item => { const box = item.getBoundingClientRect(); return { top: Math.round(box.top), width: box.width }; }));
        assert.ok(members.length === 3 && members[0].top === members[1].top, `${label}: the members are cards side by side`);
        const socials = await page.$$eval('[data-epk-section="follow"] a', links => links.map(link => ({ size: parseFloat(getComputedStyle(link).fontSize), height: link.getBoundingClientRect().height })));
        assert.ok(socials.length === 2 && socials.every(link => link.size >= 24 && link.height >= 44), `${label}: the socials in big type, 44px (${JSON.stringify(socials)})`);
        assert.deepEqual(errors, [], `${label}: page errors`);
        console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message.split("\n")[0]}`); }
      await ctx.close();
    }
    // One member with a long role (owner 2026-12-06, "what this blank space"): the card fills the row and the role reads as a sentence.
    const solo = ["Eroticon (formerly CyborPunx) - Industrial group · CyborPunx was a Seattle industrial group that became Eroticon in 1988"];
    for (const width of [390, 1280]) {
      const label = `one member ${width}px`;
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", hasTouch: width < 500, isMobile: width < 500 });
      const page = await ctx.newPage();
      await page.addInitScript(() => { try { sessionStorage.setItem("danzstak-epk-stinger-abc", "1"); } catch { /* no storage */ } });
      await page.route(`${baseUrl}/**`, route => {
        const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
      });
      await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit: kit("techno", solo), publicId: "abc" }, headers: { "access-control-allow-origin": baseUrl } }) : route.fulfill({ status: 401, json: {} }));
      try {
        await page.goto(`${baseUrl}/epk.html?id=abc`, { waitUntil: "domcontentloaded" });
        await page.locator('[data-epk-section="lineup"] li').first().waitFor({ state: "visible", timeout: 15000 });
        const card = await page.$eval('[data-epk-section="lineup"]', section => {
          const list = section.querySelector("ul").getBoundingClientRect(), item = section.querySelector("li").getBoundingClientRect(), meta = section.querySelector(".epk-row__meta"), style = getComputedStyle(meta);
          return { fill: item.width / list.width, transform: style.textTransform, lines: Math.round(meta.getBoundingClientRect().height / parseFloat(style.lineHeight)) };
        });
        assert.ok(card.fill > 0.95, `${label}: the lone member fills the row (${Math.round(card.fill * 100)}%)`);
        assert.equal(card.transform, "none", `${label}: the role reads in normal case`);
        assert.ok(card.lines <= (width < 500 ? 6 : 3), `${label}: the role is ${card.lines} lines`);
        console.log(`ok ${label}`);
      } catch (error) { failures.push(`${label}: ${error.message.split("\n")[0]}`); }
      await ctx.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("epk-chapters: all checks passed");
})();
