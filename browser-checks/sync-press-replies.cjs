"use strict";
// PRESS-REPLIES (owner 2026-12-11: "And the replies come back to the account sync module"): on the official DanzStak
// account, SYNC shows a Press tab; an outlet's reply opens as its own thread with the release and, only inside the open
// thread, the outlet's address; the answer box sends from a centre tap on Send. A member never sees the tab. An outlet
// that asked to be left alone shows the note and a closed box. 320/360/390/430px and 1280, English and Italian.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const baseUrl = process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8017";
const screenshots = path.join("docs", "screenshots", "sync-press-replies");
const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const threads = [
  { outletKey: "outlet:albumism.com", outletName: "Albumism", releaseId: "2026-12-24", releaseTitle: "DanzStak launch", lastAt: "2026-12-17T17:00:00.000Z", lastPreview: "We'd love to run this on the 24th.", lastDirection: "inbound", unread: 1, unsubscribed: false },
  { outletKey: "outlet:rumore.it", outletName: "Rumore", releaseId: "2026-12-24", releaseTitle: "DanzStak launch", lastAt: "2026-12-17T16:00:00.000Z", lastPreview: "Rimuovetemi dalla lista.", lastDirection: "inbound", unread: 0, unsubscribed: true }
];
const detail = {
  "outlet:albumism.com": { thread: { outletKey: "outlet:albumism.com", outletName: "Albumism", releaseTitle: "DanzStak launch", address: "music@albumism.com", unsubscribed: false, canReply: true }, messages: [{ id: "a", direction: "inbound", from: "music@albumism.com", content: "We'd love to run this on the 24th. Can you send a hi-res photo?", status: "received", at: "2026-12-17T17:00:00.000Z" }] },
  "outlet:rumore.it": { thread: { outletKey: "outlet:rumore.it", outletName: "Rumore", releaseTitle: "DanzStak launch", address: "redazione@rumore.it", unsubscribed: true, canReply: false }, messages: [{ id: "b", direction: "inbound", from: "redazione@rumore.it", content: "Rimuovetemi dalla lista.", unsubscribe: true, status: "received", at: "2026-12-17T16:00:00.000Z" }] }
};

