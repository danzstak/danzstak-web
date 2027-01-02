"use strict";
// Night highlights (owner 1 Jan 2027, his phone, Mix's side menu at Night: "If a highlight an item on the menu that labels
// should read through the highlight"). Day's pale hover colours sat under Night's light labels and hid the words. On pages
// that have moved to Night, every link, button, summary and tab is forced into hover, focus and press, and its label must
// read at 4.5:1 (3:1 for large type) against what is painted behind it. A page at rest can't show this, so a look at the
// page alone never caught it. Words over a picture or gradient are left to the eye.
// 2 Jan 2027: the Pipeline is opened with a full account too (clubs, replies, a booked show, costs), and every word on each page is
// read at rest, not only its controls: on an empty account the parts that could not be read at Night never showed.
// The same pages are read in Afterhours, Zine and Studio on a light phone (owner 1 Jan 2027: "Fix EPK builder", with the faint
// words on other pages): SYNC and the Pipeline had white words on white in Afterhours. Signed out: looks-words.cjs.
// Run: DANZSTAK_BASE_URL=http://127.0.0.1:8017 node browser-checks/night-highlights.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { reader } = require("../scripts/read-labels.cjs");

const base = process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8017";
const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", me = "11111111-1111-4111-8111-111111111111";
// [page, fewest controls it must show, open the side menu]: too few means the page didn't load and the check proves nothing.
const pages = [["feed.html", 20, true], ["profile.html", 20], ["messages.html", 10], ["trusted-contacts.html", 6], ["bazaar.html", 15], ["booking.html", 15], ["support.html", 6], ["booking-selections.html", 40]];
const states = [[], ["hover"], ["focus", "focus-visible"], ["hover", "active", "focus"]];
const post = { postId: "33333333-3333-4333-8333-333333333333", userId: me, authorMemberId: me, authorName: "Night Shift", content: "Doors at 8.", createdAt: new Date(Date.now() - 3600e3).toISOString(), audience: "public", isOwner: true, likes: 1, comments: [] };
const chat = { contactEmail: "a@example.test", memberId: "00000000-0000-4000-8000-000000000001", name: "Alice Rivera", preview: "See you Friday", updatedAt: "2026-11-07T18:24:00.000Z", canContact: true, unread: 2 };

const day = ahead => new Date(Date.now() + ahead * 864e5).toISOString().slice(0, 10);
const club = (key, name, booking, extra = {}) => ({ venueKey: key.repeat(20), name, address: `${name} St, Oakland, CA`, categories: ["live music", "punk"], websites: ["https://club.example/"], phones: ["(916) 555-0100"], emails: ["booking@club.example"], position: [-122, 38], booking: { feeCurrency: "USD", ...booking }, ...extra });
const tour = { venues: [club("a", "Found Room", { status: "Not contacted" }), club("b", "Pitched Hall", { status: "Email sent", pipeline: { stage: "pitched", pitchedAt: `${day(-14)}T10:00:00.000Z` } }), club("c", "Waiting Room", { status: "Date proposed", showDate: day(9), dateOptions: [day(9), day(12)], pipeline: { stage: "offer" } }), club("d", "Booked Basement", { status: "Confirmed", showDate: day(5), fee: "400", evidence: "Written OK by email", pipeline: { stage: "booked" } })],
  artist: { name: "Night Shift", genre: "Punk", hometown: "Sacramento, CA", epk: "https://danzstak.com/epk.html?id=night" }, tour: { currency: "USD", people: 3, departOn: day(2), returnBy: day(20) }, revision: "r1", estimate: {}, epk: { ready: true, published: true }, stats: { sent: 6, delivered: 6, bounced: 0, opened: 3, replied: 2, booked: 1, replyRate: 33, bookedRate: 16 }, ownShows: [] };

