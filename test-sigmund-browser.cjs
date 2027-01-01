"use strict";
// Owner 24 Dec 2026: "Gonna need Sigmund the browser ext to fill out forms", "And pr sites as well", "Yes a around browser
// control" (docs/tasks/67-sigmund-browser.md, step 1). What the extension may ask for, may fill, and never does.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8");
const facts = require("./extensions/sigmund/facts.js"), sites = require("./extensions/sigmund/sites.js"), match = require("./extensions/sigmund/match.js");
const kit = { artistName: "Night Shift", hometown: "Seattle, WA", genres: ["House", "Techno"], shortPitch: "Late-night house from Seattle.", shortBio: "Night Shift play house.", bio: "Night Shift are two DJs from Seattle. ".repeat(20).trim(), lineup: ["Ana, decks", "Bo, keys"], musicLinks: [{ label: "Spotify", url: "https://open.spotify.com/artist/1" }], socialLinks: [{ label: "Instagram", url: "https://www.instagram.com/nightshift" }, { label: "bad", url: "javascript:alert(1)" }], videoLinks: [], bookingName: "Ana Diaz", bookingEmail: "book@nightshift.example", bookingPhone: "+1 555 0100", website: "https://nightshift.example/" };
const act = facts.act(kit, "https://danzstak.com/e/night-shift"), story = { headline: "Night Shift announce tour", body: "First paragraph.\n\nSecond paragraph.", deck: "Six dates in March.", act: "Night Shift", city: "Seattle", genres: ["House"], url: "https://danzstak.com/signal/1", ownerId: "x" }, release = facts.release(story);
const fact = (label, type = "text", mode = "act") => match.answer(label, type, act, release, mode).fact;

// Only known fields, only https, and nothing cut short.
assert.equal(facts.act({}, ""), null); assert.equal(facts.release({ headline: "x" }), null); assert.equal(act.socialLinks.length, 1); assert.equal(release.ownerId, undefined);
assert.equal(facts.release({ ...story, deck: "Half a sentence…" }).summary, ""); assert.equal(facts.act({ ...kit, bookingName: "n".repeat(121) }).bookingName, "", "too long is left out, never cut"); assert.equal(release.body, story.body);

// Labels he knows, in four languages.
for (const [label, want] of Object.entries({ "Band name *": "artistName", "Artist / Band Name": "artistName", "Name of band": "artistName", "Nome della band": "artistName", "Nom du groupe": "artistName", "Nombre del grupo": "artistName", "Your name": "bookingName", "Contact name (required)": "bookingName", "E-mail": "bookingEmail", "Confirm email": "bookingEmail", "Phone number": "bookingPhone", "Phone Number (ex. 716-555-5555) *": "bookingPhone", "Hometown": "hometown", "Where are you based?": "hometown", "Città": "hometown", "Genre(s)": "genres", "What genre is your music?": "genres", "Short bio (max 50 words)": "shortBio", "Artist biography": "bio", "Tell us about your band": "bio", "EPK link": "epkUrl", "Website": "website", "Instagram": "instagram", "Spotify link": "spotify", "Links to your music": "musicLinks", "Band members": "lineup", "Full name (first and last name)": "bookingName", "Name of your Band or Show *": "artistName", "Performer/Group Name* as it should appear on the schedule": "artistName", "Contact Person* This person answers us": "bookingName", "Message": "shortPitch" })) assert.equal(fact(label, /bio|about|Message/i.test(label) ? "textarea" : "text"), want, label);
// Labels that are the member's: secrets, money, law, other people, counts, this one show.
for (const label of ["Password", "Your PIN", "Verification code", "I'm not a robot", "Card number", "IBAN", "Performance fee", "Signature", "Type your full name as signature", "I agree to the terms", "Social Security Number", "Tax ID", "VAT number", "Passport number", "Date of birth", "Driver's license", "Phone Number (alternate) Area Code", "Phone Number (primary)* Area Code", "First name", "Contact Name * First Name", "Last name", "LINEUP", "Alternate phone", "Street address", "Emergency contact name", "Agent email", "Venue name", "Event date", "Company name", "Record label", "Instagram followers", "How many members?", "Spotify monthly listeners", "Instagram handle", "How did you hear about us?", "Tell us about your show and audience", "What video equipment do you need?", "Do you have a drummer", "Upcoming releases this year", "Bio photo link", ""]) assert.equal(fact(label), "", label);
for (const label of ["Password", "Tax ID", "Signature", "cardNumber", "date_of_birth"]) assert.equal(match.yours(label), true, label);
// A release answers a press site's boxes; the act's own message or title never slips in.
for (const [label, want] of Object.entries({ "Headline": "headline", "Title": "headline", "Press release title": "headline", "Summary": "summary", "Sub-headline": "summary", "Press release body": "body", "Full text": "body", "City": "city", "Keywords": "genres", "Contact name": "bookingName", "Job title": "", "Message": "" })) assert.equal(fact(label, "textarea", "release"), want, label);
assert.equal(fact("Title"), "", "without a release a title is unknown");

