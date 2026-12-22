"use strict";
// Admin → Sigmund → Pictures (SIGMUND-ART; infrastructure/auth-api/sigmund-art.mjs). At 320/360/390/430 (touch) and
// 1280, English and Italian, with the API answered by fixtures:
// - the card shows with the Sigmund tab: its state, the day and month spend against the caps, both forms;
// - a brief that breaks a rule shows the rule in the page's language and nothing else; a good brief sends make with the
//   brief, the size and a request id, and the new picture shows "Made with AI";
// - with no model chosen, the card says Make waits for the owner and the Make button is off;
// - a photo chosen from this device is cut to the size on the canvas (720×1280 for a story) and Save sends a JPEG, the
//   size and the mark; no AI;
// - Delete takes two taps: one sends nothing, the second sends delete for that picture;
// - Saved media (owner 18 Dec 2026) sits right under Create Logo/Flyer ("Saved images go under the image maker"), closed on load; a centre tap opens it and the open
//   state is kept; Upload takes a picture through the site's signed upload (POST /stories, a PUT) and sends upload with
//   its key and name; a PDF shows as a link that opens it;
// - every control is 44px and its centre reaches it, nothing overflows sideways, no page errors.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/sigmund-art");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const SIZES = { post: [1024, 1024], story: [720, 1280], print: [1024, 1280], flyer: [1024, 1280], card: [1216, 640] };
const ART = fs.readFileSync(path.resolve("assets/danzstak-logo.png")).toString("base64");
const picture = (ref, fields) => ({ ref, size: "post", width: 1024, height: 1024, at: "2026-12-18T19:00:00.000Z", url: `${base}/assets/danzstak-logo.png`, ...fields });

