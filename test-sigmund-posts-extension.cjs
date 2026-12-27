"use strict";
// The second extension, "Sigmund Posts by DanzStak" (owner 26 Dec 2026; docs/tasks/85-sigmund-posts-extension.md): what it may ask Chrome for, what is in
// its package, that it shares no marker or message with Sigmund, its words in four languages, and that the store listing and the privacy text match the code.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8"), own = name => read(`extensions/sigmund-posts/${name}`);
const { FILES, build } = require("./scripts/build-sigmund-posts-extension.cjs"), { unzipSync } = require("./assets/vendor/fflate-0.8.3.js"), manifest = JSON.parse(own("manifest.json")), SCRIPTS = FILES.filter(name => name.endsWith(".js"));
const bare = text => text.replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");

// Permissions: two, each used, and one DanzStak page.
assert.equal(manifest.manifest_version, 3); assert.deepEqual(manifest.permissions, ["storage", "sidePanel"]); for (const key of ["host_permissions", "optional_host_permissions", "optional_permissions", "externally_connectable", "web_accessible_resources"]) assert.equal(manifest[key], undefined, key);
assert.deepEqual(manifest.content_scripts.map(script => [script.matches, script.js]), [[["https://danzstak.com/sigmund-posts.html*"], ["agreed.js", "bridge.js"]]]); assert.ok(manifest.description.length <= 132); assert.ok(manifest.name.length <= 75);
assert.equal(manifest.content_security_policy.extension_pages, "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:");
const all = SCRIPTS.map(name => bare(own(name))).join("\n"), apis = [...new Set([...all.matchAll(/\bchrome\.(\w+)/g)].map(hit => hit[1]))].sort(); assert.deepEqual(apis, ["runtime", "sidePanel", "storage", "tabs"], "tabs needs no permission to open, find and close its own tab");
assert.doesNotMatch(all, /chrome\.tabs\.query|\.title\b.*tab\b|captureVisibleTab|chrome\.scripting/);

