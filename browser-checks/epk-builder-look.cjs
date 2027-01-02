"use strict";
// The EPK builder in the magazine look (owner 1 Jan 2027: "White paper in Day", Night is black and follows the phone, and
// "Leave EPKs as the artist set"). epk.html is both the builder and the public EPK, so this holds both halves:
//   - the builder, signed in with a full kit, is white in Day and black at Night, and every word, field and button reads at
//     4.5:1, buttons through hover, focus and press too, with the finders, My EPKs, versions and the AI sheet opened;
//   - nothing scrolls sideways at 320, 390 and 1280px, and the laminate and the setlist are still there;
//   - a shared EPK (?id, ?share, ?outreach, ?version) and the preview inside the builder look the same on a dark phone as on
//     a light one: the look never reaches what the artist chose;
//   - the town's pattern behind the builder is drawn again when the phone goes dark or light;
//   - in Afterhours, Zine and Studio the builder wears that look's own paper and ink and is read the same way (until 2 Jan 2027
//     Zine and Studio had the dark page's pale ink on their light paper: 430 faint words, fields and buttons);
//   - a shared EPK and the preview are the same whichever of the four looks the visitor uses;
//   - every Press files row is whole at 320, 390, 768 and 1280px: the file's name, its kind and "Choose File" are not cut
//     off, each tick sits beside its words, nothing overlaps, and moving, ticking and removing a file still work.
// Run: DANZSTAK_BASE_URL=http://127.0.0.1:8017 node browser-checks/epk-builder-look.cjs
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const { reader } = require("../scripts/read-labels.cjs");