(async () => {
  fs.mkdirSync(screenshots, { recursive: true });
  const browser = await chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: "msedge", headless: true });
  try {
    const runs = [...[320, 360, 390, 430, 1280].map(width => [width, "en", true]), [320, "it", true], [390, "it", true], [390, "en", false]];
    for (const [width, language, owner] of runs) {
      const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, hasTouch: width < 700, serviceWorkers: "block", locale: language === "it" ? "it-IT" : "en-US" });
      await context.addInitScript(lang => { try { localStorage.setItem("danzstak_language", lang); } catch {} }, language);
      const page = await context.newPage(), errors = [], posted = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://api.danzstak.com/**", route => {
        const request = route.request(), url = new URL(request.url()), endpoint = url.pathname;
        if (endpoint === "/auth/session") return json(route, { authenticated: true, user: { sub: "00000000-0000-4000-8000-000000000001", email: "press@example.test" } });
        if (endpoint === "/ops/me") return json(route, { owner });
        if (endpoint === "/ops/press/replies" && request.method() === "GET") {
          if (!owner) return json(route, { error: "Not found" }, 403);
          const outlet = url.searchParams.get("outlet");
          return json(route, outlet ? detail[outlet] : { threads });
        }
        if (endpoint === "/ops/press/replies" && request.method() === "POST") { posted.push(JSON.parse(request.postData() || "{}")); return json(route, { statusText: "sent" }); }
        if (endpoint === "/conversations") return json(route, { conversations: [] });
        if (endpoint === "/calls/devices") return json(route, { devices: [] });
        if (endpoint === "/calls/inbox") return json(route, { events: [] });
        if (endpoint === "/friends") return json(route, { friends: [] });
        if (endpoint === "/calls/directory") return json(route, { users: [] });
        return json(route, {});
      });
      await page.goto(`${baseUrl}/messages.html`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => typeof window.danzstakLoadPressThreads === "function");
      const tab = page.locator('[data-chat-filter="press"]');
      if (!owner) {
        await page.waitForTimeout(600);
        assert.equal(await tab.isVisible(), false, "a member never sees the Press tab");
        assert.equal(errors.length, 0, `member browser errors: ${errors.join(" | ")}`);
        await context.close();
        continue;
      }
      await tab.waitFor({ state: "visible" });
      assert.equal((await tab.textContent()).trim(), language === "it" ? "Stampa" : "Press");
      const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-chat-filter]")].filter(node => !node.hidden).map(node => { const rect = node.getBoundingClientRect(); return { top: Math.round(rect.top), fits: node.scrollWidth <= node.clientWidth + 1 }; }));
      assert.equal(new Set(tabs.map(item => item.top)).size, 1, `${width}px the five SYNC tabs sit on one row: ${JSON.stringify(tabs)}`);
      assert.ok(tabs.every(item => item.fits), `${width}px every tab's word fits its tab: ${JSON.stringify(tabs)}`);
      const tabBox = await tab.boundingBox();
      assert.ok(tabBox.height >= 44, `${width}px Press tab is 44px tall`);
      await page.mouse.click(tabBox.x + tabBox.width / 2, tabBox.y + tabBox.height / 2);
      const row = page.locator('.conversation-user[data-outlet-key="outlet:albumism.com"]');
      await row.waitFor();
      assert.ok(!(await page.locator("#conversationUsers").textContent()).includes("@"), `${width}px the list never shows an address`);
      assert.equal(await page.locator(".conversation-user").count(), 2);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 0, `${width}px the Press list doesn't scroll sideways`);
      const rowBox = await row.boundingBox();
      await page.mouse.click(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2);

      const list = page.locator("#messageList");
      await list.getByText("hi-res photo").waitFor();
      const to = await page.locator(".press-thread-address").textContent();
      assert.equal(to, language === "it" ? "Scrivi a music@albumism.com" : "Writing to music@albumism.com", "the address shows inside the open thread");
      assert.equal(await page.locator("#messageForm").isHidden(), true, "the member chat box is not used for press email");
      assert.equal(await page.locator("#headerPhone").isVisible(), false, "no call button on an email thread");
      const input = page.locator("#pressReplyInput");
      await input.fill("Thanks! The photo is on the press page.");
      const send = page.locator("#pressReplyForm .message-send");
      await send.scrollIntoViewIfNeeded();
      const sendBox = await send.boundingBox();
      assert.ok(sendBox.width >= 44 && sendBox.height >= 44, `${width}px Send is 44px: ${JSON.stringify(sendBox)}`);
      const hit = await page.evaluate(([x, y]) => { const target = document.elementFromPoint(x, y), button = document.querySelector("#pressReplyForm .message-send"); return button === target || button.contains(target); }, [sendBox.x + sendBox.width / 2, sendBox.y + sendBox.height / 2]);
      assert.ok(hit, `${width}px nothing covers the centre of Send`);
      await page.mouse.click(sendBox.x + sendBox.width / 2, sendBox.y + sendBox.height / 2);
      await page.locator("#pressReplyForm .booking-reply-status").filter({ hasText: language === "it" ? "Inviata per email da The Signal." : "Sent by email from The Signal." }).waitFor();
      assert.equal(posted.length, 1); assert.equal(posted[0].outletKey, "outlet:albumism.com"); assert.match(posted[0].clientMessageId, /^[a-f0-9]{32}$/);
      const threadOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(threadOverflow <= 0, `${width}px the thread doesn't scroll sideways`);
      if ([320, 390, 1280].includes(width)) await page.screenshot({ path: path.join(screenshots, `${width}-${language}.png`) });

      // An outlet that asked to be left alone: the note shows and the box is closed.
      await page.evaluate(() => window.danzstakLoadPressThreads && document.querySelector('[data-chat-filter="press"]').click());
      const rumore = page.locator('.conversation-user[data-outlet-key="outlet:rumore.it"]');
      if (!(await rumore.isVisible())) await page.evaluate(() => document.body.classList.remove("is-conversation-open"));
      await rumore.waitFor({ state: "visible" });
      await rumore.click();
      await list.getByText("Rimuovetemi dalla lista.").waitFor();
      assert.equal(await input.isDisabled(), true, "no reply to an outlet that asked to be left alone");
      await page.locator("#pressReplyForm .booking-reply-status").filter({ hasText: language === "it" ? "Questa testata ha chiesto di non ricevere email" : "This outlet asked not to be emailed" }).waitFor();

      assert.equal(errors.length, 0, `${width}px browser errors: ${errors.join(" | ")}`);
      await context.close();
    }
    console.log("SYNC Press replies verification passed at 320, 360, 390, 430 and 1280px (en), 320 and 390px (it), and the member view.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
