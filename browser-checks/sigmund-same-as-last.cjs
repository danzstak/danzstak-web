"use strict";
// Owner 1 Jan 2027: "it should remember the last one it did and ask to use the same info or i type my name 10 times", "thats
// correct use the same as last time". The extension keeps the last form's answers per site on the member's computer; on the next
// form there, Use the same as last time puts them in the empty boxes. Never a private box, never a box the member filled.
const assert = require("node:assert/strict"), fs = require("node:fs"), { chromium } = require("playwright");
const path = require("node:path"), root = path.resolve(process.env.DANZSTAK_SITE_ROOT || path.join(__dirname, "..")), channel = process.env.DANZSTAK_BROWSER_CHANNEL || "msedge";
const read = file => fs.readFileSync(path.join(root, "extensions", "sigmund", file), "utf8");
(async () => {
  const browser = await chromium.launch(channel === "bundled" ? {} : { channel }), page = await browser.newPage(), sent = [];
  await page.exposeFunction("sentToExtension", message => { sent.push(message); });
  const form = `<form><label>Legal name <input name="n"></label><label>Artist name <input name="a"></label><label>Tax ID <input name="t"></label>
    <label>Password <input type="password" name="p"></label><label>Country <select name="c"><option value="">Choose</option><option value="us">United States</option><option value="it">Italy</option></select></label>
    <label>Song title <input name="s"></label><button type="submit">Submit</button></form>`;
  const load = async () => { await page.setContent(form); await page.evaluate(() => { globalThis.chrome = { runtime: { sendMessage: message => globalThis.sentToExtension(message) } }; document.querySelector("form").addEventListener("submit", event => event.preventDefault()); }); for (const file of ["match.js", "form.js", "keep.js"]) await page.addScriptTag({ content: read(file) }); };
  // The first form: the member types it all, then presses Submit. What they sent is kept, without the private boxes.
  await load(); for (const [name, value] of [["n", "Sam Writer"], ["a", "Eroticon"], ["t", "123-45-6789"], ["p", "secret"], ["s", "Dog of Hades"]]) await page.fill(`[name=${name}]`, value); await page.selectOption("[name=c]", "us");
  await page.click("button"); await page.waitForTimeout(100);
  assert.equal(sent.length, 1); assert.equal(sent[0].type, "form-last");
  assert.deepEqual(sent[0].answers, [{ label: "Legal name", value: "Sam Writer" }, { label: "Artist name", value: "Eroticon" }, { label: "Country", value: "United States" }, { label: "Song title", value: "Dog of Hades" }], "never the tax ID or password");
  // The next form on that site: the member already typed a new song title. Same as last time fills the rest, and undoes.
  const kept = sent[0].answers; await load(); await page.fill("[name=s]", "Crossing the Rubicon");
  const state = await page.evaluate(list => globalThis.sigmundForm.again(list), kept);
  assert.deepEqual(await page.evaluate(() => ["n", "a", "t", "p", "c", "s"].map(name => document.querySelector(`[name=${name}]`).value)), ["Sam Writer", "Eroticon", "", "", "us", "Crossing the Rubicon"], "the member's new title stays");
  assert.deepEqual(state.filled.map(item => item.label), ["Legal name", "Artist name", "Country"]);
  await page.evaluate(() => globalThis.sigmundForm.undo());
  assert.deepEqual(await page.evaluate(() => ["n", "a", "c", "s"].map(name => document.querySelector(`[name=${name}]`).value)), ["", "", "", "Crossing the Rubicon"], "undo takes back only his");
  // Answers that are not a label and a value are left out; nothing runs from them.
  await load(); await page.evaluate(() => globalThis.sigmundForm.again([{ label: "Legal name" }, null, "x", { label: "Artist name", value: 5 }]));
  assert.equal(await page.inputValue("[name=n]"), "");
  await browser.close(); console.log("sigmund same as last time: ok");
})().catch(error => { console.error(error); process.exit(1); });