const base = (process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || "http://127.0.0.1:8017").replace(/\/$/, "");
const channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", captureDir = process.env.DANZSTAK_CAPTURE_DIR || "";
const me = "11111111-1111-4111-8111-111111111111";
const photo = (a, b) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="${a}"/><circle cx="450" cy="300" r="190" fill="${b}"/></svg>`)}`;
const kit = {
  artistName: "Night Circuit", hometown: "Tacoma, WA", hometownSkin: { mode: "auto" }, actType: "band", genres: ["Punk"], look: "punk", shortPitch: "A three-piece built for small loud rooms.", shortBio: "Three people, two amps and one tempo.",
  bio: "The longer story of the band, long enough to fill a few lines of the press kit.", lineup: ["Ari Vale — vocals", "Jo Lane — drums"], releases: ["Open Circuit — EP — 2026"], notableShows: ["Independent Room, Tacoma — October 2026"], achievements: ["Radio session — 2026"],
  musicLinks: [{ label: "Open Circuit", url: "https://night-circuit.bandcamp.com/album/open-circuit" }], videoLinks: [], socialLinks: [{ label: "Official website", url: "https://artist.example/" }],
  pressQuotes: [{ quote: "A direct, carefully built live set.", source: "Test Press", url: "https://press.example/review" }], heroImage: "https://media.example/press.svg",
  production: { plotItems: [{ id: "p1", label: "Lead vocal", kind: "mic", position: "front-center" }, { id: "p2", label: "Drums", kind: "instrument", position: "back-center" }], inputs: [{ id: "i1", channel: 1, source: "Kick", connection: "mic", stand: "short" }] },
  stageRequirements: "Clear floor and safe power.", techRequirements: "House PA and an engineer.", bookingName: "Ari Vale", bookingEmail: "booking@artist.example", bookingPhone: "", website: "https://artist.example/",
  publicDetails: { bookingEmail: true, technical: true }, media: [{ id: "m1", name: "Press photo.jpg", role: "press-photo", kind: "image", contentType: "image/jpeg", url: "https://media.example/press.svg", size: 120000, publicDownload: true }, { id: "m2", name: "Technical rider 2027.pdf", role: "technical-rider", kind: "pdf", contentType: "application/pdf", url: "https://media.example/rider.pdf", size: 90000, publicDownload: false }, { id: "m3", name: "Tacoma Weekly review.pdf", role: "press-clipping", kind: "pdf", contentType: "application/pdf", url: "https://media.example/review.pdf", size: 80000, publicDownload: false }]
};
const draft = { kit, epkId: "main", label: "Club set", publicId: "night-circuit", published: true, publishedAt: "2026-12-20T18:30:00.000Z", draftChanged: true, privateShared: true, updatedAt: "2026-12-24T10:00:00.000Z", shareCardOff: true };
const answer = (at, query) => {
  if (at === "/auth/session") return { authenticated: true, user: { sub: me, email: "owner@example.test" } };
  if (at === "/profiles") return { profile: { memberId: me, name: "Night Circuit", username: "nightcircuit", handle: "nightcircuit", isOwner: true, cloudProfile: true, language: "en" } };
  if (at === "/epk" && query.get("list")) return { epks: [{ epkId: "main", label: "Club set", artistName: "Night Circuit", published: true, publishedAt: draft.publishedAt, updatedAt: draft.updatedAt }, { epkId: "0a1b2c3d4e", label: "Acoustic", artistName: "Night Circuit", published: false, updatedAt: draft.updatedAt }, { epkId: "1a2b3c4d5e", label: "Label", artistName: "Small Loud Records", published: false, updatedAt: draft.updatedAt }], names: [{ artistName: "Night Circuit", count: 2, status: "verified" }, { artistName: "Small Loud Records", count: 1, status: "not_verified" }], maxPerArtist: 5, maxPerAccount: 50 };
  if (at === "/epk" && query.get("versions")) return { epkId: "main", versions: [{ versionId: "v2", publishedAt: "2026-12-20T18:30:00.000Z", artistName: "Night Circuit", current: true }, { versionId: "v1", publishedAt: "2026-12-02T18:30:00.000Z", artistName: "Night Circuit" }] };
  if (at === "/epk") return draft;
  if (/^\/epk\/(public|shared|outreach)\//.test(at)) return draft;
  if (at === "/epk/covers") return { covers: [{ title: "Open Circuit", url: "https://media.example/cover.jpg" }] };
  if (at === "/epk/mixes") return { mixes: [], releases: [{ title: "Night Signal", url: "https://open.spotify.com/album/1", site: "Spotify", kind: "album" }, { title: "Long Way Down", url: "https://open.spotify.com/album/2", site: "Spotify", kind: "album" }] };
  if (at === "/epk/ai" || at === "/epk/ai/offer") return { available: true, totalCents: 1799, priceCents: 1499, feeCents: 300, rewritesIncluded: 5, credits: 0, owned: false, job: null, draft: null };
  return {};
};

async function open(browser, { url, width = 390, scheme = "light", look = "backstage" }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, serviceWorkers: "block", reducedMotion: "reduce", locale: "en-US", bypassCSP: true }), page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("https://www.rampify.dev/**", route => route.abort());
  await page.route("https://media.example/**", route => /\.pdf/.test(route.request().url()) ? route.fulfill({ status: 404 }) : route.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: decodeURIComponent(photo("#3a4a5e", "#d9633b").split(",")[1]) }));
  await page.route("https://api.danzstak.com/**", route => {
    const at = new URL(route.request().url()), headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,DELETE" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    return route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(answer(at.pathname, at.searchParams)) });
  });
  await page.addInitScript(look => { try { localStorage.setItem("danzstak_device_prompt_seen", "1"); localStorage.setItem("danzstak_look", look); } catch {} }, look);
  // The builder asks for the town's own colours a moment after it opens, and the pattern steps away until the answer is in.
  const town = url ? null : page.waitForResponse(response => response.url().endsWith("/hometown-look") && response.request().method() === "POST", { timeout: 30000 });
  await page.goto(`${base}/epk.html${url}`, { waitUntil: "load" });
  await page.locator("#epkPreview .epk-hero").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForFunction(() => document.getElementById("epkPreview").textContent.includes("Night Circuit"), null, { timeout: 20000 });
  await town; await page.waitForTimeout(500);
  await page.waitForFunction(() => document.body.dataset.epkHometown, null, { timeout: 20000 });
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  return { context, page, errors };
}

