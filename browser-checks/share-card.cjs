"use strict";
// LAUNCH-KIT (owner 17 Dec, the launch plan). At 320/360/390/430/1280px, in English and Italian:
//  - the "I'm on DanzStak" card in Invite friends (Control Panel): Share tall / Share wide are 44px buttons that answer a
//    tap at their centre and hand the phone's share sheet a 1080x1350 or 1200x630 picture with the pivot line and the
//    invite link. What is drawn: DANZSTAK, the name, @username, the pivot line in the member's language and the link;
//    no other digits. Where a picture can't be shared, it is saved and the link copied;
//  - the profile's one-time "Bring the people who come to your shows" card (Share my invite link / Not now), answered
//    once on the server and never shown again;
//  - the booking page's "Tell DanzStak you're booked?" (Yes / Not now), which sends only the booking and the answer.
// Words read clearly (4.5:1), nothing sideways.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = String(process.env.DANZSTAK_BASE_URL || "http://127.0.0.1:8132").replace(/\/$/, "");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const me = "11111111-1111-4111-8111-111111111111", CODE = "K7M4QX", LINK = `https://danzstak.com/?ref=${CODE}`;
const state = { code: CODE, link: LINK, friends: 0, credits: 0, goal: 3, nextAt: 1, nextCredits: 1, done: false, welcomed: false };
const PROFILE = { memberId: me, name: "Mary Vale", handle: "maryvale", isOwner: true, cloudProfile: true, picture: "", cover: "c", bio: "b", location: "Leeds", story: "s", website: "https://example.test" };
const want = {
  "en-US": { card: "Share that you're on DanzStak", tall: "Share tall picture", pivot: "I pivoted to DanzStak", saved: "Picture saved. Link copied.",
    invite: "Bring the people who come to your shows", share: "Share my invite link", later: "Not now", booked: "Tell DanzStak you're booked?", yes: "Yes, share it", thanks: "Shared. Thank you!" },
  "it-IT": { card: "Fai sapere che sei su DanzStak", tall: null, pivot: "Sono passato a DanzStak", saved: null,
    invite: "Porta le persone che vengono ai tuoi concerti", share: "Condividi il mio link di invito", later: "Non ora", booked: null, yes: null, thanks: null }
};
const widths = [320, 360, 390, 430, 1280];
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify(body) });
const contrast = (a, b) => {
  const lum = rgb => { const [r, g, bl] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05);
};
// In the page: a node's colour, the solid colour behind it, its box.
const LOOK = `window.__look = sel => { const node = document.querySelector(sel); if (!node) return null; const r = node.getBoundingClientRect();
  let bg = ["rgb(255, 255, 255)"]; for (let at = node; at; at = at.parentElement) { const style = getComputedStyle(at), c = style.backgroundColor, a = c.match(/rgba\\([^)]*,\\s*([\\d.]+)\\)/);
    const stops = style.backgroundImage.match(/rgba?\\([^)]+\\)/g); if (stops) { bg = stops; break; } if (c !== "transparent" && !(a && Number(a[1]) < 1)) { bg = [c]; break; } }
  return { text: node.textContent.trim(), colour: getComputedStyle(node).color, bg, w: r.width, h: r.height, left: r.left, right: r.right }; };`;

