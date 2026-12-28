"use strict";
// Sigmund says which version he is, looks for a newer one on a tap, and tells the truth about a copy from a folder (owner 28 Dec 2026: "sigmund should
// know how to udate itself"; docs/tasks/87-sigmund-updates-himself.md).
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), read = file => fs.readFileSync(`${__dirname}/extensions/sigmund/${file}`, "utf8").replace(/\r\n/g, "\n");
const make = ({ installType = "normal", check = async () => ({ status: "no_update" }), session = {}, permissions = ["storage"], language = "en" } = {}) => {
  const box = vm.createContext({ navigator: { language }, document: { getElementById: () => null }, chrome: { management: { getSelf: async () => ({ installType }) }, runtime: { getManifest: () => ({ version: "2.8.0", permissions }), requestUpdateCheck: check }, storage: { session: { get: async key => ({ [key]: session[key] }) } } } });
  vm.runInContext(`${read("update.js")}\nthis.out = sigmundUpdate;`, box); return box.out;
};
(async () => {
  assert.equal(await make().said(), "Version 2.8.0. I'm up to date."); assert.match(await make({ language: "fr-FR" }).said(), /à jour/);
  assert.match(await make({ check: async () => ({ status: "update_available" }) }).said(), /new version is ready/); assert.match(await make({ session: { update: "2.9.0" }, check: async () => assert.fail("known already") }).said(), /new version is ready/);
  assert.match(await make({ check: async () => ({ status: "throttled" }) }).said(), /Try again later/); for (const check of [async () => { throw new Error("offline"); }, async () => ({ status: "odd" }), async () => undefined]) assert.match(await make({ check }).said(), /couldn't look/, "never says up to date without knowing");
  // From a folder: Chrome is never asked. DanzStak's own full copy is never told to swap itself for the smaller one.
  const never = async () => assert.fail("a folder copy has no updates"); assert.match(await make({ installType: "development", check: never }).said(), /can't update itself. Get me from the Chrome Web Store/); const full = await make({ installType: "development", check: never, permissions: ["storage", "sidePanel"] }).said(); assert.match(full, /comes as a file/); assert.doesNotMatch(full, /Web Store|remove/);
  // Only a question about him: anything about the artist's own work goes to Sigmund as always.
  const { asked } = make(); for (const text of ["are you up to date?", "Sigmund, are you up to date", "What version are you?", "is there a new version?", "update yourself", "Sei aggiornato?", "Es-tu à jour ?", "¿Estás actualizado?"]) assert.ok(asked(text), text);
  for (const text of ["is my EPK up to date?", "is there a new version of my bio", "update my EPK", "are you up to date on visas for Canada?", "ho aggiornato il mio EPK", "quelle version de la chanson", "", "what version of the contract do i sign"]) assert.ok(!asked(text), text);
  // The worker: an update is remembered for one line, the same version loaded again isn't one, and he never restarts himself.
  const worker = read("background.js"), session = {}, hear = {}, on = name => ({ addListener: run => { hear[name] = run; } }), box = vm.createContext({ importScripts() {}, chrome: { windows: { onRemoved: on("w") }, tabs: { create: async () => {} }, storage: { session: { set: async more => { Object.assign(session, more); } } }, runtime: { getURL: file => file, getManifest: () => ({ version: "2.8.0" }), onInstalled: on("installed"), onUpdateAvailable: on("update"), onMessage: on("m") } } });
  vm.runInContext(worker, box); for (const event of [{ reason: "install" }, { reason: "chrome_update" }, { reason: "update", previousVersion: "2.8.0" }]) { hear.installed(event); assert.equal(session.updated, undefined); } hear.installed({ reason: "update", previousVersion: "2.7.0" }); assert.equal(session.updated, true); hear.update({ version: "2.9.0" }); assert.equal(session.update, "2.9.0"); assert.doesNotMatch(worker, /runtime\.reload/);
  const popup = read("popup.html"); assert.ok(popup.indexOf("update.js") < popup.indexOf("talk.js")); assert.match(read("talk.js"), /sigmundUpdate\.asked\(text\)/); assert.ok(require("./scripts/build-sigmund-extension.cjs").STORE_FILES.includes("update.js"));
  // Every line of it in Italian, French and Spanish, the version's own news too.
  const source = read("update.js"), words = JSON.parse(source.match(/WORDS = (\{.*\});/)[1]), news = source.match(/const NEW = "([^"]+)"/)[1]; for (const code of ["it", "fr", "es"]) { assert.deepEqual(Object.keys(words[code]), Object.keys(words.it)); assert.ok(words[code][news], code); } for (const line of Object.keys(words.it)) assert.ok(source.split(JSON.stringify(line)).length > 4, line);
  console.log("PASS Sigmund updates himself: his version, a look on a tap, one line after an update, a folder copy told the truth");
})().catch(error => { console.error(error); process.exitCode = 1; });
