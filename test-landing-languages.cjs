// The landing page reads in the visitor's language, and Sign Up answers a tap before the box is ticked.
const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict");
const html = fs.readFileSync("index.html", "utf8");
const body = html.slice(html.indexOf("<body")).replace(/<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>|<!--[\s\S]*?-->/g, "");
const window = {}; window.window = window;
const context = vm.createContext({ window });
for (const [, file] of html.matchAll(/<script src="\/?(assets\/[\w-]+\.js)\?v=\d+" defer/g)) {
  if (!/i18n-home|languages|brand-language/.test(file)) continue;
  try { vm.runInContext(fs.readFileSync(file, "utf8"), context); } catch { /* needs a page; not a dictionary */ }
}
const i18n = fs.readFileSync("assets/i18n.js", "utf8");
const lines = new Set([...body.matchAll(/>([^<]+)</g)].map(m => m[1].replace(/&amp;/g, "&").replace(/&copy;/g, "©").replace(/&nbsp;/g, " ").trim()).filter(t => /[A-Za-z]{2}/.test(t)));
const same = new Set(["DanzStak", "Android", "Apple", "Bazaar", "The Signal"]);
for (const lang of ["it", "fr", "es"]) {
  const words = window.danzstakTranslations?.[lang] || {};
  for (const line of lines) assert.ok(same.has(line) || words[line] || i18n.includes(JSON.stringify(line)) || i18n.includes("'" + line.replace(/'/g, "\\'") + "'") || i18n.includes(line + '"') || i18n.includes(line + "'"), `${lang}: "${line.slice(0, 60)}" has no translation`);
  for (const line of ["Sign Up", "Forgot password?", "Get booked and find your scene.", "Tick this box first, then tap Sign Up."]) assert.ok(words[line] && words[line] !== line, `${lang}: ${line}`);
}
const button = html.match(/<button[^>]*id="signupBtn"[^>]*>/)[0];
assert.ok(!/\sdisabled/.test(button), "Sign Up is never grey without a reason");
assert.match(fs.readFileSync("assets/home.js", "utf8"), /askForTick\(true\)/);
assert.ok(fs.readFileSync("service-worker.js", "utf8").includes('"/assets/i18n-home.js"'));
console.log("Landing page checks passed: Italian, French and Spanish words, and Sign Up says what to do.");