(async () => {
  const browser = await launch(), failures = [];
  const fail = (ok, message) => { if (!ok) failures.push(message); };
  const context = async (width, locale, { files = true } = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, locale, serviceWorkers: "block", hasTouch: width < 760, isMobile: width < 760, acceptDownloads: true });
    await ctx.addInitScript(([l, canFiles, look]) => {
      try { Object.defineProperty(navigator, "languages", { get: () => [l] }); localStorage.setItem("danzstak_device_reminder_seen", String(Date.now())); } catch {}
      window.__shared = []; window.__copied = []; window.__drawn = [];
      Object.defineProperty(navigator, "share", { configurable: true, value: async data => { window.__shared.push(data); } });
      Object.defineProperty(navigator, "canShare", { configurable: true, value: canFiles ? data => Boolean(data && data.files) : undefined });
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async text => { window.__copied.push(text); } } });
      const fill = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) { window.__drawn.push({ text: String(text), w: this.canvas.width, h: this.canvas.height }); return fill.call(this, text, ...rest); };
      (0, eval)(look);
    }, [locale, files, LOOK]);
    return ctx;
  };
  const tapCentre = async (page, selector, touch) => {
    const point = await page.$eval(selector, node => { node.scrollIntoView({ block: "center", inline: "nearest" }); const r = node.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (touch) await page.touchscreen.tap(point.x, point.y); else await page.mouse.click(point.x, point.y);
  };
  const readable = (label, seen) => { const worst = seen ? Math.min(...seen.bg.map(stop => contrast(seen.colour, stop))) : 0; fail(worst >= 4.5, `${label}: ${seen?.colour} on ${seen?.bg?.join(" / ")} is ${worst.toFixed(2)}:1`); };
  const roomy = (label, seen, width) => fail(seen && seen.w >= 44 && seen.h >= 44 && seen.left >= -0.5 && seen.right <= width + 0.5, `${label}: ${seen ? `${seen.w}×${seen.h} at ${seen.left}-${seen.right}` : "missing"}`);
  const routes = (page, extra = () => null) => page.route("https://api.danzstak.com/**", async route => {
    const p = new URL(route.request().url()).pathname, handled = extra(route, p);
    if (handled) { await handled; return; } // the extra answered it
    if (p === "/referral") return json(route, state);
    if (p === "/profiles") return json(route, { profile: PROFILE });
    if (p === "/auth/session") return json(route, { authenticated: true, user: { sub: me, email: "me@example.test" } });
    if (p === "/secure-posts") return json(route, { posts: [] });
    return json(route, {});
  });

  try {
    // ---- 1. The share card in Invite friends ----
    for (const [locale, words] of Object.entries(want)) for (const width of widths) {
      const label = `card ${locale} ${width}px`, ctx = await context(width, locale), page = await ctx.newPage(), errors = [];
      page.on("pageerror", error => errors.push(String(error)));
      await routes(page);
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      try { await page.waitForSelector("#dashInvite:not([hidden]) .referral__card-tall", { timeout: 20000 }); }
      catch { failures.push(`${label}: no share card in Invite friends`); await ctx.close(); continue; }
      const title = await page.evaluate(() => window.__look("#dashInvite .referral__card-title"));
      fail(title?.text === words.card, `${label}: the card title reads "${title?.text}"`);
      readable(`${label} title`, title);
      readable(`${label} hint`, await page.evaluate(() => window.__look("#dashInvite .referral__card .referral__note")));
      for (const size of ["tall", "wide"]) {
        const button = await page.evaluate(sel => window.__look(sel), `#dashInvite .referral__card-${size}`);
        roomy(`${label} ${size}`, button, width); readable(`${label} ${size} button`, button);
        if (size === "tall" && words.tall) fail(button.text === words.tall, `${label}: the tall button reads "${button.text}"`);
      }
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      fail(sideways <= 0, `${label}: sideways ${sideways}px`);
      // Tall, then wide: the share sheet gets the picture at its size, the pivot line and the link.
      for (const [size, w, h] of [["tall", 1080, 1350], ["wide", 1200, 630]]) {
        await page.evaluate(() => { window.__shared = []; window.__drawn = []; });
        await tapCentre(page, `#dashInvite .referral__card-${size}`, width < 760);
        try { await page.waitForFunction(() => window.__shared.length > 0, null, { timeout: 15000 }); }
        catch { failures.push(`${label} ${size}: nothing reached the share sheet`); continue; }
        const sent = await page.evaluate(async () => {
          const data = window.__shared[0], file = data.files?.[0];
          const bitmap = file ? await createImageBitmap(file) : null;
          return { text: data.text, title: data.title, name: file?.name, type: file?.type, w: bitmap?.width, h: bitmap?.height, drawn: window.__drawn.filter(item => item.w > 600).map(item => item.text) };
        });
        fail(sent.w === w && sent.h === h && sent.type === "image/png", `${label} ${size}: picture ${sent.w}×${sent.h} ${sent.type}`);
        fail(sent.text === `${words.pivot} ${LINK}`, `${label} ${size}: share text "${sent.text}"`);
        const drawn = sent.drawn;
        for (const part of ["DANZSTAK", "MARY VALE", "@maryvale", words.pivot.toUpperCase(), `danzstak.com/?ref=${CODE}`]) fail(drawn.includes(part), `${label} ${size}: "${part}" not drawn (${JSON.stringify(drawn)})`);
        const numbers = drawn.filter(text => text !== `danzstak.com/?ref=${CODE}` && text !== "@maryvale" && /\d/.test(text));
        fail(numbers.length === 0, `${label} ${size}: numbers on the card ${JSON.stringify(numbers)}`);
      }
      if (errors.length) failures.push(`${label}: page errors ${errors.join(" | ")}`);
      await ctx.close();
    }
    // Where a picture can't be shared: it is saved and the link copied.
    {
      const label = "card fallback en-US 390px", ctx = await context(390, "en-US", { files: false }), page = await ctx.newPage();
      await routes(page);
      await page.goto(`${base}/dashboard.html`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("#dashInvite:not([hidden]) .referral__card-tall", { timeout: 20000 });
      const download = page.waitForEvent("download", { timeout: 15000 }).catch(() => null);
      await tapCentre(page, "#dashInvite .referral__card-tall", true);
      const file = await download;
      fail(file && file.suggestedFilename() === "danzstak-tall.png", `${label}: saved ${file?.suggestedFilename()}`);
      await page.waitForTimeout(400);
      const after = await page.evaluate(() => ({ copied: window.__copied.slice(), shared: window.__shared.length, status: document.querySelector("#dashInvite .referral__card-status")?.textContent }));
      fail(after.copied.at(-1) === LINK && after.shared === 0 && after.status === want["en-US"].saved, `${label}: ${JSON.stringify(after)}`);
      await ctx.close();
    }

    // ---- 2. The profile's one-time invite card ----
    for (const [locale, words] of Object.entries(want)) for (const width of widths) {
      const label = `invite ${locale} ${width}px`, ctx = await context(width, locale), page = await ctx.newPage(), errors = [], answers = [];
      page.on("pageerror", error => errors.push(String(error)));
      await routes(page, (route, p) => {
        if (p === "/referral/welcome") { answers.push(JSON.parse(route.request().postData() || "{}")); return json(route, { result: "saved" }); }
        return null;
      });
      await page.goto(`${base}/profile.html`, { waitUntil: "domcontentloaded" });
      try { await page.waitForSelector(".profile-invite .profile-invite__share", { timeout: 20000 }); }
      catch { failures.push(`${label}: no invite card`); await ctx.close(); continue; }
      const title = await page.evaluate(() => window.__look(".profile-invite h2"));
      fail(title.text === words.invite, `${label}: reads "${title.text}"`); readable(`${label} title`, title);
      readable(`${label} note`, await page.evaluate(() => window.__look(".profile-invite__note")));
      const share = await page.evaluate(() => window.__look(".profile-invite__share")), later = await page.evaluate(() => window.__look(".profile-invite__later"));
      roomy(`${label} share`, share, width); roomy(`${label} later`, later, width);
      readable(`${label} share`, share); readable(`${label} later`, later);
      fail(share.text === words.share && later.text === words.later, `${label}: buttons read "${share.text}" / "${later.text}"`);
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      fail(sideways <= 0, `${label}: sideways ${sideways}px`);
      const useShare = width !== 360;
      await tapCentre(page, useShare ? ".profile-invite__share" : ".profile-invite__later", width < 760);
      await page.waitForTimeout(1800);
      const after = await page.evaluate(() => ({ shared: window.__shared.slice(), card: Boolean(document.querySelector(".profile-invite")) }));
      if (useShare) fail(after.shared.length === 1 && after.shared[0].url === LINK && after.shared[0].text.includes(CODE), `${label}: share sheet got ${JSON.stringify(after.shared)}`);
      fail(answers.length === 1 && answers[0].answer === (useShare ? "shared" : "later"), `${label}: answers sent ${JSON.stringify(answers)}`);
      fail(!after.card, `${label}: the card stayed after the answer`);
      if (errors.length) failures.push(`${label}: page errors ${errors.join(" | ")}`);
      await ctx.close();
    }
    // Answered before: never shown again.
    {
      const ctx = await context(390, "en-US"), page = await ctx.newPage();
      await routes(page, (route, p) => (p === "/referral" ? json(route, { ...state, welcomed: true }) : null));
      await page.goto(`${base}/profile.html`, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(3000);
      fail(!(await page.$(".profile-invite")), "invite: shown again after it was answered");
      await ctx.close();
    }

    // ---- 3. "Tell DanzStak you're booked?" on the booking page ----
    const venue = { name: "Tresor", address: "Köpenicker Str. 70, 10179 Berlin, Germany", venueKey: "tresor-berlin" };
    for (const [locale, words] of Object.entries(want)) for (const width of widths) {
      const label = `booked ${locale} ${width}px`, ctx = await context(width, locale), page = await ctx.newPage(), errors = [], sent = [];
      page.on("pageerror", error => errors.push(String(error)));
      await routes(page, (route, p) => {
        if (p === "/booked-news") { sent.push(JSON.parse(route.request().postData() || "{}")); return json(route, { result: "posted" }); }
        return null;
      });
      await page.goto(`${base}/booking-selections.html`, { waitUntil: "domcontentloaded" });
      try { await page.waitForFunction(() => window.danzstakBookedNews?.ask, null, { timeout: 20000 }); }
      catch { failures.push(`${label}: no booked-news script`); await ctx.close(); continue; }
      await page.evaluate(v => window.danzstakBookedNews.ask([v.venueKey], [v]), venue);
      await page.waitForSelector("dialog.booked-news[open]", { timeout: 5000 });
      const title = await page.evaluate(() => window.__look("dialog.booked-news .booked-news__title"));
      if (words.booked) fail(title.text === words.booked, `${label}: reads "${title.text}"`);
      readable(`${label} title`, title); readable(`${label} lead`, await page.evaluate(() => window.__look("dialog.booked-news .booked-news__lead")));
      const yes = await page.evaluate(() => window.__look("dialog.booked-news .booked-news__yes")), no = await page.evaluate(() => window.__look("dialog.booked-news .booked-news__no"));
      roomy(`${label} yes`, yes, width); roomy(`${label} no`, no, width); readable(`${label} yes`, yes); readable(`${label} no`, no);
      if (words.yes) fail(yes.text === words.yes, `${label}: Yes reads "${yes.text}"`);
      const lead = await page.$eval("dialog.booked-news .booked-news__lead", node => node.textContent);
      fail(lead.includes("Tresor"), `${label}: the club isn't named ("${lead}")`);
      const useYes = width !== 360;
      await tapCentre(page, useYes ? "dialog.booked-news .booked-news__yes" : "dialog.booked-news .booked-news__no", width < 760);
      await page.waitForTimeout(300);
      const status = await page.$eval("dialog.booked-news .booked-news__status", node => node.textContent).catch(() => "");
      if (useYes && words.thanks) fail(status === words.thanks, `${label}: says "${status}"`);
      fail(sent.length === 1 && JSON.stringify(sent[0]) === JSON.stringify({ venue: venue.venueKey, answer: useYes ? "yes" : "no" }), `${label}: sent ${JSON.stringify(sent)}`);
      await page.waitForTimeout(1200);
      fail(!(await page.$("dialog.booked-news[open]")), `${label}: still open after the answer`);
      if (errors.length) failures.push(`${label}: page errors ${errors.join(" | ")}`);
      await ctx.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures, [], failures.join("\n"));
  console.log("Share card: tall 1080x1350 and wide 1200x630 to the share sheet with the pivot line and the link, no numbers drawn, saved and copied where a picture can't be shared; the profile's invite card answered once; \"Tell DanzStak you're booked?\" sends only the booking and the answer; 320-1280px, English and Italian, 44px, centre taps, 4.5:1.");
})().catch(error => { console.error(error.message || error); process.exit(1); });
