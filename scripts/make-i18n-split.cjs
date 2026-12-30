#!/usr/bin/env node
"use strict";
// Speed (owner 29 Dec 2026: "need to make danzstak load faster"): assets/i18n.js holds every language's words, 628 KB,
// and 22 pages loaded all of it. It stays the one file people edit; this script makes what the pages load from it:
//
//   assets/i18n-core.js          the translator itself, with no language's words. An English reader loads only this.
//   assets/i18n-words.<code>.js  one file per language: exactly the words and patterns i18n.js adds for it.
//   assets/i18n-pick.js          a small script that runs while the page is still being read. It works out the
//                                reader's language the same way i18n-core.js does and writes that one words file into
//                                the page, in i18n.js's old place, so the words are there before anything draws.
//
// Each file's ?v= is made from its own contents, so a change to i18n.js gives the changed files a new address and the
// browser never keeps an old copy. Run after any change to assets/i18n.js or assets/languages.js:
//
//   node scripts/make-i18n-split.cjs          write the files and update every page and the offline list
//   node scripts/make-i18n-split.cjs --check  exit 1 if anything is out of date (test-i18n-split.cjs runs this)
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
// A Windows checkout turns every \n into \r\n; read every file as the site serves it.
const read = file => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");
const version = text => String(parseInt(crypto.createHash("sha256").update(text).digest("hex").slice(0, 7), 16));

function splitSource(source) {
  const lines = source.split("\n");
  const find = (test, from = 0, what) => { const at = lines.findIndex((line, index) => index >= from && test(line)); if (at < 0) throw new Error(`i18n.js: cannot find ${what}`); return at; };
  const dictLine = find(line => line === " const dictionaries=window.danzstakTranslations||{en:{}};", 0, "the dictionaries line");
  const engineStart = find(line => line.startsWith(" const originalText=new WeakMap()"), dictLine, "the start of the translator");
  const serverStart = find(line => line.startsWith(" // LANG part 4b "), engineStart, "the server error lines");
  const serverEnd = find(line => line.startsWith(" for(const [english,lines] of Object.entries(serverErrorLines))"), serverStart, "the end of the server error lines");
  const head = lines.slice(0, dictLine + 1);
  const data = [...lines.slice(dictLine + 1, engineStart), ...lines.slice(serverStart, serverEnd + 1)];
  const engine = [...lines.slice(engineStart, serverStart), ...lines.slice(serverEnd + 1)];
  return { head, data, engine };
}

// The data part of i18n.js is a run of plain word lists, broken by a few steps that copy one word from another in the
// same language ("Example: Liana" -> "Example: Sigmund", and the Friends page's aliases). Each words file replays it for
// one language in the same order: every plain stretch as "always set" and "set only where nothing is", and the copying
// steps as code.
function sections(data) {
  const plain = [], cross = [], consts = new Map();
  for (const line of data) { const named = line.match(/^ const (\w+)=/); if (named) consts.set(named[1], line); }
  for (let i = 0; i < data.length; i++) {
    if (!data[i].includes("Object.values(dictionaries)")) { plain.push(data[i]); continue; }
    let depth = 0, j = i; const block = [];
    do { block.push(data[j]); depth += (data[j].match(/\{/g) || []).length - (data[j].match(/\}/g) || []).length; j++; } while (depth > 0 && j < data.length);
    i = j - 1;
    const text = block.join("\n"), needs = [...consts.entries()].filter(([name, line]) => new RegExp(`\\b${name}\\b`).test(text) && !block.includes(line)).map(([, line]) => line);
    cross.push([...needs, text.split("Object.values(dictionaries)").join("[words]")].join("\n"));
    plain.push(` __mark(${cross.length});`);
  }
  return { plain: plain.join("\n"), cross };
}

