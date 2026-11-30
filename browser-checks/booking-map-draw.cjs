"use strict";

// Owner 2026-11-30: "draw on the map does not work". The route line was drawn into the map's svg layer, but that layer
// sits in a zero-width pane and the site-wide svg{max-width:100%} squeezed it to nothing, so nobody could see the line.
// This check draws with a finger (320–430px) and with a mouse (1280px) and looks for the line on the screen itself.
// Pages come from disk; the map library comes from its own address (or DANZSTAK_LEAFLET, a local copy, when offline).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const origin = "https://review.danzstak.test";
const localLeaflet = process.env.DANZSTAK_LEAFLET;
const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".svg":"image/svg+xml", ".png":"image/png", ".json":"application/json", ".woff2":"font/woff2", ".webmanifest":"application/manifest+json" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

async function serve(page) {
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname === "unpkg.com") {
      if (localLeaflet) return route.fulfill({ body:fs.readFileSync(localLeaflet), contentType:"text/javascript", headers:{ "access-control-allow-origin":"*" } });
      return route.continue();
    }
    if (url.hostname === "api.danzstak.com") {
      if (url.pathname.startsWith("/auth/")) return route.fulfill({ json:{ authenticated:true, user:{ sub:"u1", name:"Route Test", username:"routetest" } } });
      return route.fulfill({ json:{} });
    }
    if (url.origin !== origin) return route.fulfill({ status:204, body:"" });
    const file = path.join(root, decodeURIComponent(url.pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status:404, body:"" });
    return route.fulfill({ body:fs.readFileSync(file), contentType:types[path.extname(file)] || "application/octet-stream" });
  });
}

// What a person sees of the route line: the line's own box, cut to the svg layer that holds it and to the map.
const seen = page => page.evaluate(() => {
  const map = document.getElementById("venueSearchMap").getBoundingClientRect();
  const line = document.querySelector("#venueSearchMap path[stroke='#ff5a1f']");
  if (!line) return { line:false };
  const box = line.getBoundingClientRect(), layer = line.ownerSVGElement.getBoundingClientRect();
  const left = Math.max(box.left, layer.left, map.left), right = Math.min(box.right, layer.right, map.right);
  const top = Math.max(box.top, layer.top, map.top), bottom = Math.min(box.bottom, layer.bottom, map.bottom);
  const x = (left + right) / 2;
  // The line zigzags, so look down the middle column for a pixel that belongs to it.
  let hit = false;
  for (let y = top; y <= bottom && !hit; y += 2) hit = line.isPointInStroke?.(new DOMPoint(...(() => { const p = line.ownerSVGElement.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(line.getScreenCTM().inverse()); return [q.x, q.y]; })())) === true;
  return { line:true, width:Math.max(0, right - left), height:Math.max(0, bottom - top), layerWidth:layer.width, hit };
});

async function run(browser, width, touch) {
  const context = await browser.newContext({ viewport:{ width, height:900 }, hasTouch:touch, isMobile:touch, serviceWorkers:"block" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await serve(page);
  await page.goto(`${origin}/booking.html`, { waitUntil:"domcontentloaded" });
  await page.waitForFunction(() => document.querySelector(".map-draw-control"), null, { timeout:30000 });
  await page.locator("details.booking-tools > summary").click();
  await page.evaluate(() => document.getElementById("venueSearchMap").scrollIntoView({ block:"center" }));
  await page.waitForTimeout(400);

  const status = page.locator("#venueMapStatus"), pencil = page.locator(".map-draw-control");
  const centre = async locator => { const box = await locator.boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
  const press = async locator => { const [x, y] = await centre(locator); if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };

  const pencilBox = await pencil.boundingBox();
  assert.ok(pencilBox.width >= 44 && pencilBox.height >= 44, `${width}px: the pencil is a 44px target`);
  await press(pencil);
  await page.waitForFunction(() => document.querySelector(".map-draw-control").getAttribute("aria-pressed") === "true");
  assert.match(await status.textContent(), /Drag across the map/);
  assert.doesNotMatch(await status.textContent(), /blue line/, "the line is orange; the words don't call it blue");

  const map = await page.locator("#venueSearchMap").boundingBox();
  const span = Math.min(220, map.width - 110);
  const points = Array.from({ length:12 }, (_, i) => [map.x + 70 + i * span / 11, map.y + map.height / 2 + (i % 2 ? 24 : -24)]);
  const scrollBefore = await page.evaluate(() => scrollY);
  if (touch) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[{ x:points[0][0], y:points[0][1] }] });
    for (const [x, y] of points.slice(1)) { await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[{ x, y }] }); await page.waitForTimeout(25); }
    await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] });
  } else {
    await page.mouse.move(...points[0]); await page.mouse.down();
    for (const point of points.slice(1)) await page.mouse.move(...point, { steps:3 });
    await page.mouse.up();
  }
  await page.waitForFunction(() => /Route drawn with \d+ points/.test(document.getElementById("venueMapStatus").textContent), null, { timeout:5000 });
  assert.equal(await page.evaluate(() => scrollY), scrollBefore, `${width}px: the page stays still while a finger draws`);

  const during = await seen(page);
  assert.ok(during.line, `${width}px: a route line exists after the drag`);
  assert.ok(during.layerWidth > 100, `${width}px: the map's drawing layer keeps its width (${during.layerWidth})`);
  assert.ok(during.width >= span * 0.8 && during.height >= 30, `${width}px: the line is on screen while drawing (${JSON.stringify(during)})`);
  assert.ok(during.hit, `${width}px: the line's own pixels are inside the part of the map a person can see`);

  // Finish with the checkmark. A tap that the browser turns into no click at all is tried once more, as a person would.
  await page.waitForTimeout(450);
  await press(pencil);
  const finished = () => page.waitForFunction(() => document.querySelector(".map-draw-control").getAttribute("aria-pressed") === "false", null, { timeout:2500 }).then(() => true, () => false);
  if (!await finished()) { await press(pencil); assert.ok(await finished(), `${width}px: the checkmark finishes the route`); }
  assert.match(await status.textContent(), /Route selected/);
  await page.waitForTimeout(500);
  const after = await seen(page);
  assert.ok(after.line && after.width > 60 && after.hit, `${width}px: the finished route stays on screen (${JSON.stringify(after)})`);
  assert.equal(await page.locator("#searchVisibleVenueArea").isEnabled(), true, `${width}px: Search this area is ready`);
  assert.deepEqual(errors, [], `${width}px: no page errors`);

  if (process.env.DANZSTAK_SCREENSHOTS && (width === 360 || width === 390)) {
    const out = path.join(root, "docs/screenshots/booking-map-draw");
    fs.mkdirSync(out, { recursive:true });
    await page.screenshot({ path:path.join(out, `route-${width}.png`) });
  }
  await context.close();
}

(async () => {
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430]) await run(browser, width, true);
    await run(browser, 1280, false);
  } finally { await browser.close(); }
  console.log("booking map draw: ok (finger at 320/360/390/430px, mouse at 1280px: the route line is on screen while drawing and after the checkmark)");
})().catch(error => { console.error(error); process.exit(1); });
