"use strict";
// Admin → Sigmund (owner 13 Dec 2026: "i will need a place to prompt sigmund", "that should be in the admin ops"). At
// 320/360/390/430 (touch) and 1280, English and Italian, Day and Night, with the API answered by fixtures:
// - the tab opens from #sigmund and shows the finder's state, his last run and today's spend against his caps;
// - the switch needs a second tap: one tap sends nothing, the second sends { action: "switch", on: true };
// - words typed in the box come back as a task card the owner can change (job, kinds, places, genres, how many) with
//   its cost; changing the card prices it again; Start sends the card, the words and a request id;
// - a task that kept something has See what he found, which opens the Our assets list read by that task (every kind,
//   each row naming its kind); a task that kept nothing has no such button;
// - an ask that breaks a rule shows the rule and no card;
// - the short go (owner 13 Dec 2026, "all 3", yes to "go gather assets" starting with no card): no card, the page sends
//   Start at once with the default card, the words and a request id, and the task shows in the list with its cost;
// - a task's Pause is one tap, its Cancel two;
// - his connectors (finder.md Part 8) each show their state; Google Places stays off with no button; Allow takes two taps;
// - every control is 44px and its centre reaches it, nothing overflows sideways, no page errors, no email address.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/ops-sigmund");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });
const CARD = { job: "find", kinds: ["club"], places: ["Lisbon", "Porto"], genres: ["techno"], count: 50 };
const GATHER = { job: "find", kinds: ["club", "promoter", "record_shop", "radio", "outlet"], places: [], genres: [], count: 50 };
const cost = card => {
  const searches = card.places.length ? card.kinds.length * card.places.length * Math.max(1, card.genres.length) * 3 : Math.max(card.kinds.length * 3, card.count);
  if (card.job === "site") return { searches: card.count * 5, calls: 0, pages: card.count, usd: Math.round(card.count * 5 * 0.005 * 100) / 100, runs: Math.ceil(card.count * 5 / 30) };
  return card.job === "check" ? { searches: 0, calls: 0, pages: card.count, usd: 0, runs: Math.ceil(card.count / 20) } : { searches, calls: searches * 5, pages: 0, usd: Math.round((searches * 0.005 + searches * 5 * 0.002) * 100) / 100, runs: Math.ceil(searches / 30) };
};
const TASKS = [
  { id: "aaaaaaaaaaa1", at: "2026-12-13T10:00:00Z", updatedAt: "2026-12-13T10:00:00Z", text: "Check every radio row in Ireland again", card: { job: "check", kinds: ["radio"], places: ["Ireland"], genres: [], count: 100 }, cost: cost({ job: "check", kinds: ["radio"], places: ["Ireland"], genres: [], count: 100 }), status: "running", counts: { searched: 0, read: 40, kept: 0, verified: 31, held: 2, skipped: 7 } },
  { id: "aaaaaaaaaaa2", at: "2026-12-12T18:00:00Z", updatedAt: "2026-12-13T09:00:00Z", text: "Find record shops in Osaka, Kyoto, Kobe, Nagoya, Fukuoka and Sapporo that sell house and techno on vinyl", card: { job: "find", kinds: ["record_shop"], places: ["Osaka", "Kyoto", "Kobe", "Nagoya", "Fukuoka", "Sapporo"], genres: ["house", "techno"], count: 120 }, cost: cost({ job: "find", kinds: ["record_shop"], places: ["Osaka", "Kyoto", "Kobe", "Nagoya", "Fukuoka", "Sapporo"], genres: ["house", "techno"], count: 120 }), status: "paused", counts: { searched: 18, read: 70, kept: 22, verified: 9, held: 0, skipped: 30 } },
  { id: "aaaaaaaaaaa3", at: "2026-12-11T18:00:00Z", updatedAt: "2026-12-12T09:00:00Z", text: "", card: { job: "links", kinds: ["club"], places: ["Mexico City"], genres: [], count: 30 }, cost: { searches: 0, calls: 30, pages: 30, usd: 0.06, runs: 2 }, status: "done", counts: { searched: 0, read: 30, kept: 6, verified: 4, held: 0, skipped: 20 } }
];

