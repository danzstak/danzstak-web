"use strict";
// Admin → Watch → Security by day (docs/tasks/102-security-by-day.md), with the API answered by fixtures, at 320/360/390/430 and 1280 in four
// languages, Day and Night: closed until tapped, a fold per morning, the owner's note saved beside its line, older days, and the PDF really made.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict"), { chromium } = require("playwright");
const base = "https://review.danzstak.test", output = path.resolve("docs/screenshots/ops-security-days");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const CHECKS = "root-sign-in mode webhooks iam-users access-keys iam-roles role-policies sign-in-places cloudtrail block-public-access public-buckets secrets refusals owner-group admin-log mx spf dmarc dkim ses-domains ses-addresses ses-dkim security-groups own-hosts lambda-settings logs served cookies repo-alerts secret-scanning collaborators deploy-keys committers backup copy".split(" ");
const add = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const OFF = { "2026-12-28": { refusals: ["red", ""], "root-sign-in": ["amber", "ASK"] }, "2026-12-29": { "root-sign-in": ["amber", "ASK"], mode: ["amber", "TEST_KEY"] } }, FIRST = "2026-11-25", TODAY = "2027-01-10";
const dayOf = date => {
  if (date === TODAY) return { date, waiting: true }; if (date === "2027-01-03") return { date, missing: true };
  const lines = CHECKS.map(check => ({ check, state: OFF[date]?.[check]?.[0] || "green", note: OFF[date]?.[check]?.[1] || "", count: 1, names: check === "secrets" ? ["danzstak/some/long-secret-name-that-must-wrap-on-a-small-phone"] : [] })), n = state => lines.filter(line => line.state === state).length;
  return { date, at: `${date}T15:20:23.000Z`, red: n("red"), amber: n("amber"), green: n("green"), lines, changes: { worse: date === "2026-12-28" ? ["refusals"] : [], better: date === "2026-12-29" ? ["refusals"] : [] } };
};
async function open(browser, { width, lang, scheme }) {
  const touch = width < 900, context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, colorScheme: scheme, hasTouch: touch, isMobile: touch, serviceWorkers: "block", acceptDownloads: true, locale: { en: "en-US", it: "it-IT", fr: "fr-FR", es: "es-ES" }[lang] });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const page = await context.newPage(), errors = [], posts = [], asked = [], notes = new Map(); page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(), address = new URL(request.url()), reply = (data, status = 200) => route.fulfill({ status, headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "content-type": "application/json" }, body: JSON.stringify(data) });
    if (address.hostname === "api.danzstak.com") {
      if (address.pathname === "/ops/sigmund" && request.method() === "POST") { const body = JSON.parse(request.postData()); posts.push(body); if (/@/.test(body.note)) return reply({ error: "Leave out email addresses, keys and IP addresses." }, 400); const own = { text: body.note, at: "2027-01-10T18:00:00.000Z" }; notes.set(`${body.date}|${body.check}`, own); return reply({ date: body.date, check: body.check, own }); }
      if (address.pathname === "/ops/sigmund" && address.searchParams.get("view") === "security-days") {
        const to = address.searchParams.get("to") || TODAY, wanted = address.searchParams.get("from") || add(to, -29), from = wanted < FIRST ? FIRST : wanted, days = []; asked.push(address.search);
        for (let date = to; date >= from; date = add(date, -1)) { const day = dayOf(date); for (const line of day.lines || []) if (notes.has(`${date}|${line.check}`)) line.own = notes.get(`${date}|${line.check}`); days.push(day); }
        return reply({ from, to, first: FIRST, today: TODAY, streak: 6, days });
      }
      if (address.pathname === "/ops/sigmund" && !address.search) return reply({ enabled: true, connectors: [], tasks: [], security: { date: "2027-01-09", at: "2027-01-09T15:20:23.000Z", red: 0, amber: 0, green: 35, saved: true, lines: [] } });
      return /^\/ops/.test(address.pathname) ? reply({ owner: true }) : reply({ user: { id: "owner" } });
    }
    if (address.origin !== base) return route.abort();
    const file = path.join(process.cwd(), decodeURIComponent(address.pathname)); if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  await page.goto(`${base}/ops.html`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, posts, asked };
}
const START = { en: "Show the days", it: "Mostra i giorni", fr: "Voir les jours", es: "Ver los días" };
(async () => {
  fs.mkdirSync(output, { recursive: true }); const browser = await launch();
  try {
    for (const [width, lang, scheme] of [[320, "fr", "light"], [360, "es", "dark"], [390, "en", "light"], [430, "it", "dark"], [1280, "en", "light"]]) {
      const label = `${width} ${lang} ${scheme}`, { context, page, errors, posts, asked } = await open(browser, { width, lang, scheme });
      // The box waits for the security check; without the rest of Admin it is shown by the same call.
      await page.waitForFunction(() => window.danzstakSecurityDays); await page.waitForSelector("#opsSecDays:not([hidden])", { timeout: 8000 });
      assert.equal(asked.length, 0, `${label}: nothing is asked before the tap`); assert.equal(await page.textContent("#opsSecDaysShow"), START[lang]);
      await page.click("#opsSecDaysShow"); await page.waitForSelector("#opsSecDaysBody:not([hidden])");
      assert.match(await page.textContent("#opsSecDaysStreak"), /6$/); assert.equal(await page.locator(".ops-secdays__day").count(), 30); assert.equal(await page.locator(".ops-secdays__day--none").count(), 2);
      const red = page.locator("details.ops-secdays__day", { has: page.locator(".ops-secdays__dot--red") }); assert.equal(await red.count(), 1); await red.locator("summary").click(); await red.locator("li").last().waitFor();
      assert.equal(await red.locator("li").count(), 35); assert.equal(await red.locator("li button").count(), 2, `${label}: only the red and the yellow line take a note`);
      if (lang === "en") assert.match(await red.innerText(), /Red · Refused requests \(401 and 403\)\s+Higher than usual\.[\s\S]*Yellow · Root sign-in/);
      const first = red.locator("li").first(); await first.locator("button").click(); await first.locator("textarea").fill("me@x.com"); await first.locator(".ds-btn--go").click();
      await page.waitForFunction(() => document.querySelector('.ops-secdays [role="status"]:not(:empty)')); assert.equal(await first.locator("textarea").inputValue(), "me@x.com", "a refused note stays in the box");
      await first.locator("textarea").fill("A page left open (été)."); await first.locator(".ds-btn--go").click(); await first.locator("textarea").waitFor({ state: "detached" }); assert.match(await first.innerText(), /A page left open \(été\)\./);
      assert.deepEqual([posts[1].action, posts[1].date, posts[1].check], ["security-note", "2026-12-28", "refusals"]);
      await page.click("#opsSecDaysOlder"); await page.waitForFunction(() => document.querySelectorAll(".ops-secdays__day").length === 47); assert.equal(await page.isVisible("#opsSecDaysOlder"), false);
      await page.click(".ops-secdays__what summary");
      const fit = await page.evaluate(() => { const box = document.getElementById("opsSecDays"), room = box.getBoundingClientRect(); return { page: document.documentElement.scrollWidth <= innerWidth, out: [...box.querySelectorAll("*")].filter(node => node.offsetParent && node.getBoundingClientRect().right > room.right + 1).length, small: [...box.querySelectorAll("button,summary,input,textarea")].filter(node => node.offsetParent && node.getBoundingClientRect().height < 44).length }; });
      assert.deepEqual(fit, { page: true, out: 0, small: 0 }, label);
      if (width === 390 || width === 1280) await (await page.$("#opsSecDays")).screenshot({ path: path.join(output, `days-${width}-${lang}.png`) });
      // The PDF: the days picked, the red one and the missing one too, the note, no names of things, and a file that holds together.
      await page.fill("#opsSecDaysFrom", "2026-12-28"); await page.fill("#opsSecDaysTo", "2027-01-05");
      const [download] = await Promise.all([page.waitForEvent("download"), page.click("#opsSecDaysPdfGo")]), file = path.join(output, `check-${lang}-${width}.pdf`); await download.saveAs(file);
      assert.equal(download.suggestedFilename(), "danzstak-security-2026-12-28-2027-01-05.pdf"); const text = fs.readFileSync(file, "latin1");
      assert.ok(text.startsWith("%PDF-1.4") && text.endsWith("%%EOF\n") && text.includes("/DCTDecode"), `${label}: with the logo`); assert.ok(!text.includes("danzstak/some"), "no names of things"); assert.ok(text.includes("\\(\u00e9t\u00e9\\)"));
      const at = Number(/startxref\n(\d+)/.exec(text)[1]), places = [...text.slice(at).matchAll(/^(\d{10}) 00000 n/gm)].map(match => Number(match[1])); assert.equal(text.slice(at, at + 4), "xref"); places.forEach((place, index) => assert.ok(text.startsWith(`${index + 1} 0 obj`, place), `${label}: object ${index + 1}`));
      if (lang === "en") for (const words of ["All green: 6. With yellow and no red: 1. With red: 1. No", "Missing: no report was saved", "not an outside audit"]) assert.ok(text.includes(words), words);
      await page.fill("#opsSecDaysFrom", "2027-01-05"); await page.fill("#opsSecDaysTo", "2026-12-28"); const before = asked.length; await page.click("#opsSecDaysPdfGo"); assert.equal(asked.length, before, "a range the wrong way round asks nothing");
      assert.deepEqual(errors, [], label); await context.close();
    }
    console.log("Security by day: five widths, four languages, Day and Night; notes, older days and the PDF.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
