"use strict";
// NEWS part 4: "Let Sigmund write it" in the newsletter writer (newsletters.html), 320/360/390/430 with touch, en + it.
// - not paid: the price, the refund rule and Pay; Pay starts a checkout of kind "news" and goes to Stripe;
// - paid: the note, Write it fills the subject and the message, then Make another version sends the earlier draft;
//   the writer still taps Send twice;
// - back from Stripe before the payment arrived: Check again, never a second Pay;
// - 44px targets, centre taps, no sideways scroll, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test", root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".webp": "image/webp" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const output = path.resolve("docs/screenshots/newsletters");
const WORDS = {
  en: { write: "Write to your fans", sigmund: "Let Sigmund write it", note: "What's new?", pay: /^Pay \$6\.30$/, writeIt: "Write it", another: "Make another version", wrote: "Sigmund wrote this", check: "Check again", sendTo: "Send to 3 fans", sendAgain: "Tap again to send to 3", price: "a newsletter", freeLine: "Free with your AI EPK." },
  it: { write: "Scrivi ai tuoi fan", sigmund: "Fallo scrivere a Sigmund", note: "Che novità ci sono?", pay: /^Paga /, writeIt: "Scrivila", another: "Fai un'altra versione", wrote: "L'ha scritta Sigmund", check: "Controlla di nuovo", sendTo: "Invia a 3 fan", sendAgain: "Tocca di nuovo per inviare a 3", price: "a newsletter", freeLine: "Gratis con il tuo EPK AI." }
};
const AI = { available: true, paid: 0, open: false, drafts: 0, usesLeft: 3, nextAt: "", priceCents: 500, feeCents: 130, totalCents: 630, disclaimer: "AI drafts can be wrong or out of date. DanzStak doesn't verify them. You must review every word, and you're responsible for what you publish or send. No guarantee of bookings or press. We never train AI on your content." };