// No remote code, no network of its own, no secrets, nothing kept but the yes.
for (const name of SCRIPTS) assert.doesNotMatch(own(name), /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|innerHTML|eval\(|new Function|import\(|importScripts|storage\.(sync|session)|localStorage|cookies|console\.|\.click\(|\.submit\(/, name);
for (const name of FILES.filter(file => file.endsWith(".html"))) assert.doesNotMatch(own(name), /(src|href)="(https?:)?\/\//, name);
assert.doesNotMatch(SCRIPTS.map(own).join(""), /AKIA|sk-|secret_|client_secret|access_token|Bearer/); assert.deepEqual([...all.matchAll(/storage\.local\.(\w+)\(([^)]*)\)/g)].map(hit => hit[0]), ['storage.local.get("agreed")', "storage.local.set({ agreed: VERSION })", "storage.local.clear()"]);

// The zip: every file it names and nothing else; the same files give the same zip; nothing left over from Sigmund.
{
  const zip = unzipSync(new Uint8Array(fs.readFileSync(build().out))), named = new Set(["manifest.json", manifest.background.service_worker, manifest.side_panel.default_path, ...Object.values(manifest.icons), ...manifest.content_scripts[0].js, ...[...own("background.js").matchAll(/getURL\("([^"]+)"/g)].map(hit => hit[1])]);
  for (const page of ["posts.html", "welcome.html"]) for (const [, name] of own(page).matchAll(/(?:src|href)="([^"]+)"/g)) named.add(name);
  assert.deepEqual(Object.keys(zip).sort(), [...named].sort()); assert.deepEqual([...FILES].sort(), [...named].sort()); assert.equal(build().sha256, build().sha256);
  for (const size of [16, 32, 48, 128]) { const png = fs.readFileSync(`${__dirname}/extensions/sigmund-posts/icons/${size}.png`); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size]); assert.notDeepEqual(png, fs.readFileSync(`${__dirname}/extensions/sigmund/icons/${size}.png`), "its own icon"); }
  assert.doesNotMatch(all, /commenters|readpost|sigmundChat|pagebox|works-|royalt|"answer", \{ post|house\b|press\.js|gig\.js/, "no private messages, answers, jobs, forms, press or royalties");
  // Every style is for something on screen.
  const makes = `${all}${own("posts.html")}${own("welcome.html")}`; for (const [, name] of own("style.css").matchAll(/\.([a-z][\w-]*)(?=[\s,.:{[>])/g)) assert.ok(new RegExp(`["\\s]${name}["\\s]`).test(makes), `.${name} is used`);
}

// Two extensions, two sets of names: neither can answer for the other.
{
  const names = text => new Set([...text.matchAll(/danzstak:[\w-]+/g)].map(hit => hit[0])), sigmund = fs.readdirSync(`${__dirname}/extensions/sigmund`).filter(name => name.endsWith(".js")).map(name => read(`extensions/sigmund/${name}`)).join("\n"), mine = names(all), theirs = names(sigmund + read("assets/sigmund-extension.js") + read("assets/sigmund-works.js"));
  assert.deepEqual([...mine].sort(), ["danzstak:sigmund-posts-answer", "danzstak:sigmund-posts-ask", "danzstak:sigmund-posts-ready"]); for (const name of mine) assert.ok(!theirs.has(name), name); assert.deepEqual([...names(read("assets/sigmund-posts.js"))].sort(), [...mine].sort());
  assert.match(all, /dataset\.sigmundPostsExtension = "1"/); assert.doesNotMatch(all, /dataset\.(sigmundExtension|sigmundOpens)\b/); assert.doesNotMatch(sigmund, /sigmund-posts\.html|sigmundPostsExtension/);
  const shapes = [/^danzstak:((gig|page|press|pageask)-(ask|done))$/]; for (const name of mine) for (const shape of shapes) assert.doesNotMatch(name, shape, "Sigmund's handoff.js doesn't take it");
}

// Nothing without a tap: what starts by itself only reads.
{
  const posts = bare(own("posts.js")), sends = [...posts.matchAll(/ask\("(\w+)"/g)].map(hit => hit[1]); assert.deepEqual([...new Set(sends)].sort(), ["apply", "coming", "look", "plan", "schedule", "status", "undo", "voice"]); assert.match(posts, /change\("move"/); assert.match(posts, /if \(!sure\) \{ sure = true;[^}]+return; \} return change\("cancel"/);
  const start = posts.slice(posts.indexOf('tell(t("Opening your DanzStak"))')); assert.deepEqual([...start.matchAll(/ask\("(\w+)"/g)].map(hit => hit[1]), ["status"]);
  for (const [run, name] of [["schedule", "Yes, schedule"], ["apply", "Yes, make"]]) { assert.match(posts, new RegExp(`yes = button\\("go", "", ${run}\\)`)); assert.ok(posts.includes(name)); assert.equal(posts.match(new RegExp(`\\b${run}\\(\\)`, "g")).length, 1, `${run} is only called by its button`); }
}

// Before the yes the bridge passes nothing on; after it, only this extension is heard, and each answer finds its own question.
(async () => {
  const kept = {}, posted = [], sent = [], hear = {}, box = vm.createContext({ crypto: { randomUUID: () => `id${posted.length}` }, location: { origin: "https://danzstak.com" }, document: { documentElement: { dataset: {} } }, Map, Number, chrome: { storage: { local: { get: async () => ({ ...kept }), set: async value => { Object.assign(kept, value); }, clear: async () => { for (const key of Object.keys(kept)) delete kept[key]; } } }, runtime: { id: "me", sendMessage: async message => { sent.push(message); }, onMessage: { addListener: run => { hear.ask = run; } } } } });
  box.self = box.window = box; box.addEventListener = (_, run) => { hear.page = run; }; box.postMessage = message => posted.push({ ...message }); vm.runInContext(own("agreed.js"), box); vm.runInContext(own("bridge.js"), box); const me = vm.runInContext("window", box), tick = () => new Promise(done => setTimeout(done, 5));
  assert.equal(box.document.documentElement.dataset.sigmundPostsExtension, "1"); let said = null; const answer = value => { said = value; };
  assert.equal(hear.ask({ type: "posts-ask", ask: { action: "status" } }, { id: "other" }, answer), false); assert.equal(hear.ask({ type: "works-ask" }, { id: "me" }, answer), false); assert.equal(hear.ask({ type: "posts-ask", ask: { action: "status" } }, { id: "me" }, answer), true); await tick(); assert.deepEqual([posted.length, said.status], [0, 0], "no yes, no question");
  await box.postsAgreed.yes(); assert.equal(await box.postsAgreed.has(), true); said = null; hear.ask({ type: "posts-ask", ask: { action: "status" }, language: "en" }, { id: "me" }, answer); await tick(); assert.equal(posted[0].type, "danzstak:sigmund-posts-ask");
  const from = data => hear.page({ source: me, origin: "https://danzstak.com", data }); from({ type: "danzstak:works-answer", id: "id0", status: 200 }); from({ type: "danzstak:sigmund-posts-answer", id: "nope", status: 200 }); hear.page({ source: {}, origin: "https://danzstak.com", data: { type: "danzstak:sigmund-posts-answer", id: "id0", status: 200 } }); assert.equal(said, null); from({ type: "danzstak:sigmund-posts-answer", id: "id0", status: 200, data: { a: 1 } }); assert.deepEqual([said.status, said.data.a], [200, 1]);
  from({ type: "danzstak:sigmund-posts-ready" }); assert.equal(sent.length, 1); await box.postsAgreed.no(); assert.deepEqual(kept, {});
})().catch(error => { console.error(error); process.exitCode = 1; });

// Every line in Italian, French and Spanish, and where Sigmund says the same thing, the same words.
{
  const words = JSON.parse(own("words.js").match(/const WORDS = (\{[\s\S]*?\n  \});/)[1]), code = ["posts.js", "consent.js", "welcome.js"].map(name => bare(own(name))).join("\n"), said = [...code.matchAll(/"([A-Z(][^"\n]{2,}|\{n\} of [^"\n]+)"/g)].map(hit => hit[1]).filter(line => !/^(Instagram|DanzStak)$/.test(line)), sigmund = JSON.parse(read("extensions/sigmund/posts.js").match(/WORDS = (\{.*\});/)[1]);
  assert.ok(new Set(said).size > 90); for (const lang of ["it", "fr", "es"]) { for (const line of said) assert.ok(words[lang][line], `${lang}: ${line}`); for (const [line, value] of Object.entries(words[lang])) { assert.deepEqual((value.match(/\{\w+\}/g) || []).sort(), (line.match(/\{\w+\}/g) || []).sort(), line); if (sigmund[lang][line]) assert.equal(value, sigmund[lang][line], line); } }
  const page = read("assets/sigmund-posts.js"); for (const lang of ["it", "fr", "es"]) for (const [, line] of page.matchAll(/(?:\bt|show|link)\("([^"]+)"/g)) assert.ok(page.split(`\n    ${lang}: `)[1].split("\n")[0].includes(`"${line}":`), `page ${lang}: ${line}`);
}

// The page behind it: signed in, no tracker, only the actions this extension has, in the offline list and the hosting rules.
{
  const page = read("assets/sigmund-posts.js"), html = read("sigmund-posts.html"); assert.match(page, /ACTIONS = \["status", "plan", "schedule", "coming", "move", "cancel", "voice", "look", "apply", "undo"\]/); assert.doesNotMatch(html, /rampify|https:\/\/(?!danzstak\.com|api\.danzstak\.com|danzstak-call-signaling)/); assert.match(html, /noindex,nofollow/); assert.match(html, /frame-ancestors 'none'/);
  for (const file of ["/sigmund-posts.html", "/assets/sigmund-posts.js"]) assert.ok(read("service-worker.js").includes(`"${file}"`), file); assert.match(read("infrastructure/auth-api/index.mjs"), /path === "\/facebook-page\.html"/, "the sign-in may come back there");
}

// Privacy: its own section, Sigmund's still there, and both say what the agreement says.
{
  const policy = read("privacy.html"), at = policy.indexOf('<h3 id="sigmund-posts-extension">'), part = policy.slice(at, policy.indexOf("<h2>2. How We Use")); assert.ok(policy.indexOf('<h3 id="sigmund-extension">') > 0 && policy.indexOf('<h3 id="sigmund-extension">') < at);
  for (const words of ["Until you agree, it asks DanzStak for nothing and sends nothing", "Anthropic", "Facebook and Instagram (Meta)", "Amazon Web Services", "Take back my yes", "What Sigmund Posts handles", "Forget my chats and notes", "Disconnect on Your Facebook Page", "without your booking name, email, and phone", "including the Limited Use requirements", "danzstak.com/sigmund-posts.html"]) assert.ok(part.includes(words), words);
  assert.ok(own("consent.js").includes("https://danzstak.com/privacy.html#sigmund-posts-extension")); assert.ok(read("assets/sigmund.js").includes('forgetAll: "Forget my chats and notes"'), "the button named in the text exists"); assert.match(read("assets/facebook-page.js"), /t\("Disconnect"\)/); assert.match(read("infrastructure/auth-api/epk-words.mjs"), /Booking contact shown: \$\{\[kit\.bookingName && "a name"/, "the EPK goes to the AI without the contact itself");
}

// The listing: this version, every permission, the limits said plainly, and the words to paste are the same words.
{
  const store = "extensions/sigmund-posts/store", listing = read(`${store}/LISTING.md`), paste = read(`${store}/words-to-paste.html`), clean = text => text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  assert.ok(listing.includes(`version **${manifest.version}**`)); assert.ok(listing.includes(manifest.description)); assert.ok(listing.includes(`sigmund-posts-${manifest.version}.zip`));
  const blocks = [...paste.matchAll(/<pre id="([\w-]+)">([\s\S]*?)<\/pre>/g)].map(([, id, text]) => [id, clean(text)]), flat = text => text.replace(/^> ?/gm, "").replace(/\s+/g, " ").trim(); assert.ok(blocks.length >= 8); for (const [id, text] of blocks) { assert.ok(flat(listing).includes(flat(text)), `${id} is the listing's`); assert.ok(paste.includes(`data-copy="${id}"`), `${id} has a Copy button`); }
  const text = Object.fromEntries(blocks); for (const name of [...manifest.permissions, "host"]) assert.ok(text[`why-${name}`], name); assert.ok(text.purpose.includes("own connected Facebook Page and linked Instagram"));
  const about = text.description; for (const words of ["You need", "connected", "30", "pictures", "Meta", "isn't affiliated"]) assert.ok(about.includes(words), words); assert.doesNotMatch(about, /EPK forms|royalt|private message to|best|#1|number one/i); for (const brand of ["Facebook", "Instagram", "DanzStak"]) assert.ok(about.split(brand).length - 1 <= (brand === "DanzStak" ? 9 : 5), `${brand}: not stuffed`);
  assert.doesNotMatch(paste, /(src|href)="https?:|fetch\(/);
  for (const [name, size] of [["1-write.png", [1280, 800]], ["2-review.png", [1280, 800]], ["3-coming-up.png", [1280, 800]], ["4-asks-first.png", [1280, 800]], ["small-tile.png", [440, 280]]]) { const png = fs.readFileSync(`${__dirname}/${store}/${name}`); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], size, name); assert.ok(listing.includes(name), name); }
}
console.log("PASS Sigmund Posts extension: two permissions, one page, its own names, nothing without a tap, four languages, listing and privacy match the code");
