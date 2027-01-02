"use strict";
// The guide pages in the magazine look (owner 1 Jan 2027: "Start guide pages"; "White paper in Day"). The pages people land on from a
// search or a link: eight guides, the gig list, UK, Europe and Advertise, and Terms and Privacy. Each one is white paper in Day, black at
// Night, and wears the member's own colours in Afterhours, Zine and Studio.
// At 320, 390 and 1280: every word reads at 4.5:1 (3:1 for large type), buttons and related links also under a finger; the logo sits in a
// bar that reaches both edges; headlines are in the magazine lettering, never a smeared copy of it, and every word in them is whole, in five
// languages; buttons are at least 44px; nothing goes sideways. Three pages share these stylesheets and have not moved: they keep their colours.
// Run: DANZSTAK_BASE_URL=http://127.0.0.1:8017 node browser-checks/guide-pages-look.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { reader } = require("../scripts/read-labels.cjs");

const base = process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8017", channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge";
const SPEAKS = ["gigs", "uk", "eu", "advertise"], LEGAL = ["terms", "privacy"];
const PAGES = ["epk-builder", "how-to-make-an-epk", "how-to-get-booked", "find-venues-for-bands", "plan-a-band-tour", "sell-band-merch", "music-business-network", "dj-gigs", ...SPEAKS, ...LEGAL];
// What is painted behind the page in each look.
const GROUND = { Day: "rgb(255, 255, 255)", Night: "rgb(0, 0, 0)", afterhours: "rgb(34, 22, 80)", zine: "rgb(239, 232, 218)", studio: "rgb(245, 245, 247)" };
const BUTTONS = ".howto-go,.uk-go,.adv-go,.gig-quiet,.howto-rel a,.howto-top a,.adv-home,.adv-links a,.home";
const states = [["hover"], ["focus", "focus-visible"], ["hover", "active", "focus"]];
const calls = [{ id: "a1", title: "Friday support slot", venue: "Sample Room", city: "Oakland, CA", fee: "yes", feeWords: "$150 each", about: "Two punk or techno acts.", posted: true }, { id: "a2", title: "Open decks", venue: "Basement", city: "Leeds, UK", fee: "no" }];

const jobs = [];
for (const name of PAGES) for (const look of Object.keys(GROUND)) for (const width of /^[DN]/.test(look) ? [320, 390, 1280] : [320, 390]) jobs.push({ name, look, width, locale: "en-US" });
for (const name of SPEAKS) for (const locale of ["it-IT", "fr-FR", "es-ES", "de-DE"]) for (const look of ["Day", "afterhours", "studio"]) jobs.push({ name, look, width: 320, locale });