// Choices: only one that says what the EPK says.
const pick = (label, options, many = false, who = act) => match.choose(label, options, who, many).picks;
assert.deepEqual(pick("Genre *", ["Rock", "House", "Techno"]), [1]); assert.deepEqual(pick("Genres (choose up to 1)", ["Techno", "House"], true), [1]); assert.deepEqual(pick("Genres", ["Techno / Trance", "Rock", "House"], true), [2, 0]);
for (const [label, options] of [["Genre", ["Tech House", "Warehouse", "Rock"]], ["Genre", ["House / Disco", "House / Garage"]], ["Do you have a drummer?", ["Yes", "No"]], ["I agree to the terms", ["House"]], ["Genre of your event", ["House"]], ["Favourite", ["House"]], ["Country", ["Italy", "United States"]], ["Age", ["House"]]]) assert.deepEqual(pick(label, options), [], label);
const from = (over) => facts.act({ ...kit, ...over }, "");
// A festival's own question (Kosmos Festival, 26 Dec 2026): DJ, Live act or Other. The owner plays both ways: "i am what they call a hybrid act".
const PLAYS = ["DJ", "Live act", "Other:"], plays = (actType, many = false, options = PLAYS, more = {}) => pick("Type of performance", options, many, from({ actType, ...more }));
assert.deepEqual([plays("dj"), plays("electronic"), plays("band"), plays("solo"), plays("band", false, PLAYS, { lineup: [] })], [[0], [1], [1], [1], []]); assert.deepEqual([plays("hybrid"), plays("hybrid", true), plays("hybrid", false, ["DJ", "Live", "Hybrid"]), plays("hybrid", true, ["DJ", "Band"])], [[1], [0, 1], [2], []], "live is the main answer");
// The owner on Kosmos's form, 27 Dec 2026: "i put other and live as the main and hybrid in other"; an act that is more DJ says DJ in its EPK.
const wrote = (actType, many) => { const { picks, write = "" } = match.choose("Type of performance", PLAYS, from({ actType }), many, true); return [picks, write]; };
assert.deepEqual([wrote("hybrid", false), wrote("hybrid", true), wrote("dj", false)], [[[2], "Live (hybrid: live and DJ)"], [[1, 2], "Hybrid: live and DJ"], [[0], ""]]);
assert.equal(facts.act({ ...kit, actType: "hybrid" }, "").actType, "hybrid");
assert.deepEqual(pick("Country", ["Italy", "United Kingdom"], false, from({ hometown: "Leeds, UK" })), [1]); assert.deepEqual(pick("Type of act", ["Band", "DJ"], false, from({ actType: "dj" })), [1]); assert.deepEqual(pick("Type of act", ["Band", "DJ"], false, from({ actType: "band", lineup: [] })), [], "band is what an empty EPK says");
for (const [label, want] of Object.entries({ "Press photo (JPG)": true, "Band picture": true, "Logo": true, "Photo ID": false, "Passport photo": false, "Signed contract image": false, "Tech rider": false })) assert.equal(match.photo(label), want, label);
// Photos: JPEG or PNG only, by their first bytes too, three at most, and a safe file name.
const jpeg = { name: "../Live <b>.jpg", type: "image/jpeg", data: "/9j/AAAA" };
assert.deepEqual(facts.photos([jpeg]).map(photo => photo.name), ["Live b.jpg"]); assert.equal(facts.photos([jpeg, jpeg, jpeg, jpeg]).length, 3); assert.deepEqual(facts.photos([{ ...jpeg, type: "image/svg+xml" }, { ...jpeg, data: "PHN2Zz4=" }, { ...jpeg, data: "/9j/<" }, { ...jpeg, data: `/9j/${"A".repeat(3000000)}` }, null]), []); assert.deepEqual(facts.photos(undefined), []);