// Every word and field under `scope`, at rest; then every control through hover, focus and press. Skips the preview: that
// is the artist's own look.
const states = [["hover"], ["focus", "focus-visible"], ["hover", "active", "focus"]];
async function readAll(page, cdp, where, scope, bad, fewest) {
  await page.evaluate(reader);
  const words = await page.evaluate(scope => {
    const shown = el => el.getClientRects().length && el.getBoundingClientRect().width > 3 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const root = document.querySelector(scope), out = [], name = el => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} in ${el.closest("[class]")?.className.toString().slice(0, 46)}`;
    for (const el of root.querySelectorAll("*")) {
      if (el.closest("#epkPreview,svg,option,script,style,noscript,:disabled,[aria-disabled=true],.epk-sr-only") || !shown(el)) continue;
      if ([...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim())) { const read = window.__worstLabel(el); if (read) out.push({ at: name(el), ...read }); }
      // What is typed in a field, and its example text: the same reader, on a stand-in with the field's own colours.
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio|file|hidden|range|color)$/.test(el.type)) for (const [part, colour] of [["typed", getComputedStyle(el).color], ["example", el.placeholder ? getComputedStyle(el, "::placeholder").color : ""]]) {
        if (!colour) continue; const stand = document.createElement("span"); stand.textContent = part; stand.style.cssText = `background:${getComputedStyle(el).backgroundColor};color:${colour};font-size:15px;font-weight:400`; el.parentElement.append(stand); const read = window.__worstLabel(stand); stand.remove(); if (read) out.push({ at: `${name(el)} (${part})`, ...read });
      }
    }
    return out;
  }, scope);
  // Anton has one weight: a headline that asks for a heavier one is smeared.
  const smeared = await page.evaluate(scope => [...document.querySelectorAll(`${scope} *`)].filter(el => !el.closest("#epkPreview") && el.getClientRects().length && /^"?Anton/.test(getComputedStyle(el).fontFamily) && Number(getComputedStyle(el).fontWeight) > 400).map(el => el.textContent.trim().slice(0, 30)), scope);
  assert.deepEqual(smeared, [], `${where}: headlines in the magazine lettering's own weight`);
  assert.ok(words.length >= fewest, `${where}: too few words read (${words.length})`);
  for (const { short, ratio, text, ink, ground, at } of words) if (short > 0.005) bad.push(`${where}: "${text}" (${at}) ${ratio.toFixed(2)}:1, ${ink} on rgb(${ground})`);
  await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument", { depth: 0 }), { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: ["a", "button", "summary", "label"].map(tag => `${scope} ${tag}`).join(",") });
  for (const nodeId of nodeIds) {
    const { object } = await cdp.send("DOM.resolveNode", { nodeId }).catch(() => ({})); if (!object) continue;
    for (const state of states) {
      if (!await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: state }).then(() => true, () => false)) break;
      const { result } = await cdp.send("Runtime.callFunctionOn", { objectId: object.objectId, returnByValue: true, functionDeclaration: "function(){return this.getClientRects().length&&!this.closest('#epkPreview,:disabled')?{...window.__worstLabel(this),id:this.id||this.className}:null}" }).catch(() => ({ result: {} }));
      if (!result.value) break;
      if (result.value.short > 0.005) bad.push(`${where} ${state.join("+")}: "${result.value.text}" (${result.value.id}) ${result.value.ratio.toFixed(2)}:1, ${result.value.ink} on rgb(${result.value.ground})`);
    }
    await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] }).catch(() => {});
  }
  return words.length;
}

// Fonts and colours of everything painted under a node, to compare a dark phone with a light one.
const painted = (page, scope) => page.evaluate(scope => [...document.querySelectorAll(`${scope},${scope} *`)].filter(el => el.getClientRects().length && !el.closest("script,style")).map(el => {
  const s = getComputedStyle(el); return `${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className}|${[s.color, s.backgroundColor, s.backgroundImage, s.borderTopColor, s.borderTopWidth, s.fontFamily, s.fontSize, s.boxShadow].join("|")}`;
}), scope);

