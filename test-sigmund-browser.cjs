"use strict";
// Owner 24 Dec 2026: "Gonna need Sigmund the browser ext to fill out forms", "And pr sites as well", "Yes a around browser
// control" (docs/tasks/67-sigmund-browser.md, step 1). What the extension may ask for, may fill, and never does.
const assert = require("node:assert/strict"), fs = require("node:fs"), read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8");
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
for (const [url, want] of Object.entries({ "https://www.einpresswire.com/submit": "terms", "https://admin.pr.com/x": "terms", "https://www.bmi.com/": "terms", "https://m.facebook.com/x": "unread", "https://mail.google.com/": "unread", "https://danzstak.com/epk.html": "home", "http://club.example/": "page", "chrome://extensions": "page", "": "page", "https://www.prlog.org/submit": "", "https://www.openpr.com/": "", "https://club.example/book": "", "https://docs.google.com/forms/d/x": "", "https://form.jotform.com/1": "", "https://nightshift.typeform.com/to/x": "unread", "https://distrokid.com/bank": "terms", "https://artists.spotify.com/c/artist/x": "terms", "https://members.cdbaby.com/": "terms", "https://notpr.com/": "" })) assert.equal(sites.reason(url), want, url);
for (const site of sites.read) { assert.match(site.readOn, /^\d{4}-\d{2}-\d{2}$/); assert.equal(sites.reason(`https://www.${site.host}/`), ""); }
for (const site of sites.off) { assert.ok(["terms", "unread", "home"].includes(site.why)); if (site.why === "terms") assert.match(site.readOn, /^\d{4}-\d{2}-\d{2}$/); }

// What it asks Chrome for, and what its code can't do.
const manifest = JSON.parse(read("extensions/sigmund/manifest.json")), code = name => read(`extensions/sigmund/${name}.js`);
assert.deepEqual(manifest.permissions, ["storage", "activeTab", "scripting"]); assert.equal(manifest.host_permissions, undefined); assert.equal(manifest.optional_host_permissions, undefined); assert.equal(manifest.externally_connectable, undefined); assert.ok(manifest.description.length <= 132);
for (const at of manifest.content_scripts.flatMap(script => script.matches)) assert.match(at, /^https:\/\/danzstak\.com\/(setlists|epk|signal)/);
// One click in the whole extension, inside press(): a choice, or the Next button nextButton() found.
assert.equal(code("form").match(/\.click\(/g).length, 1); assert.match(code("form"), /function press\(node, what\) \{ if \(what === "choice" \? isChoice\(node\) : what === "next" && node === nextButton\(\)\) node\.click\(\); \}/);
assert.equal(code("form").match(/\.files\s*=/g).length, 1, "a file only from attach()");
assert.doesNotMatch(code("form") + code("match"), /\.submit\(|requestSubmit|dispatchEvent\(new (Mouse|Pointer|Keyboard)|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|innerHTML|eval\(|new Function|location\s*=|chrome\./);
for (const name of ["form", "match", "facts", "sites", "popup-form", "popup", "background", "handoff", "list"]) assert.doesNotMatch(code(name), /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|innerHTML|eval\(|new Function|storage\.(local|sync)|cookies/, name);

// Every word in the popup and on the page, in Italian, French and Spanish.
for (const file of ["extensions/sigmund/popup-form.js", "assets/sigmund-extension.js"]) {
  const source = read(file), words = JSON.parse(source.match(/WORDS = (\{.*\});/)[1]), used = new Set([...source.matchAll(/\bt\("((?:[^"\\]|\\.)+)"/g)].map(hit => hit[1]));
  for (const block of source.matchAll(/(?:WHY = \{([\s\S]*?)\n  \})/g)) for (const [, text] of block[1].matchAll(/: "([^"]{12,})"/g)) used.add(text);
  for (const [, name] of source.matchAll(/\["([A-Z][^"]+)", (?:act|release)\./g)) used.add(name);
  assert.ok(used.size >= 4); for (const key of used) for (const code of ["it", "fr", "es"]) assert.ok(words[code][key], `${file} ${code}: ${key}`);
  for (const code of ["it", "fr", "es"]) for (const [key, value] of Object.entries(words[code])) assert.deepEqual((value.match(/\{\w+\}/g) || []).sort(), (key.match(/\{\w+\}/g) || []).sort(), `${code}: ${key}`);
}
// Wiring: before the scripts that use it.
for (const [page, script] of [["epk.html", "assets/epk.js?v="], ["signal.html", "/assets/signal.js?v="]]) { const html = read(page); assert.ok(html.indexOf("assets/sigmund-extension.js?v=") > 0 && html.indexOf("assets/sigmund-extension.js?v=") < html.indexOf(script), page); }
assert.match(read("assets/signal.js"), /danzstakSigmundExtension\?\.release\(story/);
console.log("PASS Sigmund's extension: known labels only, the member's own boxes left alone, sites that say no, permissions, words");
