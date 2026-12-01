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
    assert.deepEqual(Object.keys(help[code].ui), Object.keys(en.ui), `${code}: same page labels`);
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
  assert.ok(answer("sync", "translate").includes(`${constant("infrastructure/auth-api/call-translate.mjs", "FREE_MINUTES_PER_DAY")} free minutes`), "free translation minutes");
  assert.ok(answer("money", "fee").includes(`${fees.FEE_PERCENT}%`) && answer("money", "fee").includes(`$${fees.SMALL_ORDER_LIMIT_CENTS / 100}`), "the fee rule");
  // What is not open is said to be not open.
  for (const [sectionId, id] of [["bazaar", "buy"], ["events", "sell"], ["money", "test"], ["sync", "voice"], ["epk", "aiEpk"], ["tribes", "create"], ["pivot", "others"]]) {
    assert.match(answer(sectionId, id), /"soon"/, `${sectionId}-${id} says what is not open yet`);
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
    "SYNC Translation, 180 min": "translate", "SYNC calls": "sync"
  };
  const FREE = { en: "Free", it: "Gratis", fr: "Gratuit", es: "Gratis" };
  const local = (code, dollars) => code === "fr" ? `${dollars.replace("$", "").replace(".", ",")} $` : dollars;
  for (const code of ["en", "it", "fr", "es"]) {
    const products = help[code].sections[0];
    assert.equal(products.id, "products", `${code}: How DanzStak works is the first topic`);
    for (const item of products.articles) assert.equal(item.a[0].price !== undefined, true, `${code} products-${item.id} leads with its price`);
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
  const page = read("help.html");
  assert.match(page, /connect-src 'self';/, "Help calls no API");
  assert.doesNotMatch(page, /https:\/\/api\.danzstak\.com|session-guard/, "open to signed-out visitors");
  assert.match(page, /assets\/help-content\.en\.js\?v=\d+" defer><\/script>\s*<script src="assets\/help\.js/);
  const script = read("assets/help.js");
  const icons = require("./tools/ui-kit/icons.json").icons;
  const used = Object.fromEntries([...script.match(/const ICONS = \{([^}]+)\}/)[1].matchAll(/(\w+): "([\w-]+)"/g)].map(match => [match[1], match[2]]));
  for (const section of en.sections) assert.ok(icons.includes(used[section.id]), `${section.id} has an icon from the sprite`);
  for (const name of ["chevron-down", "chevron-right", "arrow-left", "search"]) assert.ok(icons.includes(name));
  // Owner 2026-12-01: the knowledge base "needs a link in the main menu": the first row of the Menu, above Mix, once.
  const feed = read("feed.html");
  const menu = feed.slice(feed.indexOf('id="mobileNavMenu"'), feed.indexOf("</aside>", feed.indexOf('id="mobileNavMenu"')));
  assert.match(menu, /<\/header>\s*(?:<!--[\s\S]*?-->\s*)?<a href="help\.html"><span class="menu-icon" data-menu-icon="help"[^>]*><\/span><span class="menu-label">How DanzStak works<\/span><\/a>\s*<p class="menu-section-heading">Mix<\/p>/, "How DanzStak works is the Menu's first row");
  assert.equal((menu.match(/href="help\.html"/g) || []).length, 1, "one Help row in the Menu, no duplicate");
  const worker = read("service-worker.js");
  for (const file of ["/help.html", "/assets/help.js", "/assets/help.css", "/assets/help-content.en.js", "/assets/help-content.it.js", "/assets/help-content.fr.js", "/assets/help-content.es.js"]) {
    assert.ok(worker.includes(`"${file}"`), `${file} works offline`);
    assert.ok(fs.existsSync(path.join(__dirname, file.slice(1))), `${file} exists`);
  }
  for (const [code, word] of [["it", "Come funziona DanzStak"], ["fr", "Comment marche DanzStak"], ["es", "Cómo funciona DanzStak"]]) assert.ok(read("assets/i18n.js").includes(`"How DanzStak works":"${word}"`), `${code}: the Menu says ${word}`);
  console.log(`help: ok (${en.sections.length} topics, ${articles} answers, 4 languages)`);
})().catch(error => { console.error(error); process.exit(1); });