function replay(head, data, languages) {
  const { plain, cross } = sections(data);
  const runOnce = prefill => {
    const window = {}, dictionaries = { en: {} }, patterns = {}, results = [];
    const clear = () => { for (const words of Object.values(dictionaries)) for (const key of Object.keys(words)) delete words[key]; for (const list of Object.values(patterns)) list.length = 0; };
    const take = () => results.push({ words: copy(dictionaries), patterns: copy(patterns) });
    const begin = index => { clear(); if (prefill) for (const [code, keys] of Object.entries(prefill[index] || {})) { const words = dictionaries[code] || (dictionaries[code] = {}); for (const key of keys) words[key] = `\u0001${key}`; } };
    window.danzstakLanguages = languages.map(code => [code, code]); window.danzstakTranslations = dictionaries; window.danzstakPatterns = patterns; window.window = window;
    const context = vm.createContext({ window, __mark: index => { take(); begin(index); }, console });
    // The AI-limit patterns at the top of i18n.js come first, as they always did.
    vm.runInContext(head.join("\n"), context, { filename: "i18n-head" });
    take(); begin(0);
    vm.runInContext(`(()=>{\n const supported=new Set((window.danzstakLanguages||[['en','English']]).map(([code])=>code));\n const dictionaries=window.danzstakTranslations;\n${plain}\n})();`, context, { filename: "i18n-data" });
    take();
    return results;
  };
  const first = runOnce(null);
  const prefill = first.slice(1).map(result => Object.fromEntries(Object.entries(result.words).map(([code, words]) => [code, Object.keys(words)])));
  const second = runOnce(prefill);
  // stretches[n][code] = { always, ifMissing, patterns }
  return { cross, stretches: first.map((result, n) => {
    const out = {};
    for (const code of new Set([...Object.keys(result.words), ...Object.keys(result.patterns)])) {
      const always = {}, ifMissing = {};
      for (const [key, value] of Object.entries(result.words[code] || {})) {
        const kept = n > 0 && second[n].words[code]?.[key] === `\u0001${key}`;
        if (!kept && n > 0 && second[n].words[code]?.[key] !== value) throw new Error(`i18n.js: ${code} "${key}" depends on another word outside the known copying steps`);
        (kept ? ifMissing : always)[key] = value;
      }
      out[code] = { always, ifMissing, patterns: result.patterns[code] || [] };
    }
    return out;
  }) };
}
const copy = value => JSON.parse(JSON.stringify(value));

function program(code, stretches, cross) {
  const json = value => JSON.stringify(value), parts = [];
  stretches.forEach((stretch, n) => {
    if (n > 1) parts.push(`{\n${cross[n - 2]}\n}`);
    const { always = {}, ifMissing = {}, patterns = [] } = stretch[code] || {};
    if (Object.keys(always).length) parts.push(`Object.assign(words,${json(always)});`);
    if (Object.keys(ifMissing).length) parts.push(`for(const [key,value] of Object.entries(${json(ifMissing)}))if(!words[key])words[key]=value;`);
    if (patterns.length) parts.push(`list.push(...${json(patterns)});`);
  });
  return parts.join("\n");
}

