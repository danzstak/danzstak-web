"use strict";
// Ad spaces (spec 59; owner 9 Dec 2026: "build a place for adverising in the zine and the stores", "never on the mix or
// profiles will adds be"). At 320/360/390/430 (touch) and 1280, English and Italian, Day and Night:
// Bazaar
// - the banner under the masthead and crates shows its label ("Advertisement" / "Pubblicità") readable (4.5:1);
// - the box keeps its size with and without an ad: drawn as a house ad first, the advertiser's ad arrives later in the
//   same box and nothing on the page moves (the banner, the status line and the first item tile keep their places);
// - with no ad for the day, the house ad fills the same box;
// - a Sponsored tile ("Sponsorizzato") sits right after the 12th item, the same size as the item beside it, with no
//   shop name and no fee line;
// - a centre tap on the banner's button opens the ad's /ads/go link in a new tab; a centre tap on the house ad's
//   button goes to advertise.html; the shown count is sent once, with no sign-in;
// advertise.html
// - every space shows a price (from assets/ad-prices.js), no member count, the page reads in Italian, nothing sideways, "Write to us"
//   is 44px and its centre reaches it.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/ad-places");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const AD = { id: "ad-0000000000a1", advertiser: "Wax Hut", headline: "Wax Hut records", line: "Two floors of vinyl, tapes and zines.", button: "Visit the shop", imageUrl: "https://cdn.danzstak.test/ad.svg", href: "https://api.danzstak.com/ads/go/ad-0000000000a1", house: false };
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600"><rect width="1200" height="600" fill="#c2410c"/><circle cx="600" cy="300" r="200" fill="#111"/></svg>`;
const products = Array.from({ length: 14 }, (_, index) => ({ id: `p${index + 1}`, productId: `p${index + 1}`, title: `Item ${index + 1}`, priceCents: 2000 + index * 100, currency: "usd", imageUrl: "", shopName: `Shop ${index % 5}`, sellerMemberId: `m${index % 5}`, shippingCents: 0 }));