// Limits: the longest whole text that fits, else nothing.
const most = match.limit("Bio (max 50 words)", -1), bio = match.answer("Bio", "textarea", act, null, "act").values;
assert.equal(most.words, 50); assert.equal(match.fits(bio[0], most), false); assert.equal(bio.find(value => match.fits(value, most)), act.shortBio);
assert.equal(match.limit("At least 50 words", -1).words, Infinity); assert.equal(match.limit("minimum 50, maximum 200 words", -1).words, 200); assert.equal(match.limit("Up to 300 characters", 200).characters, 200); assert.equal(bio.find(value => match.fits(value, { words: 1, characters: 5 })), undefined);

// Sites: off where the terms say no or weren't read, only https, subdomains too, no look-alikes.
for (const [url, want] of Object.entries({ "https://www.einpresswire.com/submit": "terms", "https://admin.pr.com/x": "terms", "https://www.bmi.com/": "terms", "https://m.facebook.com/x": "unread", "https://mail.google.com/": "unread", "https://danzstak.com/epk.html": "home", "http://club.example/": "page", "chrome://extensions": "page", "": "page", "https://www.prlog.org/submit": "", "https://www.openpr.com/": "", "https://club.example/book": "", "https://docs.google.com/forms/d/x": "", "https://form.jotform.com/1": "terms", "https://notjotform.com/": "", "https://nightshift.typeform.com/to/x": "unread", "https://distrokid.com/bank": "terms", "https://artists.spotify.com/c/artist/x": "terms", "https://members.cdbaby.com/": "terms", "https://notpr.com/": "" })) assert.equal(sites.reason(url), want, url);
for (const site of sites.read) { assert.match(site.readOn, /^\d{4}-\d{2}-\d{2}$/); assert.equal(sites.reason(`https://www.${site.host}/`), ""); }
for (const site of sites.off) { assert.ok(["terms", "unread", "home"].includes(site.why)); if (site.why === "terms") assert.match(site.readOn, /^\d{4}-\d{2}-\d{2}$/); }