(async () => {
  const browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true }), bad = [], counts = [];
  const check = async ([file, fewest, menu, look]) => {
    const name = look === "night" ? file : `${file} ${look}`;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: look === "night" ? "dark" : "light", serviceWorkers: "block", reducedMotion: "reduce", locale: "en-US", bypassCSP: true }), page = await context.newPage(), cdp = await context.newCDPSession(page);
    await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route("https://api.danzstak.com/**", route => {
      const at = new URL(route.request().url()).pathname, headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type" };
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      const body = at === "/auth/session" ? { authenticated: true, user: { sub: me, email: "owner@example.test" } } : at === "/profiles" ? { profile: { memberId: me, isOwner: true, cloudProfile: true, name: "Night Shift", handle: "nightshift", language: "en" } }
        : at === "/conversations" ? { conversations: [chat] } : /posts/.test(at) ? { posts: [post], items: [post] }
        : at === "/booking-pipeline" ? tour : at === "/tour-manager/credits" ? { bookingEmailCredits: 8, activity: [] } : at === "/tour-manager/outreach" ? { messages: [], replies: [] } : at === "/epk" ? { kit: { artistName: "Night Shift", genres: ["Punk"], hometown: "Sacramento, CA" }, published: true, publicId: "night" } : {};
      return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
    });
    await page.addInitScript(look => { try { localStorage.setItem("danzstak_device_prompt_seen", "1"); if (look !== "night") localStorage.setItem("danzstak_look", look); } catch {} }, look);
    await page.goto(`${base}/${file}`, { waitUntil: "load" });
    await page.waitForFunction(least => [...document.querySelectorAll("a,button")].filter(el => el.getClientRects().length).length >= least, fewest, { timeout: 20000 });
    await page.waitForTimeout(600);
    assert.deepEqual(await page.evaluate(() => [document.documentElement.dataset.look, document.documentElement.classList.contains("look-night")]), [look === "night" ? "backstage" : look, look === "night" || look === "afterhours"], `${name} is at Night on a dark phone, and Afterhours wears the dark-page colours on a light one`);
    await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
    const scan = async (view, scope) => {
      await page.evaluate(reader);
      await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
      const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
      const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: ["a", "button", "summary", '[role="tab"]', '[role="button"]'].map(s => `${scope}${s}`).join(",") });
      const force = (nodeId, forcedPseudoClasses) => cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses }).then(() => true, () => false); // false: the page redrew it away
      const labels = new Set();
      for (const nodeId of nodeIds) {
        const { object } = await cdp.send("DOM.resolveNode", { nodeId }).catch(() => ({})); if (!object) continue;
        for (const state of states) {
          if (!await force(nodeId, state)) break;
          const { result } = await cdp.send("Runtime.callFunctionOn", { objectId: object.objectId, returnByValue: true, functionDeclaration: "function(){return this.getClientRects().length?window.__worstLabel(this):null}" }).catch(() => ({ result: {} }));
          if (!result.value) break;
          labels.add(nodeId);
          const { short, ratio, text, ink, ground } = result.value;
          if (short > 0.005) bad.push(`${name}${view} ${state.join("+") || "at rest"}: "${text}" ${ratio.toFixed(2)}:1, ${ink} on rgb(${ground})`);
        }
        await force(nodeId, []);
      }
      counts.push(`${name}${view} ${labels.size}`);
      return labels.size;
    };
    if (file === "booking-selections.html") await page.locator(".venue-card").nth(3).waitFor({ state: "visible", timeout: 15000 });
    await page.evaluate(reader);
    const readWords = async view => {
      const words = await page.evaluate(() => [...document.querySelectorAll("body *")].filter(el => !el.closest("svg,option,script,style,noscript,:disabled,[aria-disabled=true]") && [...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim()) && el.getClientRects().length && el.getBoundingClientRect().width > 3 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        .map(el => ({ at: el.closest("[class]")?.className.toString().slice(0, 50), ...window.__worstLabel(el) })));
      assert.ok(words.length >= 10, `${name}: too few words read (${words.length})`);
      for (const { short, ratio, text, ink, ground, at } of words) if (short > 0.005) bad.push(`${name}${view} words: "${text}" (${at}) ${ratio.toFixed(2)}:1, ${ink} on rgb(${ground})`);
      assert.ok(await scan(view, "") > 0, `${name}${view}: labels were read`);
    };
    await readWords("");
    // The same page on a computer, where the bar spells out its names and The Stage shows more lines.
    await page.setViewportSize({ width: 1280, height: 844 }); await page.waitForTimeout(150);
    await readWords(" 1280px");
    if (menu) {
      await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(150);
      await page.locator('[aria-label="Menu"]:visible').first().click();
      await page.locator("#mobileNavMenu .menu-group-toggle").first().waitFor({ state: "visible" });
      await page.evaluate(() => document.querySelectorAll("#mobileNavMenu details").forEach(group => { group.open = true; }));
      assert.ok(await scan(" menu", "#mobileNavMenu ") >= 15, "the side menu's rows were read");
    }
    await context.close();
  };
  try { const queue = ["night", "afterhours", "zine", "studio"].flatMap(look => pages.map(([name, fewest, menu]) => [name, fewest, menu, look])); await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await check(queue.shift()); })); }
  finally { await browser.close(); }
  assert.deepEqual([...new Set(bad)], [], "every word reads at Night, in Afterhours, Zine and Studio, and every label through hover, focus and press");
  console.log(`Night highlight checks passed at 390 and 1280px, at Night and in Afterhours, Zine and Studio (controls read: ${counts.join(", ")}): every link, button, menu row and tab keeps its label at 4.5:1 through hover, focus and press.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
