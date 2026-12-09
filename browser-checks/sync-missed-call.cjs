"use strict";
// Owner 2026-12-09 ("When a user has a missed call it should say missed call from ?"): a call that rang out sits in the SYNC
// thread as one centred line: "Missed voice call from Mary" with a green Call back (44px, centre tap starts the same kind of
// call) for the person called; "Video call · No answer" for the caller. The chat list says "Missed voice call", translated.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const baseUrl = process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8017";
const widths = [320, 360, 390, 430, 1280];
const screenshots = path.join("docs", "screenshots", "sync-missed-call");
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const missedId = "1765238400000#22222222-2222-4222-8222-222222222222", outgoingId = "1765242000000#33333333-3333-4333-8333-333333333333";

(async () => {
  fs.mkdirSync(screenshots, { recursive: true });
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: "msedge", headless: true });
  try {
    for (const [width, language] of [...widths.map(w => [w, "en"]), [390, "it"]]) {
      const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, hasTouch: width < 700, serviceWorkers: "block", locale: language === "it" ? "it-IT" : "en-US" });
      await context.addInitScript(lang => { try { localStorage.setItem("danzstak_language", lang); } catch {} }, language);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), endpoint = new URL(request.url()).pathname;
        if (endpoint === "/auth/session") return json(route, { authenticated: true, user: { sub: "00000000-0000-4000-8000-000000000001", email: "me@example.test" } });
        if (endpoint === "/conversations") return json(route, { conversations: [{ contactEmail: "mary@example.test", memberId: "00000000-0000-4000-8000-000000000002", name: "Mary", preview: "Missed voice call", updatedAt: "2025-12-09T00:00:00.000Z", unread: 1, canContact: true }] });
        if (endpoint === "/messages" && request.method() === "GET") return json(route, { messages: [
          { messageId: "1765230000000#11111111-1111-4111-8111-111111111111", senderEmail: "mary@example.test", recipientEmail: "me@example.test", content: "Buongiorno", createdAt: "2025-12-08T21:40:00.000Z" },
          { messageId: missedId, senderEmail: "mary@example.test", recipientEmail: "me@example.test", content: "", createdAt: "2025-12-09T00:00:00.000Z", callLog: "missed", callMode: "phone" },
          { messageId: outgoingId, senderEmail: "me@example.test", recipientEmail: "mary@example.test", content: "", createdAt: "2025-12-09T01:00:00.000Z", callLog: "missed", callMode: "video", read: false }
        ], canContact: true });
        if (endpoint === "/calls/devices") return json(route, { devices: [] });
        if (endpoint === "/calls/inbox") return json(route, { events: [] });
        if (endpoint === "/friends") return json(route, { friends: [] });
        if (endpoint === "/calls/directory") return json(route, { users: [] });
        return json(route, {});
      });
      await page.goto(`${baseUrl}/messages.html`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => typeof currentEmail !== "undefined" && currentEmail === "me@example.test");
      const row = page.locator(".conversation-user").first();
      await row.waitFor();
      const previewWord = language === "it" ? "Chiamata vocale persa" : "Missed voice call";
      assert.ok((await row.textContent()).includes(previewWord), `${width}px ${language}: chat list says ${previewWord}: ${await row.textContent()}`);
      await row.click();

      const missed = page.locator(`.message.call-log[data-message-id="${missedId}"]`);
      await missed.waitFor();
      const words = language === "it" ? "Chiamata vocale persa da Mary" : "Missed voice call from Mary";
      assert.equal((await missed.locator(".call-log-text").textContent()).trim(), words, `${width}px ${language}: missed line`);
      const outgoing = page.locator(`.message.call-log[data-message-id="${outgoingId}"]`);
      assert.equal((await outgoing.locator(".call-log-text").textContent()).trim(), language === "it" ? "Videochiamata · Nessuna risposta" : "Video call · No answer");
      assert.equal(await outgoing.locator(".call-log-back").count(), 0, "the caller gets no Call back");
      assert.equal(await missed.locator(".message-text, .message-receipt").count(), 0, "no bubble parts on a call line");

      const back = missed.locator(".call-log-back");
      assert.equal((await back.textContent()).trim(), language === "it" ? "Richiama" : "Call back");
      await back.scrollIntoViewIfNeeded();
      const geometry = await page.evaluate(id => {
        const line = document.querySelector(`.message.call-log[data-message-id="${id}"]`), list = line.parentElement, b = line.querySelector(".call-log-back").getBoundingClientRect(), l = line.getBoundingClientRect(), p = list.getBoundingClientRect();
        return { bw: b.width, bh: b.height, centre: Math.abs((l.left + l.right) / 2 - (p.left + list.clientLeft + list.clientWidth / 2)), inside: l.left >= p.left - 1 && l.right <= p.right + 1, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, bg: getComputedStyle(line.querySelector(".call-log-back")).backgroundColor };
      }, missedId);
      assert.ok(geometry.bw >= 44 && geometry.bh >= 44, `${width}px Call back is 44px: ${JSON.stringify(geometry)}`);
      assert.ok(geometry.centre <= 2 && geometry.inside, `${width}px the line is centred inside the thread: ${JSON.stringify(geometry)}`);
      assert.ok(geometry.overflow <= 0, `${width}px no sideways scroll`);
      assert.equal(geometry.bg, "rgb(21, 128, 61)", "Call back is a green go button");

      if (width === 390) await page.screenshot({ path: path.join(screenshots, `${width}-${language}.png`) });
      // Centre tap on Call back starts a voice call (the header phone button).
      await page.evaluate(() => { const phone = document.getElementById("headerPhone"); phone.disabled = false; phone.addEventListener("click", () => { window.__calledBack = "phone"; }, { once: true }); });
      const box = await back.boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      assert.equal(await page.evaluate(() => window.__calledBack), "phone", `${width}px Call back starts a voice call`);

      assert.equal(errors.length, 0, `${width}px browser errors: ${errors.join(" | ")}`);
      await context.close();
    }
    console.log(`SYNC missed call verification passed at ${widths.join(", ")}px (en) and 390px (it).`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