(async () => {
  const browser = await chromium.launch(channel === "bundled" ? { headless: true } : { channel, headless: true }), bad = [], preview = {}, shared = {};
  let words = 0;
  // The three other looks a member can pick, each on its own ground (ds-looks.css); Afterhours is a dark look on any phone.
  const grounds = { afterhours: ["rgb(34, 22, 80)", "rgb(47, 33, 104)"], zine: ["rgb(239, 232, 218)", "rgb(247, 242, 231)"], studio: ["rgb(245, 245, 247)", "rgb(255, 255, 255)"] };
  const builder = async (scheme, width, wears = "backstage") => {
    const own = grounds[wears], night = own ? wears === "afterhours" : scheme === "dark", shot = own ? wears : scheme, where = `${own ? wears : night ? "Night" : "Day"} ${width}px`, { context, page, errors } = await open(browser, { url: "", width, scheme, look: wears }), cdp = await context.newCDPSession(page);
    const look = await page.evaluate(() => ({ night: document.documentElement.classList.contains("look-night"), ground: getComputedStyle(document.body).backgroundColor, panel: getComputedStyle(document.getElementById("epkForm")).backgroundColor, title: getComputedStyle(document.querySelector("#builderIntro h1")).fontFamily, pattern: getComputedStyle(document.body).backgroundImage }));
    assert.equal(look.night, night, own ? `${where}: dark-page colours only in Afterhours` : `${where}: follows the phone`);
    const clear = colour => /, 0\)$/.test(colour), light = colour => colour.match(/[\d.]+/g).slice(0, 3).every(part => Number(part) >= 244), dark = colour => colour.match(/[\d.]+/g).slice(0, 3).every(part => Number(part) <= 30);
    if (own) { assert.equal(look.ground, own[0], `${where}: the page is the look's own`); assert.ok(clear(look.panel) || own.includes(look.panel), `${where}: the form sits on the look's paper, got ${look.panel}`); }
    else for (const part of ["ground", "panel"]) assert.ok((part === "panel" && clear(look.panel)) || (night ? dark : light)(look[part]), `${where}: the ${part} is ${night ? "black" : "white"}, got ${look[part]}`);
    assert.match(look.pattern, /^url\(/, `${where}: the town's pattern shows behind the builder`);
    if (!own) assert.match(look.title, /^"?Anton/, `${where}: the title wears the magazine lettering`);
    if (captureDir) await page.screenshot({ path: path.join(captureDir, `builder-${shot}-${width}.png`) });
    if ((await page.locator("#showAllFields").textContent()).trim() === "Show all fields") await page.locator("#showAllFields").click(); // a full kit already shows them
    await page.evaluate(() => document.querySelectorAll("#epkMain details").forEach(part => { part.open = true; }));
    for (const finder of [".epk-covers-find", ".epk-mixes-find"]) await page.locator(finder).click();
    await page.locator(".epk-mixes-row").first().waitFor({ timeout: 10000 });
    const fit = await page.evaluate(() => { const box = document.querySelector(".epk-laminate").getBoundingClientRect(); return { sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, laminate: box.width > 60 && box.left >= 0 && box.right <= innerWidth + 1, steps: [...document.querySelectorAll("#epkGuideChecklist li")].filter(step => step.getClientRects().length).length }; });
    assert.ok(fit.sideways <= 0, `${where}: scrolls sideways by ${fit.sideways}px`); assert.ok(fit.laminate, `${where}: the laminate is on screen`); assert.equal(fit.steps, 5, `${where}: the setlist has its five steps`);
    if (captureDir) await page.screenshot({ path: path.join(captureDir, `builder-all-${shot}-${width}.png`), fullPage: true });
    if (width !== 320) {
      words += await readAll(page, cdp, where, "#epkMain", bad, 60);
      for (const [name, button, sheet] of [["My EPKs", "#epkSwitch", "#epkLibraryDialog[open]"], ["Versions", "#epkVersionsOpen", ".epk-versions-dialog[open]"], ["AI sheet", "#epkAiStart", ".epk-ai-sheet[open]"]]) {
        await page.locator(button).click(); await page.locator(sheet).waitFor({ timeout: 10000 }); await page.waitForTimeout(250);
        words += await readAll(page, cdp, `${where} ${name}`, sheet, bad, 4);
        if (captureDir) await page.screenshot({ path: path.join(captureDir, `sheet-${name.replace(/\W+/g, "-").toLowerCase()}-${shot}-${width}.png`) });
        await page.keyboard.press("Escape"); await page.locator(sheet).waitFor({ state: "hidden", timeout: 5000 });
      }
      // On a phone the preview waits behind its button.
      if (width < 700) { await page.locator("#toggleMobilePreview").click(); await page.locator("#epkPreview .epk-hero").waitFor({ timeout: 5000 }); }
      preview[`${shot}${width}`] = await painted(page, "#epkPreview > *"); // the frame round it is the builder's
      const button = await page.evaluate(() => { const el = document.querySelector("#epkPreview .epk-8x10__download"); return el && window.__worstLabel(el); });
      assert.ok(button && button.short <= 0.005, `${where}: "Download 8x10" reads on the artist's paper (${button?.ratio.toFixed(2)}:1)`);
    }
    if (width === 320) {
      const before = await page.evaluate(() => document.body.style.getPropertyValue("--home-motif"));
      assert.match(before, /^url\(/, `${where}: the town has a pattern`);
      await page.emulateMedia({ colorScheme: night ? "light" : "dark" }); await page.waitForFunction(was => document.body.style.getPropertyValue("--home-motif") !== was, before, { timeout: 5000 }).catch(() => assert.fail(`${where}: the pattern is drawn again when the phone switches`));
      await page.emulateMedia({ colorScheme: scheme }); await page.waitForFunction(was => document.body.style.getPropertyValue("--home-motif") === was, before, { timeout: 5000 }).catch(() => assert.fail(`${where}: and goes back`));
    }
    assert.deepEqual(errors, [], `${where}: page errors`); await context.close();
  };
  // Press files: the rows are whole at every width (owner 1 Jan 2027: "Fix Press files first"), and still do their work.
  const files = async width => {
    const where = `Press files ${width}px`, { context, page, errors } = await open(browser, { url: "", width }), rows = page.locator("#epkMediaList .epk-media-item");
    if ((await page.locator("#showAllFields").textContent()).trim() === "Show all fields") await page.locator("#showAllFields").click();
    assert.equal(await rows.count(), 3, `${where}: three files`);
    const wrong = await rows.evaluateAll(items => items.flatMap(row => {
      const out = [], name = row.querySelector('input[aria-label="File name"]'), called = name.value, box = el => el.getBoundingClientRect(), edge = box(row), pen = document.createElement("canvas").getContext("2d");
      const wide = (el, words) => { const css = getComputedStyle(el); pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`; return pen.measureText(words).width + parseFloat(css.paddingLeft) + parseFloat(css.paddingRight) + 2; };
      if (name.scrollWidth > name.clientWidth) out.push(`${called}: the name is cut off`);
      const kind = row.querySelector("select"); if (box(kind).width < wide(kind, kind.selectedOptions[0].textContent) + 16) out.push(`${called}: "${kind.selectedOptions[0].textContent}" is cut off`);
      const choose = row.querySelector("input[type=file]"); if (box(choose).width < 190) out.push(`${called}: "Choose File" has ${Math.round(box(choose).width)}px`);
      for (const label of row.querySelectorAll("label")) {
        const tick = box(label.querySelector("input")), words = document.createRange(); words.selectNodeContents(label.lastChild); const text = words.getBoundingClientRect();
        if (box(label).height < 44 || box(label).width < 44) out.push(`${called}:${label.textContent} is a small target`);
        if (words.getClientRects().length > 1 || text.left < tick.right || text.left - tick.right > 16 || Math.abs((text.top + text.bottom) - (tick.top + tick.bottom)) > 8) out.push(`${called}: the tick is away from${label.textContent}`);
      }
      for (const button of row.querySelectorAll("button")) if (box(button).height < 44 || box(button).width < 44 || box(button).width > 72) out.push(`${called}: ${button.textContent.trim() || "remove"} is ${Math.round(box(button).width)} x ${Math.round(box(button).height)}`);
      const parts = [...row.querySelectorAll("img,input:not([type=checkbox]),select,label,button")];
      parts.forEach((a, at) => { const one = box(a); if (one.left < edge.left || one.right > edge.right + .5 || one.bottom > edge.bottom + .5) out.push(`${called}: ${a.tagName} leaves the row`); for (const b of parts.slice(at + 1)) { const two = box(b); if (Math.min(one.right, two.right) - Math.max(one.left, two.left) > 1 && Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 1) out.push(`${called}: ${a.tagName} and ${b.tagName} overlap`); } });
      return out;
    }));
    assert.deepEqual(wrong, [], `${where}: every row is whole`);
    if (captureDir) await page.locator("#epkMediaList").evaluate(list => { const shot = list.closest("section"); shot.scrollIntoView(); });
    if (captureDir) await page.screenshot({ path: path.join(captureDir, `files-${width}.png`) });
    const names = () => page.locator('#epkMediaList input[aria-label="File name"]').evaluateAll(all => all.map(one => one.value));
    await rows.first().getByText("Featured").click(); assert.equal(await rows.first().getByLabel("Featured").isChecked(), true, `${where}: a tap on the word ticks it`);
    await rows.first().getByRole("button", { name: "↓" }).click(); assert.deepEqual(await names(), ["Technical rider 2027.pdf", "Press photo.jpg", "Tacoma Weekly review.pdf"], `${where}: ↓ moves a file down`);
    await page.getByRole("button", { name: "Remove Technical rider 2027.pdf from this EPK" }).click(); assert.deepEqual(await names(), ["Press photo.jpg", "Tacoma Weekly review.pdf"], `${where}: the bin removes that file`);
    assert.deepEqual(errors, [], `${where}: page errors`); await context.close();
  };
  const guest = async (kind, url, scheme, look) => {
    const { context, page, errors } = await open(browser, { url, scheme, look });
    assert.ok(await page.evaluate(() => document.body.classList.contains("public-mode") && !document.documentElement.matches(".look-night,[data-look-night]")), `${kind} on a ${scheme} phone: a shared EPK never takes the site's Night`);
    assert.deepEqual(await page.evaluate(() => [document.documentElement.dataset.look, localStorage.getItem("danzstak_look")]), ["backstage", look || "backstage"], `${kind}: drawn as the artist set it, and the visitor's own look is still saved`);
    (shared[kind] ||= {})[look || scheme] = await painted(page, "body"); if (captureDir) await page.screenshot({ path: path.join(captureDir, `shared-${kind}-${look || scheme}.png`), fullPage: true });
    assert.deepEqual(errors, [], `${kind}: page errors`); await context.close();
  };
  const jobs = Object.keys(grounds).flatMap(look => [1280, 390].map(width => () => builder("light", width, look)));
  for (const look of Object.keys(grounds)) jobs.push(() => guest("public", "?id=night-circuit", "light", look));
  for (const width of [320, 390, 768, 1280]) jobs.push(() => files(width));
  for (const scheme of ["light", "dark"]) {
    for (const width of [1280, 390, 320]) jobs.push(() => builder(scheme, width));
    for (const [kind, url] of [["public", "?id=night-circuit"], ["private", `?share=night-circuit#token=${"a".repeat(64)}`], ["pitch", `?outreach=pitch-1#token=${"b".repeat(64)}`], ["version", "?version=v1"]]) jobs.push(() => guest(kind, url, scheme));
  }
  try { await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) await jobs.shift()(); })); }
  finally { await browser.close(); }
  for (const [kind, { light, ...rest }] of Object.entries(shared)) { assert.ok(light.length > 40, `${kind}: the EPK was drawn`); for (const [seen, lines] of Object.entries(rest)) assert.deepEqual(lines.filter((line, at) => line !== light[at]).slice(0, 5), [], `${kind}: a shared EPK looks the same ${seen === "dark" ? "on a dark phone" : `to a visitor in ${seen}`}`); }
  assert.equal(Object.keys(shared.public).length, 5, "the public EPK was seen on both phones and in the three looks");
  for (const width of [390, 1280]) for (const seen of ["dark", ...Object.keys(grounds)]) assert.deepEqual(preview[`${seen}${width}`].filter((line, at) => line !== preview[`light${width}`][at]).slice(0, 5), [], `${seen}: the preview keeps the artist's look at ${width}px`);
  assert.deepEqual([...new Set(bad)], [], "every word in the builder reads, in Day, at Night and in the three other looks");
  console.log(`EPK builder look checks passed: white in Day and black at Night at 320, 390 and 1280px, ${words} words and fields read at 4.5:1 with buttons through hover, focus and press; in Day, at Night, Afterhours, Zine and Studio; shared EPKs (4 kinds) and the preview are the same on a dark phone and in every look; the town's pattern follows the phone; Press files rows are whole at 320, 390, 768 and 1280px.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