function build() {
  const source = read("assets/i18n.js");
  const { head, data, engine } = splitSource(source);
  const languages = vm.runInNewContext(`${read("assets/languages.js")};window.danzstakLanguages`, { window: {} }).map(([code]) => code);
  const aiLine = " for(const [lang,list] of Object.entries(pats))(p[lang]||(p[lang]=[])).push(...list);";
  const headIife = head.slice(0, head.findIndex(line => line === "})();") + 1);
  if (!headIife.includes(aiLine)) throw new Error("i18n.js: cannot find the AI-limit patterns line");
  const { stretches, cross } = replay(headIife, data, languages);
  const seen = new Set(stretches.flatMap(stretch => Object.keys(stretch)));
  const skipped = [...seen].filter(code => !languages.includes(code));
  const files = {};
  for (const code of languages.filter(code => code !== "en")) {
    files[code] = `"use strict";
// Made by scripts/make-i18n-split.cjs from assets/i18n.js: the ${code} words only. Do not edit; change i18n.js and run it.
(()=>{
const all=window.danzstakTranslations||(window.danzstakTranslations={en:{}}),words=all[${JSON.stringify(code)}]||(all[${JSON.stringify(code)}]={});
const patterns=window.danzstakPatterns||(window.danzstakPatterns={}),list=patterns[${JSON.stringify(code)}]||(patterns[${JSON.stringify(code)}]=[]);
${program(code, stretches, cross)}
(window.danzstakWordsLoaded||(window.danzstakWordsLoaded={}))[${JSON.stringify(code)}]=true;
})();
`;
  }
  const english = program("en", stretches, cross);
  const wordFiles = Object.fromEntries(Object.entries(files).map(([code, text]) => [code, `i18n-words.${code}.js?v=${version(text)}`]));

  const normalizeLine = engine.find(line => line.startsWith(" function normalize(code){"));
  if (!normalizeLine) throw new Error("i18n.js: cannot find normalize()");
  const pick = `"use strict";
// Made by scripts/make-i18n-split.cjs. Runs while the page is still being read (no defer): it picks the reader's language
// the way i18n-core.js does and writes that language's words file into the page here, so the words load in order with
// the page's other scripts. An English reader, or a language with no words file, loads nothing more.
(()=>{
 const files=${JSON.stringify(wordFiles)};
 const supported=new Set(${JSON.stringify(languages)});
${normalizeLine}
 let saved='';try{saved=localStorage.getItem('danzstak_language')||'';}catch{}
 let regional='';try{regional=normalize((navigator.languages&&navigator.languages[0])||navigator.language||'en');}catch{}
 const file=files[normalize(saved||regional||document.documentElement.lang||'en')];
 if(file)document.write('<script src="'+new URL(file,(document.currentScript&&document.currentScript.src)||location.href).href+'" defer><\\/script>');
})();
`;

  const replaceOnce = (lines, from, to, what) => {
    const text = lines.join("\n"), at = text.indexOf(from);
    if (at < 0 || text.indexOf(from, at + 1) >= 0) throw new Error(`i18n.js: ${what} is not there exactly once`);
    return (text.slice(0, at) + to + text.slice(at + from.length)).split("\n");
  };
  let coreHead = replaceOnce(head, aiLine + "\n", "", "the AI-limit patterns line");
  coreHead = replaceOnce(coreHead, " const dictionaries=window.danzstakTranslations||{en:{}};",
    ` const dictionaries=window.danzstakTranslations||(window.danzstakTranslations={en:{}});\n // The English words i18n.js sets (the other languages' are in their words files).\n {const words=dictionaries.en||(dictionaries.en={}),list=[];\n${english}\n }`, "the dictionaries line");
  coreHead = [`// Made by scripts/make-i18n-split.cjs from assets/i18n.js: the translator without any language's words (those are in`,
    `// i18n-words.<code>.js, which i18n-pick.js loads). Do not edit; change i18n.js and run the script.`, ...coreHead];
  let coreEngine = replaceOnce(engine, " function apply(){\n  queued=false;if(!document.body)return;",
    ` // A language whose words file is not in the page yet (the member switched language, or the page has no i18n-pick.js)
 // loads it once, then translates again.
 const wordFiles=${JSON.stringify(wordFiles)},wordLoads={},wordBase=document.currentScript?.src||location.href;
 function loadWords(language){
  if(wordLoads[language])return null;
  const loaded=window.danzstakWordsLoaded||{},add=src=>new Promise(resolve=>{const script=document.createElement('script');script.src=src;script.onload=script.onerror=resolve;document.head.appendChild(script);});
  // The page's word groups (i18n-music/people/sync) first, then the main words: the order they ran in when the page loaded.
  const groups=Object.entries(window.danzstakWordGroups||{}).filter(([group,info])=>info.files[language]&&!loaded[group+':'+language]).map(([,info])=>new URL(info.files[language],info.base).href);
  const main=wordFiles[language]&&!loaded[language]?new URL(wordFiles[language],wordBase).href:'';
  if(!groups.length&&!main)return null;
  return wordLoads[language]=Promise.all(groups.map(add)).then(()=>main&&add(main)).then(()=>{delete patternCache[language];});
 }
 function apply(){
  queued=false;{const loading=loadWords(normalize(document.documentElement.lang));if(loading)loading.then(schedule);}if(!document.body)return;`, "the start of apply()");
  // Per-language templates the translator itself reads (socialTemplates and the like) stay with it.
  const engineText = coreEngine.join("\n"), shared = [];
  for (let i = 0; i < data.length; i++) {
    const named = data[i].match(/^ (?:const|let) (\w+)=/);
    if (!named || !new RegExp(`\\b${named[1]}\\b`).test(engineText)) continue;
    let depth = 0, j = i;
    do { depth += (data[j].match(/[{[(]/g) || []).length - (data[j].match(/[}\])]/g) || []).length; shared.push(data[j]); j++; } while (depth > 0 && j < data.length);
  }
  const core = [...coreHead, " // Templates the translator reads directly, for every language.", ...shared, ...coreEngine].join("\n");
  const groups = Object.fromEntries(GROUPS.map(group => [group, buildGroup(group, languages, normalizeLine)]));
  return { files, wordFiles, pick, core, codes: Object.keys(files), skipped, groups };
}