(async () => {
  const browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true }), bad = []; let words = 0, controls = 0;
  const open = async ({ name, look, width, locale }) => {
    const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: look === "Night" ? "dark" : "light", locale, serviceWorkers: "block", reducedMotion: "reduce" }), page = await context.newPage();
    page.on("pageerror", error => bad.push(`${name} ${look} ${width}px ${locale}: page error ${error.message}`));
    await page.route("https://www.rampify.dev/**", route => route.abort());
    await page.route("https://api.danzstak.com/**", route => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" }, body: JSON.stringify({ left: 40, calls }) }));
    if (!/^[DN]/.test(look)) await page.addInitScript(value => localStorage.setItem("danzstak_look", value), look);
    await page.goto(`${base}/${name}.html`, { waitUntil: "load" }); await page.evaluate(() => document.fonts.ready); await page.evaluate(reader);
    return { context, page };
  };
  const check = async job => {
    const { name, look, width, locale } = job, where = `${name} ${look} ${width}px ${locale}`, { context, page } = await open(job);
    const seen = await page.evaluate(({ buttons, backstage, legal }) => {
      const out = [], style = (node, part) => getComputedStyle(node, part), h1 = document.querySelector("h1"), bar = document.querySelector(legal ? "body>header" : ".howto-top,.uk-top,.adv-top");
      const worst = window.__worstLabel(document.body); if (worst?.short > 0) out.push(`"${worst.text}" ${worst.ratio.toFixed(2)}:1 ${worst.ink} on ${worst.ground}`);
      for (const input of document.querySelectorAll("input[placeholder]")) {
        const hint = document.createElement("span"); hint.textContent = input.placeholder; hint.style.color = style(input, "::placeholder").color; hint.style.backgroundColor = style(input).backgroundColor; input.after(hint);
        const read = window.__worstLabel(hint); if (read?.short > 0) out.push(`the hint "${read.text}" ${read.ratio.toFixed(2)}:1`); hint.remove();
      }
      const box = bar.getBoundingClientRect(), past = parseFloat(style(bar).borderImageOutset.split(" ").at(-1)) || 0;
      if (Math.round(box.top + scrollY) !== 0 || box.left - past > 0 || box.right + past < document.documentElement.clientWidth) out.push(`the bar stops short: top ${box.top}, ${box.left - past} to ${box.right + past}`);
      if (style(bar).backgroundColor === "rgba(0, 0, 0, 0)") out.push("the bar isn't painted");
      if (backstage && !(style(h1).fontFamily.startsWith("Anton") && style(h1).fontSynthesisWeight === "none" && [...document.fonts].some(face => face.family.includes("Anton") && face.status === "loaded"))) out.push(`the headline isn't clean Anton: ${style(h1).fontFamily.slice(0, 20)}, ${style(h1).fontSynthesisWeight}`);
      for (const head of document.querySelectorAll("h1,h2,h3")) {
        const edge = head.getBoundingClientRect().right, walk = document.createTreeWalker(head, NodeFilter.SHOW_TEXT);
        for (let text; (text = walk.nextNode());) for (const word of text.data.matchAll(/\S+/g)) {
          const range = document.createRange(); range.setStart(text, word.index); range.setEnd(text, word.index + word[0].length); const rects = [...range.getClientRects()]; if (!rects.length) continue;
          if (new Set(rects.map(rect => Math.round(rect.top))).size > 1 && !/[-/]/.test(word[0])) out.push(`"${word[0]}" is broken over two lines`);
          if (Math.max(...rects.map(rect => rect.right)) > edge + 1) out.push(`"${word[0]}" is cut off`);
        }
      }
      for (const node of document.querySelectorAll(buttons)) { const rect = node.getBoundingClientRect(); if (rect.width && (rect.height < 43.9 || rect.width < 43.9 || rect.left < 0 || rect.right > innerWidth + 1)) out.push(`${node.textContent.trim() || "the logo"} is ${Math.round(rect.width)}x${Math.round(rect.height)}`); }
      if (document.documentElement.scrollWidth > innerWidth) out.push(`goes sideways (${document.documentElement.scrollWidth}px)`);
      return { out, ground: style(document.body).backgroundColor, words: document.body.innerText.split(/\s+/).length };
    }, { buttons: BUTTONS, backstage: /^[DN]/.test(look), legal: LEGAL.includes(name) });
    words += seen.words; bad.push(...seen.out.map(line => `${where}: ${line}`));
    if (seen.ground !== GROUND[look]) bad.push(`${where}: the page is ${seen.ground}, not ${GROUND[look]}`);
    if (seen.words < 60) bad.push(`${where}: only ${seen.words} words, the page didn't load`);
    if (width === 390) { // the buttons, under a pointer, a key and a finger
      const cdp = await context.newCDPSession(page); await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
      const { root } = await cdp.send("DOM.getDocument"), { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: BUTTONS }), nodes = page.locator(BUTTONS);
      if (nodeIds.length !== await nodes.count() || !nodeIds.length) bad.push(`${where}: ${nodeIds.length} buttons found`);
      for (const [index, nodeId] of nodeIds.entries()) for (const state of states) {
        await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: state }); controls++;
        const read = await nodes.nth(index).evaluate(node => window.__worstLabel(node)); if (read?.short > 0) bad.push(`${where}: ${state.join("+")} "${read.text}" ${read.ratio.toFixed(2)}:1`);
        await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] });
      }
    }
    await context.close();
  };
  try {
    await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await check(jobs.shift()); }));
    // Sigmund, his connector page and The Signal's reader share these stylesheets and have not moved yet: same colours as before.
    for (const [name, look, ground] of [["sigmund", "Day", "rgb(11, 11, 12)"], ["sigmund-connector", "Day", "rgb(11, 11, 12)"], ["signal-bot", "Day", "rgb(250, 250, 248)"], ["signal-bot", "Night", "rgb(11, 11, 12)"]]) {
      const { context, page } = await open({ name, look, width: 390, locale: "en-US" });
      const now = await page.evaluate(() => getComputedStyle(document.body).backgroundColor), link = name === "sigmund-connector" && await page.evaluate(() => getComputedStyle(document.querySelector(".howto article p a")).color);
      if (now !== ground || (link && link !== "rgb(255, 138, 92)")) bad.push(`${name} ${look}: changed to ${now} ${link || ""}`); await context.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(bad, [], `${bad.length} faults`);
  console.log(`Guide pages: ${PAGES.length} pages in Day, Night, Afterhours, Zine and Studio, ${words} words read, ${controls} button states; white in Day, black at Night, headlines whole in five languages.`);
})().catch(error => { console.error(error); process.exit(1); });