// What it asks Chrome for, and what its code can't do.
const manifest = JSON.parse(read("extensions/sigmund/manifest.json")), code = name => read(`extensions/sigmund/${name}.js`);
assert.deepEqual(manifest.permissions, ["storage", "activeTab", "scripting", "sidePanel", "debugger"]); assert.equal(manifest.host_permissions, undefined); assert.deepEqual(manifest.optional_host_permissions, ["https://*/*"], "a site only when the member allows it for a job"); assert.equal(manifest.externally_connectable, undefined); assert.ok(manifest.description.length <= 132);
assert.deepEqual([manifest.content_scripts[0].matches, manifest.content_scripts[0].js], [["https://danzstak.com/*"], ["opener.js"]], "all of DanzStak only for the one that opens the panel, which reads nothing");
// The Page tool gets a new address (PR 1562): the extension knows both before the site moves, and links to the old one, which stays as a forwarder.
{ const F = name => fs.readFileSync(`extensions/sigmund/${name}`, "utf8"); for (const address of ["facebook-page", "social-pages"]) assert.ok(manifest.content_scripts[1].matches.includes(`https://danzstak.com/${address}.html*`), address); assert.equal(F("background.js").split("(?:facebook-page|social-pages)").length, 3); assert.match(F("popup-pagebox.js"), /\(\?:facebook-page\|social-pages\)/); assert.doesNotMatch(F("popup-pagebox.js") + F("posts.js"), /href = "https:\/\/danzstak\.com\/social-pages/); }
for (const at of manifest.content_scripts.slice(1).flatMap(script => script.matches)) assert.match(at, /^https:\/\/danzstak\.com\/(setlists|epk|booking|royalties|social|social-pages|facebook-page|sigmund-works|signal)/);
// One click in the whole extension, inside press(): a choice, or the Next button nextButton() found.
assert.equal(code("form").match(/\.click\(/g).length, 1); assert.match(code("form"), /function press\(node, what\) \{ if \(what === "choice" \? isChoice\(node\) : what === "next" \? node === nextButton\(\) : what === "start" && node === steps\(\)\?\.node\) node\.click\(\); \}/);
assert.equal(code("form").match(/\.files\s*=/g).length, 1, "a file only from attach()");
assert.doesNotMatch(code("form") + code("match"), /\.submit\(|requestSubmit|dispatchEvent\(new (Mouse|Pointer|Keyboard)|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|innerHTML|eval\(|new Function|location\s*=|chrome\./);
const SHIPPED = ["agreed", "consent", "form", "keep", "match", "facts", "sites", "gig", "mypage", "press", "popup-gig", "popup-page", "popup-press", "popup-message", "chat", "popup-pagebox", "pagebox", "popup-form", "popup", "talk", "update", "works", "hands", "desk", "panel", "drive", "posts", "background", "handoff", "opener", "list", "adapters"];
for (const name of SHIPPED) { assert.doesNotMatch(code(name), /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|innerHTML|eval\(|new Function|import\(|storage\.sync|chrome\.cookies|\.cookie\b|console\./, name); if (name !== "agreed") assert.doesNotMatch(code(name), /storage\.local/, `${name}: only the yes is kept past the browser's close`); }
assert.deepEqual([...new Set(SHIPPED.flatMap(name => [...code(name).matchAll(/\bchrome\.(\w+)/g)].map(hit => hit[1])))].sort(), ["action", "debugger", "management", "permissions", "runtime", "scripting", "sidePanel", "storage", "tabs", "windows"], "every Chrome API it touches; tabs and windows need no permission for the open tab, a new one or a small window; nor does management.getSelf");
// Where a job may go on DanzStak: its tools. Never private messages, other people's posts, orders, sign-in or Admin.
for (const page of ["epk", "booking", "shows", "post-gig", "flyer", "store"]) { assert.equal(sites.barred(`https://danzstak.com/${page}.html?x=1`), "", page); assert.equal(sites.barred(`https://danzstak.com/${page}`), "", page); } for (const at of ["https://danzstak.com/messages.html", "https://danzstak.com/feed.html", "https://danzstak.com/orders.html", "https://danzstak.com/ops.html", "https://danzstak.com/", "https://www.facebook.com/x", "https://form.jotform.com/1", "http://club.example/"]) assert.ok(sites.barred(at), at);
for (const to of sites.HOME) assert.ok(fs.existsSync(`${__dirname}${new URL(to.href).pathname}`), to.href);
for (const [at, want] of Object.entries({ "https://www.facebook.com/groups/x": true, "https://m.facebook.com/x/posts/1": true, "https://www.instagram.com/club/": true, "https://www.facebook.com/messages/t/1": false, "https://www.instagram.com/direct/inbox/": false, "https://www.tiktok.com/messages": false, "https://mail.google.com/": false, "https://notfacebook.com/": false, "http://facebook.com/x": false })) assert.equal(sites.social(at), want, at);
// Real mouse and keys only in hands.js: no Enter, nothing pressed before the page itself says the mouse is over the right thing.
{ const hands = code("hands"); for (const name of SHIPPED) if (name !== "hands") assert.doesNotMatch(code(name), /chrome\.debugger/, name); assert.match(hands, /KEYS = Object\.freeze\(\{ Escape: 27 \}\)/); assert.doesNotMatch(hands, /Enter"|Runtime\.|Network\.|Page\.|Fetch\./); assert.ok(hands.indexOf("if (!await ready()") < hands.indexOf('"mousePressed"')); }
// Ask Sigmund (owner 26 Dec 2026: "it should open the chatbot as well so the user could ask questions"): the chat's own page and nothing from the form; the site opens the chat on that address.
assert.match(code("ask"), /CHAT = "https:\/\/danzstak\.com\/support\.html#ask-sigmund"/); assert.doesNotMatch(code("ask"), /fetch|executeScript|tabs\.query/); assert.match(fs.readFileSync(`${__dirname}/assets/sigmund.js`, "utf8"), /#ask-sigmund\(\?:=/); for (const page of ["popup.html", "panel.html"]) assert.ok(read(`extensions/sigmund/${page}`).includes('<script src="ask.js" defer>'), page);
assert.match(manifest.content_security_policy.extension_pages, /^default-src 'none'; script-src 'self';/); assert.equal(manifest.manifest_version, 3);

// Nothing is taken before the member's yes (Chrome Web Store User Data Policy), and taking it back forgets everything.
(async () => {
  const local = {}, session = {}, opened = [], hear = {}, area = kept => ({ get: async key => key in kept ? { [key]: kept[key] } : {}, set: async values => { Object.assign(kept, values); }, remove: async key => { for (const one of [].concat(key)) delete kept[one]; }, clear: async () => { for (const key of Object.keys(kept)) delete kept[key]; } });
  const box = vm.createContext({ URL, chrome: { windows: { onRemoved: { addListener() {} } }, runtime: { id: "x", getURL: file => `chrome-extension://x/${file}`, getManifest: () => manifest, onUpdateAvailable: { addListener() {} }, onInstalled: { addListener: run => { hear.installed = run; } }, onMessage: { addListener: run => { hear.message = run; } } }, storage: { local: area(local), session: area(session) }, tabs: { create: async ({ url }) => { opened.push(url); } } } });
  box.self = box; box.importScripts = (...files) => files.forEach(file => vm.runInContext(read(`extensions/sigmund/${file}`), box)); vm.runInContext(code("background"), box);
  const say = (message, url, id = "x") => new Promise(done => { if (hear.message(message, { id, url }, value => done({ ...value })) === false) done("ignored"); });
  const EPK = "https://danzstak.com/epk.html", sent = { type: "act", kit, epkUrl: "" };
  hear.installed({ reason: "update" }); assert.equal(opened.length, 0); hear.installed({ reason: "install" }); assert.deepEqual(opened, ["chrome-extension://x/welcome.html"]);
  assert.deepEqual(await say(sent, EPK), { ok: false, reason: "consent" }); assert.deepEqual(session, {}, "nothing kept before the yes"); assert.equal(opened.length, 2, "the question is shown instead");
  await box.sigmundAgreed.yes(); assert.deepEqual(local, { agreed: 22 }, "only the yes itself outlives the browser (and, once a form is sent, its answers for Same as last time)");
  assert.deepEqual(await say(sent, EPK), { ok: true, reason: "" }); assert.equal(session.act.artistName, "Night Shift");
  const photo = { name: "Live", type: "image/jpeg", data: "/9j/AAAA" }; await say({ ...sent, photos: [photo, { ...photo, type: "text/html" }] }, EPK); assert.deepEqual(session.photos.map(item => item.name), ["Live.jpg"]); await say(sent, EPK); assert.equal(session.photos.length, 1, "the same act keeps its photos"); await say({ ...sent, kit: { ...kit, artistName: "Other" } }, EPK); assert.equal(session.photos.length, 0, "another act's photos never stay behind"); assert.deepEqual(await say(sent, "https://danzstak.com/booking.html?tab=calls"), { ok: true, reason: "" });
  for (const [message, url] of [[sent, "https://danzstak.com/shows.html"], [sent, "https://danzstak.com/setlists.html"], [sent, "https://evil.example/epk.html"], [{ type: "act", kit: {} }, EPK], [{ type: "constructor" }, EPK], [null, EPK]]) assert.deepEqual(await say(message, url), { ok: false, reason: "nothing" });
  assert.equal(await say(sent, EPK, "another-extension"), "ignored");
  local.last = { "example.org": { at: 1, answers: [{ label: "Legal name", value: "Sam" }] } }; await box.sigmundAgreed.no(); assert.deepEqual([local, session], [{}, {}], "taking back the yes forgets last time too"); assert.equal(await box.sigmundAgreed.has(), false);
  local.agreed = 4; assert.equal(await box.sigmundAgreed.has(), false, "a changed text is asked again");

  // The page's side: before the yes, not even the details leave the page.
  const passed = [], answers = [], page = vm.createContext({ location: { origin: "https://danzstak.com" }, CustomEvent: class {}, document: { documentElement: { dataset: {} }, dispatchEvent() {} }, sigmundAgreed: { has: async () => page.yes }, chrome: { runtime: { onMessage: { addListener() {} }, sendMessage: async message => { passed.push(message); if (page.gone) throw new Error("Extension context invalidated."); return { ok: page.yes, reason: page.yes ? "" : "consent" }; } } } });
  page.window = page; page.addEventListener = (_, run) => { page.hear = run; }; page.postMessage = message => answers.push({ ...message }); page.yes = false; vm.runInContext(code("handoff"), page);
  const tap = data => page.hear({ source: vm.runInContext("window", page), origin: "https://danzstak.com", data });
  await tap({ type: "danzstak:act", kit, epkUrl: "" }); assert.equal(JSON.stringify(passed), '[{"type":"ask"}]'); assert.deepEqual(answers.pop(), { type: "danzstak:sigmund-answer", ok: false, reason: "consent" });
  page.yes = true; await tap({ type: "danzstak:act", kit, epkUrl: "", photos: [1] }); assert.deepEqual(passed[passed.length - 1].photos, [1]); assert.equal(passed.pop().kit.artistName, "Night Shift"); assert.equal(answers.pop().ok, true);
  page.gone = true; await tap({ type: "danzstak:act", kit, epkUrl: "" }); assert.equal(answers.pop().reason, "failed"); const before = passed.length; await tap({ type: "danzstak:sigmund-answer" }); await page.hear({ source: {}, origin: "https://danzstak.com", data: sent }); assert.equal(passed.length, before);
})().catch(error => { console.error(error); process.exitCode = 1; });

// The Privacy Policy's section, as the code keeps it, beside the one for other AI apps.
{
  const policy = read("privacy.html"), part = policy.slice(policy.indexOf('<h3 id="sigmund-extension">'), policy.indexOf("<h2>2. How We Use")); assert.ok(policy.indexOf('<h3 id="sigmund-connector">') < policy.indexOf('<h3 id="sigmund-extension">'));
  for (const words of ["Until you agree, it takes nothing", "sends nothing to AI or search providers, unless you give Sigmund a job", "even before you press Submit", "until you close the browser, tap Forget, or take back your agreement", "Chrome Web Store User Data Policy</a>, including the Limited Use requirements"]) assert.ok(part.includes(words), words);
  assert.match(policy, /Sigmund browser extension added December \d+, 2026/); assert.ok(code("consent").includes("https://danzstak.com/privacy.html#sigmund-extension")); for (const label of ["What Sigmund handles", "Take back my yes and forget everything"]) { assert.ok(part.includes(label), label); assert.ok(code("consent").includes(`"${label}"`)); }
}
// The store zip: only what runs, every file the extension names, the 128px icon the store asks for.
{
  const { FILES } = require("./scripts/build-sigmund-extension.cjs"), named = [manifest.background.service_worker, manifest.action.default_popup, ...Object.values(manifest.icons), ...manifest.content_scripts.flatMap(script => script.js), ...["popup.html", "welcome.html"].flatMap(page => [...read(`extensions/sigmund/${page}`).matchAll(/(?:src|href)="([^"]+)"/g)].map(hit => hit[1])), ...[...code("background").matchAll(/"([\w-]+\.(?:js|html))"/g)].map(hit => hit[1]), "match.js", "form.js", "sheet-form.js", "keep.js", "works.js", "hands.js", "desk.js", "panel.html", "panel.js", "drive.html", "drive.js", "posts.html", "posts.js", "icons/logo.png", "gig.js", "mypage.js", "press.js", "chat.js", "pagebox.js", "readpost.js", "manifest.json"];
  assert.deepEqual([...FILES].sort(), [...new Set(named)].sort()); for (const file of FILES) assert.ok(fs.existsSync(`${__dirname}/extensions/sigmund/${file}`), file); for (const file of ["README.md", "fill.js"]) assert.ok(!FILES.includes(file), file);
  for (const size of [16, 32, 48, 128]) { const png = fs.readFileSync(`${__dirname}/extensions/sigmund/icons/${size}.png`); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size]); }
}

// The Chrome Web Store's copy: only what a new member can use, no permission for the rest, and its listing for that version.
{
  const { build, STORE_FILES } = require("./scripts/build-sigmund-extension.cjs"), { unzipSync } = require("./assets/vendor/fflate-0.8.3.js"), zip = unzipSync(new Uint8Array(fs.readFileSync(build({ store: true }).out))), text = name => Buffer.from(zip[name]).toString("utf8"), slim = JSON.parse(text("manifest.json"));
  assert.deepEqual(Object.keys(zip).sort(), [...STORE_FILES].sort()); assert.deepEqual([slim.version, slim.permissions, slim.optional_host_permissions, slim.host_permissions, slim.content_scripts.length], [manifest.version, ["storage", "activeTab", "scripting"], undefined, undefined, 1], "one more permission with a warning and Chrome switches every member's Sigmund off until they say yes: tell the owner, and warn members, before that version");
  for (const script of slim.content_scripts) for (const at of script.matches) assert.match(at, /^https:\/\/danzstak\.com\//, "one more site is a new warning too");
  for (const name of [slim.background.service_worker, slim.action.default_popup, ...slim.content_scripts[0].js]) assert.ok(zip[name], name); for (const page of ["popup.html", "welcome.html"]) for (const [, name] of text(page).matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(zip[name], name);
  for (const name of Object.keys(zip).filter(name => /\.js$/.test(name))) for (const [, file] of text(name).matchAll(/files: \["([\w.-]+)"/g)) assert.ok(zip[file], `${name} runs ${file}`);
  assert.notEqual(/VERSION = (\d+)/.exec(text("agreed.js"))[1], /VERSION = (\d+)/.exec(code("agreed"))[1], "asked again when the jobs come to the store");
  // The lines it leaves out are counted by sentence: the same count in every language.
  const words = JSON.parse(code("consent").match(/WORDS = (\{.*\});/)[1]), count = line => line.split(/(?<=\.) /).length; let long = 0; for (const key of Object.keys(words.it)) if (key.length > 150) { long += 1; for (const language of ["it", "fr", "es"]) assert.equal(count(words[language][key]), count(key), key.slice(0, 40)); } assert.equal(long, 6);
  assert.match(text("sites.js"), /unread\("uspto\.gov"\)/, "the trademark office stays copy-only in the store too");
  const listing = read("extensions/sigmund/store/LISTING.md"); assert.ok(listing.includes(`version **${manifest.version}**`)); for (const name of slim.permissions) assert.ok(listing.includes(`| ${name} | `), name); assert.doesNotMatch(listing.slice(listing.indexOf("## Store listing tab"), listing.indexOf("## Images")), /whole job for me|sidePanel|side panel|coming soon/i);
}

// Every word in the popup and on the page, in Italian, French and Spanish.
for (const file of ["extensions/sigmund/popup-form.js", "extensions/sigmund/popup.js", "extensions/sigmund/talk.js", "extensions/sigmund/update.js", "extensions/sigmund/consent.js", "assets/sigmund-extension.js"]) {
  const source = read(file), words = JSON.parse(source.match(/WORDS = (\{.*\});/)[1]), used = new Set([...source.matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)].map(hit => hit[1]));
  for (const block of source.matchAll(/(?:WHY = \{([\s\S]*?)\n  \})/g)) for (const [, text] of block[1].matchAll(/: "([^"]{12,})"/g)) used.add(text);
  for (const [, name] of source.matchAll(/\["([A-Z][^"]+)", (?:act|release)\./g)) used.add(name);
  assert.ok(used.size >= 4); for (const key of used) for (const code of ["it", "fr", "es"]) assert.ok(words[code][key], `${file} ${code}: ${key}`);
  for (const code of ["it", "fr", "es"]) for (const [key, value] of Object.entries(words[code])) assert.deepEqual((value.match(/\{\w+\}/g) || []).sort(), (key.match(/\{\w+\}/g) || []).sort(), `${code}: ${key}`);
}
// Wiring: before the scripts that use it.
for (const [page, script] of [["epk.html", "assets/epk.js?v="], ["signal.html", "/assets/signal.js?v="], ["setlists.html", "assets/set-lists.js?v="]]) { const html = read(page); assert.ok(html.indexOf("assets/sigmund-extension.js?v=") > 0 && html.indexOf("assets/sigmund-extension.js?v=") < html.indexOf(script), page); }
assert.match(read("assets/signal.js"), /danzstakSigmundExtension\?\.release\(story/);
console.log("PASS Sigmund's extension: known labels only, the member's own boxes left alone, sites that say no, permissions, words");