// Word groups (speed, owner 29 Dec 2026: "Split the other three"): i18n-music.js, i18n-people.js and i18n-sync.js are plain
// word lists, each loaded by the pages that need it. They stay the files people edit; from each this makes one file per
// language (i18n-<group>.<code>.js, exactly the words and patterns the whole file gives that language) and a small
// i18n-<group>-pick.js that sits in the old tag's place and writes the reader's one file into the page.
const GROUPS = ["music", "people", "sync"];
function buildGroup(group, languages, normalizeLine) {
  const window = {};
  vm.runInNewContext(read(`assets/i18n-${group}.js`), { window }, { filename: `assets/i18n-${group}.js` });
  const all = window.danzstakTranslations || {}, patterns = window.danzstakPatterns || {};
  const json = value => JSON.stringify(value);
  const files = {}, skipped = [];
  for (const code of new Set([...Object.keys(all), ...Object.keys(patterns)])) {
    const words = all[code] || {}, list = patterns[code] || [];
    if (!Object.keys(words).length && !list.length) continue;
    if (code === "en" || !languages.includes(code)) { skipped.push(code); continue; }
    files[code] = `"use strict";
// Made by scripts/make-i18n-split.cjs from assets/i18n-${group}.js: the ${code} words only. Do not edit; change i18n-${group}.js and run it.
(()=>{
const all=window.danzstakTranslations||(window.danzstakTranslations={en:{}});
Object.assign(all[${json(code)}]||(all[${json(code)}]={}),${json(words)});
${list.length ? `const patterns=window.danzstakPatterns||(window.danzstakPatterns={});(patterns[${json(code)}]||(patterns[${json(code)}]=[])).push(...${json(list)});\n` : ""}(window.danzstakWordsLoaded||(window.danzstakWordsLoaded={}))[${json(`${group}:${code}`)}]=true;
})();
`;
  }
  const wordFiles = Object.fromEntries(Object.entries(files).map(([code, text]) => [code, `i18n-${group}.${code}.js?v=${version(text)}`]));
  const pick = `"use strict";
// Made by scripts/make-i18n-split.cjs. Sits where assets/i18n-${group}.js used to be loaded and runs while the page is still
// being read: it writes the reader's one i18n-${group}.<code>.js into the page here, so the words load in the same order
// as before. An English reader loads nothing more. i18n-core.js loads another language's file when the member switches.
(()=>{
 const files=${json(wordFiles)};
 const supported=new Set(${json(languages)});
${normalizeLine}
 let saved='';try{saved=localStorage.getItem('danzstak_language')||'';}catch{}
 let regional='';try{regional=normalize((navigator.languages&&navigator.languages[0])||navigator.language||'en');}catch{}
 const base=(document.currentScript&&document.currentScript.src)||location.href;
 (window.danzstakWordGroups||(window.danzstakWordGroups={}))[${json(group)}]={files,base};
 const file=files[normalize(saved||regional||document.documentElement.lang||'en')];
 if(file)document.write('<script src="'+new URL(file,base).href+'" defer><\\/script>');
})();
`;
  return { files, wordFiles, pick, skipped };
}
const groupTag = group => new RegExp(`<script src="assets/i18n-${group}\\.js\\?v=\\d+" defer></script>|<script src="assets/i18n-${group}-pick\\.js\\?v=\\d+"></script>`);

// Pages: the old i18n.js tag becomes the pick script then the core, both deferred-order safe.
const PAGE_TAG = /<script src="assets\/i18n\.js\?v=\d+" defer><\/script>|<script src="assets\/i18n-pick\.js\?v=\d+"><\/script>\s*<script src="assets\/i18n-core\.js\?v=\d+" defer><\/script>/;
function pages() {
  const out = [];
  const walk = dir => { for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = dir === "." ? entry.name : `${dir}/${entry.name}`;
    if (entry.isDirectory()) { if (!/^(node_modules|\.git|docs|browser-checks|infrastructure|apps|tools|scripts|assets)$/.test(entry.name)) walk(rel); }
    else if (rel.endsWith(".html") && PAGE_TAG.test(read(rel))) out.push(rel);
  } };
  walk(".");
  return out.sort();
}

function groupPages() {
  const out = [], any = new RegExp(GROUPS.map(group => groupTag(group).source).join("|"));
  const walk = dir => { for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = dir === "." ? entry.name : `${dir}/${entry.name}`;
    if (entry.isDirectory()) { if (!/^(node_modules|\.git|docs|browser-checks|infrastructure|apps|tools|scripts|assets)$/.test(entry.name)) walk(rel); }
    else if (rel.endsWith(".html") && any.test(read(rel))) out.push(rel);
  } };
  walk(".");
  return out.sort();
}