async function open(browser, { width, lang, scheme, adsFor = () => [AD], adsDelay = 0, url = "/bazaar.html" }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, locale: lang === "it" ? "it-IT" : "en-US", colorScheme: scheme, hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const page = await context.newPage(), errors = [], seen = [], adRequests = [], adminPosts = [], taps = [];
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(), address = new URL(request.url());
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
    if (address.hostname === "danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com") return route.fulfill({ status: 200, headers: { "access-control-allow-origin": base }, body: "" });
    if (address.hostname === "cdn.danzstak.test") return route.fulfill({ status: 200, contentType: "image/svg+xml", body: svg });
    if (address.hostname === "api.danzstak.com") {
      if (address.pathname === "/ads") {
        adRequests.push({ place: address.searchParams.get("place"), section: address.searchParams.get("section") || "", cookie: request.headers().cookie || "" });
        if (adsDelay) await new Promise(resolve => setTimeout(resolve, adsDelay));
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ ads: adsFor(address.searchParams.get("place")) }) });
      }
      if (address.pathname === "/ads/seen") { seen.push({ body: request.postData(), cookie: request.headers().cookie || "" }); return route.fulfill({ status: 204, headers: cors, body: "" }); }
      if (address.pathname.startsWith("/ads/go/")) { taps.push(request.url()); return route.fulfill({ status: 200, contentType: "text/html", body: "<p>advertiser</p>" }); }
      if (address.pathname === "/marketplace/bazaar") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ products, total: products.length, nextOffset: null }) });
      if (address.pathname === "/ops/ads") {
        if (request.method() === "POST") { adminPosts.push(JSON.parse(request.postData() || "{}")); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ saved: { id: "ad-0000000000b2" }, id: "ad-0000000000a1", on: false }) }); }
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ ads: [{ ...AD, link: "https://waxhut.example/", places: ["bazaar-banner"], section: "", startDay: "2026-12-01", endDay: "2099-12-31", on: true, imageKey: "", createdAt: "2026-12-01T00:00:00Z", shown: 12, tapped: 3, days: [{ day: "2026-12-09", shown: 12, tapped: 3 }] }] }) });
      }
      if (address.pathname === "/stories") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ uploadUrl: "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com/put", mediaKey: "epk/abcdefabcdefabcdefabcdef/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png" }) });
      if (address.pathname === "/signup/status") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ open: true, left: 212 }) });
      return route.fulfill({ status: 401, headers: cors, body: JSON.stringify({ authenticated: false, error: "Authentication required." }) });
    }
    if (address.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(address.pathname === "/" ? "/index.html" : address.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(base + url, { waitUntil: "domcontentloaded" });
  return { context, page, errors, seen, adRequests, adminPosts, taps };
}

const contrast = (page, selector) => page.evaluate(selector => {
  const element = document.querySelector(selector);
  const rgb = value => (value.match(/[\d.]+/g) || []).slice(0, 4).map(Number);
  const lum = ([r, g, b]) => { const c = [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  let ground = element, bg = [0, 0, 0, 0];
  while (ground) { const value = rgb(getComputedStyle(ground).backgroundColor); if (value.length < 4 || value[3] > 0) { bg = value; break; } ground = ground.parentElement; }
  const fg = rgb(getComputedStyle(element).color), [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  const box = element.getBoundingClientRect();
  return { ratio: (a + 0.05) / (b + 0.05), visible: box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== "hidden", text: element.textContent.trim() };
}, selector);
const rect = (page, selector) => page.$eval(selector, element => { const box = element.getBoundingClientRect(); return [Math.round(box.left), Math.round(box.top + scrollY), Math.round(box.width), Math.round(box.height)]; });
async function centreTap(page, selector, touch) {
  const box = await page.$eval(selector, element => { element.scrollIntoView({ block: "center" }); const r = element.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; });
  const hit = await page.evaluate(({ x, y, selector }) => { const target = document.elementFromPoint(x, y); return Boolean(target && target.closest(selector)); }, { ...box, selector });
  assert.ok(hit, `${selector}: its centre reaches it`);
  if (touch) await page.touchscreen.tap(box.x, box.y); else await page.mouse.click(box.x, box.y);
  return box;
}
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) for (const lang of ["en", "it"]) for (const scheme of ["light", "dark"]) {
      const label = `${width}px ${lang} ${scheme}`, touch = width < 900;
      const words = lang === "it" ? { ad: "Pubblicità", sponsored: "Sponsorizzato" } : { ad: "Advertisement", sponsored: "Sponsored" };

      // The advertiser's ad arrives after the house ad is drawn: nothing on the page moves.
      const { context, page, errors, seen, adRequests, taps } = await open(browser, { width, lang, scheme, adsDelay: 700 });
      await page.waitForSelector("#bazaarAd .ad-box__label");
      await page.waitForFunction(() => document.querySelectorAll("#bazaarProducts > *").length >= 13, null, { timeout: 8000 });
      const before = { banner: await rect(page, "#bazaarAd"), status: await rect(page, "#bazaarStatus"), first: await rect(page, "#bazaarProducts > :first-child") };
      assert.equal(await page.$eval("#bazaarAd", box => box.dataset.adId), "", `${label}: a house ad fills the box at once`);
      await page.waitForFunction(() => document.querySelector("#bazaarAd")?.dataset.adId === "ad-0000000000a1", null, { timeout: 5000 });
      await page.waitForFunction(() => [...document.querySelectorAll("#bazaarAd img")].every(img => img.complete), null, { timeout: 5000 });
      const after = { banner: await rect(page, "#bazaarAd"), status: await rect(page, "#bazaarStatus"), first: await rect(page, "#bazaarProducts > :first-child") };
      assert.deepEqual(after, before, `${label}: the advertiser's ad arrives in the same box and nothing moves`);
      const banner = await contrast(page, "#bazaarAd .ad-box__label");
      assert.equal(banner.text, words.ad, `${label}: the banner says ${words.ad}`);
      assert.ok(banner.visible && banner.ratio >= 4.5, `${label}: the label is readable (${banner.ratio.toFixed(2)}:1)`);
      if (touch) assert.ok(after.banner[2] <= 300 && after.banner[3] === 250, `${label}: a 300×250 block on a phone ${JSON.stringify(after.banner)}`);
      else assert.ok(after.banner[3] >= 150 && after.banner[2] > 600, `${label}: a full-width band 150px+ tall ${JSON.stringify(after.banner)}`);
      const go = await page.$eval("#bazaarAd .ad-box__go", element => { const r = element.getBoundingClientRect(); return { h: r.height, href: element.href, target: element.target, rel: element.rel }; });
      assert.ok(go.h >= 44, `${label}: the button is 44px`);
      assert.deepEqual([go.href, go.target], [AD.href, "_blank"], `${label}: the button goes through /ads/go in a new tab`);
      assert.match(go.rel, /noopener/); assert.match(go.rel, /sponsored/);
      assert.ok(await sideways(page) <= 0, `${label}: nothing sideways`);

      // The Sponsored tile right after the 12th item, the size of the item beside it.
      const tile = await page.evaluate(() => {
        const kids = [...document.querySelectorAll("#bazaarProducts > *")], index = kids.findIndex(kid => kid.dataset.adPlace === "bazaar-tile");
        const r = element => { const box = element.getBoundingClientRect(); return [Math.round(box.width), Math.round(box.height)]; };
        const tile = kids[index], item = kids[index - 1];
        return { index, size: tile && r(tile), item: item && r(item), frame: tile && r(tile.querySelector(".bazaar-image-frame")), itemFrame: item && r(item.querySelector(".bazaar-image-frame")), label: tile?.querySelector(".ad-tile__label")?.textContent, fee: Boolean(tile?.querySelector(".bazaar-fee")), shop: Boolean(tile?.querySelector(".bazaar-seller:not(.ad-tile__line)")), previousIsItem: Boolean(item?.matches(".bazaar-card")) };
      });
      assert.equal(tile.index, 12, `${label}: a Sponsored tile sits right after the 12th item`);
      assert.ok(tile.previousIsItem, `${label}: the 12th child is an item`);
      assert.equal(tile.label, words.sponsored, `${label}: the tile says ${words.sponsored}`);
      assert.deepEqual(tile.frame, tile.itemFrame, `${label}: the tile's picture is the item tile's square`);
      assert.equal(tile.size[0], tile.item[0], `${label}: the tile is as wide as an item tile`);
      assert.ok(!tile.fee && !tile.shop, `${label}: no shop name and no fee line on the tile`);
      const tileLabel = await contrast(page, "#bazaarProducts [data-ad-place] .ad-tile__label");
      assert.ok(tileLabel.ratio >= 4.5, `${label}: the tile's label is readable (${tileLabel.ratio.toFixed(2)}:1)`);
      if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `bazaar-${width}-${lang}-${scheme}.png`), fullPage: false });

      // A centre tap on the banner's button opens the ad's own tap link in a new tab.
      await page.evaluate(() => scrollTo(0, 0));
      const opened = context.waitForEvent("page", { timeout: 5000 });
      await centreTap(page, "#bazaarAd .ad-box__go", touch);
      const popup = await opened;
      // A new tab can still read about:blank at its first load event (Edge on Windows), so wait for it to ask for the link.
      await popup.waitForURL(AD.href, { timeout: 5000 }).catch(() => {});
      assert.ok(taps.includes(AD.href) || popup.url() === AD.href, `${label}: the tap opens the ad's /ads/go link (${popup.url()})`);
      await popup.close();
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await page.waitForTimeout(2300);
      assert.ok(seen.length >= 1, `${label}: the shown count was sent`);
      assert.ok(seen.every(entry => !entry.cookie) && adRequests.every(entry => !entry.cookie), `${label}: ad requests carry no sign-in`);
      assert.deepEqual(seen.flatMap(entry => JSON.parse(entry.body).shown).filter(id => id === AD.id).length, 1, `${label}: one ad shown counts once`);
      assert.deepEqual(errors, [], `${label}: no page errors`);
      await context.close();

      // No ad today: the house ad fills the same box, and its centre tap stays on DanzStak (advertise.html).
      const empty = await open(browser, { width, lang, scheme, adsFor: () => [] });
      await empty.page.waitForSelector("#bazaarAd .ad-box__go");
      await empty.page.waitForFunction(() => document.querySelectorAll("#bazaarProducts > *").length >= 13, null, { timeout: 8000 });
      await empty.page.waitForTimeout(300);
      assert.deepEqual((await rect(empty.page, "#bazaarAd")).slice(2), after.banner.slice(2), `${label}: with no ad the box keeps its size`);
      assert.equal((await contrast(empty.page, "#bazaarAd .ad-box__label")).text, words.ad);
      // Owner 19 Dec 2026: "Always have the logo when mentioning products". The house ad shows its product's logo, loaded,
      // whole inside its frame, named for screen readers; the house tile does too.
      await empty.page.waitForFunction(() => [...document.querySelectorAll("[data-ad-place] .ad-box__logo")].every(img => img.complete), null, { timeout: 5000 });
      const logos = await empty.page.$$eval("[data-ad-place]", boxes => boxes.map(box => {
        const img = box.querySelector(".ad-box__logo"), frame = img?.parentElement, a = img?.getBoundingClientRect(), f = frame?.getBoundingClientRect();
        return { place: box.dataset.adPlace, head: (box.querySelector(".ad-box__head,.ad-tile__head")?.textContent || "").trim(), alt: img?.alt || "", loaded: Boolean(img && img.naturalWidth > 0), fit: img ? getComputedStyle(img).objectFit : "",
          inside: Boolean(a && f && a.width >= 40 && a.left >= f.left - 1 && a.right <= f.right + 1 && a.top >= f.top - 1 && a.bottom <= f.bottom + 1) };
      }));
      for (const logo of logos) {
        assert.ok(logo.loaded && logo.inside && logo.fit === "contain", `${label}: the ${logo.place} house ad "${logo.head}" shows its logo whole ${JSON.stringify(logo)}`);
        assert.equal(logo.alt, /Signal/.test(logo.head) ? "The Signal" : "The Bazaar", `${label}: ${logo.head}`);
      }
      if (width === 360 && scheme === "dark") await empty.page.locator("#bazaarAd").screenshot({ path: path.join(output, `house-ad-logo-${lang}.png`) });
      const houseHref = await empty.page.$eval("#bazaarAd .ad-box__go", element => element.getAttribute("href"));
      await centreTap(empty.page, "#bazaarAd .ad-box__go", touch);
      await empty.page.waitForURL(/\/(advertise|signal|store)\.html/, { timeout: 5000 });
      assert.ok(empty.page.url().endsWith(houseHref), `${label}: the house ad's tap goes to ${houseHref}`);
      assert.deepEqual(empty.seen, [], `${label}: a house ad isn't counted`);
      assert.deepEqual(empty.errors, [], `${label}: no page errors (house ad)`);
      await empty.context.close();

      // advertise.html: prices from the knowledge base, translated, nothing sideways, Write to us 44px.
      const adv = await open(browser, { width, lang, scheme, url: "/advertise.html" });
      await adv.page.waitForFunction(() => document.querySelectorAll(".adv-price strong").length === 6, null, { timeout: 5000 });
      const prices = await adv.page.$$eval(".adv-price", lines => lines.map(line => line.textContent.trim()));
      assert.ok(prices.every(text => /\$|US\$|USD/.test(text) && /\d/.test(text)), `${label}: every space shows its price ${JSON.stringify(prices)}`);
      assert.ok(prices[0].includes(lang === "it" ? "al mese" : "a month") && prices[5].includes(lang === "it" ? "a settimana" : "a week"), `${label}: per month, per week`);
      assert.equal(await adv.page.$eval("h1", h => h.textContent.trim()), lang === "it" ? "Pubblicità come in una fanzine, non come su Facebook." : "Ads like a zine, not like Facebook.");
      assert.equal(await adv.page.$("#advReach"), null, `${label}: no member count on advertise.html`);
      assert.ok(!/\b38\b|\b212\b|members so far|membri finora/.test(await adv.page.$eval("main", m => m.textContent)), `${label}: advertise.html prints no member number`);
      assert.ok(await sideways(adv.page) <= 0, `${label}: advertise.html nothing sideways`);
      const write = await adv.page.$eval(".adv-hero .adv-go", element => element.getBoundingClientRect().height);
      assert.ok(write >= 44, `${label}: Write to us is 44px`);
      const heading = await contrast(adv.page, ".adv-space h3");
      assert.ok(heading.ratio >= 4.5, `${label}: advertise.html reads in ${scheme} (${heading.ratio.toFixed(2)}:1)`);
      const hit = await adv.page.evaluate(() => { const link = document.querySelector(".adv-hero .adv-go"); const r = link.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(".adv-go") === link; });
      assert.ok(hit, `${label}: Write to us: its centre reaches it`);
      assert.deepEqual(adv.adRequests, [], `${label}: advertise.html carries no ad space`);
      assert.deepEqual(adv.errors, [], `${label}: advertise.html no page errors`);
      if (width === 390 || width === 1280) await adv.page.screenshot({ path: path.join(output, `advertise-${width}-${lang}-${scheme}.png`), fullPage: true });
      await adv.context.close();
      // Admin → Ads (owner): make an ad from the form; the list shows its daily counts. The server checks the owner.
      if (width === 390 || width === 1280) {
        const admin = await open(browser, { width, lang, scheme, url: "/ops.html#ads" });
        await admin.page.waitForSelector("#opsAds:not([hidden]) .ops-ad");
        assert.match(await admin.page.$eval("#opsAdCount", line => line.textContent), lang === "it" ? /^1 annuncio$/ : /^1 ad$/);
        assert.match(await admin.page.$eval("#opsAdList", list => list.textContent), lang === "it" ? /12 viste · 3 tocchi/ : /12 shown · 3 tapped/);
        await admin.page.fill("#opsAdAdvertiser", "DanzStak");
        await admin.page.fill("#opsAdHeadline", "Your band here.");
        await admin.page.fill("#opsAdLine", "Advertise in The Signal.");
        await admin.page.fill("#opsAdButton", "Advertise");
        await admin.page.fill("#opsAdLink", "https://danzstak.com/advertise.html");
        await admin.page.setInputFiles("#opsAdFile", { name: "ad.png", mimeType: "image/png", buffer: Buffer.from("89504e470d0a1a0a", "hex") });
        await admin.page.waitForSelector("#opsAdPreview:not([hidden])");
        await centreTap(admin.page, '#opsAdPlaces .ops-product:nth-child(1)', touch);
        await admin.page.selectOption("#opsAdSection", "vinyl");
        await centreTap(admin.page, "#opsAdSave", touch);
        await admin.page.waitForFunction(() => /Saved|Salvato/.test(document.querySelector("#opsAdStatus")?.textContent || ""));
        const made = admin.adminPosts.find(body => body.action === "save");
        assert.deepEqual([made.ad.advertiser, made.ad.places, made.ad.section, made.ad.imageKey.endsWith(".png"), made.ad.on, /^[A-Za-z0-9_-]{8,64}$/.test(made.requestId)], ["DanzStak", ["signal-front"], "vinyl", true, true, true], `${label}: Admin → Ads saves the form`);
        await centreTap(admin.page, "#opsAdList .ops-ad .ops-wait__actions button:nth-child(2)", touch);
        for (let tries = 0; tries < 50 && !admin.adminPosts.some(body => body.action === "switch"); tries += 1) await admin.page.waitForTimeout(100);
        assert.ok(admin.adminPosts.some(body => body.action === "switch" && body.id === AD.id && body.on === false), `${label}: Switch off sends the switch`);
        assert.ok(await sideways(admin.page) <= 0, `${label}: Admin → Ads nothing sideways`);
        const small = await admin.page.$$eval("#opsAds button, #opsAds input:not([type=checkbox]):not([type=file]), #opsAds select", nodes => nodes.filter(node => node.offsetParent && node.getBoundingClientRect().height < 44).map(node => node.id || node.textContent.trim()));
        assert.deepEqual(small, [], `${label}: every Ads control is 44px`);
        if (scheme === "light") await admin.page.screenshot({ path: path.join(output, `admin-${width}-${lang}.png`), fullPage: true });
        assert.deepEqual(admin.errors, [], `${label}: Admin → Ads no page errors`);
        await admin.context.close();
      }
      console.log(`ok ${label}`);
    }
  } finally { await browser.close(); }
  console.log("Ad places: label readable, no layout shift, the Sponsored tile after the 12th item, centre taps work.");
})().catch(error => { console.error(error); process.exit(1); });
