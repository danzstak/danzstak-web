"use strict";
// The show pack (docs/tasks/82-show-pack.md; owner 26 Dec 2026: "Build the show pack"): contract, show-day sheet, flyer, posts.
const assert = require("node:assert/strict"), fs = require("node:fs"), D = require("./assets/show-docs.js"), P = require("./assets/show-pack.js"), read = file => fs.readFileSync(file, "utf8");
const full = { act: "Night Shift", buyer: "Pit Ltd", venue: "The Pit", address: "1 Main St", date: "2027-01-10", loadIn: "17:00", soundcheck: "18:00", doors: "20:00", setTime: "21:30", setLength: "45", payKind: "both", fee: "300", currency: "USD", door: "70", deposit: "100", payWhen: "in cash after the set", merchCut: "0", provides: "PA and engineer\nDinner for four", cancelDays: "14", cancelPercent: "50", law: "Oakland, USA", contact: "Ana", notes: "Park behind", price: "$10", link: "https://x.example/t" };
const text = (name, lang, facts) => D.plainText(D[name](lang, facts));

// The four languages hold the same words, and every gap in one is in the others.
const gaps = value => (Array.isArray(value) ? value.map(gaps) : (String(value).match(/\{\w+\}/g) || []).sort().join());
for (const lang of ["it", "fr", "es"]) { assert.deepEqual(Object.keys(D.DOCS[lang]), Object.keys(D.DOCS.en)); for (const key of Object.keys(D.DOCS.en)) assert.deepEqual(gaps(D.DOCS[lang][key]), gaps(D.DOCS.en[key]), `${lang} ${key}`); }
for (const lang of ["en", "it", "fr", "es"]) for (const facts of [full, { act: "A", venue: "B", date: "2027-01-10" }, { ...full, payKind: "door" }]) for (const name of ["contract", "sheet"]) assert.doesNotMatch(text(name, lang, facts), /[{}]|\b(?:undefined|NaN|null)\b/, `${lang} ${name}`);

// The contract: what was given, exactly; what wasn't is a line to fill in, never a guess.
const contract = text("contract", "en", full);
for (const part of ["Night Shift", "Pit Ltd", "Sunday, January 10, 2027", "8:00 PM", "USD 300", "70% of the ticket money", "Paid ahead: USD 100", "in cash after the set", "keeps all the money", "less than 14 days", "50% of the fee", "Oakland, USA", "not part of this agreement"]) assert.ok(contract.includes(part), part);
assert.ok(!contract.includes(D.BLANK + " days") && !contract.includes("Ana") && !contract.includes("Park behind"), "the day's notes stay off the contract");
const bare = text("contract", "en", { act: "Night Shift", venue: "The Pit", date: "2027-01-10" });
assert.ok(bare.includes(`pays the act ${D.BLANK}.`) && bare.includes(`less than ${D.BLANK} days`) && bare.includes(`if any: ${D.BLANK}%`)); assert.doesNotMatch(bare, /Paid ahead|gives back what was paid|\d%/);
assert.doesNotMatch(text("contract", "en", { ...full, payKind: "door" }), /USD 300|of the fee/); assert.match(text("contract", "en", { ...full, merchCut: "15" }), /venue keeps 15%/);
for (const bad of ["-5", "abc", "999999999999", ""]) assert.ok(text("contract", "en", { ...full, payKind: "fee", fee: bad }).includes(`pays the act ${D.BLANK}.`), bad);
assert.match(text("contract", "it", { ...full, fee: "300,50" }), /300,50/);

// The sheet goes to the whole crew: no money, nothing unknown.
for (const lang of ["en", "it", "fr", "es"]) { const sheet = text("sheet", lang, full); assert.doesNotMatch(sheet, /300|100|70|USD|50|____/); assert.ok(sheet.includes("Ana") && sheet.includes("Park behind") && sheet.includes("Dinner for four")); }
assert.doesNotMatch(text("sheet", "en", { act: "A", venue: "B", date: "2027-01-10" }), /Times|Good to know|provides/);

// The posts: given facts only, no fee, a real link or none.
for (const lang of ["en", "it", "fr", "es"]) { const posts = D.posts(lang, full); assert.equal(posts.length, 3); for (const post of posts) { assert.ok(post.includes("Night Shift") && post.includes("The Pit") && post.includes("https://x.example/t")); assert.doesNotMatch(post, /300|[{}]|\s{2}/); } }
assert.equal(D.posts("en", { act: "A", venue: "B", date: "2027-01-10", link: "javascript:alert(1)" })[2], "Tonight. A, B.");

// Typed to Sigmund: asking for the papers of a show, never a question, never another kind of deal.
const code = read("assets/sigmund.js"), one = name => code.match(new RegExp(`const ${name} = .*`))[0], asks = new Function(`${one("plainAsk")}\n${one("PACK")}\n${one("asksForPack")}\nreturn asksForPack;`)();
for (const yes of ["show pack", "make me a show pack", "Can you write a contract for my show at The Pit?", "I need a contract for my gig", "make a show day sheet", "Scrivimi un contratto per il concerto", "Fais une feuille de route", "Hazme un contrato para el concierto"]) assert.ok(asks(yes), yes);
for (const no of ["what should be in a contract", "is this contract fair", "read my contract", "make a contract with a label", "I need a contract for my manager", "contract law in Italy", "make me a flyer", "how do I write a contract for my show"]) assert.ok(!asks(no), no);
assert.equal((code.match(/packOn: "/g) || []).length, 4); assert.match(code, /state\?\.flyers === true && asksForPack/);

// The page: words in four languages, only for who the server says, safe, nothing sent.
const page = read("assets/show-pack.js"), body = page.replace(/WORDS = \{.*\};/, "");
for (const text of Object.keys(P.WORDS.it)) assert.ok(body.includes(`"${text}"`), `not used: ${text}`); for (const [, text] of body.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)) assert.ok(P.WORDS.it[text], text);
for (const [, text] of body.matchAll(/\bbox\("\w+", "((?:[^"\\]|\\.)*)"/g)) assert.ok(P.WORDS.it[text], text);
assert.match(body, /plan\.data\.flyers !== true\) \{ closed\(\); return; \}/); assert.doesNotMatch(body, /innerHTML|method: ?"POST"|localStorage\.setItem/);
for (const file of ["/show-pack.html", "/assets/show-pack.js", "/assets/show-pack.css", "/assets/show-docs.js"]) assert.ok(read("service-worker.js").includes(`"${file}"`), file);
assert.match(read("infrastructure/auth-api/index.mjs"), /path === "\/show-pack\.html"/); assert.match(read("assets/flyer.js"), /danzstak_flyer_show/);
console.log("PASS show pack: the contract, the sheet and the posts hold only what was given, in four languages");