function plan() {
  const built = build(), changes = new Map();
  const want = (file, text) => { const now = fs.existsSync(path.join(root, file)) ? read(file) : null; if (now !== text) changes.set(file, text); };
  want("assets/i18n-core.js", built.core);
  want("assets/i18n-pick.js", built.pick);
  for (const [code, text] of Object.entries(built.files)) want(`assets/i18n-words.${code}.js`, text);
  const stale = fs.readdirSync(path.join(root, "assets")).filter(name => /^i18n-words\..+\.js$/.test(name) && !built.files[name.slice(11, -3)]);
  for (const [group, made] of Object.entries(built.groups)) {
    want(`assets/i18n-${group}-pick.js`, made.pick);
    for (const [code, text] of Object.entries(made.files)) want(`assets/i18n-${group}.${code}.js`, text);
    const prefix = `i18n-${group}.`;
    stale.push(...fs.readdirSync(path.join(root, "assets")).filter(name => name.startsWith(prefix) && name.endsWith(".js") && name !== `i18n-${group}.js` && !made.files[name.slice(prefix.length, -3)]));
  }
  const tags = `<script src="assets/i18n-pick.js?v=${version(built.pick)}"></script>\n<script src="assets/i18n-core.js?v=${version(built.core)}" defer></script>`;
  const pageTexts = new Map();
  for (const page of pages()) {
    const text = read(page), match = text.match(PAGE_TAG), indent = text.slice(text.lastIndexOf("\n", match.index) + 1, match.index);
    pageTexts.set(page, text.replace(PAGE_TAG, tags.replace("\n", `\n${/^\s*$/.test(indent) ? indent : ""}`)));
  }
  for (const page of groupPages()) if (!pageTexts.has(page)) pageTexts.set(page, read(page));
  for (const [page, text] of pageTexts) {
    let next = text;
    for (const [group, made] of Object.entries(built.groups)) next = next.replace(groupTag(group), `<script src="assets/i18n-${group}-pick.js?v=${version(made.pick)}"></script>`);
    want(page, next);
  }
  // The offline list: the core, the pick script and every words file (no ?v=: the worker fetches them fresh).
  const worker = read("service-worker.js");
  const listed = ["/assets/i18n-pick.js", "/assets/i18n-core.js", ...Object.keys(built.files).map(code => `/assets/i18n-words.${code}.js`)];
  let next = worker.replace(/"\/assets\/i18n\.js",\s*/, "").replace(/"\/assets\/i18n-(?:pick|core|words\.[\w-]+)\.js",\s*/g, "");
  next = next.replace(/"\/assets\/i18n-home\.js",/, `"/assets/i18n-home.js", ${listed.map(item => JSON.stringify(item)).join(", ")},`);
  if (!next.includes('"/assets/i18n-core.js"')) throw new Error("service-worker.js: cannot find /assets/i18n-home.js in the offline list");
  for (const [group, made] of Object.entries(built.groups)) {
    const items = [`/assets/i18n-${group}-pick.js`, ...Object.keys(made.files).map(code => `/assets/i18n-${group}.${code}.js`)].map(item => JSON.stringify(item)).join(", ");
    next = next.replace(new RegExp(`"/assets/i18n-${group}\\.(?!js")[\\w-]+\\.js",\\s*`, "g"), "");
    const anchor = new RegExp(`"/assets/i18n-${group}(?:-pick)?\\.js"`);
    if (!anchor.test(next)) throw new Error(`service-worker.js: cannot find /assets/i18n-${group}.js in the offline list`);
    next = next.replace(anchor, items);
  }
  want("service-worker.js", next);
  return { built, changes, stale };
}

if (require.main === module) {
  const check = process.argv.includes("--check");
  const { changes, stale, built } = plan();
  if (check) {
    if (changes.size || stale.length) { console.error(`Out of date: ${[...changes.keys(), ...stale.map(name => `assets/${name} (no longer made)`)].join(", ")}. Run: node scripts/make-i18n-split.cjs`); process.exit(1); }
    console.log(`i18n split up to date (${built.codes.length} words files, ${Object.values(built.groups).reduce((sum, made) => sum + Object.keys(made.files).length, 0)} group files).`);
  } else {
    for (const [file, text] of changes) fs.writeFileSync(path.join(root, file), text);
    for (const name of stale) fs.unlinkSync(path.join(root, "assets", name));
    // The new files' ?v= numbers and fingerprints (test-asset-versions.cjs).
    if (changes.size || stale.length) { const refused = require("./asset-versions.cjs").write(root); if (refused.length) console.log(refused.join("\n")); }
    console.log(`Wrote ${changes.size} file(s)${stale.length ? `, removed ${stale.length}` : ""}: ${[...changes.keys()].join(", ") || "nothing to change"}`);
  }
}
module.exports = { build, splitSource, version, GROUPS };
