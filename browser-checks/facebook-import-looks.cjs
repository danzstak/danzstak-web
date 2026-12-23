"use strict";
// The Facebook import reads in every look (owner 2026-12-23, his phone in Afterhours: "Works but colors are off": white words
// on pale buttons). Every word, button and box in the window at 4.5:1 or better, day and night, in all four looks.
// Run as browser-checks/sigmund-builds.cjs is.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const output = path.resolve("docs/screenshots/facebook-import"), me = "11111111-1111-4111-8111-111111111111";
const json = body => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": baseUrl, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" }, body: JSON.stringify(body) });
const at = day => Date.parse(`${day}T12:00:00Z`) / 1000;
const files = [{ name: "your_posts_1.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify([{ timestamp: at("2025-12-31"), data: [{ post: "Show us your practice pad." }] }, { timestamp: at("2025-12-30"), data: [{ post: "A clip" }], attachments: [{ data: [{ external_context: { url: "https://example.com/a", name: "Shared source" } }] }] }, { timestamp: at("2025-12-29"), data: [{ post: "Lost photo" }], attachments: [{ data: [{ media: { uri: "posts/media/gone.jpg" } }] }] }])) }, { name: "profile_information.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ profile_v2: { name: { full_name: "Night Shift" }, current_city: { name: "Oakland" } } })) }];

// The lowest contrast of each visible piece of text against what is painted behind it.
const pale = () => {
  const rgba = value => { const canvas = pale.c ||= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true }); canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = value; canvas.fillRect(0, 0, 1, 1); const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const over = (top, under) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const lum = ([r, g, b]) => { const [x, y, z] = [r, g, b].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * x + .7152 * y + .0722 * z; };
  const behind = node => { const stack = []; for (let up = node; up; up = up.parentElement) { const style = getComputedStyle(up); stack.push(style.backgroundImage.startsWith("linear-gradient") ? rgba(style.backgroundImage.match(/rgba?\([^)]*\)/)[0]) : rgba(style.backgroundColor)); if (stack.at(-1)[3] === 1) break; } return stack.reverse().reduce((under, top) => over(top, under), [255, 255, 255, 1]); };
  const out = [];
  for (const node of document.querySelector(".facebook-import-dialog").querySelectorAll("*")) {
    const words = [...node.childNodes].filter(child => child.nodeType === 3).map(child => child.textContent.trim()).join(" ").trim() || (/^(SELECT|INPUT)$/.test(node.tagName) && !["checkbox", "file"].includes(node.type) ? node.name || node.type || node.tagName : "") || (node.matches("svg") ? "icon" : "");
    if (!words || node.closest("option") || !node.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true }) || node.closest(":disabled")) continue;
    const style = getComputedStyle(node), ground = behind(node), ink = over(rgba(style.webkitTextFillColor || style.color), ground), [a, b] = [lum(ink), lum(ground)].sort((x, y) => y - x), ratio = (a + .05) / (b + .05);
    if (ratio < (node.matches("svg") ? 3 : 4.5)) out.push(`${words.slice(0, 30)} ${ratio.toFixed(1)}`);
  }
  return [...new Set(out)];
};

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true }), bad = [];
  const one = async (look, colorScheme, width) => {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block", hasTouch: true, isMobile: true, deviceScaleFactor: 2, colorScheme }), page = await ctx.newPage(), label = `${look} ${colorScheme} ${width}px`;
    await page.addInitScript(value => localStorage.setItem("danzstak_look", value), look);
    await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route("https://api.danzstak.com/**", route => { const p = new URL(route.request().url()).pathname; return route.fulfill(json(p === "/auth/session" ? { authenticated: true, user: { sub: me } } : p === "/profiles" ? { profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift" } } : {})); });
    await page.goto(`${baseUrl}/profile.html`, { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => window.openDanzStakFacebookImport && window.danzstakCurrentProfile);
    await page.evaluate(() => window.openDanzStakFacebookImport(document.body));
    await page.locator(".facebook-import-dialog input[type=file]").setInputFiles(files); await page.locator(".facebook-import-item").first().waitFor(); await page.waitForTimeout(250);
    await page.locator(".facebook-import-item details").evaluateAll(nodes => nodes.forEach(node => { node.open = true; }));
    const low = await page.evaluate(`(${pale})()`.replaceAll("pale.c", "window.__c")); if (low.length) bad.push(`${label}: ${low.join(" | ")}`);
    if (width === 360 && (look === "afterhours" || colorScheme === "dark" && look === "backstage")) { await page.locator("[data-select-range]").scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(output, `${look}-${colorScheme}-${width}.png`), animations: "disabled" }); }
    assert.equal(await page.evaluate(() => { const box = document.querySelector(".facebook-import-dialog"); return box.scrollWidth > box.clientWidth + 1; }), false, `${label}: nothing wider than the window`);
    await ctx.close();
  };
  try {
    const jobs = ["backstage", "afterhours", "zine", "studio"].flatMap(look => ["light", "dark"].flatMap(scheme => [360, 430].map(width => [look, scheme, width])));
    await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await one(...jobs.shift()); }));
  } finally { await browser.close(); }
  assert.deepEqual(bad, [], "every word in the import reads at 4.5:1");
  console.log("Facebook import reads in all four looks, day and night, at 360 and 430px.");
})().catch(error => { console.error(error); process.exitCode = 1; });