async function open(browser, { width, lang, model = "test-model" }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, locale: lang === "it" ? "it-IT" : "en-US", hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const page = await context.newPage(), errors = [], posts = [];
  let made = [picture("2026-12-18T19:00:00.000Z#00000000000000a1", { kind: "made", brief: "A neon dancefloor at night", model, ai: true, label: "Made with AI" }), picture("2026-12-18T17:00:00.000Z#00000000000000c1", { kind: "upload", name: "Rider.pdf", contentType: "application/pdf", ai: false, url: `${base}/privacy.html` })];
  let mine = [picture("2026-12-18T18:00:00.000Z#00000000000000b1", { kind: "photo", ai: false })];
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(), address = new URL(request.url());
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
    const reply = (data, status = 200) => route.fulfill({ status, headers: cors, body: JSON.stringify(data) });
    if (address.hostname === "api.danzstak.com") {
      if (address.pathname === "/sigmund/art") {
        if (request.method() === "GET") return reply({ on: true, sizes: SIZES, pictures: mine, made, model, caps: { dayCents: 100, monthCents: 1000 }, spend: { day: "2026-12-18", month: "2026-12", dayCents: 12, monthCents: 240 }, label: "Made with AI" });
        const body = JSON.parse(request.postData() || "{}");
        posts.push(body);
        if (body.action === "make") {
          if (/Taylor Swift/.test(body.brief)) return reply({ rule: "person", words: "Sigmund never draws a real person or anyone's likeness." }, 422);
          const name = body.name || (body.brief.match(/logo for my band (.+)$/) || [])[1] || "";
          const item = picture(`2026-12-18T20:00:00.000Z#00000000000000a${made.length + 1}`, { kind: "made", brief: body.brief, name, model, ai: true, label: "Made with AI" });
          made = [item, ...made];
          return reply({ picture: item, ...(name ? { png: ART } : {}) });
        }
        if (body.action === "named") { const item = picture(`2026-12-18T20:00:00.000Z#00000000000000d${made.length + 1}`, { kind: "made", brief: "named", name: "fart r us", named: true, ai: true, label: "Made with AI" }); made = [item, ...made]; return reply({ picture: item }); }
        if (body.action === "photo") { const item = picture(`2026-12-18T20:00:00.000Z#00000000000000b${mine.length + 1}`, { kind: "photo", size: body.size, ai: false }); mine = [item, ...mine]; return reply({ picture: item }); }
        if (body.action === "upload") { const item = picture(`2026-12-18T20:00:00.000Z#00000000000000c${made.length + 1}`, { kind: "upload", name: body.name, contentType: "image/png", ai: false }); made = [item, ...made]; return reply({ picture: item }); }
        if (body.action === "delete") { made = made.filter(item => item.ref !== body.ref); mine = mine.filter(item => item.ref !== body.ref); return reply({ deleted: body.ref }); }
        return reply({ error: "Bad request." }, 400);
      }
      if (address.pathname === "/stories" && request.method() === "POST") { const body = JSON.parse(request.postData() || "{}"); posts.push({ action: "ticket", ...body }); return reply({ uploadUrl: "https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com/epk/put", mediaKey: `epk/${"a".repeat(24)}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`, mediaType: "image" }); }
      if (address.pathname === "/ops/sigmund") return reply({ enabled: false, switchedAt: "", connectors: [{ name: "web", on: true }, { name: "art", on: true, at: "2026-12-18T20:40:00.000Z" }, { name: "inbox", on: false }], tasks: [], today: { searches: 0, usd: 0, caps: { brave: 400, usd: 3 } } });
      if (address.pathname === "/ops/me") return reply({ owner: true });
      return reply({ authenticated: false, error: "Authentication required." }, 401);
    }
    if (address.hostname === "danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com") {
      const allow = { "access-control-allow-origin": "*", "access-control-allow-methods": "PUT", "access-control-allow-headers": "content-type" };
      if (request.method() === "PUT") posts.push({ action: "put", type: request.headers()["content-type"] });
      return route.fulfill({ status: 200, headers: allow, body: "" });
    }
    if (address.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(address.pathname === "/" ? "/index.html" : address.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/ops.html#sigmund`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, posts };
}

async function centreTap(page, selector, touch) {
  const box = await page.$eval(selector, element => { element.scrollIntoView({ block: "center" }); const r = element.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const hit = await page.evaluate(({ x, y, selector }) => { const target = document.elementFromPoint(x, y); return Boolean(target && target.closest(selector)); }, { ...box, selector });
  assert.ok(hit, `${selector}: its centre reaches it`);
  if (touch) await page.touchscreen.tap(box.x, box.y); else await page.mouse.click(box.x, box.y);
}
const settle = async (page, posts, test) => { for (let tries = 0; tries < 50 && !posts.some(test); tries += 1) await page.waitForTimeout(100); return posts.find(test); };

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) for (const lang of ["en", "it"]) {
      const label = `${width}px ${lang}`, touch = width < 900, it = lang === "it";
      const { context, page, errors, posts } = await open(browser, { width, lang });
      await page.waitForSelector("#opsSigMedia:not([hidden])");
      assert.deepEqual(await page.$eval("#opsSigMediaToggle", toggle => [toggle.getAttribute("aria-expanded"), document.getElementById("opsSigMediaBody").hidden]), ["false", true], `${label}: Saved media is closed on load`);
      assert.equal(await page.$eval("#opsSigMediaSummary", node => node.textContent), it ? "3 salvati" : "3 saved");
      // Owner 18 Dec: "the connector should be under the first test box": Words and pictures sits right under Ask Sigmund
      // (and its task card), above the finder, with its own title; its switch stays under Connectors.
      await page.waitForSelector("#opsSigArt:not([hidden])");
      assert.ok(await page.evaluate(() => { const order = [...document.querySelectorAll("#opsSigmund > *")].map(node => node.id); return order.indexOf("opsSigArt") === order.indexOf("opsSigCard") + 1 && order.indexOf("opsSigCard") === order.indexOf("opsSigAskForm") + 1; }), `${label}: right under Ask Sigmund`);
      // Owner 18 Dec 2026: "Saved images go under the image maker": Saved media is the very next box, on screen right below it.
      assert.ok(await page.evaluate(() => { const order = [...document.querySelectorAll("#opsSigmund > *")].map(node => node.id), art = document.getElementById("opsSigArt").getBoundingClientRect(), media = document.getElementById("opsSigMedia").getBoundingClientRect(); return order.indexOf("opsSigMedia") === order.indexOf("opsSigArt") + 1 && media.top >= art.bottom && media.top - art.bottom < 60; }), `${label}: Saved media right under Create Logo/Flyer`);
      assert.ok(await page.evaluate(() => { const ask = document.getElementById("opsSigAskForm").getBoundingClientRect(), art = document.getElementById("opsSigArt").getBoundingClientRect(); return art.top >= ask.bottom && art.top - ask.bottom < 60; }), `${label}: on screen right below the Ask box`);
      assert.equal(await page.$eval("#opsSigConList", list => Boolean(list.querySelector("#opsSigArt"))), false, `${label}: not inside the connector list`);
      assert.equal(await page.$eval("#opsSigMediaBody", body => Boolean(body.querySelector("#opsSigArt"))), false, `${label}: not in Saved media`);
      assert.equal(await page.$eval("#opsSigArtTitle", node => [node.textContent, getComputedStyle(node).display !== "none"].join("|")), `${it ? "Crea logo/volantino" : "Create Logo/Flyer"}|true`, `${label}: its own title (owner: "Create Logo/Flyer")`);
      assert.ok(await page.$eval("#opsSigArtList", list => list.closest("#opsSigMediaBody") !== null), `${label}: the saved list stays in Saved media`);
      assert.ok(await page.$eval("#opsSigMediaToggle", toggle => toggle.getBoundingClientRect().height >= 44), `${label}: the folder's row is 44px`);
      await centreTap(page, "#opsSigMediaToggle", touch);
      assert.equal(await page.$eval("#opsSigMediaBody", body => body.hidden), false, `${label}: a centre tap opens it`);
      assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_ops_media_open")), "1", `${label}: the open state is kept`);
      await page.waitForSelector("#opsSigMedia:not([hidden]) .ops-sig__art-item");
      // A PDF is a link that opens it.
      assert.deepEqual(await page.$eval("#opsSigArtList .ops-sig__art-item:nth-child(2) a", link => [link.target, link.rel, link.textContent.includes("PDF")]), ["_blank", "noopener noreferrer", true], `${label}: the PDF opens`);
      await centreTap(page, "#opsSigConToggle", touch);
      await page.waitForFunction(() => !document.getElementById("opsSigConBody").hidden);
      assert.equal(await page.$eval('[data-connector="art"] .ops-sig__con-name', node => node.textContent), it ? "Parole e immagini" : "Words and pictures", `${label}: its switch under Connectors`);
      assert.equal(await page.$eval("#opsSigArtState", node => node.textContent), it ? "Accese." : "On.");
      assert.match(await page.$eval("#opsSigArtSpend", node => node.textContent), it ? /^Oggi US\$0,12 su US\$1,00 · questo mese US\$2,40 su US\$10,00\.$/ : /^Today US\$0\.12 of US\$1\.00 · this month US\$2\.40 of US\$10\.00\.$/);
      assert.equal(await page.$$eval("#opsSigArtSize option", options => options.length), 5, `${label}: five sizes`);
      // The AI picture carries its label; the member's own photo doesn't.
      const labels = await page.$$eval("#opsSigArtList .ops-sig__art-item", rows => rows.map(row => row.querySelector(".ops-sig__art-label")?.textContent || ""));
      assert.deepEqual(labels, [it ? "Fatta con l'IA" : "Made with AI", "", ""], `${label}: Made with AI on the AI picture only`);
      // Every control is 44px; nothing overflows sideways.
      const small = await page.$$eval("#opsSigArt button, #opsSigArt select, #opsSigArt textarea, #opsSigArt input[type=text], #opsSigArt input[type=file], #opsSigArt input[type=range], #opsSigArt .ops-product, #opsSigMedia button, #opsSigMedia input:not([type=checkbox]), #opsSigMedia a", nodes => nodes.filter(node => node.getClientRects().length && node.getBoundingClientRect().height < 44).map(node => node.id || node.className));
      assert.deepEqual(small, [], `${label}: every control is 44px`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label}: no sideways scroll`);
      if ((width === 320 || width === 390 || width === 1280)) { await (await page.$("#opsSigMedia")).screenshot({ path: path.join(output, `media-${width}-${lang}.png`) }); }
      if ((width === 320 || width === 390 || width === 1280)) await (await page.$("#opsSigArt")).screenshot({ path: path.join(output, `card-${width}-${lang}.png`) });

      // A brief that names a real person: the rule, in the page's language.
      await page.fill("#opsSigArtBrief", "A poster with Taylor Swift on stage");
      await centreTap(page, "#opsSigArtMakeGo", touch);
      await page.waitForFunction(() => /Sigmund/.test(document.getElementById("opsSigArtMakeStatus").textContent));
      assert.equal(await page.$eval("#opsSigArtMakeStatus", node => node.textContent), it ? "Sigmund non disegna mai una persona reale né le sembianze di qualcuno." : "Sigmund never draws a real person or anyone's likeness.");
      // A good brief: make with the brief, the size and a request id; the new picture leads the list, marked.
      await page.fill("#opsSigArtBrief", "A neon dancefloor at dawn");
      await page.selectOption("#opsSigArtSize", "flyer");
      await centreTap(page, "#opsSigArtMakeGo", touch);
      const make = await settle(page, posts, body => body.action === "make" && body.brief === "A neon dancefloor at dawn");
      assert.ok(make && make.size === "flyer" && /^[A-Za-z0-9_-]{8,64}$/.test(make.requestId), `${label}: make sends the brief, the size and a request id`);
      await page.waitForFunction(() => document.querySelectorAll("#opsSigArtList .ops-sig__art-item").length === 4);
      assert.match(await page.$eval("#opsSigArtList .ops-sig__art-item:first-child", row => row.textContent), it ? /Fatta con l'IA.*A neon dancefloor at dawn/ : /Made with AI.*A neon dancefloor at dawn/);
      // Owner 18 Dec: "The images are way down the scroll needs to be placed better": the new picture shows right under
      // Make it, marked, with its own Delete.
      await page.waitForSelector("#opsSigArtNew:not([hidden]) .ops-sig__art-item");
      assert.match(await page.$eval("#opsSigArtNew", list => list.textContent), it ? /Fatta con l'IA.*A neon dancefloor at dawn/ : /Made with AI.*A neon dancefloor at dawn/, `${label}: the new picture under Make it`);
      assert.ok(await page.evaluate(() => { const go = document.getElementById("opsSigArtMakeGo").getBoundingClientRect(), shown = document.getElementById("opsSigArtNew").getBoundingClientRect(); return shown.top >= go.bottom && shown.top - go.bottom < 40 && shown.right <= window.innerWidth + 1; }), `${label}: right below the button, inside the screen`);
      assert.equal(await page.$$eval("#opsSigArtNew .ops-sig__art-item", rows => rows.length), 1, `${label}: one picture there`);

      // A logo (owner 18 Dec 2026: "Art plus page name"): the art comes back, the page sets the name on it and saves a
      // JPEG of the art's own size beside it; the Name on it field goes with Make when filled.
      await page.fill("#opsSigArtBrief", "draw a logo for my band fart r us");
      await centreTap(page, "#opsSigArtMakeGo", touch);
      const logo = await settle(page, posts, body => body.action === "named");
      assert.ok(logo && /^\/9j\//.test(logo.image) && /^2026-12-18T20:00:00\.000Z#00000000000000a\d$/.test(logo.ref), `${label}: the named logo goes back as a JPEG for its art`);
      const size = await page.evaluate(async image => { const picture = new Image(); picture.src = `data:image/jpeg;base64,${image}`; await picture.decode(); return [picture.naturalWidth, picture.naturalHeight]; }, logo.image);
      const art = await page.evaluate(async png => { const picture = new Image(); picture.src = `data:image/png;base64,${png}`; await picture.decode(); return [picture.naturalWidth, picture.naturalHeight]; }, ART);
      assert.deepEqual(size, art, `${label}: the same size as the art`);
      await page.waitForFunction(() => /…|\.$/.test(document.getElementById("opsSigArtMakeStatus").textContent) && !/…/.test(document.getElementById("opsSigArtMakeStatus").textContent));
      assert.equal(await page.$eval("#opsSigArtMakeStatus", node => node.textContent), it ? "Fatta, con il nome sopra. Ti aspetta qui." : "Made, with the name on it. It waits here for you.");
      // Owner 18 Dec 2026: "Should have the option to select use profile name or something else". From what I wrote
      // leads; the name field shows only for Something else.
      assert.deepEqual(await page.$eval("#opsSigArtNameUse", select => [...select.options].map(option => [option.value, option.textContent])),
        it ? [["brief", "Da quello che ho scritto"], ["profile", "Nome del profilo (DanzStak)"], ["other", "Altro"]] : [["brief", "From what I wrote"], ["profile", "Profile name (DanzStak)"], ["other", "Something else"]], `${label}: the name choices`);
      assert.equal(await page.$eval("#opsSigArtNameField", field => field.hidden), true, `${label}: no name field until Something else`);
      await page.selectOption("#opsSigArtNameUse", "other");
      assert.equal(await page.$eval("#opsSigArtNameField", field => field.hidden), false, `${label}: Something else shows the name field`);
      await page.fill("#opsSigArtBrief", "Draw my band a logo");
      const sent = posts.length;
      await centreTap(page, "#opsSigArtMakeGo", touch);
      assert.equal(posts.length, sent, `${label}: Something else left empty sends nothing`);
      await page.fill("#opsSigArtName", "Bass Pigs");
      await centreTap(page, "#opsSigArtMakeGo", touch);
      const field = await settle(page, posts, body => body.action === "make" && body.name === "Bass Pigs");
      assert.ok(field, `${label}: Name on it goes with Make`);
      await settle(page, posts, body => body.action === "named" && body !== logo);
      assert.equal(await page.$eval("#opsSigArtName", node => node.value), "Bass Pigs", `${label}: the typed name stays for the next one`);
      assert.ok(await page.$eval("#opsSigArtName", node => node.getBoundingClientRect().right <= window.innerWidth + 1 && node.getBoundingClientRect().height >= 40), `${label}: the name field fits and is easy to tap`);
      await page.selectOption("#opsSigArtNameUse", "profile");
      assert.equal(await page.$eval("#opsSigArtNameField", field => field.hidden), true, `${label}: the profile name needs no field`);
      await page.fill("#opsSigArtBrief", "A gothic logo with roses");
      await centreTap(page, "#opsSigArtMakeGo", touch);
      assert.ok(await settle(page, posts, body => body.action === "make" && body.brief === "A gothic logo with roses" && body.name === "DanzStak"), `${label}: Profile name sends DanzStak`);
      await page.waitForFunction(() => !/…/.test(document.getElementById("opsSigArtMakeStatus").textContent) && document.getElementById("opsSigArtMakeStatus").textContent.length > 0);
      assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_ops_art_name")), "profile", `${label}: the choice is kept on this device`);
      await page.selectOption("#opsSigArtNameUse", "brief");
      // Owner 18 Dec 2026: "No font selection as well": the name's font, from the site's own font files, kept on this device.
      assert.deepEqual(await page.$eval("#opsSigArtFont", select => [...select.options].map(option => option.value)), ["clean", "anton", "oswald", "gothic", "typewriter", "serif", "syne", "archivo"], `${label}: the fonts`);
      assert.equal(await page.$eval("#opsSigArtFont option[value=gothic]", option => option.textContent), it ? "Gotico" : "Gothic", `${label}: font names in the page's language`);
      await page.selectOption("#opsSigArtFont", "gothic");
      await page.waitForFunction(() => document.fonts.check('400 40px "DanzStak Art gothic"'), null, { timeout: 10000 });
      assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_ops_art_font")), "gothic", `${label}: the font is kept on this device`);
      assert.ok(await page.$eval("#opsSigArtFont", select => { const box = select.getBoundingClientRect(); return box.height >= 44 && box.right <= window.innerWidth + 1; }), `${label}: the font choice fits and is easy to tap`);

      // A photo from this device: cut to a story on the canvas, Save sends a JPEG of that size and the mark.
      // Words on a photo sits right under Saved media (owner 18 Dec 2026: "No where to upload a image and have text put over
      // it"), a folder closed on load ("Two boxes, rest folded").
      assert.ok(await page.evaluate(() => { const order = [...document.querySelectorAll("#opsSigmund > *")].map(node => node.id); return order.indexOf("opsSigFrame") === order.indexOf("opsSigMedia") + 1; }), `${label}: Words on a photo right under Saved media`);
      assert.equal(await page.$eval("#opsSigArtPhotoTitle", node => node.textContent), it ? "Parole su una foto" : "Words on a photo", `${label}: its name says what it does`);
      assert.deepEqual(await page.$eval("#opsSigFrameToggle", toggle => [toggle.getAttribute("aria-expanded"), document.getElementById("opsSigFrameBody").hidden]), ["false", true], `${label}: Frame a photo is closed on load`);
      assert.equal(await page.$eval("#opsSigArt", card => Boolean(card.querySelector("#opsSigArtPhoto"))), false, `${label}: not inside Create Logo/Flyer`);
      await centreTap(page, "#opsSigFrameToggle", touch);
      assert.equal(await page.$eval("#opsSigFrameBody", body => body.hidden), false, `${label}: a centre tap opens Frame a photo`);
      await page.setInputFiles("#opsSigArtFile", path.resolve("assets/danzstak-logo.png"));
      await page.selectOption("#opsSigArtPhotoSize", "story");
      await page.fill("#opsSigArtWords", "New Year");
      await page.selectOption("#opsSigArtWordsFont", "typewriter");
      await page.waitForFunction(() => document.fonts.check('400 40px "DanzStak Art typewriter"'), null, { timeout: 10000 });
      assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_ops_photo_font")), "typewriter", `${label}: the words' font is kept`);
      await page.waitForFunction(() => { const canvas = document.getElementById("opsSigArtCanvas"); return !canvas.hidden && canvas.width === 720 && canvas.height === 1280; });
      assert.ok(await page.evaluate(() => document.getElementById("opsSigArtCanvas").getBoundingClientRect().right <= window.innerWidth + 1), `${label}: the preview fits`);
      await centreTap(page, "#opsSigArtPhotoGo", touch);
      const photo = await settle(page, posts, body => body.action === "photo");
      assert.ok(photo, `${label}: Save sends the photo`);
      assert.equal(photo.size, "story"); assert.equal(photo.mark, true);
      const bytes = Buffer.from(photo.image, "base64");
      assert.deepEqual([...bytes.subarray(0, 3)], [0xff, 0xd8, 0xff], `${label}: a JPEG`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label}: no sideways scroll with the preview`);
      if (width === 390) await (await page.$("#opsSigArtPhoto")).screenshot({ path: path.join(output, `photo-390-${lang}.png`) });

      // Upload a picture: the site's signed upload, then upload with its key and name.
      await page.setInputFiles("#opsSigMediaFile", path.resolve("assets/danzstak-logo.png"));
      const registered = await settle(page, posts, body => body.action === "upload");
      assert.ok(registered && /^epk\/a{24}\//.test(registered.key) && registered.name === "danzstak-logo.png", `${label}: upload sends the key and the name`);
      assert.ok(posts.some(body => body.action === "ticket" && body.purpose === "epk" && body.contentType === "image/png") && posts.some(body => body.action === "put" && body.type === "image/png"), `${label}: through the site's signed upload`);
      await page.waitForFunction(() => document.getElementById("opsSigMediaStatus").textContent.length > 0 && document.querySelectorAll("#opsSigArtList .ops-sig__art-item").length === 12);
      assert.equal(await page.$eval("#opsSigMediaStatus", node => node.textContent), it ? "Caricato." : "Uploaded.");
      // Delete: one tap arms it and sends nothing; the second sends delete for that picture.
      const first = "#opsSigArtList .ops-sig__art-item:first-child .ds-btn";
      const before = posts.length;
      await centreTap(page, first, touch);
      assert.equal(await page.$eval(first, button => button.textContent), it ? "Tocca di nuovo per eliminare" : "Tap again to delete");
      assert.equal(posts.length, before, `${label}: one tap sends nothing`);
      await centreTap(page, first, touch);
      const removed = await settle(page, posts, body => body.action === "delete");
      assert.ok(removed && removed.made === true, `${label}: the second tap deletes that item`);
      await page.waitForFunction(() => document.querySelectorAll("#opsSigArtList .ops-sig__art-item").length === 11);
      assert.deepEqual(errors, [], `${label}: no page errors`);
      await context.close();
    }
    // No model chosen: Make waits for the owner and its button is off.
    for (const lang of ["en", "it"]) {
      const { context, page, errors } = await open(browser, { width: 390, lang, model: "" });
      await page.waitForSelector("#opsSigMedia:not([hidden]) .ops-sig__art-item", { state: "attached" });
      assert.equal(await page.$eval("#opsSigArtState", node => node.textContent), lang === "it" ? "Creare immagini aspetta che tu scelga un modello per le immagini." : "Making pictures waits for you to choose a picture model.");
      assert.equal(await page.$eval("#opsSigArtMakeGo", button => button.disabled), true);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Admin → Sigmund → Words and pictures: 320–1280, en+it: card, rules, make, Made with AI, photo framing, two-tap delete, model held.");
})().catch(error => { console.error(error); process.exit(1); });