async function open(browser, { width, locale, ai, query = "" }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await context.newPage(), errors = [], calls = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(`${base}/**`, route => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.route("https://checkout.stripe.com/**", route => route.fulfill({ status: 200, contentType: "text/html", body: "<title>Stripe</title>" }));
  let drafts = 0;
  await page.route("https://api.danzstak.com/**", route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method();
    const headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-methods": "GET,POST", "access-control-allow-headers": "content-type" };
    const reply = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) });
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers });
    const body = request.postData() ? JSON.parse(request.postData()) : null;
    calls.push({ method, path: p, body });
    if (p === "/fans/senders") return reply({ artist: true, senders: [], sendsFor: [], freeArtists: 3, maxSenders: 5 });
    if (p === "/fans/newsletter" && method === "GET") return reply({ fans: 3, last: null, nextAt: "", perDay: 2000, ai });
    if (p === "/fans/newsletter/ai") { drafts += 1; return reply({ draft: { subject: `Static Bloom is out (${drafts})`, text: "Our new 7-inch is out.\n\nNight Shift" }, usesLeft: 3 - drafts, nextAt: "" }); }
    if (p === "/tour-manager/ai-epk/checkout") return reply({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_abc" });
    if (p === "/fans/newsletter" && method === "POST") return reply({ last: { id: "y", subject: body.subject, status: "sent", total: 3, sent: 3, bounced: 0, complained: 0 }, nextAt: "2026-12-09T10:00:00Z" });
    return reply({});
  });
  await page.goto(`${base}/newsletters.html${query}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, calls };
}

async function centreTap(page, locator, label) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const height = await locator.evaluate(node => node.offsetHeight);
  assert.ok(box && height >= 44, `${label}: 44px target (${height})`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await locator.evaluate((node, [px, py]) => { const top = document.elementFromPoint(px, py); return node === top || node.contains(top); }, [x, y]), `${label}: nothing covers its centre`);
  await page.touchscreen.tap(x, y);
}
async function noOverflow(page, label) { const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(over <= 0, `${label}: no sideways scroll (${over}px)`); }

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const [lang, locale] of [["en", "en-US"], ["it", "it-IT"]]) {
      const w = WORDS[lang];
      for (const width of [320, 360, 390, 430]) {
        const tag = `${width} ${lang}`;
        // Not paid: the price and Pay, which goes to Stripe with kind "news".
        {
          const { context, page, errors, calls } = await open(browser, { width, locale, ai: AI });
          await centreTap(page, page.getByRole("button", { name: w.write }), `${tag} Write`);
          await centreTap(page, page.getByRole("button", { name: w.sigmund }), `${tag} Sigmund`);
          await page.getByLabel(w.note).fill("Our new 7-inch is out Friday.");
          await page.locator(".ds-fan-news-ai-price").waitFor();
          assert.match(await page.locator(".ds-fan-news-ai-price").textContent(), /6[.,]30/, `${tag}: the price`);
          await noOverflow(page, `${tag} price`);
          if (width === 390) await page.screenshot({ path: path.join(output, `sigmund-pay-${width}-${lang}.png`), fullPage: true });
          await centreTap(page, page.getByRole("button", { name: w.pay }), `${tag} Pay`);
          await page.waitForURL(/checkout\.stripe\.com/);
          assert.equal(calls.find(c => c.path === "/tour-manager/ai-epk/checkout")?.body?.kind, "news", `${tag}: a newsletter checkout`);
          assert.deepEqual(errors, [], `${tag}: no page errors`);
          await context.close();
        }
        // Paid: Write it fills the writer, Make another version sends the earlier draft, then Send twice.
        {
          const { context, page, errors, calls } = await open(browser, { width, locale, ai: { ...AI, paid: 1 } });
          await centreTap(page, page.getByRole("button", { name: w.write }), `${tag} Write`);
          await centreTap(page, page.getByRole("button", { name: w.sigmund }), `${tag} Sigmund`);
          await page.getByLabel(w.note).fill("Our new 7-inch is out Friday.");
          await centreTap(page, page.getByRole("button", { name: w.writeIt, exact: true }), `${tag} Write it`);
          await page.locator(".ds-fan-news-ai-panel .ds-fan-join-status", { hasText: w.wrote }).waitFor();
          assert.equal(await page.locator("input[id^=dsFanNewsSubject]").inputValue(), "Static Bloom is out (1)");
          assert.match(await page.locator("textarea[id^=dsFanNewsText]").inputValue(), /7-inch/);
          const first = calls.find(c => c.path === "/fans/newsletter/ai");
          assert.equal(first.body.note, "Our new 7-inch is out Friday."); assert.equal(first.body.language, lang);
          await centreTap(page, page.getByRole("button", { name: w.another }), `${tag} Another`);
          await page.waitForFunction(() => document.querySelector("input[id^=dsFanNewsSubject]").value.endsWith("(2)"));
          assert.equal(calls.filter(c => c.path === "/fans/newsletter/ai")[1].body.earlier.subject, "Static Bloom is out (1)", `${tag}: a new version knows the last one`);
          await noOverflow(page, `${tag} drafted`);
          if (width === 390) await page.screenshot({ path: path.join(output, `sigmund-draft-${width}-${lang}.png`), fullPage: true });
          await centreTap(page, page.getByRole("button", { name: w.sendTo }), `${tag} Send`);
          assert.ok(!calls.some(c => c.method === "POST" && c.path === "/fans/newsletter"), `${tag}: nothing goes out on one tap`);
          await centreTap(page, page.getByRole("button", { name: w.sendAgain }), `${tag} Send again`);
          await page.waitForFunction(() => !document.querySelector(".ds-fan-news-ai"));
          assert.equal(calls.find(c => c.method === "POST" && c.path === "/fans/newsletter").body.subject, "Static Bloom is out (2)");
          assert.deepEqual(errors, [], `${tag}: no page errors`);
          await context.close();
        }
        // Free with an AI EPK (owner 9 Dec): no price, no Pay; Write it right away.
        {
          const { context, page, errors, calls } = await open(browser, { width, locale, ai: { ...AI, free: true } });
          await centreTap(page, page.getByRole("button", { name: w.write }), `${tag} Write`);
          await centreTap(page, page.getByRole("button", { name: w.sigmund }), `${tag} Sigmund`);
          await page.getByLabel(w.note).fill("Our new 7-inch is out Friday.");
          await page.locator(".ds-fan-news-ai-panel", { hasText: w.freeLine }).waitFor();
          assert.equal(await page.getByRole("button", { name: w.pay }).count(), 0, `${tag}: no Pay with an AI EPK`);
          assert.equal(await page.locator(".ds-fan-news-ai-price").count(), 0, `${tag}: no price with an AI EPK`);
          await centreTap(page, page.getByRole("button", { name: w.writeIt, exact: true }), `${tag} free Write it`);
          await page.locator(".ds-fan-news-ai-panel .ds-fan-join-status", { hasText: w.wrote }).waitFor();
          assert.ok(!calls.some(c => c.path === "/tour-manager/ai-epk/checkout"), `${tag}: no checkout`);
          await noOverflow(page, `${tag} free`);
          if (width === 390) await page.screenshot({ path: path.join(output, `sigmund-free-${width}-${lang}.png`), fullPage: true });
          assert.deepEqual(errors, [], `${tag}: no page errors`);
          await context.close();
        }
        // Back from Stripe before the payment arrived: Check again, never Pay.
        {
          const { context, page, errors } = await open(browser, { width, locale, ai: AI, query: "?ai-news=paid" });
          await centreTap(page, page.getByRole("button", { name: w.write }), `${tag} Write`);
          await centreTap(page, page.getByRole("button", { name: w.sigmund }), `${tag} Sigmund`);
          await page.getByRole("button", { name: w.check }).waitFor();
          assert.equal(await page.getByRole("button", { name: w.pay }).count(), 0, `${tag}: no second Pay`);
          await noOverflow(page, `${tag} check`);
          assert.deepEqual(errors, [], `${tag}: no page errors`);
          await context.close();
        }
      }
    }
    console.log("AI newsletter by Sigmund: pay, free with an AI EPK, write, another version, send twice, no second Pay after Stripe; 320-430, en + it");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
