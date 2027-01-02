"use strict";
// Help (owner 2026-11-29: "need a knowledge base on how danzstak works each product and the way it functions", for
// members). Checks that the answers are well-formed, that every translation has exactly the English structure, that the
// prices and limits the Help states are the ones the code charges and enforces, and that the page is reachable from the
// Menu, works offline and loads nothing from outside.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");

(async () => {
  global.window = {};
  for (const code of ["en", "it", "fr", "es"]) require(`./assets/help-content.${code}.js`);
  const help = global.window.danzstakHelp;
  const en = help.en;

  // ---- the English answers.
  assert.ok(en.sections.length >= 12, "every product has a topic");
  assert.equal(new Set(en.sections.map(section => section.id)).size, en.sections.length, "topic ids are unique");
  let articles = 0;
  for (const section of en.sections) {
    assert.match(section.id, /^[a-z]+$/);
    assert.ok(section.title.trim());
    assert.equal(new Set(section.articles.map(item => item.id)).size, section.articles.length, `${section.id}: question ids are unique`);
    for (const item of section.articles) {
      articles++;
      assert.match(item.id, /^[A-Za-z]+$/, `${section.id}-${item.id} works as a link`);
      assert.match(item.q, /\?$/, `${section.id}-${item.id} is a question`);
      assert.ok(item.a.length, `${section.id}-${item.id} has an answer`);
      for (const block of item.a) {
        if (typeof block === "string") { assert.ok(block.trim()); continue; }
        const [kind, value] = Object.entries(block)[0];
        assert.ok(["steps", "list", "soon", "price"].includes(kind) && Object.keys(block).length === 1, `${section.id}-${item.id}: a block is steps, list, soon or price`);
        if (kind === "soon" || kind === "price") assert.ok(String(value).trim());
        else assert.ok(Array.isArray(value) && value.length >= 2 && value.every(line => String(line).trim()));
      }
    }
  }
  assert.ok(articles >= 60, "about one answer per thing a member does");
  assert.doesNotMatch(JSON.stringify(en), /\bgroups?\b/i, "Tribes, never groups");

  // ---- every translation: the same topics, questions and blocks; no question left in English.
  const kindOf = block => typeof block === "string" ? "p" : `${Object.keys(block)[0]}:${Array.isArray(Object.values(block)[0]) ? Object.values(block)[0].length : 1}`;
  const shape = content => JSON.stringify(content.sections.map(section => [section.id, section.articles.map(item => [item.id, item.a.map(kindOf)])]));
  for (const code of ["it", "fr", "es"]) {
    assert.equal(shape(help[code]), shape(en), `${code}: same structure as English`);
    assert.deepEqual(Object.keys(help[code].ui).filter(key => key !== "euroNote"), Object.keys(en.ui), `${code}: same page labels (plus the euro note)`);
    const same = [];
    help[code].sections.forEach((section, s) => section.articles.forEach((item, a) => { if (item.q === en.sections[s].articles[a].q) same.push(item.q); }));
    assert.deepEqual(same, [], `${code}: every question is translated`);
    // The amounts stay the same; French writes them its own way ("3,65 $").
    for (const price of ["3.65", "1.80", "6.30"]) assert.ok(JSON.stringify(help[code]).includes(price) || JSON.stringify(help[code]).includes(price.replace(".", ",")), `${code} keeps ${price}`);
  }

  // ---- the facts the Help states are the ones the code charges and enforces.
  const fees = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/fees.mjs")).href);
  const allIn = cents => `$${((cents + fees.percentFeeCents(cents) + fees.smallOrderFeeCents(cents)) / 100).toFixed(2)}`;
  const constant = (file, name) => Number(read(file).match(new RegExp(`${name} = (\\d+)`))[1]);
  const answer = (sectionId, id) => JSON.stringify(en.sections.find(section => section.id === sectionId).articles.find(item => item.id === id).a);
  const billing = "infrastructure/auth-api/tour-manager-billing.mjs";
  assert.ok(answer("booking", "credits").includes(allIn(constant(billing, "TOUR_MANAGER_EMAIL_UNIT_CENTS"))), "booking email price");
  assert.ok(answer("booking", "unlock").includes(allIn(constant(billing, "BOOKING_CONTACT_UNIT_CENTS"))), "contact unlock price");
  assert.ok(answer("epk", "aiEpk").includes(allIn(constant("infrastructure/auth-api/ai-epk.mjs", "AI_EPK_PRICE_CENTS"))), "AI EPK price");
  assert.ok(answer("booking", "limits").includes(`${constant(billing, "MAX_NEW_PITCHES_PER_24_HOURS")} new pitches`), "pitch limit");
  assert.ok(answer("sync", "translate").includes(`${constant("infrastructure/auth-api/call-translate.mjs", "FREE_TRIAL_MINUTES")} free minutes, once`), "free translation minutes (once per account)");
  assert.doesNotMatch(JSON.stringify(en), /minutes a day/, "no daily free minutes any more (owner 2026-12-01)");
  // Owner 2026-12-01: "You hold down the app and drag it out to the desktop", "Put that in … the shop manager page". The
  // steps name the shortcuts the installed app really has (manifest), and My shop shows the same tip on Android.
  const manifest = JSON.parse(read("manifest.webmanifest"));
  const shortcuts = manifest.shortcuts.map(item => item.name);
  assert.ok(shortcuts.includes("SYNC") && shortcuts.includes("My shop"), "the installed app offers SYNC and My shop as shortcuts");
  assert.ok(answer("sync", "syncapp").includes("drag it out") && answer("sync", "syncapp").includes("SYNC shows in the list"), "SYNC: hold the icon and drag SYNC out");
  assert.ok(answer("bazaar", "shopicon").includes("My shop shows in the list"), "My shop: hold the icon and drag My shop out");
  assert.match(read("store.html"), /id="shopHomeTip"[^>]*hidden>[\s\S]*?drag My shop out/, "My shop page carries the tip");
  assert.match(read("assets/store.js"), /shopHomeTip"\)\.hidden=!\/Android\/i/, "the tip shows on Android only");
  // Owner 2026-12-01: "There needs to be a disclaimer for translations". Both translation answers, every language.
  for (const code of ["en", "it", "fr", "es"]) for (const [sectionId] of [["products"], ["sync"]]) {
    const item = help[code].sections.find(section => section.id === sectionId).articles.find(article => article.id === "translate");
    assert.ok(item.a.some(block => typeof block === "string" && /DanzStak/.test(block) && /\b(machine|automatica|automatique|automática)\b/i.test(block)), `${code}: ${sectionId} translation answer carries the disclaimer`);
  }
  assert.ok(answer("money", "fee").includes(`${fees.FEE_PERCENT}%`) && answer("money", "fee").includes(`$${fees.SMALL_ORDER_LIMIT_CENTS / 100}`), "the fee rule");
  // What is not open is said to be not open.
  for (const [sectionId, id] of [["sync", "voice"], ["tribes", "create"], ["pivot", "others"]]) {
    assert.match(answer(sectionId, id), /"soon"/, `${sectionId}-${id} says what is not open yet`);
  }
  // STRIPE-LIVE (owner 14 Dec: live on 21 Dec): payments, tickets and the shop take real money, in every language.
  const REAL = { en: /Payments are real|Ticket sales are real/, it: /I pagamenti sono reali|La vendita dei biglietti è reale/, fr: /Les paiements sont réels|La vente de billets est réelle/, es: /Los pagos son reales|La venta de entradas es real/ };
  // (The sign-up cap's "in testing with a limited number of accounts" is about accounts, not money, and stays.)
  const TESTING = /payments are in testing|no real money|test mode|pagamenti sono in fase di test|non viene preso denaro vero|modalità test|paiements sont en test|aucun argent réel|mode test|pagos están en pruebas|no se cobra dinero real|modo de prueba/i;
  for (const code of ["en", "it", "fr", "es"]) {
    const article = (sectionId, id) => help[code].sections.find(section => section.id === sectionId).articles.find(item => item.id === id);
    for (const [sectionId, id] of [["bazaar", "buy"], ["events", "sell"], ["money", "test"], ["products", "bazaar"], ["products", "tickets"], ["epk", "aiEpk"], ["profile", "aiprofile"], ["bazaar", "aiShop"]]) {
      const text = JSON.stringify(article(sectionId, id).a);
      assert.match(text, REAL[code], `${code}: ${sectionId}-${id} says payments are real`);
      assert.doesNotMatch(text, /"soon"/, `${code}: ${sectionId}-${id} no longer says it isn't open`);
    }
    assert.doesNotMatch(JSON.stringify(help[code].sections), TESTING, `${code}: no help answer says payments are in testing`);
  }

  // ---- "How DanzStak works" (first topic): every product in docs/KNOWLEDGE-BASE.md with its all-in price, in every
  // language; a product the app doesn't sell yet says so. The knowledge base wins: a price that differs fails here.
  const kb = read("docs/KNOWLEDGE-BASE.md");
  const table = kb.slice(kb.indexOf("## DanzStak's own products"), kb.indexOf("Booking-email rules"));
  const rows = [...table.matchAll(/^\| (?!Product |---)([^|]+?) \| [^|]* \| [^|]* \| ([^|]+?) \| ([^|]+?) \| [^|]* \|$/gm)]
    .map(match => ({ product: match[1].replace(/\*/g, "").trim(), allIn: match[2].replace(/\*/g, "").trim(), built: match[3].trim() }));
  assert.ok(rows.length >= 15, `the knowledge base product table was read (${rows.length} rows)`);
  const PRODUCT_ARTICLE = {
    "EPK builder": "epk", "AI EPK": "aiEpk", "AI redesign": "aiRedesign", "AI profile": "aiProfile", "AI shop": "aiShop",
    "Shop Manager AI": "shopManager", "Single booking email": "email", "Starter Pack": "packs", "Club Pack": "packs", "Tour Pack": "packs",
    "Tour Itinerary (alone)": "tour", "Venue contact unlock": "unlock", "DS number": "ds", "SYNC Translation, 30 min": "translate",
    "SYNC Translation, 90 min": "translate", "SYNC Translation, 240 min": "translate", "SYNC calls": "sync",
    "Newsletters": "newsletter", "AI newsletter": "newsletter", "Track lists for royalties": "trackLists", "My Numbers": "numbers", "Social messages": "social", "Your Facebook Page": "facebookPage"
  };
  const FREE = { en: "Free", it: "Gratis", fr: "Gratuit", es: "Gratis" };
  const local = (code, dollars) => code === "fr" ? `${dollars.replace("$", "").replace(".", ",")} $` : dollars;
  for (const code of ["en", "it", "fr", "es"]) {
    const products = help[code].sections[0];
    assert.equal(products.id, "products", `${code}: How DanzStak works is the first topic`);
    // Royalties is the one without: it isn't on every account, and public words never say which (owner 1 Jan 2027; knowledge base, Accounts).
    for (const item of products.articles) assert.equal(item.a[0].price !== undefined, item.id !== "royalties", `${code} products-${item.id} leads with its price`);
    assert.doesNotMatch(JSON.stringify(products.articles.find(item => item.id === "royalties")), /Manager|Server|\$|"price"/, `${code}: Royalties names no account and no price`);
    for (const row of rows) {
      const id = PRODUCT_ARTICLE[row.product];
      assert.ok(id, `the knowledge base product "${row.product}" has an answer in How DanzStak works (add it to PRODUCT_ARTICLE)`);
      const item = products.articles.find(candidate => candidate.id === id);
      assert.ok(item, `${code}: products-${id} exists`);
      const text = JSON.stringify(item.a);
      if (row.allIn === "Free") assert.ok(text.includes(`"price":"${FREE[code]}"`), `${code}: ${row.product} is shown as free`);
      else assert.ok(text.includes(local(code, row.allIn)), `${code}: ${row.product} shows ${row.allIn} (knowledge base)`);
      if (/^(No|Partly)\b/.test(row.built)) assert.match(text, /"soon"/, `${code}: ${row.product} says it isn't open yet (knowledge base: ${row.built})`);
    }
  }

  // ---- the page.
  const page = read("help.html").replace(/\r\n/g, "\n");
  assert.match(page, /connect-src 'self' https:\/\/www\.rampify\.dev;/, "Help calls no API (only the Rampify tracker beacon)");
  assert.doesNotMatch(page, /https:\/\/api\.danzstak\.com|session-guard/, "open to signed-out visitors");
  assert.match(page, /assets\/help-content\.en\.js\?v=\d+" defer><\/script>\s*<script src="assets\/help-euro\.js/);
  // Owner 2026-12-01: "make a dope share for how to use danzstak with a link to that page", "will it translate" → "yes",
  // "and prices in euros" → "show euros as a guide only". One page and one drawn 1200x630 card per language, made by
  // scripts/make-help-share-card.cjs; static tags (crawlers read the page as it is); no og:url (a shared #products link
  // keeps its topic); a Share button that gives the member's own language's page.
  const cards = require("./scripts/make-help-share-card.cjs");
  const euro = require("./assets/help-euro.js");
  assert.ok(euro.RATE > 0.5 && euro.RATE < 1.5 && /^\d{4}-\d{2}-\d{2}$/.test(euro.DATE), "one euro rate with its date");
  assert.equal(euro.guide("$6.30"), `≈ ${(6.30 * euro.RATE).toFixed(2).replace(".", ",")} €`);
  assert.equal(euro.guide("6,30 $"), euro.guide("$6.30"), "French dollar prices convert the same");
  assert.equal(euro.guide("$22.20+"), `≈ ${(22.20 * euro.RATE).toFixed(2).replace(".", ",")} €+`);
  for (const free of ["Free", "Gratis", "Gratuit", "6%", "6 %"]) assert.equal(euro.guide(free), "", `${free} has no euro guide`);
  const robots = read("robots.txt");
  for (const code of cards.LANGS) {
    const file = cards.pageFile(code), html = read(file).replace(/\r\n/g, "\n"); // Windows CI checks out CRLF
    const tag = property => (html.match(new RegExp(`<meta property="${property}" content="([^"]*)">`)) || [])[1];
    const { title, rows } = cards.content(code);
    assert.equal(title, help[code].sections[0].title, `${file}: the card's title is the topic's`);
    assert.equal(tag("og:title"), title, `${file}: og:title in ${code}`);
    assert.equal(tag("og:image"), `https://danzstak.com/assets/${cards.cardFile(code)}`);
    assert.equal(tag("og:image:width"), "1200"); assert.equal(tag("og:image:height"), "630");
    assert.doesNotMatch(html, /property="og:url"/, `${file}: no og:url, the shared #products link stays the link`);
    assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
    assert.match(html, new RegExp(`<html lang="${code}">`));
    assert.ok(html.includes(cards.block(code)), `${file}: its preview block is what the script makes (rerun scripts/make-help-share-card.cjs)`);
    // The other pages are help.html with only the preview, lang and one comment changed: nothing else can drift.
    const strip = text => text.replace(/<!-- link-preview:[\s\S]*?<!-- \/link-preview -->/, "").replace(/<html lang="[a-z]+">/, "").replace(/<title>[^<]*<\/title>/, "").replace(/<meta name="description" content="[^"]*">/, "").replace(/<!-- help-[a-z]+\.html:[^\n]*-->\n/, "");
    const plain = text => text.replace(/&amp;/g, "&");
    assert.equal(plain((html.match(/<title>([^<]*)<\/title>/) || [])[1]), cards.SEARCH[code][0], `${file}: its own title`);
    assert.equal(plain((html.match(/<meta name="description" content="([^"]*)">/) || [])[1]), cards.SEARCH[code][1], `${file}: its own description`);
    assert.equal(strip(html), strip(page), `${file} is help.html with its own preview only (rerun scripts/make-help-share-card.cjs)`);
    assert.doesNotMatch(robots, new RegExp(`Disallow: /${file.replace(".", "\\.")}`), `crawlers may read ${file}`);
    const card = fs.readFileSync(path.join(__dirname, "assets", cards.cardFile(code)));
    assert.ok(card[0] === 0xff && card[1] === 0xd8, `${cards.cardFile(code)} is a JPEG`);
    let at = 2, size = null;
    while (at < card.length && !size) { const marker = card[at + 1], length = card.readUInt16BE(at + 2); if (marker >= 0xc0 && marker <= 0xc2) size = [card.readUInt16BE(at + 7), card.readUInt16BE(at + 5)]; at += 2 + length; }
    assert.deepEqual(size, [1200, 630], `${cards.cardFile(code)} is 1200x630`);
    assert.ok(card.length < 300000, `${cards.cardFile(code)} stays small enough for crawlers`);
    // The card is drawn from Help's prices (which match the knowledge base above); the alt text names each one, and
    // in it/fr/es its euro guide.
    const alt = tag("og:image:alt");
    for (const row of rows) {
      assert.ok(alt.includes(`${row.label} ${row.price}`), `${file}: the card says ${row.label} ${row.price}`);
      if (code !== "en" && euro.guide(row.price)) assert.ok(alt.includes(euro.guide(row.price)), `${file}: ${row.label} shows about ${euro.guide(row.price)}`);
    }
    if (code === "en") assert.doesNotMatch(alt, /€/, "English shows dollars only");
    for (const key of ["share", "shareText", "copied"]) assert.ok(help[code].ui[key], `${code}: ui.${key}`);
    if (code !== "en") assert.ok(help[code].ui.euroNote && help[code].ui.euroNote.includes("{date}"), `${code}: the euro note says euros are a guide, with the rate's date`);
    else assert.equal(help.en.ui.euroNote, undefined, "English has no euro note");
    for (const asset of ["/" + file, `/assets/${"help-euro.js"}`]) assert.ok(read("service-worker.js").includes(`"${asset}"`), `${asset} works offline`);
  }
  assert.match(page, /id="helpShare" class="ds-icon-btn"/);
  assert.match(page, /<script src="assets\/help-euro\.js\?v=\d+" defer><\/script>\s*<script src="assets\/help\.js/);
  const script = read("assets/help.js");
  assert.match(script, /`https:\/\/danzstak\.com\/\$\{lang === "en" \? "help" : `help-\$\{lang\}`\}\.html#products`/, "Share gives the live #products page in the member's language");
  const icons = require("./tools/ui-kit/icons.json").icons;
  const used = Object.fromEntries([...script.match(/const ICONS = \{([^}]+)\}/)[1].matchAll(/(\w+): "([\w-]+)"/g)].map(match => [match[1], match[2]]));
  for (const section of en.sections) assert.ok(icons.includes(used[section.id]), `${section.id} has an icon from the sprite`);
  for (const name of ["chevron-down", "chevron-right", "arrow-left", "search"]) assert.ok(icons.includes(name));
  // Owner 2026-12-01: the knowledge base "needs a link in the main menu": the first row of the Menu, above Mix, once.
  const feed = read("feed.html");
  const menu = feed.slice(feed.indexOf('id="mobileNavMenu"'), feed.indexOf("</aside>", feed.indexOf('id="mobileNavMenu"')));
  assert.match(menu, /<\/header>\s*(?:<!--[\s\S]*?-->\s*)?<a href="help\.html"><span class="menu-icon" data-menu-icon="help"[^>]*><\/span><span class="menu-label">How DanzStak works<\/span><\/a>\s*(?:<!--[\s\S]*?-->\s*)?<button type="button" class="menu-action" id="menuInviteFriends"[^\n]*<\/button>\s*<p class="menu-section-heading">Mix<\/p>/, "How DanzStak works is the Menu's first row, Invite friends the second (owner 18 Dec 2026), then Mix");
  assert.equal((menu.match(/href="help\.html"/g) || []).length, 1, "one Help row in the Menu, no duplicate");
  const worker = read("service-worker.js");
  for (const file of ["/help.html", "/assets/help.js", "/assets/help.css", "/assets/help-content.en.js", "/assets/help-content.it.js", "/assets/help-content.fr.js", "/assets/help-content.es.js"]) {
    assert.ok(worker.includes(`"${file}"`), `${file} works offline`);
    assert.ok(fs.existsSync(path.join(__dirname, file.slice(1))), `${file} exists`);
  }
  for (const [code, word] of [["it", "Come funziona DanzStak"], ["fr", "Comment marche DanzStak"], ["es", "Cómo funciona DanzStak"]]) assert.ok(read("assets/i18n.js").includes(`"How DanzStak works":"${word}"`), `${code}: the Menu says ${word}`);
  // The buyer's fee in every language (listing test 20 Dec): 6%, plus $1 on orders under $30, in the Bazaar, ticket and
  // fee answers. A translation that drops the $1 fails here.
  for (const code of ["en", "it", "fr", "es"]) {
    for (const [topic, id] of [["products", "bazaar"], ["products", "tickets"], ["money", "fee"]]) {
      const item = help[code].sections.find(section => section.id === topic)?.articles.find(article => article.id === id);
      assert.ok(item, `${code}: ${topic}/${id} exists`);
      const text = JSON.stringify(item.a);
      assert.match(text, /6\s?%/, `${code}: ${id} gives the 6%`);
      assert.match(text, /(\$1\b|\b1\s?\$)/, `${code}: ${id} gives the $1`);
      assert.match(text, /(\$30\b|\b30\s?\$)/, `${code}: ${id} says under $30`);
    }
  }
  console.log(`help: ok (${en.sections.length} topics, ${articles} answers, 4 languages)`);
})().catch(error => { console.error(error); process.exit(1); });
