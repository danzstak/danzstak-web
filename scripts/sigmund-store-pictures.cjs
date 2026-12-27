#!/usr/bin/env node
"use strict";
// The Chrome Web Store's pictures: the exact store zip in a real Chromium window, with a made-up act and made-up sites, 1280x800.
//   Xvfb :7 -screen 0 1280x800x24 & DISPLAY=:7 node scripts/sigmund-store-pictures.cjs   -> extensions/sigmund/store/*.png   (needs ImageMagick's import)
const { execFileSync } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), { chromium } = require("playwright");
const { unzipSync } = require("../assets/vendor/fflate-0.8.3.js"), { build } = require("./build-sigmund-extension.cjs"), into = path.join(__dirname, "..", "extensions", "sigmund", "store");
const page = (name, body) => `<!doctype html><meta charset="utf-8"><title>${name[1]}</title><style>body{margin:0;background:#f3eee6;color:#16130d;font:500 17px/1.45 Inter,Archivo,system-ui,sans-serif}header{background:#16130d;color:#f3eee6;font-size:24px;font-weight:700;padding:18px 56px}main{padding:14px 56px;max-width:640px}h1{font-size:30px;margin:4px 0 10px}label{display:block;font-weight:600;margin-bottom:12px}input,textarea{display:block;box-sizing:border-box;width:100%;margin-top:6px;padding:11px;font:inherit;border:1px solid #8a8375;border-radius:4px;background:#fff}textarea{resize:none}p{margin:8px 0}</style><header>${name[0]}</header><main>${body}</main>`;
const box = (label, more = "") => more ? `<label>${label}<textarea ${more}></textarea></label>` : `<label>${label}<input></label>`;
const SITES = {
  "harbournights.example": page(["Harbour Nights Festival", "Play Harbour Nights"], `<h1>Apply to play</h1><form>${["Band name", "Contact name", "Email", "Hometown", "Genre"].map(name => box(name)).join("")}${box("Short bio", 'rows="2"')}${box("Performance fee")}</form>`),
  "musicwire.example": page(["Example Music Wire", "Submit a press release"], `<h1>Submit a press release</h1><form>${box("Headline")}${box("Summary", 'rows="2"')}${box("Press release text", 'rows="5"')}${["City", "Contact name", "Contact email"].map(name => box(name)).join("")}</form>`),
  "docksfest.example": page(["Docks Fest", "Apply | Docks Fest"], "<h1>Docks Fest</h1><p>Location: Leith Docks, Edinburgh</p><p>Two days of house, techno and live bands by the water, on two stages.</p><p>Bands wanted. Applications close on 1 March 2027.</p><p>Application fee: £10</p><p>Send us your name, two links and a short bio. We answer everyone by the end of March.</p>")
};
const act = { artistName: "Night Shift", hometown: "Seattle, WA", genres: ["House", "Techno"], shortPitch: "Late-night house from Seattle.", shortBio: "Night Shift are two DJs from Seattle who play long, warm house sets.", bio: "Night Shift are two DJs from Seattle.", bookingName: "Ana Diaz", bookingEmail: "book@nightshift.example" };
const story = { headline: "Night Shift announce six dates in March", body: "Seattle duo Night Shift play six dates in March.", deck: "Six dates in March.", act: "Night Shift", city: "Seattle", genres: ["House"], url: "https://danzstak.com/signal/s1" };
(async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sigmund-")), folder = path.join(temp, "extension"), wait = ms => new Promise(done => setTimeout(done, ms));
  for (const [name, bytes] of Object.entries(unzipSync(new Uint8Array(fs.readFileSync(build({ store: true }).out))))) { const file = path.join(folder, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes); }
  const context = await chromium.launchPersistentContext(path.join(temp, "profile"), { headless: false, viewport: null, channel: "chromium", ignoreDefaultArgs: ["--enable-automation"], args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`, "--window-size=1280,800", "--window-position=0,0"] });
  try {
    await context.route(url => url.hostname.endsWith(".example"), route => route.fulfill({ contentType: "text/html", body: SITES[new URL(route.request().url()).hostname] || "" }));
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker"), id = new URL(worker.url()).host, shot = file => execFileSync("import", ["-window", "root", path.join(into, file)]);
    let welcome; for (let tries = 0; tries < 50 && !welcome; tries += 1) { welcome = context.pages().find(open => open.url().endsWith("/welcome.html")); await wait(100); }
    for (const open of context.pages()) if (open !== welcome) await open.close(); await welcome.bringToFront(); await welcome.getByRole("heading", { name: "Before Sigmund starts" }).waitFor(); await wait(1200); shot("4-asks-first.png");
    await welcome.getByRole("button", { name: "I agree" }).click(); await welcome.getByRole("heading", { name: "Sigmund is ready" }).waitFor();
    await worker.evaluate(async ({ act, story }) => chrome.storage.session.set({ act: sigmundFacts.act(act, "https://danzstak.com/e/night-shift"), release: sigmundFacts.release(story) }), { act, story });
    const browser = await context.browser().newBrowserCDPSession(), list = async type => (await browser.send("Target.getTargets", { filter: [{ type }] })).targetInfos;
    for (const [site, where, press, file] of [["harbournights.example", "apply", "Fill with Night Shift", "1-festival-form.png"], ["musicwire.example", "submit", "Fill with this release", "2-press-release.png"], ["docksfest.example", "apply", "Read this gig", "3-save-a-gig.png"]]) {
      const open = await context.newPage(); await open.goto(`https://${site}/${where}`); await open.bringToFront(); const tab = (await list("tab")).find(found => found.url === open.url()); await browser.send("Extensions.triggerAction", { id, targetId: tab.targetId });
      let popup; for (let tries = 0; tries < 50 && !popup; tries += 1) { popup = (await list("page")).find(found => found.url === `chrome-extension://${id}/popup.html`); await wait(100); } if (!popup) throw new Error("no popup");
      const { sessionId } = await browser.send("Target.attachToTarget", { targetId: popup.targetId, flatten: false }); await wait(600);
      const go = `(async () => { const tools = document.querySelector("details.tools"); tools.open = true; const node = [...document.querySelectorAll("button,summary")].find(node => node.innerText.trim().startsWith(${JSON.stringify(press)})) || [...document.querySelectorAll("button,summary")].find(node => /Save this gig/.test(node.innerText)); node.click(); await new Promise(done => setTimeout(done, 700)); ${file.startsWith("3") ? 'document.getElementById("gig").scrollIntoView();' : ""} document.activeElement?.blur(); })()`;
      await browser.send("Target.sendMessageToTarget", { sessionId, message: JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: go, awaitPromise: true, userGesture: true } }) }); await wait(1600); shot(file);
      await browser.send("Target.closeTarget", { targetId: popup.targetId }).catch(() => {}); await wait(300);
    }
    console.log(`4 pictures in ${into}`);
  } finally { await context.close(); fs.rmSync(temp, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