async function open(browser, { width, lang, scheme }) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height: touch ? 780 : 900 }, locale: lang === "it" ? "it-IT" : "en-US", colorScheme: scheme, hasTouch: touch, isMobile: touch, serviceWorkers: "block" });
  await context.addInitScript(code => { try { localStorage.setItem("danzstak_language", code); } catch {} }, lang);
  const page = await context.newPage(), errors = [], posts = [];
  let enabled = false, tasks = TASKS.map(task => ({ ...task })), made = 7;
  let connectors = [["web", true, ""], ["web-search", false, "2026-12-14T10:00:00Z"], ["judge", true, ""], ["radio-browser", true, ""], ["openstreetmap", true, ""], ["google-places", false, ""], ["inbox", false, ""], ["watch", false, ""]].map(([name, on, at]) => ({ name, on, at, locked: name === "google-places" }));
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(), address = new URL(request.url());
    const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
    const reply = (data, status = 200) => route.fulfill({ status, headers: cors, body: JSON.stringify(data) });
    if (address.hostname === "api.danzstak.com") {
      if (address.pathname === "/ops/sigmund") {
        if (request.method() === "GET") return reply({ enabled, switchedAt: "", connectors, lastRun: { at: "2026-12-13T09:51:00Z", dryRun: true, searches: 40, saved: 12, verified: 7, usd: 0.61, stopped: lang === "it" ? "NO_SEARCH_KEY" : "", inbox: { stopped: lang === "it" ? "NO_INBOX_KEY" : "DONE", read: 9, suppressed: 2, flagged: 3, answers: { interested: 2, unsubscribe: 2 }, places: [{ place: "magazine.example", answer: "interested" }, { place: "radio.example", answer: "new-desk" }] }, watch: { stopped: lang === "it" ? "NO_SITE_READS" : "DONE", listed: 300, picked: 40, read: 38, blocked: 2, down: 1, moved: 0, behind: 5, mentions: 3, newMentions: 2, readThisWeek: 120 }, brand: lang === "it" ? { stopped: "NO_ANSWER", lookups: 9, finds: 3, newFinds: 2 } : { stopped: "NOT_DUE", lookups: 0, answered: 0, hosts: 0, finds: 0, newFinds: 0 } }, brandRun: { at: "2026-12-13T10:00:00.000Z", dryRun: false, stopped: "DONE", lookups: 9, answered: 9, hosts: 41, finds: 3, newFinds: 2 }, lookalikes: [{ host: "danzstak-login.example", seenAt: "2026-12-10", foundAt: "2026-12-15T10:00:00.000Z", kind: "danzstak" }, { host: "sleeping-dragon-records-official-store-and-mailing-list.example", seenAt: "", foundAt: "2026-12-14T18:30:00.000Z", kind: "name" }], mentions: [{ host: "zine.example", page: "https://news.zine.example/2026/12/danzstak-opens/", title: "Indie week: DanzStak opens its doors and the title of this review runs on long enough to wrap on a phone", term: "DanzStak", foundAt: "2026-12-15T10:00:00.000Z" }, { host: "radio.example", page: "https://radio.example/shows/pivot", title: "", term: "DanzStak", foundAt: "2026-12-14T18:30:00.000Z" }], security: { date: "2026-12-18", at: "2026-12-18T15:21:00.000Z", red: 1, amber: 2, green: 30, saved: lang !== "it", lines: [{ area: "tokens", check: "lambda-settings", state: "red", note: "", count: 1, names: ["DANZSTAK-Example-Function-With-A-Long-Name: EXAMPLE_TOKEN_SETTING_NAME (GitHub token)"], connector: "" }, { area: "github", check: "github", state: "amber", note: "NO_KEY", count: null, names: [], connector: "github-watch" }, { area: "mail", check: "mx", state: "amber", note: "LEARNED", count: 3, names: [], connector: "" }, { area: "aws", check: "secrets", state: "amber", note: "ASK", count: 1, names: ["danzstak/meta/app-key"], ids: ["a".repeat(32)] }, { area: "aws", check: "cloudtrail", state: "green", note: "", count: 1, names: [], connector: "" }] }, night: { night: "2026-12-18", red: 1, lines: [{ step: "stalk", state: "red", ran: 4, of: 5, runs: [{ at: "2026-12-18T10:00:00.000Z", state: "done" }, { at: "2026-12-18T11:00:00.000Z", state: "done" }, { at: "2026-12-18T12:00:00.000Z", state: "missed" }, { at: "2026-12-18T13:00:00.000Z", state: lang === "it" ? "practice" : "done" }, { at: "2026-12-18T14:00:00.000Z", state: "done" }] }, { step: "verify", state: "green", found: 12, verified: 5, held: 7 }, { step: "insert", state: "green", added: 5, byKind: { club: 3, outlet: 2 } }] }, today: { searches: 120, usd: 0.9, caps: { brave: 400, usd: 3 } }, tasks });
        const body = JSON.parse(request.postData() || "{}");
        posts.push(body);
        if (body.action === "ask") return /\bsend\b/i.test(body.text) ? reply({ rule: "send", words: "Sigmund never sends anything. He finds places and checks them; sending waits for your yes." }) : /gather assets/i.test(body.text) ? reply({ card: GATHER, cost: cost(GATHER), by: "reader", go: true }) : reply({ card: CARD, cost: cost(CARD), by: "reader" });
        if (body.action === "price") return reply({ card: body.card, cost: cost(body.card) });
        if (body.action === "start") { const task = { id: `aaaaaaaaaaa${made += 1}`, at: "2026-12-13T12:00:00Z", updatedAt: "2026-12-13T12:00:00Z", text: body.text, card: body.card, cost: cost(body.card), status: "waiting", counts: {} }; tasks = [task, ...tasks]; return reply({ task }); }
        if (body.action === "switch") { enabled = body.on; return reply({ enabled, switchedAt: "2026-12-13T12:00:00Z" }); }
        if (body.action === "connector") {
          const connector = connectors.find(item => item.name === body.name);
          if (!connector || connector.locked) return reply({ error: "This one stays off." }, 409);
          // A stale sign-in (owner 18 Dec: "Tap again does nothing"): the inbox's switch asks for a fresh one.
          if (body.name === "inbox") return reply({ error: "Sign in again to do this.", reauthenticationRequired: true }, 403);
          Object.assign(connector, { on: body.on, at: "2026-12-14T12:00:00Z" });
          return reply({ connector });
        }
        if (body.action === "security_answer") return reply({ answered: true, check: body.check, yes: body.yes });
        if (body.action === "run") return enabled ? reply({ started: true, at: "2026-12-13T12:00:00Z" }) : reply({ error: "Switch Sigmund on first." }, 409);
        const task = tasks.find(item => item.id === body.id);
        task.status = { pause: "paused", resume: "waiting", cancel: "cancelled" }[body.action];
        return reply({ task });
      }
      if (address.pathname === "/ops/assets") {
        const task = address.searchParams.get("task") || "";
        posts.push({ action: "list", task, kind: address.searchParams.get("kind") || "" });
        return reply({ task, total: 2, more: false, rows: [{ kind: "radio", name: "Radio Nova", locality: "Paris", website: "https://www.nova.fr/", firstSeenAt: "2026-12-14T03:00:00Z" }, { kind: "club", name: "Tresor", locality: "Berlin", website: "https://tresorberlin.com/", firstSeenAt: "2026-12-13T03:00:00Z" }] });
      }
      if (address.pathname === "/ops/me") return reply({ owner: true });
      return reply({ authenticated: false, error: "Authentication required." }, 401);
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
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const settle = async (page, posts, test) => { for (let tries = 0; tries < 50 && !posts.some(test); tries += 1) await page.waitForTimeout(100); return posts.find(test); };

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    for (const width of [320, 360, 390, 430, 1280]) for (const lang of ["en", "it"]) for (const scheme of ["light", "dark"]) {
      const label = `${width}px ${lang} ${scheme}`, touch = width < 900, it = lang === "it";
      const { context, page, errors, posts } = await open(browser, { width, lang, scheme });
      await page.waitForSelector("#opsSigmund:not([hidden]) .ops-sig__task");
      assert.equal(await page.$eval("#opsTabSigmund", tab => tab.getAttribute("aria-selected")), "true", `${label}: #sigmund opens the tab`);
      assert.equal(await page.$eval("#opsAds", panel => panel.hidden), true, `${label}: other panels stay shut`);
      assert.deepEqual(await page.$$eval("#opsTab .ops-tab", tabs => tabs.slice(0, 4).map(tab => tab.id)), ["opsTabWatch", "opsTabOutlets", "opsTabSigmund", "opsTabMembers"], `${label}: Watch, Outlets, Sigmund, Members lead the bar (owner 18 Dec 2026)`);
      assert.match(await page.$eval("#opsSigState", line => line.textContent), it ? /^Spento\./ : /^Switched off\./);
      assert.match(await page.$eval("#opsSigLast", line => line.textContent), it ? /giro di prova .*40 ricerche, 12 trovati, 7 verificati, US\$0,61/ : /practice run .*40 searches, 12 found, 7 checked, US\$0\.61/);
      // A run that stopped for a reason says it (the Italian fixture stopped with no search key); a finished run adds nothing.
      assert.match(await page.$eval("#opsSigLast", line => line.textContent), it ? /US\$0,61\. Non ha potuto cercare: manca la chiave di ricerca\.$/ : /US\$0\.61\.$/);
      assert.match(await page.$eval("#opsSigToday", line => line.textContent), it ? /120 di 400 ricerche, US\$0,90 di US\$3,00/ : /120 of 400 searches, US\$0\.90 of US\$3\.00/);
      // The inbox's part of the last run (finder.md Part 8): its counts, why it stopped short, and the flagged places by
      // host, never an address.
      const inboxLine = await page.$eval("#opsSigInbox", line => line.hidden ? "" : line.textContent);
      assert.match(inboxLine, it ? /^Posta \(prova\): 9 risposte lette, 2 da togliere dalla lista d'invio, 3 per te\. Non ha potuto leggere la posta: la chiave non è ancora salvata\. Per te: magazine\.example \(interessato\), radio\.example \(nuovo contatto\)\.$/ : /^Inbox \(practice\): 9 replies read, 2 to take off the mailing list, 3 for you\. For you: magazine\.example \(interested\), radio\.example \(new contact\)\.$/, `${label}: the inbox line`);
      assert.ok(!/@/.test(inboxLine), `${label}: no address on the inbox line`);
      // The watch's part of the last run (finder.md Part 13): sites read and found, who turned him away, why it stopped short.
      const watchLine = await page.$eval("#opsSigWatch", line => line.hidden ? "" : line.textContent);
      assert.match(watchLine, it ? /^Controllo dei siti \(prova\): 38 siti letti, 3 menzioni trovate, nulla salvato\. 2 l'hanno respinto, 1 non hanno risposto, 0 si sono spostati\. Il controllo non è partito: non ha potuto leggere i suoi appunti sui siti\.$/ : /^Site watch \(practice\): 38 sites read, 3 mentions found, nothing kept\. 2 turned him away, 1 didn't answer, 0 moved\.$/, `${label}: the watch line`);
      // Ask Sigmund stays first in the tab (owner 18 Dec: "lock create a task to the top"), and the logs sit in one folder
      // (owner 18 Dec: "the logs need a folder", "Dump those in folders"), closed on load, its red count on the closed row.
      assert.equal(await page.$eval("#opsSigmund", tab => tab.firstElementChild.id), "opsSigAskForm", `${label}: Ask Sigmund is first`);
      assert.ok(await page.$eval("#opsSigAskForm", form => form.compareDocumentPosition(document.getElementById("opsSigConnectors")) & Node.DOCUMENT_POSITION_FOLLOWING), `${label}: Ask Sigmund comes before the connectors`);
      await page.waitForSelector("#opsSigLogs:not([hidden]) #opsSigLogToggle");
      const logFold = async () => page.$eval("#opsSigLogToggle", button => ({ open: button.getAttribute("aria-expanded"), body: document.getElementById("opsSigLogBody").hidden, red: document.getElementById("opsSigLogRed").hidden ? "" : document.getElementById("opsSigLogRed").textContent, name: button.getAttribute("aria-label"), height: button.getBoundingClientRect().height }));
      let logs = await logFold();
      assert.deepEqual([logs.open, logs.body], ["false", true], `${label}: the logs folder is closed on load`);
      assert.match(logs.red, it ? /^rossi: [1-9]\d*$/ : /^[1-9]\d* red$/, `${label}: a red line shows on the closed row`);
      assert.match(await page.$eval("#opsSigLogSummary", line => line.textContent), it ? /^Turno di notte · Nuove menzioni/ : /^Night shift · New mentions/, `${label}: the closed row names what is inside`);
      assert.match(logs.name, it ? /^Registri: chiuso\./ : /^Logs: closed\./, `${label}: a screen reader hears closed`);
      assert.ok(logs.height >= 44, `${label}: the logs row is 44px`);
      assert.notEqual(await page.$eval("#opsSigLogRed", line => getComputedStyle(line).color), await page.$eval("#opsSigLogSummary", line => getComputedStyle(line).color), `${label}: the red count reads red`);
      if ((width === 320 || width === 390) && scheme === "light") await (await page.$("#opsSigLogs")).screenshot({ path: path.join(output, `logs-closed-${width}-${lang}.png`) });
      await page.$eval("#opsSigLogToggle", button => button.scrollIntoView({ block: "center" }));
      const logBox = await (await page.$("#opsSigLogToggle")).boundingBox();
      await page.mouse.click(logBox.x + logBox.width / 2, logBox.y + logBox.height / 2);
      logs = await logFold();
      assert.deepEqual([logs.open, logs.body, logs.red], ["true", false, ""], `${label}: a centre tap opens the logs`);
      assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_ops_logs_open")), "1");
      // The newest mentions: each a link to its own page (subdomain kept), its own title or else the site, San Francisco time.
      await page.waitForSelector("#opsSigMentions:not([hidden]) .ops-sig__mention");
      assert.equal(await page.$eval("#opsSigMentionTitle", title => title.textContent), it ? "Nuove menzioni" : "New mentions");
      const mentionRows = await page.$$eval("#opsSigMentionList .ops-sig__mention", rows => rows.map(row => { const link = row.querySelector("a"); return [link.textContent, link.href, link.target, link.rel, row.querySelector(".ops-sig__line").textContent]; }));
      assert.equal(mentionRows.length, 2);
      assert.deepEqual(mentionRows[0].slice(1, 4), ["https://news.zine.example/2026/12/danzstak-opens/", "_blank", "noopener noreferrer"], `${label}: the link opens the page it was found on`);
      assert.match(mentionRows[0][4], it ? /^zine\.example · 15 dic, 02:00 GMT-8$/ : /^zine\.example · Dec 15, 2:00\sAM PST$/, `${label}: the time is San Francisco time`);
      assert.equal(mentionRows[1][0], "radio.example", `${label}: a page with no title shows its site`);
      const mentionFit = await page.$$eval("#opsSigMentionList .ops-sig__mention", rows => rows.every(row => { const link = row.querySelector("a").getBoundingClientRect(), box = row.getBoundingClientRect(); return link.height >= 44 && link.right <= box.right + 1 && link.left >= box.left - 1; }));
      assert.ok(mentionFit, `${label}: each link is a 44px target inside its row, a long title wraps`);
      if ((width === 320 || width === 390) && scheme === "light") await (await page.$("#opsSigMentions")).screenshot({ path: path.join(output, `mentions-${width}-${lang}.png`) });
      // The lookalike check (SIGMUND-BRAND): its line on the last run, then each find as text with a link to its certificate
      // on crt.sh, never to the address itself; the kind it carries (never which name), the certificate's day and when found.
      const brandLine = await page.$eval("#opsSigBrandLine", line => line.hidden ? "" : line.textContent);
      // English: the last run found the check not due (a 3-5 a.m. run), so the line shows the day's check, a real run, and
      // when it ran. Italian: the last run looked itself (an older run with no answered count, so no "answered 0"), and the
      // day's check it carries too is not shown.
      if (it) assert.equal(brandLine, "Indirizzi somiglianti (prova): 9 ricerche, 3 indirizzi trovati, nulla salvato. crt.sh non ha risposto. Riprova al prossimo giro.", `${label}: the lookalike line`);
      else assert.match(brandLine, /^Lookalike check: 9 lookups, 3 addresses found, 2 new\. crt\.sh answered 9 of them and listed 41 addresses\. The day's check ran Dec 13, 2:00\sAM PST\.$/, `${label}: the day's lookalike check, not the later run's "not due"`);
      await page.waitForSelector("#opsSigBrand:not([hidden]) .ops-sig__mention");
      assert.equal(await page.$eval("#opsSigBrandTitle", title => title.textContent), it ? "Nomi e marchi" : "Names and brands");
      const brandRows = await page.$$eval("#opsSigBrandList .ops-sig__mention", rows => rows.map(row => { const link = row.querySelector("a"); return [row.querySelector(".ops-sig__brand-host").textContent, row.querySelector(".ops-sig__line").textContent, link.textContent, link.href, link.target, link.rel, row.querySelectorAll("a").length]; }));
      assert.equal(brandRows.length, 2);
      assert.deepEqual(brandRows[0].slice(0, 1).concat(brandRows[0].slice(2)), ["danzstak-login.example", it ? "Vedi il certificato" : "See the certificate", "https://crt.sh/?q=danzstak-login.example", "_blank", "noopener noreferrer", 1], `${label}: the address is text; the one link is its certificate`);
      assert.match(brandRows[0][1], it ? /^DanzStak · primo certificato 10 dic 2026 · trovato 15 dic, 02:00 GMT-8$/ : /^DanzStak · first certificate Dec 10, 2026 · found Dec 15, 2:00\sAM PST$/, `${label}: the kind, the certificate's day and when found`);
      assert.match(brandRows[1][1], it ? /^Uno dei tuoi nomi · trovato 14 dic, 10:30 GMT-8$/ : /^One of your names · found Dec 14, 10:30\sAM PST$/, `${label}: one of his names, never which`);
      const brandFit = await page.$$eval("#opsSigBrandList .ops-sig__mention", rows => rows.every(row => { const link = row.querySelector("a").getBoundingClientRect(), host = row.querySelector(".ops-sig__brand-host").getBoundingClientRect(), box = row.getBoundingClientRect(); return link.height >= 44 && link.right <= box.right + 1 && host.right <= box.right + 1; }));
      assert.ok(brandFit, `${label}: a long address wraps inside its row and the link is a 44px target`);
      if ((width === 320 || width === 390) && scheme === "light") await (await page.$("#opsSigBrand")).screenshot({ path: path.join(output, `brand-${width}-${lang}.png`) });
      // The morning security check (SIGMUND-SECURITY): the day's counts, whether it was saved, and the lines to look at,
      // red first; a fine line is only counted. Long names wrap inside the row.
      // It sits first on the Watch tab (owner 27 Dec 2026: "i dont see security check in the admin"), not on the Sigmund tab.
      assert.equal(await page.$eval("#opsWatchTop", top => top.hidden), true, `${label}: not shown on the Sigmund tab`);
      await page.$eval("#opsTabWatch", tab => tab.click());
      assert.equal(await page.$eval("#opsWatchTop", top => top.hidden || top.nextElementSibling.id !== "opsBody"), false, `${label}: first on Watch, above the dashboard`);
      await page.waitForSelector("#opsSigSecurity:not([hidden]) .ops-sig__sec");
      assert.equal(await page.$eval("#opsSigSecurityTitle", title => title.textContent), it ? "Controllo di sicurezza" : "Security check");
      assert.equal(await page.$eval("#opsSigSecurityLine", line => line.textContent), it ? "18 dic 2026: rossi 1, da guardare 2, a posto 30. Non salvato: il salvataggio è spento o non è andato a buon fine." : "Dec 18, 2026: 1 red, 2 to look at, 30 fine. Saved to his private store.");
      const secRows = await page.$$eval("#opsSigSecurityList .ops-sig__sec", rows => rows.map(row => [row.querySelector(".ops-sig__sec-head").textContent, row.querySelector(".ops-sig__line")?.textContent || "", row.classList.contains("ops-sig__sec--red")]));
      assert.deepEqual(secRows, it ? [
        ["Rosso · Chiavi nelle impostazioni delle funzioni", "trovati: 1 · DANZSTAK-Example-Function-With-A-Long-Name: EXAMPLE_TOKEN_SETTING_NAME (GitHub token)", true],
        ["Da guardare · Controllo GitHub", "Acceso, ma la sua chiave non c'è ancora.", false],
        ["Da guardare · La posta va a Zoho (MX)", "Primo sguardo: ha imparato cosa è normale.", false],
        ["Da guardare · Segreti aggiunti o cambiati", "Eri tu? · danzstak/meta/app-key", false]
      ] : [
        ["Red · Keys in function settings", "1 found · DANZSTAK-Example-Function-With-A-Long-Name: EXAMPLE_TOKEN_SETTING_NAME (GitHub token)", true],
        ["To look at · GitHub watch", "Switched on, but its key isn't in yet.", false],
        ["To look at · Mail goes to Zoho (MX)", "First look: he learned what's normal.", false],
        ["To look at · Secrets added or changed", "Was this you? · danzstak/meta/app-key", false]
      ], `${label}: red first, amber next, green only counted`);
      const secFit = await page.$$eval("#opsSigSecurityList .ops-sig__sec", rows => rows.every(row => [...row.children].every(child => child.getBoundingClientRect().right <= row.getBoundingClientRect().right + 1)));
      assert.ok(secFit, `${label}: a long name wraps inside its row`);
      assert.notEqual(await page.$eval("#opsSigSecurityList .ops-sig__sec--red .ops-sig__sec-head", head => getComputedStyle(head).color), await page.$eval("#opsSigSecurityList .ops-sig__sec:not(.ops-sig__sec--red) .ops-sig__sec-head", head => getComputedStyle(head).color), `${label}: red reads red`);
      // "Was this you?": two buttons, 44px, and the tap sends that line's own marks.
      const answers = page.locator("#opsSigSecurityList button"); assert.deepEqual(await answers.allTextContents(), it ? ["Sì, ero io", "No, non ero io"] : ["Yes, that was me", "No, it wasn't me"]);
      for (const box of await answers.evaluateAll(list => list.map(one => one.getBoundingClientRect().toJSON()))) assert.ok(box.height >= 44 && box.right <= width, `${label}: ${JSON.stringify(box)}`);
      if ((width === 320 || width === 390) && scheme === "light") await (await page.$("#opsSigSecurity")).screenshot({ path: path.join(output, `security-${width}-${lang}.png`) });
      await answers.first().click(); await page.waitForTimeout(100);
      { const sent = posts.findLast(body => body.action === "security_answer"); assert.equal(sent.check, "secrets"); assert.equal(sent.yes, true); assert.deepEqual(sent.ids, ["a".repeat(32)]); posts.splice(posts.indexOf(sent), 1); }
      assert.ok(await page.$eval("#opsSigSecurity", box => box.classList.contains("ops-watch-security--red")), `${label}: a red day gets a red edge`);
      await page.$eval("#opsTabSigmund", tab => tab.click());
      // The night shift: the night's counts, a missed run red at the top, a practice run to look at, the rule said plainly.
      await page.waitForSelector("#opsSigNight:not([hidden]) .ops-sig__sec");
      assert.equal(await page.$eval("#opsSigNightTitle", title => title.textContent), it ? "Turno di notte" : "Night shift");
      assert.equal(await page.$eval("#opsSigNightLine", line => line.textContent), it
        ? "Notte del 18 dic 2026: giri 4 su 5 · trovati: 12 · verificati: 5 · trattenuti: 7 · aggiunti: 5. Nel database entrano solo i luoghi verificati; gli altri restano candidati e non ricevono mai email."
        : "Night of Dec 18, 2026: runs 4 of 5 · found: 12 · verified: 5 · held back: 7 · added: 5. Only verified finds go into the database; the rest stay candidates and are never mailed.");
      const nightRows = await page.$$eval("#opsSigNightList .ops-sig__sec", rows => rows.map(row => [row.querySelector(".ops-sig__sec-head").textContent, row.querySelector(".ops-sig__line").textContent, row.classList.contains("ops-sig__sec--red")]));
      assert.equal(nightRows.length, it ? 2 : 1, `${label}: only the hours to look at are listed`);
      assert.match(nightRows[0][0], it ? /^Rosso · Giro: 18 dic, 04:00 (?:PST|GMT-8)$/ : /^Red · Run: Dec 18, 4:00\s?AM PST$/, `${label}: the missed hour, in San Francisco time`);
      assert.deepEqual(nightRows[0].slice(1), [it ? "Non è partito." : "It didn't run.", true]);
      if (it) assert.deepEqual([nightRows[1][0].startsWith("Da guardare · Giro: "), nightRows[1][1], nightRows[1][2]], [true, "Giro di prova: non è entrato nulla.", false], `${label}: a practice run is to look at, after the red`);
      assert.ok(await page.$$eval("#opsSigNightList .ops-sig__sec", rows => rows.every(row => [...row.children].every(child => child.getBoundingClientRect().right <= row.getBoundingClientRect().right + 1))), `${label}: each night row fits`);
      assert.ok(await page.$eval("#opsSigNight", block => block.compareDocumentPosition(document.getElementById("opsSigSecurity")) & Node.DOCUMENT_POSITION_FOLLOWING), `${label}: the night comes before the security check`);
      if ((width === 320 || width === 390) && scheme === "light") await (await page.$("#opsSigNight")).screenshot({ path: path.join(output, `night-${width}-${lang}.png`) });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label}: no sideways scroll`);
      assert.match(await page.$eval("#opsSigTaskCount", line => line.textContent), it ? /^3 compiti$/ : /^3 tasks$/);
      assert.match(await page.$eval("#opsSigList", list => list.textContent), it ? /In corso[\s\S]*In pausa[\s\S]*Fatto/ : /Running[\s\S]*Paused[\s\S]*Done/);

      // See what he found (finder.md Part 4): only on a task that kept something; it opens the Our assets list for that
      // task, every kind with its kind named, and closes back to the tab.
      const foundButtons = await page.$$eval("#opsSigList .ops-sig__task", rows => rows.map(row => [...row.querySelectorAll(".ops-sig__buttons button")].some(button => /See what he found|Vedi cosa ha trovato/.test(button.textContent))));
      assert.deepEqual(foundButtons, [false, true, true], `${label}: the button shows only where he kept something`);
      await centreTap(page, "#opsSigList .ops-sig__task:nth-child(2) .ops-sig__buttons button:nth-child(1)", touch);
      await page.waitForSelector("#opsList:not([hidden]) #opsListRows li");
      assert.ok(posts.some(body => body.action === "list" && body.task === "aaaaaaaaaaa2" && !body.kind), `${label}: the list is read by the task`);
      assert.equal(await page.$eval("#opsListTitle", title => title.textContent), it ? "Cosa ha trovato" : "What he found");
      assert.deepEqual(await page.$$eval("#opsListRows .ops-list__meta", metas => metas.map(meta => meta.textContent.split(" · ")[0])), it ? ["Radio", "Club"] : ["Radio station", "Club"], `${label}: each row says its kind`);
      assert.ok(await sideways(page) <= 0, `${label}: the list sheet fits`);
      const closeBox = await page.$eval("#opsListClose", button => { const r = button.getBoundingClientRect(); return [r.width, r.height]; });
      assert.ok(closeBox[0] >= 44 && closeBox[1] >= 44, `${label}: Close is 44px`);
      if ((width === 390 || width === 1280) && scheme === "light") await page.screenshot({ path: path.join(output, `found-${width}-${lang}.png`) });
      await centreTap(page, "#opsListClose", touch);
      await page.waitForSelector("#opsList", { state: "hidden" });

      // Owner 18 Dec 2026: "Need to make the Sigmund admin page cleaner", "Two boxes, rest folded": the finder is a folder,
      // closed on load, its row saying on or off; a centre tap opens it.
      assert.deepEqual(await page.$eval("#opsSigFinderToggle", toggle => [toggle.getAttribute("aria-expanded"), document.getElementById("opsSigFinderBody").hidden]), ["false", true], `${label}: the finder is closed on load`);
      assert.equal(await page.$eval("#opsSigFinderSummary", node => node.textContent), await page.$eval("#opsSigState", node => node.textContent), `${label}: its row says on or off`);
      assert.ok(await page.$eval("#opsSigFinderToggle", toggle => toggle.getBoundingClientRect().height >= 44), `${label}: the finder's row is 44px`);
      await centreTap(page, "#opsSigFinderToggle", touch);
      assert.equal(await page.$eval("#opsSigFinderBody", body => body.hidden), false, `${label}: a centre tap opens the finder`);
      if (width === 390 && scheme === "light") await (await page.$("#opsSigmund .ops-sig__status")).screenshot({ path: path.join(output, `status-390-${lang}.png`) });

      // Run now shows only while he is switched on.
      assert.equal(await page.$eval("#opsSigRun", button => button.hidden), true, `${label}: switched off, no Run now`);

      // The switch: one tap asks, the second switches.
      await centreTap(page, "#opsSigSwitch", touch);
      assert.match(await page.$eval("#opsSigSwitch", button => button.textContent), it ? /Tocca di nuovo/ : /Tap again/);
      await page.waitForTimeout(150);
      assert.ok(!posts.some(body => body.action === "switch"), `${label}: one tap sends nothing`);
      await centreTap(page, "#opsSigSwitch", touch);
      const flip = await settle(page, posts, body => body.action === "switch");
      assert.ok(flip && flip.on === true && /^[A-Za-z0-9_-]{8,64}$/.test(flip.requestId), `${label}: the second tap switches on`);
      await page.waitForFunction(() => /Acceso|Switched on/.test(document.querySelector("#opsSigState")?.textContent || ""));
      // Run now: one tap asks, the second starts one run; the page says so.
      await page.waitForSelector("#opsSigRun:not([hidden])");
      assert.match(await page.$eval("#opsSigRun", button => button.textContent), it ? /^Avvia ora$/ : /^Run now$/);
      await centreTap(page, "#opsSigRun", touch);
      assert.match(await page.$eval("#opsSigRun", button => button.textContent), it ? /Tocca di nuovo per avviare ora/ : /Tap again to run now/);
      await page.waitForTimeout(150);
      assert.ok(!posts.some(body => body.action === "run"), `${label}: one tap starts nothing`);
      await centreTap(page, "#opsSigRun", touch);
      const runPost = await settle(page, posts, body => body.action === "run");
      assert.ok(runPost && /^[A-Za-z0-9_-]{8,64}$/.test(runPost.requestId), `${label}: the second tap starts a run`);
      await page.waitForFunction(() => /Avviato|Started/.test(document.querySelector("#opsSigSwitchStatus")?.textContent || ""));
      assert.match(await page.$eval("#opsSigSwitchStatus", line => line.textContent), it ? /registro appare qui/ : /run log shows here/);

      // His connectors (finder.md Part 8): a row each with its state; Google Places stays off with no button; Allow needs
      // a second tap, then sends { action: "connector", name, on, requestId } and the row reads the new state.
      // The folder (CONNECTORS-FOLDER; owner 17 Dec: "put all the connecters in a folder"): closed on load, one row with
      // the counts, the ones waiting on him named in amber; a centre tap opens it, Enter and Space close and open it, and
      // it closes again on every load (owner 27 Dec 2026), and a Close button sits at the foot of the list.
      await page.waitForSelector("#opsSigConnectors:not([hidden]) #opsSigConToggle");
      const fold = async () => page.$eval("#opsSigConToggle", button => ({ open: button.getAttribute("aria-expanded"), body: document.getElementById("opsSigConBody").hidden, wait: document.getElementById("opsSigConWaiting").hidden ? "" : document.getElementById("opsSigConWaiting").textContent, name: button.getAttribute("aria-label"), height: button.getBoundingClientRect().height }));
      let folded = await fold();
      assert.deepEqual([folded.open, folded.body], ["false", true], `${label}: the folder is closed on load`);
      assert.equal(await page.$eval("#opsSigConSummary", line => line.textContent), it ? "accesi: 4 · spenti: 3 · bloccati: 1" : "4 on · 3 off · 1 locked", `${label}: the counts come from the switches`);
      assert.equal(folded.wait, it ? "Aspettano te: Risposte nella posta, Controllo dei siti" : "Waiting on you: Inbox replies, Site watch", `${label}: the two never allowed wait on him; one he took back doesn't`);
      assert.notEqual(await page.$eval("#opsSigConWaiting", line => getComputedStyle(line).color), await page.$eval("#opsSigConSummary", line => getComputedStyle(line).color), `${label}: the waiting names read amber`);
      assert.ok(folded.height >= 44, `${label}: the folder row is 44px`);
      assert.match(folded.name, it ? /^Connettori: chiuso\. accesi: 4/ : /^Connectors: closed\. 4 on/, `${label}: a screen reader hears closed`);
      if ((width === 320 || width === 390) && scheme === "light") await (await page.$("#opsSigConnectors")).screenshot({ path: path.join(output, `connectors-closed-${width}-${lang}.png`) });
      const box = await (await page.$("#opsSigConToggle")).boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      folded = await fold();
      assert.deepEqual([folded.open, folded.body, folded.wait], ["true", false, ""], `${label}: a centre tap opens it`);
      assert.match(folded.name, it ? /^Connettori: aperto/ : /^Connectors: open/);
      assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_ops_connectors_open")), null, `${label}: open is never kept`);
      await page.focus("#opsSigConToggle");
      await page.keyboard.press("Enter");
      assert.equal((await fold()).open, "false", `${label}: Enter closes it`);
      await page.keyboard.press("Space");
      assert.equal((await fold()).open, "true", `${label}: Space opens it`);
      const conClose = await page.$eval("#opsSigConClose", button => { const box = button.getBoundingClientRect(); return { height: box.height, text: button.textContent, last: button.previousElementSibling?.id }; });
      assert.deepEqual([conClose.text, conClose.last], [it ? "Chiudi Connettori" : "Close Connectors", "opsSigConList"], `${label}: Close at the foot of the list`);
      assert.ok(conClose.height >= 44, `${label}: Close is 44px`);
      await page.click("#opsSigConClose");
      assert.equal((await fold()).open, "false", `${label}: Close folds it`);
      assert.equal(await page.evaluate(() => document.activeElement?.id), "opsSigConToggle", `${label}: focus goes back to the folder row`);
      await page.click("#opsSigConToggle");
      await page.reload();
      await page.waitForSelector("#opsSigConnectors:not([hidden]) #opsSigConToggle");
      assert.equal((await fold()).open, "false", `${label}: closed again on every load`);
      await page.click("#opsSigConToggle");
      await page.waitForSelector("#opsSigConnectors:not([hidden]) .ops-sig__con");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label}: no sideways scroll with the folder open`);
      if ((width === 320 || width === 390) && scheme === "light") await (await page.$("#opsSigConnectors")).screenshot({ path: path.join(output, `connectors-${width}-${lang}.png`) });
      assert.equal(await page.$eval("#opsSigConTitle", title => title.textContent), it ? "Connettori" : "Connectors");
      const conRows = await page.$$eval("#opsSigConList .ops-sig__con", rows => rows.map(row => [row.querySelector(".ops-sig__con-name").textContent, row.querySelector(".ops-sig__con-state").textContent, Boolean(row.querySelector("button"))]));
      assert.equal(conRows.length, 8, `${label}: one row a connector`);
      assert.deepEqual(conRows[0], [it ? "Siti web" : "Websites", it ? "Acceso dall'inizio" : "On from the start", true]);
      assert.equal(conRows[1][0], it ? "Ricerca web" : "Web search");
      assert.match(conRows[1][1], it ? /^Spento dal 14 dic, 02:00 GMT-8$/ : /^Off since Dec 14, 2:00\sAM PST$/, `${label}: the time is San Francisco time`);
      const stateBelow = await page.$$eval("#opsSigConList .ops-sig__con", rows => rows.every(row => { const lines = row.querySelectorAll(".ops-sig__line"); return lines.length >= 2 && [...lines].slice(1).every((line, at) => line.getBoundingClientRect().top >= lines[at].getBoundingClientRect().bottom - 1); }));
      assert.ok(stateBelow, `${label}: each state sits on its own line under the description`);
      assert.deepEqual(conRows[5], ["Google Places", it ? "Resta spento." : "Stays off.", false], `${label}: a locked connector has no button`);
      // The inbox starts off, with Sigmund's ask on its card (finder.md Part 8, point 1), and an Allow.
      assert.deepEqual(conRows[6], [it ? "Risposte nella posta" : "Inbox replies", it ? "Spento" : "Off", true], `${label}: the inbox starts off`);
      assert.match(await page.$eval("#opsSigConList .ops-sig__con:nth-child(7) .ops-sig__con-ask", line => line.textContent), it ? /^Posso leggere le risposte ai comunicati stampa/ : /^May I read the replies to DanzStak's press releases and other releases\?/, `${label}: his ask on the inbox card`);
      // The watch starts off too, with its own ask (finder.md Part 13, point 7).
      assert.deepEqual(conRows[7], [it ? "Controllo dei siti" : "Site watch", it ? "Spento" : "Off", true], `${label}: the watch starts off`);
      assert.match(await page.$eval("#opsSigConList .ops-sig__con:nth-child(8) .ops-sig__con-ask", line => line.textContent), it ? /^Posso rileggere ogni notte i siti/ : /^May I re-read the sites DanzStak has touched each night/, `${label}: his ask on the watch card`);
      assert.equal(await page.$$eval("#opsSigConList .ops-sig__con-ask", asks => asks.length), 2, `${label}: only the inbox and the watch ask`);
      const allow = "#opsSigConList .ops-sig__con:nth-child(2) button";
      assert.equal(await page.$eval(allow, button => button.textContent), it ? "Consenti" : "Allow");
      if ((width === 320 || width === 390) && scheme === "light") await (await page.$("#opsSigConnectors")).screenshot({ path: path.join(output, `connectors-${width}-${lang}.png`) });
      await centreTap(page, allow, touch);
      assert.match(await page.$eval(allow, button => button.textContent), it ? /Tocca di nuovo per consentire/ : /Tap again to allow/);
      await page.waitForTimeout(150);
      assert.ok(!posts.some(body => body.action === "connector"), `${label}: one tap on Allow sends nothing`);
      await centreTap(page, allow, touch);
      const conPost = await settle(page, posts, body => body.action === "connector");
      assert.ok(conPost && conPost.name === "web-search" && conPost.on === true && /^[A-Za-z0-9_-]{8,64}$/.test(conPost.requestId), `${label}: the second tap allows web search`);
      await page.waitForFunction(() => /^(?:On since|Acceso dal)/.test(document.querySelector("#opsSigConList .ops-sig__con:nth-child(2) .ops-sig__con-state")?.textContent || ""));
      assert.match(await page.$eval(allow, button => button.textContent), it ? /^Revoca$/ : /^Take back$/);
      // A stale sign-in: "Sign in again" shows under the row that was tapped, on the screen, with its link.
      const inbox = "#opsSigConList .ops-sig__con:nth-child(7)";
      await centreTap(page, `${inbox} button`, touch);
      await centreTap(page, `${inbox} button`, touch);
      await page.waitForFunction(selector => document.querySelector(`${selector} .ops-sig__con-status a.ops-reauth`), inbox);
      const reauth = await page.$eval(`${inbox} .ops-sig__con-status`, line => { const box = line.getBoundingClientRect(), link = line.querySelector("a").getBoundingClientRect(); return { text: line.textContent, href: line.querySelector("a").getAttribute("href"), seen: box.top >= 0 && box.bottom <= innerHeight, link: link.height }; });
      assert.match(reauth.text, it ? /Accedi di nuovo/ : /Sign in again/, `${label}: the stale sign-in is named under the inbox row`);
      assert.match(reauth.href, /\/auth\/reauth\?next=ops$/, `${label}: the link signs in again and comes back`);
      assert.ok(reauth.seen, `${label}: "Sign in again" is on the screen, next to the button that was tapped`);
      assert.ok(reauth.link >= 44, `${label}: the sign-in link is big enough to tap (${reauth.link}px)`);
      assert.equal(await page.$$eval("#opsSigConList .ops-sig__con-status", lines => lines.filter(line => line.textContent).length), 1, `${label}: only the tapped row speaks`);

      // A rule: the words, no card.
      await page.fill("#opsSigAsk", "Send the release to clubs in Lisbon");
      await centreTap(page, "#opsSigAskGo", touch);
      await page.waitForFunction(() => /Sigmund/.test(document.querySelector("#opsSigAskStatus")?.textContent || ""));
      assert.match(await page.$eval("#opsSigAskStatus", line => line.textContent), it ? /non invia mai niente/ : /never sends anything/);
      assert.equal(await page.$eval("#opsSigCard", form => form.hidden), true, `${label}: a broken rule shows no card`);

      // The short go (owner: "go gather assets", then "all 3"): no card, Start goes at once with every kind, everywhere.
      await page.fill("#opsSigAsk", "go gather assets");
      await centreTap(page, "#opsSigAskGo", touch);
      const go = await settle(page, posts, body => body.action === "start");
      assert.ok(go, `${label}: "go gather assets" starts with no tap on Start`);
      assert.deepEqual([go.card, go.text, /^[A-Za-z0-9_-]{8,64}$/.test(go.requestId)], [GATHER, "go gather assets", true], `${label}: the default card, the words and a request id`);
      await page.waitForFunction(() => document.querySelectorAll("#opsSigList .ops-sig__task").length === 4);
      assert.equal(await page.$eval("#opsSigCard", form => form.hidden), true, `${label}: no card`);
      assert.match(await page.$eval("#opsSigAskStatus", line => line.textContent), it ? /Avviato/ : /Started/);
      assert.equal(await page.inputValue("#opsSigAsk"), "", `${label}: the box is cleared`);
      const goRow = await page.$eval("#opsSigList .ops-sig__task:nth-child(1)", row => row.textContent);
      assert.match(goRow, it ? /In attesa[\s\S]*Circa 50 ricerche e 250 letture del modello, circa US\$0,75\. Servono circa 2 giri del cercatore\./ : /Waiting[\s\S]*About 50 searches and 250 model reads, about US\$0\.75\. Takes about 2 finder runs\./, `${label}: the new task shows with its cost`);
      assert.ok(await page.$("#opsSigList .ops-sig__task:nth-child(1) .ops-sig__buttons button:nth-child(2)"), `${label}: with Pause and Cancel`);
      assert.match(await page.$eval("#opsSigAskNote", line => line.textContent), it ? /go gather assets.*parte subito/ : /go gather assets.*starts straight away/);

      // Words to a card, a change prices it again, Start sends it.
      await page.fill("#opsSigAsk", "Find 50 techno clubs in Lisbon and Porto");
      await centreTap(page, "#opsSigAskGo", touch);
      await page.waitForSelector("#opsSigCard:not([hidden])");
      assert.equal(await page.$eval('input[name="opsSigJob"]:checked', box => box.value), "find");
      assert.deepEqual(await page.$$eval('input[name="opsSigKind"]:checked', boxes => boxes.map(box => box.value)), ["club"]);
      assert.equal(await page.inputValue("#opsSigPlaces"), "Lisbon\nPorto");
      assert.equal(await page.inputValue("#opsSigCount"), "50");
      assert.match(await page.$eval("#opsSigCost", line => line.textContent), it ? /^Circa 6 ricerche e 30 letture del modello, circa US\$0,09\. Basta un giro del cercatore\.$/ : /^About 6 searches and 30 model reads, about US\$0\.09\. Done in one finder run\.$/);
      // The fourth job: the own websites of places saved without one (Part 4c), 5 searches a place, no model reads.
      assert.deepEqual(await page.$$eval('input[name="opsSigJob"]', boxes => boxes.map(box => box.value)), ["find", "check", "links", "site"]);
      assert.match(await page.$eval("#opsSigJobs .ops-product:nth-child(4)", row => row.textContent), it ? /Trova i siti dei posti salvati/ : /Find the websites of saved places/);
      await centreTap(page, "#opsSigJobs .ops-product:nth-child(4)", touch);
      await page.waitForFunction(() => /^(?:Looks for|Cerca i siti)/.test(document.querySelector("#opsSigCost")?.textContent || ""));
      assert.match(await page.$eval("#opsSigCost", line => line.textContent), it ? /^Cerca i siti di 50 posti salvati: 250 ricerche, circa US\$1,25\. Servono circa 9 giri del cercatore\.$/ : /^Looks for the websites of 50 saved places: 250 searches, about US\$1\.25\. Takes about 9 finder runs\.$/);
      assert.ok(posts.some(body => body.action === "price" && body.card.job === "site"), `${label}: the site job is priced`);
      await centreTap(page, "#opsSigJobs .ops-product:nth-child(1)", touch);
      await page.waitForFunction(() => /^(?:About|Circa) 6 /.test(document.querySelector("#opsSigCost")?.textContent || ""));
      await centreTap(page, '#opsSigKinds .ops-product:nth-child(2)', touch);
      await page.waitForFunction(() => /12/.test(document.querySelector("#opsSigCost")?.textContent || ""));
      assert.ok(posts.some(body => body.action === "price" && body.card.kinds.includes("promoter")), `${label}: a change prices the card again`);
      await page.fill("#opsSigCount", "80");
      if ((width === 390 || width === 1280) && scheme === "light") await page.screenshot({ path: path.join(output, `card-${width}-${lang}.png`), fullPage: true });
      await centreTap(page, "#opsSigStart", touch);
      const start = await settle(page, posts, body => body.action === "start" && body.text !== "go gather assets");
      assert.deepEqual([start.card.job, start.card.kinds, start.card.places, start.card.genres, start.card.count, start.text], ["find", ["club", "promoter"], ["Lisbon", "Porto"], ["techno"], 80, "Find 50 techno clubs in Lisbon and Porto"], `${label}: Start sends the card as changed`);
      await page.waitForFunction(() => document.querySelectorAll("#opsSigList .ops-sig__task").length === 5);
      assert.equal(await page.$eval("#opsSigCard", form => form.hidden), true);
      assert.match(await page.$eval("#opsSigAskStatus", line => line.textContent), it ? /Avviato/ : /Started/);

      // Pause is one tap; Cancel is two.
      await centreTap(page, "#opsSigList .ops-sig__task:nth-child(3) .ops-sig__buttons button:nth-child(1)", touch);
      assert.ok(await settle(page, posts, body => body.action === "pause" && body.id === "aaaaaaaaaaa1"), `${label}: Pause sends pause`);
      await page.waitForFunction(() => /In pausa|Paused/.test(document.querySelector("#opsSigList .ops-sig__task:nth-child(3) .ops-sig__chip")?.textContent || ""));
      const cancel = "#opsSigList .ops-sig__task:nth-child(1) .ops-sig__buttons button:nth-child(2)";
      await centreTap(page, cancel, touch);
      await page.waitForTimeout(150);
      assert.ok(!posts.some(body => body.action === "cancel"), `${label}: one tap on Cancel sends nothing`);
      await centreTap(page, cancel, touch);
      assert.ok(await settle(page, posts, body => body.action === "cancel" && body.id === "aaaaaaaaaaa9"), `${label}: the second tap cancels`);

      assert.ok(await sideways(page) <= 0, `${label}: nothing sideways`);
      const small = await page.$$eval("#opsSigmund button, #opsSigmund textarea, #opsSigmund input[type=number]", nodes => nodes.filter(node => node.offsetParent && node.getBoundingClientRect().height < 44).map(node => node.id || node.textContent.trim()));
      assert.deepEqual(small, [], `${label}: every control is 44px`);
      const tabs = await page.$$eval("#opsTab .ops-tab", nodes => nodes.filter(node => node.offsetParent).map(node => [node.id, node.getBoundingClientRect().height]));
      assert.ok(tabs.every(([, height]) => height >= 43.5), `${label}: tabs stay 44px with Sigmund added ${JSON.stringify(tabs)}`);
      assert.ok(!/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(await page.$eval("#opsSigmund", panel => panel.textContent)), `${label}: no email address on the tab`);
      if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `sigmund-${width}-${lang}-${scheme}.png`), fullPage: true });
      assert.deepEqual(errors, [], `${label}: no page errors`);
      await context.close();
      console.log(`ok ${label}`);
    }
  } finally { await browser.close(); }
  console.log("Admin → Sigmund: words to a card, the cost follows, Start, the short go with no card, a two-tap switch, Run now and Cancel, 44px controls.");
})().catch(error => { console.error(error); process.exit(1); });
