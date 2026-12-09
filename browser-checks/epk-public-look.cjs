"use strict";
// Owner 2026-11-30, his own shared EPK (danzstak.com/e/…): "need to make these look way better", then "need record jackets
// and press foto and bio pict", "logo". The public EPK read like a typed document. This check opens it with a full act at
// 320/360/390/430/1280px in every look and fails when:
// - a list is drawn as bullet points, or a release, show or quote loses its own shape (sleeve, ticket stub, pull quote);
// - a record jacket is missing from its release (matched by the picture's name, the rest in order), or the bio picture,
//   the press photos or the logo are not on the page, or a picture already shown is listed again under Press materials;
// - the booking button is under 48px, hard to read (under 4.5:1) or not what a tap on its centre hits;
// - a visitor still sees the "Published EPK." banner, or the page scrolls sideways.
// Same day, his own EPK with no photo, a name on an empty dark block: "you can do better". Without a photo the hero is a
// poster (a kicker, the name, a drawn record whose label never sits on the name); a strip counts what the kit holds; the
// full biography waits behind one tap under the short one; on a wide window booking sits beside the kit and stays in view.
const assert = require("node:assert/strict"), zlib = require("node:zlib"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const baseUrl = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const png = (w, h, rgb) => { const chunk = (type, data) => { const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([length, body, crc]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { const t = x / w; row[1 + x * 3] = rgb[0] * (0.45 + 0.55 * t); row[2 + x * 3] = rgb[1] * (1 - 0.4 * t); row[3 + x * 3] = rgb[2]; } return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]); };
const tints = { hero: [230, 120, 60], p1: [60, 190, 200], p2: [200, 80, 160], p3: [90, 110, 220], bio: [150, 90, 200], logo: [240, 240, 240], j1: [240, 200, 60], j2: [70, 200, 120], yt: [200, 90, 40] };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const media = name => `https://media.test/${name}.png`;
const kit = look => ({
  artistName: "The Night Circuit", hometown: "Berlin, Germany", genres: ["Techno", "Live electronics"], look, actType: "electronic", heroImage: media("hero"),
  shortPitch: "A focused live set built for independent rooms.",
  shortBio: "The Night Circuit combines live electronics, drums and sharp visual production without losing the human performance.",
  bio: "The Night Circuit started in a Berlin basement in 2019. Since then the duo has played independent rooms across Europe.",
  lineup: ["Mara Voss — machines, voice", "Jon Akers — drums"],
  releases: ["Signal Path — 12-inch — Sleeping Dragon — 2026", "After Voltage — EP — 2025", "Low Ceiling — single — 2024"],
  musicLinks: [{ label: "Signal Path", url: "https://example.bandcamp.com/album/signal-path" }],
  videoLinks: [{ label: "Live session", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }],
  socialLinks: [{ label: "Instagram", url: "https://instagram.com/x" }],
  notableShows: ["Independent Hall, Berlin — 2026", "Warehouse 9 — Copenhagen"],
  achievements: ["Resident, Low Ceiling nights — 2024"],
  pressQuotes: [{ quote: "A precise, physical live show.", source: "Independent Music Review", url: "https://example.com/review" }],
  bookingName: "Tour Contact", bookingEmail: "booking@example.com", bookingPhone: "+49 30 1234567", website: "https://example.com",
  media: [
    { name: "Live at Tresor", role: "press-photo", contentType: "image/png", url: media("p1") },
    { name: "Studio", role: "press-photo", contentType: "image/png", url: media("p2") },
    { name: "Portrait", role: "press-photo", contentType: "image/png", url: media("p3") },
    { name: "Bio", role: "biography", contentType: "image/png", url: media("bio") },
    { name: "Logo", role: "logo", contentType: "image/png", url: media("logo") },
    { name: "After Voltage cover", role: "artwork", contentType: "image/png", url: media("j2") },
    { name: "sleeve front", role: "artwork", contentType: "image/png", url: media("j1") },
    { name: "One sheet", role: "other", contentType: "application/pdf", url: "https://media.test/one.pdf" },
    { name: "T1 whitout background.png", role: "other", contentType: "image/png", url: media("logo") }
  ]
});
const luminance = rgb => { const [r, g, b] = rgb.map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const rgbOf = value => value.match(/[\d.]+/g).slice(0, 3).map(Number);

(async () => {
  const browser = await launch(), failures = [];
  try {
    for (const [look, widths] of [["techno", [320, 360, 390, 430, 1280]], ["punk", [320, 390, 1280]], ["metal", [390]], ["house", [390]], ["holiday", [390]]]) for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
      const page = await context.newPage(), errors = [], label = `${look} ${width}px`;
      page.on("pageerror", error => errors.push(error.message));
      await page.route(`${baseUrl}/**`, route => {
        const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
      });
      await page.route("https://media.test/**", route => { const name = new URL(route.request().url()).pathname.slice(1).replace(/\.\w+$/, ""); return route.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: name === "logo" ? png(400, 120, tints.logo) : png(600, 600, tints[name] || [120, 120, 120]) }); });
      await page.route("https://i.ytimg.com/vi/**", route => route.fulfill({ status: 200, contentType: "image/png", body: png(480, 360, tints.yt) }));
      await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit: kit(look) } }) : route.fulfill({ status: 401, json: {} }));
      await page.goto(`${baseUrl}/epk.html?id=visual-${look}`, { waitUntil: "networkidle" });
      await page.locator(".epk-contact .epk-cta").first().waitFor({ state: "visible" });
      // Long lists show their best few with "Show all" (owner 2026-12-03, a lean EPK): open them all, as a reader would.
      await page.evaluate(() => { document.querySelectorAll(".epk-lean-more").forEach(button => button.click()); document.querySelectorAll("details.epk-venue").forEach(fold => { fold.open = true; }); });
      // Pictures further down load as they come into view: walk the page once, as a reader would.
      await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(done => setTimeout(done, 40)); } scrollTo(0, 0); });
      await page.waitForFunction(() => [...document.querySelectorAll("#epkPreview img")].every(image => image.complete), null, { timeout: 10000 });
      const state = await page.evaluate(() => {
        const body = document.querySelector(".epk-body"), box = node => node.getBoundingClientRect(), loaded = image => Boolean(image && image.naturalWidth > 0), q = (selector, from = body) => [...from.querySelectorAll(selector)];
        const releases = q('.epk-rows[data-kind="release"] li').map(li => ({ title: li.querySelector("strong").textContent, jacket: li.querySelector(".epk-row__sleeve img")?.getAttribute("src") || "", loaded: loaded(li.querySelector(".epk-row__sleeve img")), sleeve: Math.round(box(li.querySelector(".epk-row__sleeve")).width), square: Math.abs(box(li.querySelector(".epk-row__sleeve")).width - box(li.querySelector(".epk-row__sleeve")).height) < 2 }));
        const stub = body.querySelector('.epk-rows[data-kind="show"] li'), cta = body.querySelector(".epk-contact .epk-cta"), ctaBox = box(cta), ctaStyle = getComputedStyle(cta), quote = body.querySelector(".quote");
        cta.scrollIntoView({ block: "center" });
        const at = box(cta), hit = document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2);
        return {
          overflow: document.documentElement.scrollWidth - innerWidth, bullets: q("ul:not(.epk-rows)").length, discs: q("li").filter(li => getComputedStyle(li).listStyleType !== "none").length,
          releases, bio: { src: body.querySelector(".epk-bio-photo")?.getAttribute("src") || "", loaded: loaded(body.querySelector(".epk-bio-photo")) },
          photos: q(".epk-photos figure").map(figure => ({ loaded: loaded(figure.querySelector("img")), download: Math.round(box(figure.querySelector("a")).height) })),
          materials: q(".epk-downloads a").map(link => link.textContent.trim()), logo: loaded(document.querySelector(".epk-hero .epk-logo")),
          stubYearFirst: box(stub.querySelector(".epk-row__year")).right <= box(stub.querySelector(".epk-row__main")).left + 1,
          quote: { words: parseFloat(getComputedStyle(quote.querySelector("p")).fontSize), cite: parseFloat(getComputedStyle(quote.querySelector("cite")).fontSize) },
          cta: { height: Math.round(ctaBox.height), ink: ctaStyle.color, ground: ctaStyle.backgroundColor, hit: hit === cta || cta.contains(hit), href: cta.getAttribute("href") },
          links: q(".epk-media-actions a, .link-list a").map(link => Math.round(box(link).height)), noticeHidden: document.getElementById("publicEpkNotice").hidden,
          toolbar: [...document.querySelectorAll("#publicEpkActions button:not([hidden])")].map(button => Math.round(box(button).height))
        };
      });
      const fail = (ok, message) => { if (!ok) failures.push(`${label}: ${message}`); };
      fail(errors.length === 0, `page errors ${errors.join(" | ")}`);
      fail(state.overflow <= 0, `the page scrolls sideways by ${state.overflow}px`);
      fail(state.bullets === 0 && state.discs === 0, `a list is still drawn as bullet points (${state.bullets} plain lists, ${state.discs} bullets)`);
      fail(state.releases.length === 3 && state.releases.every(item => item.square && item.sleeve >= 110), `releases are not three square sleeves: ${JSON.stringify(state.releases)}`);
      fail(state.releases[1]?.jacket.endsWith("/j2.png") && state.releases[1].loaded, `"After Voltage" does not wear the jacket that carries its name: ${JSON.stringify(state.releases[1])}`);
      fail(state.releases[0]?.jacket.endsWith("/j1.png") && state.releases[0].loaded, `the jacket left over did not go on the first release without one: ${JSON.stringify(state.releases[0])}`);
      fail(state.releases[2]?.jacket === "", "a release with no jacket must keep the drawn record, not borrow a picture");
      fail(state.bio.src.endsWith("/bio.png") && state.bio.loaded, `the bio picture is not beside About: ${JSON.stringify(state.bio)}`);
      fail(state.photos.length === 3 && state.photos.every(photo => photo.loaded && photo.download >= 44), `press photos: ${JSON.stringify(state.photos)}`);
      fail(state.logo, "the logo is not on the hero");
      fail(state.materials.length === 3 && state.materials.some(name => name.startsWith("Picture")) && state.materials.some(name => name.startsWith("Logo")) && state.materials.some(name => name.startsWith("One sheet")), `Press materials lists pictures already shown: ${JSON.stringify(state.materials)}`);
      fail(!state.materials.some(name => /\.(png|jpe?g|pdf)\b|— download/i.test(name)), `Press materials shows file names instead of what each file is: ${JSON.stringify(state.materials)}`);
      fail(state.stubYearFirst, "a show's year is not on the ticket stub's left");
      fail(state.quote.words >= state.quote.cite * 1.4, `the quote is not the headline (${JSON.stringify(state.quote)})`);
      fail(state.cta.height >= 48 && state.cta.hit && state.cta.href === "mailto:booking@example.com", `booking button: ${JSON.stringify(state.cta)}`);
      fail(contrast(rgbOf(state.cta.ink), rgbOf(state.cta.ground)) >= 4.5, `booking button contrast ${contrast(rgbOf(state.cta.ink), rgbOf(state.cta.ground)).toFixed(2)}`);
      fail(state.links.length >= 3 && state.links.every(height => height >= 44), `link buttons under 44px: ${state.links}`);
      fail(state.toolbar.length === 2 && state.toolbar.every(height => height >= 44), `PDF buttons: ${state.toolbar}`); // owner 9 Dec: Copy link and QR live in the builder, not on the sent EPK
      fail(state.noticeHidden, 'a visitor still sees the "Published EPK." banner');
      const extra = await page.evaluate(async () => {
        const box = node => node.getBoundingClientRect(), about = document.querySelector('.epk-body section[data-epk-section="about"]'), booking = document.querySelector('.epk-body section[data-epk-section="booking"]'), more = document.querySelector(".epk-more");
        const stats = [...document.querySelectorAll(".epk-stats > div")].map(cell => cell.textContent.replace(/\s+/g, " ").trim());
        const beside = box(booking).left >= box(about).right - 1;
        scrollTo(0, document.documentElement.scrollHeight * 0.45); await new Promise(done => setTimeout(done, 120));
        const inView = box(booking).top >= 0 && box(booking).top < innerHeight; scrollTo(0, 0);
        return { stats, kicker: document.querySelector(".epk-hero .epk-kicker")?.textContent || "", moreClosed: Boolean(more) && !more.open, moreWords: more?.querySelector("p")?.textContent || "", fullSection: Boolean(document.querySelector('[data-epk-section="full-biography"]')), beside, inView, summary: more ? Math.round(box(more.querySelector("summary")).height) : 0 };
      });
      fail(/^3\s*\S/.test(extra.stats[0] || "") && extra.stats.length === 4, `the counts strip does not count the kit (${JSON.stringify(extra.stats)})`);
      fail(extra.kicker.length > 0, "the hero has no kicker");
      fail(extra.moreClosed && extra.moreWords.includes("basement") && !extra.fullSection && extra.summary >= 44, `the full biography is not folded under the short one (${JSON.stringify(extra)})`);
      fail(width >= 1280 ? extra.beside && extra.inView : !extra.beside, width >= 1280 ? "on a wide window booking is not beside the kit and in view while reading" : "on a phone booking must not be squeezed beside the kit");
      if (process.env.DANZSTAK_SCREENSHOTS && [390, 1280].includes(width)) {
        const out = path.join(root, "docs/screenshots/epk-public-look"); fs.mkdirSync(out, { recursive: true });
        await page.evaluate(() => scrollTo(0, 0));
        await page.screenshot({ path: path.join(out, `${look}-${width}.png`), fullPage: true });
      }
      await context.close();
    }
    // Type (owner 2026-12-01: "the text needs to be better looking not just the same font all blocked out"): the pitch is a
    // headline in the display face in normal case with a serif italic line under it and its years in the accent; a release's
    // credits read in normal case with the format as a small tag. Never everything in capitals in one face.
    for (const [look, width] of [["techno", 360], ["punk", 390], ["metal", 390], ["house", 320]]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
      const page = await context.newPage(), label = `${look} ${width}px type`;
      const fail = (ok, message) => { if (!ok) failures.push(message); };
      await page.route(`${baseUrl}/**`, route => { const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
      await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit: { ...kit(look), heroImage: "", media: [], shortPitch: "Techno and electro producer Shawn Finkelstein: industrial roots from 1988, vinyl on Sleeping Dragon Records since 1996.", releases: ["Latch-On, 12-inch EP, 14 January 2021, Sleeping Dragon Records SDR010; remixes by DJ Noradrenalin, AXKAN; mastered by Mark Pistel at Room 5, San Francisco"] } } }) : route.fulfill({ status: 401, json: {} }));
      await page.goto(`${baseUrl}/epk.html?id=type-${look}`, { waitUntil: "networkidle" });
      await page.locator(".epk-body > .lead").waitFor({ state: "visible" });
      const type = await page.evaluate(() => {
        const lead = document.querySelector(".epk-body > .lead"), head = lead.querySelector(".lead-head"), tail = lead.querySelector(".lead-tail"), css = node => node ? getComputedStyle(node) : null;
        const meta = document.querySelector('.epk-rows[data-kind="release"] .epk-row__credits'), format = document.querySelector('.epk-rows[data-kind="release"] .epk-row__format');
        return { head: head?.textContent, tail: tail?.textContent, leadCase: css(lead).textTransform, headFont: css(head)?.fontFamily, tailFont: css(tail)?.fontFamily, tailStyle: css(tail)?.fontStyle,
          years: [...lead.querySelectorAll(".lead-year")].map(node => [node.textContent, css(node).color]), ink: css(tail)?.color, metaCase: meta ? css(meta).textTransform : "", metaParent: meta ? css(meta.parentNode).textTransform : "", format: format?.textContent, credits: meta?.textContent, over: document.documentElement.scrollWidth - innerWidth };
      });
      fail(type.head === "Techno and electro producer Shawn Finkelstein" && type.tail === "Industrial roots from 1988, vinyl on Sleeping Dragon Records since 1996.", `${label}: the pitch is not a headline and a line under it (${JSON.stringify(type)})`);
      fail(type.leadCase !== "uppercase" && type.headFont !== type.tailFont && type.tailStyle === "italic", `${label}: the pitch is one face or all capitals (${JSON.stringify(type)})`);
      fail(type.years.length === 2 && type.years.every(([, color]) => color !== type.ink), `${label}: the years don't stand out (${JSON.stringify(type.years)})`);
      fail(type.format === "12-inch EP" && /^Sleeping Dragon Records SDR010; remixes/.test(type.credits || "") && type.metaParent === "none", `${label}: the release credits are not plain text under a format tag (${JSON.stringify(type)})`);
      fail(type.over <= 0, `${label}: sideways scroll`);
      if (process.env.DANZSTAK_SCREENSHOTS && look === "techno") { const out = path.join(root, "docs/screenshots/epk-public-look"); fs.mkdirSync(out, { recursive: true }); await page.locator(".epk-body > .lead").screenshot({ path: path.join(out, `pitch-${width}.png`) }); }
      await context.close();
    }
    // No photo: the poster hero.
    for (const [look, width] of [["techno", 320], ["techno", 390], ["punk", 390], ["techno", 1280]]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
      const page = await context.newPage();
      await page.route(`${baseUrl}/**`, route => { const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname)); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" }); return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) }); });
      await page.route("https://i.ytimg.com/vi/**", route => route.fulfill({ status: 200, contentType: "image/png", body: png(480, 360, tints.yt) }));
      await page.route("https://api.danzstak.com/**", route => route.request().url().includes("/epk/public/") ? route.fulfill({ json: { kit: { ...kit(look), artistName: "Eroticon", heroImage: "", media: [] } } }) : route.fulfill({ status: 401, json: {} }));
      await page.goto(`${baseUrl}/epk.html?id=visual-${look}`, { waitUntil: "networkidle" });
      await page.locator(".epk-hero.no-image h1").waitFor({ state: "visible" });
      await page.waitForTimeout(700);
      const poster = await page.evaluate(() => {
        const hero = document.querySelector(".epk-hero"), name = hero.querySelector("h1"), disc = hero.querySelector(".epk-hero-disc"), h = hero.getBoundingClientRect(), d = disc.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(name);
        const n = range.getBoundingClientRect(), cx = d.left + d.width / 2, cy = d.top + d.height / 2, r = d.width * 0.17;
        // The label is the loud part of the record: its circle must not touch the name's own letters.
        const nearestX = Math.max(n.left, Math.min(cx, n.right)), nearestY = Math.max(n.top, Math.min(cy, n.bottom)), clear = Math.hypot(cx - nearestX, cy - nearestY) >= r;
        return { clear, tall: Math.round(h.height), nameSize: parseFloat(getComputedStyle(name).fontSize), nameInside: n.left >= h.left - 1 && n.right <= h.right + 1, over: document.documentElement.scrollWidth - innerWidth, hidden: disc.getAttribute("aria-hidden") };
      });
      const label = `${look} ${width}px, no photo`;
      if (!(poster.clear && poster.nameInside)) failures.push(`${label}: the record's label sits on the name, or the name leaves the hero (${JSON.stringify(poster)})`);
      if (!(poster.tall >= 280 && poster.nameSize >= 40 && poster.over <= 0 && poster.hidden === "true")) failures.push(`${label}: the hero is not a poster (${JSON.stringify(poster)})`);
      if (process.env.DANZSTAK_SCREENSHOTS && look === "techno" && [390, 1280].includes(width)) { const out = path.join(root, "docs/screenshots/epk-public-look"); fs.mkdirSync(out, { recursive: true }); await page.screenshot({ path: path.join(out, `poster-${width}.png`) }); }
      await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("EPK public look: ok (five looks; 320/360/390/430/1280px: sleeves with record jackets, ticket stubs, pull quotes, bio picture, press photos, logo, one booking button, no bullet points, no banner)");
})().catch(error => { console.error(error); process.exit(1); });
