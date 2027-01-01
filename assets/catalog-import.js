"use strict";
// Catalog upload for Royalties → Your songs (owner 29 Dec 2026: "I should be able to upload my catalog", "CVS or off is what I can download
// from bmi", "Pdf", "I am multiple artists on bmi", "It should make all the artists I am and separate the works. In BMI it's one big list",
// "creat them in royalties only", "that is my main artist"). A society's catalog file (CSV, Excel or PDF) is read on the member's device and
// let go; only the songs they choose are saved, on their own royalty sheet, each under the artist it belongs to. Nothing else is made.
// Society column names aren't published, so headings are read loosely; a number that can't be right (an IPI, an ISWC) is left empty rather
// than guessed, and shares are never invented.
((root, factory) => { const api = factory(); if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakCatalog = api; })(typeof self === "undefined" ? this : self, () => {
  const LIMITS = { songs: 500, writers: 20, bytes: 375000, stage: 300 }; // the server keeps 500 songs, 20 writers a song, 380,000 bytes and 300 letters of artist names
  const words = (value, max = 200) => String(value ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  const same = value => String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const plain = head => String(head ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

  // ---- CSV: quoted fields, a BOM, comma, semicolon or tab, and \r\n line ends. ----
  function csv(text) {
    const source = String(text ?? "").replace(/^\uFEFF/, ""), first = source.split(/\r?\n/).find(line => line.trim()) || "";
    const count = mark => first.split(mark).length - 1, mark = [",", ";", "\t"].reduce((best, next) => count(next) > count(best) ? next : best, ",");
    const rows = []; let row = [], cell = "", quoted = false;
    for (let at = 0; at < source.length; at++) {
      const char = source[at];
      if (quoted) { if (char === '"') { if (source[at + 1] === '"') { cell += '"'; at++; } else quoted = false; } else cell += char; continue; }
      if (char === '"' && cell.trim() === "") { cell = ""; quoted = true; } else if (char === mark) { row.push(cell); cell = ""; }
      else if (char === "\n" || char === "\r") { if (char === "\r" && source[at + 1] === "\n") at++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += char;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(cells => cells.some(value => String(value).trim()));
  }

  // ---- PDF: text pieces with their place on the page become rows, lined up under the heading row's columns. ----
  function lines(items) {
    const sorted = items.filter(item => String(item.str ?? "").trim()).map(item => ({ str: String(item.str), x: Number(item.x) || 0, y: Number(item.y) || 0, h: Math.max(4, Number(item.h) || 10), w: Number(item.w) > 0 ? Number(item.w) : 0 })).sort((a, b) => b.y - a.y || a.x - b.x), out = [];
    for (const item of sorted) { const line = out.at(-1); if (line && Math.abs(line.y - item.y) <= Math.max(2, Math.min(line.h, item.h) * 0.45)) line.items.push(item); else out.push({ y: item.y, h: item.h, items: [item] }); }
    for (const line of out) { // pieces close together are one cell
      const cells = [];
      for (const item of line.items.sort((a, b) => a.x - b.x)) {
        const cell = cells.at(-1), end = item.x + (item.w || item.str.length * item.h * 0.5); // the reader gives each piece's width; without it, a guess
        if (cell && item.x - cell.end < item.h * 0.9) { cell.str += (item.x - cell.end > item.h * 0.2 && !/\s$/.test(cell.str) && !/^\s/.test(item.str) ? " " : "") + item.str; cell.end = Math.max(cell.end, end); } else cells.push({ x: item.x, end, str: item.str });
      }
      line.cells = cells.map(cell => ({ x: cell.x, str: words(cell.str, 400) }));
    }
    return out;
  }
  const FOOTER = /^(page\s*\d+|\d+\s*(of|\/)\s*\d+$|printed\b|generated\b|confidential\b|copyright\b|©)/i;
  function pdfRows(pages) {
    const rows = []; let heads = null;
    for (const items of pages) for (const line of lines(items)) {
      const texts = line.cells.map(cell => cell.str), fields = texts.map(fieldOf);
      if (fields.includes("title") && fields.filter(Boolean).length >= 2) { const key = texts.map(plain).join("|"); if (!heads || heads.key !== key) { heads = { key, at: line.cells.map(cell => cell.x) }; rows.push(texts); } continue; }
      if (!heads || FOOTER.test(texts.join(" "))) continue;
      const row = heads.at.map(() => []);
      for (const cell of line.cells) { let column = 0; heads.at.forEach((x, index) => { if (cell.x >= x - line.h) column = index; }); row[column].push(cell.str); }
      rows.push(row.map(parts => parts.join(" ")));
    }
    return rows;
  }

  // ---- Headings ----
  const COLUMNS = [
    [/^(bmi|ascap|sesac|gmr|society|pro)?(work|song|composition)?(title|titlename|titles)$/, "title"],
    [/^(bmi|ascap|sesac|gmr|society|pro)?work(id|no|num|number|code)?$/, "work"], [/^(bmi|ascap|sesac|gmr|society|pro)?(title|song)(number|no|num|nr|id|code)$/, "work"], [/^(bmi|ascap|sesac)(song|title)?(id|no|num|number|code)$/, "work"],
    [/^iswc/, "iswc"],
    [/^(writer|participant|composer|party)?firstname/, "first"], [/^(writer|participant|composer|party)?(last|sur|family)name$/, "last"],
    [/^(writer|writers|songwriter|songwriters|composer|composers|writercomposer|writerscomposers|composerauthor|composersauthors|participant|participants|interestedparty|interestedparties|party|parties|shareholder|shareholders|name|rightsholder)(name|names)?$/, "name"],
    [/^(writer|participant|party|interestedparty)?(role|capacity|designation|type|roletype)(code)?$/, "role"], [/^(wtr|writer|writers)(pub|publisher)(indicator|ind|flag|code|type|role)?$/, "role"],
    [/^(writer|participant|party|interestedparty)?(ipi|cae|ipicae|caeipi)(name)?(no|num|number|nr)?$/, "ipi"], [/^(writer|participant|party|interestedparty)?ip(name)?(no|num|number|nr)$/, "ipi"],
    [/^(writer|participant|ownership|performance|perf|own|writers)?(share|shares|split|splits|percentage|percent|pct)(percent|percentage|pct)?$/, "share"], [/^ownership$/, "share"],
    [/^(recording|recordings|performing)?(artist|artists|performer|performers|performedby|recordedby|act|acts)(name|names)?$/, "artist"]
  ];
  function fieldOf(head) {
    const key = plain(head); if (!key || key.length > 40) return "";
    return COLUMNS.find(([shape]) => shape.test(key))?.[1] || "";
  }

  // ---- Names, roles, numbers ----
  const titleCase = value => value.toLowerCase().replace(/(^|[\s'’\-.])(\p{L})/gu, (all, before, letter) => before + letter.toUpperCase()).replace(/\bMc(\p{L})/gu, (all, letter) => `Mc${letter.toUpperCase()}`);
  const HONORIFIC = /(?<=^|[\s,])(MR|MRS|MS|DR|JR)\.?(?=$|[\s,])/gi;
  // "LAST FIRST M" (how BMI prints a writer), "Last, First" or "First Last".
  function nameOf(raw) {
    let text = words(raw, 200).replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s*\[[^\]]*\]\s*/g, " ").trim(); if (!text) return null;
    const bare = words(text.replace(HONORIFIC, " ").replace(/\s+,/g, ","), 200).replace(/^,\s*|,\s*$/g, ""); if (/\p{L}/u.test(bare)) text = bare; // "SMITH JOHN MR" is John Smith
    const shout = text === text.toUpperCase() && /\p{L}/u.test(text); if (shout) text = titleCase(text);
    let first = "", last = "";
    if (text.includes(",")) { const [before, ...after] = text.split(","); last = before.trim(); first = after.join(" ").trim(); }
    else { const parts = text.split(" "); if (parts.length === 1) last = parts[0]; else if (shout) { last = parts[0]; first = parts.slice(1).join(" "); } else { last = parts.at(-1); first = parts.slice(0, -1).join(" "); } }
    // printed: the name the way the file prints it (an artist name such as "DJ PALMA" stays "Dj Palma", not "Palma Dj").
    return { first: words(first, 100), last: words(last, 100), printed: words(text.includes(",") ? [first, last].filter(Boolean).join(" ") : text, 200) };
  }
  // ---- Titles: BMI prints them in capitals and turns every apostrophe into a space ("BABY DON T STOP", "SATAN S ANGEL"). ----
  const KEEP = new Set(["AI", "EXE", "CMD", "DJ", "MC", "VIP", "EP", "LP", "UK", "USA", "NYC", "TV", "OK", "BPM", "DNA", "FM", "SOS", "USB", "CPU", "HTML", "URL", "RIP", "NASA", "II", "III", "IV", "VI", "VII", "VIII", "IX", "XI", "XII", "XXX"]);
  function tidy(raw) {
    const text = words(raw, 200); if (!/\p{L}/u.test(text) || text !== text.toUpperCase()) return text; // only a title all in capitals
    const out = ` ${text} `.replace(/ (DON|CAN|WON|ISN|AIN|DIDN|DOESN|WASN|WEREN|AREN|COULDN|SHOULDN|WOULDN|HASN|HAVEN|HADN) T(?= )/g, " $1'T")
      .replace(/ I M(?= )/g, " I'M").replace(/ (I|YOU|WE|THEY|HE|SHE) LL(?= )/g, " $1'LL").replace(/ (I|YOU|WE|THEY) VE(?= )/g, " $1'VE").replace(/ I D(?= )/g, " I'D").replace(/ (YOU|WE|THEY) RE(?= )/g, " $1'RE")
      .replace(/ (\p{L}+) S(?= )/gu, " $1'S"); // a lone S after a word: "IT S", "AKIRA S ANTHEM"
    return out.trim().split(" ").map(word => KEEP.has(word) ? word : word.toLowerCase().replace(/^([^\p{L}\p{N}]*)(\p{L})/u, (all, before, letter) => before + letter.toUpperCase()).replace(/-(\p{L})/gu, (all, letter) => `-${letter.toUpperCase()}`)).join(" ");
  }
  // One cell may hold several writers: "SMITH JOHN / DOE JANE", "Smith, John; Doe, Jane", "SMITH JOHN, DOE JANE".
  function namesIn(raw) {
    const text = words(raw, 600); if (!text) return [];
    let parts = text.split(/\s*(?:;|\||\/|\s&\s|\sand\s)\s*/i).filter(Boolean);
    if (parts.length === 1) { const commas = text.split(","); if (commas.length > 2 || (commas.length === 2 && commas.every(part => part.trim().includes(" ")))) parts = commas.map(part => part.trim()).filter(Boolean); }
    return parts;
  }
  const PUBLISHER = /^(E|PA|AM|SE|ES|P|PUB|PUBLISHER|PUBLISHERS|ORIGINALPUBLISHER|SUBPUBLISHER|ADMIN|ADMINISTRATOR|INCOMEPARTICIPANT)$/;
  function roleOf(raw) {
    const key = same(raw); if (!key) return "CA";
    if (PUBLISHER.test(key) || /PUBLISH|ADMIN/.test(key)) return "";
    if (/^(C|AR|SR|COMPOSER|MUSIC|ARRANGER)$/.test(key)) return "C";
    if (/^(A|AD|SA|TR|AUTHOR|LYRICIST|LYRICS|WORDS|TRANSLATOR)$/.test(key)) return "A";
    return "CA";
  }
  const COMPANY = /\b(publishing|music|musik|songs|llc|inc|ltd|limited|corp|entertainment|records|productions|administration|gmbh)\b\.?$/i;
  const ipiOf = raw => { const text = String(raw ?? ""); if (/\d{3}-\d{2}-\d{4}/.test(text)) return ""; const digits = text.replace(/[\s.]/g, ""); return /^\d{9,11}$/.test(digits) ? digits : ""; };
  const iswcOf = raw => { const text = String(raw ?? "").replace(/[\s.-]/g, "").toUpperCase(); return /^T\d{10}$/.test(text) ? text : ""; };
  const shareOf = raw => { const text = String(raw ?? "").replace(/%/g, "").replace(",", ".").trim(); if (!/^\d+(\.\d+)?$/.test(text)) return null; const n = Math.round(Number(text) * 100) / 100; return n >= 0 && n <= 100 ? n : null; };
  const display = writer => [writer.first, writer.last].filter(Boolean).join(" ");
  const shown = writer => writer.printed || display(writer);
  const keyOf = writer => same(display(writer));
  const zero = value => String(value ?? "").replace(/^0+/, ""); // an IPI with or without its leading zeros

  // ---- One table (rows of cells) → works: one row a work, or one row a writer of a work (BMI's way). ----
  function worksIn(rows) {
    let at = -1, fields = null;
    for (let index = 0; index < Math.min(rows.length, 40); index++) { const found = rows[index].map(fieldOf); if (found.includes("title")) { at = index; fields = found.map((field, i) => found.indexOf(field) === i ? field : ""); break; } }
    if (!fields) return [];
    const col = name => fields.indexOf(name), get = (row, name) => col(name) < 0 ? "" : row[col(name)] ?? "", hasRole = col("role") >= 0, works = new Map(); let last = null;
    for (const row of rows.slice(at + 1)) {
      if (fieldOf(get(row, "title")) === "title" && row.map(fieldOf).filter(Boolean).length >= 2) continue; // the heading again, on a new page
      const original = words(get(row, "title")), title = tidy(original), work = words(get(row, "work"), 40), iswc = iswcOf(get(row, "iswc"));
      let entry;
      if (!title && !work) { if (!last) continue; entry = last; } // the next writer of the same work
      else { const key = work ? `w:${work}` : `t:${same(title)}:${iswc}`; entry = works.get(key); if (!entry) { entry = { title, original, work, iswc, artist: "", publisher: null, writers: [] }; works.set(key, entry); } last = entry; }
      if (!entry.title && title) { entry.title = title; entry.original = original; } if (!entry.iswc && iswc) entry.iswc = iswc;
      const artist = words(get(row, "artist")); if (artist && !same(entry.artist).includes(same(artist))) entry.artist = words(entry.artist ? `${entry.artist}, ${artist}` : artist, 200);
      const role = hasRole ? roleOf(get(row, "role")) : "CA";
      if (!role) { const printed = words(get(row, "name")); if (printed && !entry.publisher) entry.publisher = { name: printed === printed.toUpperCase() ? titleCase(printed).replace(/\b(Llc|Ltd|Bmi|Ascap|Sesac)\b/g, word => word.toUpperCase()) : printed, ipi: ipiOf(get(row, "ipi")) }; continue; } // a publisher is not a writer
      const share = shareOf(get(row, "share")), ipi = ipiOf(get(row, "ipi"));
      const found = col("last") >= 0 ? [{ first: words(get(row, "first"), 100), last: words(get(row, "last"), 100) }] : namesIn(get(row, "name")).map(nameOf).filter(Boolean), one = found.length === 1;
      for (const person of found) {
        if (!person.last && !person.first) continue;
        if (!hasRole && COMPANY.test(display(person))) continue; // a publisher, in a list without roles
        const writer = { first: person.last ? person.first : "", last: person.last || person.first, ipi: one ? ipi : "", role, share: one && share !== null ? share : 0, printed: person.printed || display(person) };
        const twin = entry.writers.find(other => keyOf(other) === keyOf(writer));
        if (twin) { if (!twin.ipi && writer.ipi) twin.ipi = writer.ipi; if (!twin.share && writer.share) twin.share = writer.share; continue; }
        entry.writers.push(writer);
      }
    }
    return [...works.values()].filter(entry => entry.title);
  }

  // One writer printed two ways: BMI adds the middle name, a distributor's statement often doesn't. Same last name, and one first name starts the other.
  const firstWords = writer => String(writer.first ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  function sameWriter(one, two) {
    if (keyOf(one) === keyOf(two)) return true;
    if (!same(one.last) || same(one.last) !== same(two.last)) return false;
    const a = firstWords(one), b = firstWords(two), [short, long] = a.length <= b.length ? [a, b] : [b, a];
    return short.length > 0 && short.every((word, at) => long[at] === word);
  }
  // The same people, when one file lists fewer of them: each writer of the shorter list is in the longer one.
  const sameWriters = (one, two) => { const [short, long] = one.length <= two.length ? [one, two] : [two, one]; return short.length > 0 && short.every(writer => long.some(other => sameWriter(writer, other))); };
  // What one file knows and the other doesn't (an IPI, a share) fills the gap; nothing already there is written over.
  function fillWriters(song, writers) { for (const writer of writers) { const twin = song.writers.find(other => sameWriter(other, writer)); if (!twin) continue; if (!twin.ipi && writer.ipi) twin.ipi = writer.ipi; if (!twin.share && writer.share) twin.share = writer.share; } }

  // ---- Loose titles (spec 109 step 2): one song from BMI's capitals, its 30-letter cut and the distributor's spelling. ----
  // "same": the letters and digits match. "maybe": a leading The/A/An apart, or one title stops at 30 letters where the other goes on.
  // A "maybe" is never merged on a guess: the artist says Same song or Different songs. A remix is its own song.
  const bare = key => key.replace(/^(THE|AN|A)(?=\p{L})/u, "");
  function loose(one, two) {
    const a = same(one), b = same(two); if (!a || !b) return "";
    if (a === b) return "same";
    const article = title => /^(the|an?)\s/i.test(words(title));
    if (article(one) !== article(two) && bare(a) === bare(b) && bare(a).length >= 4) return "maybe";
    const [short, long, raw] = a.length < b.length ? [a, b, one] : [b, a, two], cut = words(raw).length;
    if (short.length >= 12 && cut >= 24 && cut <= 30 && long.startsWith(short)) return "maybe";
    return "";
  }

  // ---- Several files → one list. The same title with the same writers is one work; with other writers it's kept twice. ----
  const writerKeys = writers => writers.map(keyOf).sort().join("|");
  function merge(lists) {
    const out = [], byKey = new Map(), byWork = new Map();
    for (const list of lists) for (const work of list) {
      // The society's work number first (BMI's TitleNumber), then the title as the file printed it with the same writers.
      const key = `${same(work.original || work.title)}#${writerKeys(work.writers)}`, byTitle = byKey.get(key), found = (work.work && byWork.get(same(work.work))) || (byTitle && !(byTitle.work && work.work && same(byTitle.work) !== same(work.work)) ? byTitle : null); // two work numbers are two works
      if (!found) { const copy = { ...work, writers: work.writers.map(writer => ({ ...writer })) }; byKey.set(key, copy); if (work.work) byWork.set(same(work.work), copy); out.push(copy); continue; }
      if (work.work && !byWork.has(same(work.work))) byWork.set(same(work.work), found);
      if (!found.iswc && work.iswc) found.iswc = work.iswc;
      if (work.artist && !same(found.artist).includes(same(work.artist))) found.artist = words(found.artist ? `${found.artist}, ${work.artist}` : work.artist, 200);
      for (const writer of work.writers) { const twin = found.writers.find(other => keyOf(other) === keyOf(writer)); if (twin && !twin.ipi && writer.ipi) twin.ipi = writer.ipi; if (twin && !twin.share && writer.share) twin.share = writer.share; }
    }
    return out;
  }

  // ---- The member's artist names, kept in "Artist and band names" (me.stage): the first one is the main artist. ----
  const stageNames = stage => String(stage || "").split(/[,;\n]/).map(name => words(name, 200)).filter(Boolean);
  const mainOf = me => stageNames(me?.stage)[0] || "";
  // The main artist first, then every other act, each once, as long as it fits the field.
  function withActs(stage, names, main) {
    const out = [], seen = new Set(), add = name => { const clean = words(name, 200), key = same(clean); if (!key || seen.has(key)) return; const next = [...out, clean].join(", "); if (next.length > LIMITS.stage) return; seen.add(key); out.push(clean); };
    add(main); for (const name of stageNames(stage)) add(name); for (const name of names) add(name);
    return out.join(", ");
  }

  // ---- Which names are the member's ----
  // Each writer name once, with how many works it's on. A name starts ticked when its IPI is the member's, or it is their legal name or one of
  // their artist names. The member ticks and unticks before anything is saved.
  function people(works, me = {}) {
    const found = new Map();
    for (const [index, work] of works.entries()) for (const writer of work.writers) { const key = keyOf(writer); if (!key) continue; const person = found.get(key) || { key, name: shown(writer), also: same(shown(writer)), ipis: new Set(), works: new Set() }; if (writer.ipi) person.ipis.add(writer.ipi); person.works.add(index); found.set(key, person); }
    const ipi = zero(me.ipi), mine = new Set(), stage = stageNames(me.stage).map(same), legal = same(`${me.first || ""} ${me.last || ""}`), reversed = same(`${me.last || ""} ${me.first || ""}`);
    for (const person of found.values()) if ((ipi && [...person.ipis].some(value => zero(value) === ipi)) || (legal && (person.key === legal || person.key === reversed)) || stage.includes(person.key) || stage.includes(person.also)) mine.add(person.key);
    // Every work in a member's own catalog has one of their names on it, so a work with none ticked yet gets a guess: the name on the most such
    // works (then on the most works in all). A co-writer can be guessed this way; the member unticks them.
    const left = new Set(works.map((work, index) => work.writers.length && !work.writers.some(writer => mine.has(keyOf(writer))) ? index : -1).filter(index => index >= 0));
    while (left.size) {
      let best = null, most = 0;
      for (const person of found.values()) { if (mine.has(person.key)) continue; const covers = [...person.works].filter(index => left.has(index)).length; if (covers > most || (covers === most && covers && person.works.size > best.works.size)) { best = person; most = covers; } }
      if (!best) break;
      mine.add(best.key); for (const index of best.works) left.delete(index);
    }
    return [...found.values()].map(person => ({ key: person.key, name: person.name, count: person.works.size, mine: mine.has(person.key) })).sort((a, b) => Number(b.mine) - Number(a.mine) || b.count - a.count || a.name.localeCompare(b.name));
  }

  // ---- The artist each work goes under: the file's own artist name if it has one, else the first of the member's names on it, else the
  // main artist. rename: { [same(name)]: newName }, so two spellings of one act become one by giving them the same name. ----
  // The member's own legal name is the main artist, not an act of its own; so is the one name ticked when
  // only one is and it isn't one of their artist names (a BMI catalog with one writer all goes under the main artist). With no main artist
  // known yet, that name is the act.
  function artists(works, mineKeys, { rename = {}, main = "", me = {} } = {}) {
    const mine = new Set(mineKeys), named = name => words(rename[same(name)] ?? name, 200), legal = [same(`${me.first || ""} ${me.last || ""}`), same(`${me.last || ""} ${me.first || ""}`)].filter(Boolean), acts = new Set([main, ...stageNames(me.stage)].map(same).filter(Boolean));
    const only = mine.size === 1 ? [...mine][0] : "", self = writer => Boolean(words(main)) && (legal.includes(keyOf(writer)) || (keyOf(writer) === only && !acts.has(only) && !acts.has(same(shown(writer)))));
    return works.map(work => {
      if (work.act) return { artist: named(work.act), also: [] }; // moved by the member
      const own = work.writers.filter(writer => mine.has(keyOf(writer)) && !self(writer));
      return { artist: work.artist ? named(work.artist) : own.length ? named(shown(own[0])) : words(main, 200), also: work.artist ? [] : own.slice(1).map(shown) };
    });
  }
  // The publisher on every work of the file, if it's one and the same: offered to the member, set only if they tap.
  function publisherOf(works) {
    const first = works[0]?.publisher; if (!first || !works.every(work => work.publisher && same(work.publisher.name) === same(first.name))) return null;
    return { name: words(first.name, 200), ipi: works.map(work => work.publisher.ipi).find(Boolean) || "" };
  }
  // Songs (or works) by artist: [{ name, key, items: [index] }], the main artist first, then the most songs; "" (no artist) last.
  function groups(names, main = "") {
    const out = new Map(), lead = same(main);
    names.forEach((name, index) => { const key = same(name); if (!out.has(key)) out.set(key, { name: words(name, 200), key, items: [] }); out.get(key).items.push(index); });
    return [...out.values()].sort((a, b) => Number(!a.key) - Number(!b.key) || Number(b.key === lead) - Number(a.key === lead) || b.items.length - a.items.length || a.name.localeCompare(b.name));
  }

  // ---- What would be added to the sheet, and what wouldn't, within the server's limits. ----
  function plan(works, { songs = [], mine = [], rename = {}, main = "", me = {}, pairs = {} } = {}) {
    const mineSet = new Set(mine), under = artists(works, mine, { rename, main, me }), next = songs.map(song => ({ ...song, writers: (song.writers || []).map(writer => ({ ...writer })) }));
    const result = { songs: next, added: [], filled: [], already: [], twice: [], cut: [], trimmed: [], also: [], maybe: [] };
    let bytes = JSON.stringify({ songs: next }).length;
    for (const [index, work] of works.entries()) {
      const artist = under[index].artist, writers = work.writers.slice(0, LIMITS.writers).map(writer => ({ first: writer.first, last: writer.last, ipi: writer.ipi, role: writer.role, share: writer.share, me: mineSet.has(keyOf(writer)) }));
      if (work.writers.length > LIMITS.writers) result.trimmed.push(work.title);
      if (under[index].also.length) result.also.push({ title: work.title, artist, also: under[index].also });
      let sameTitle = next.filter(song => same(song.title) === same(work.title) || same(song.title) === same(work.original));
      const keys = writerKeys(writers);
      if (!sameTitle.length) {
        const near = next.filter(song => loose(song.title, work.title) === "maybe" || (work.original && loose(song.title, work.original) === "maybe")), said = pairs[`${same(work.title)}~${same(near[0]?.title)}`];
        if (near.length === 1 && said === "same") { const song = near[0]; if (!song.writers.length && writers.length) { song.writers = writers; if (!song.iswc) song.iswc = work.iswc; if (!song.artist) song.artist = artist; result.filled.push(work.title); bytes = JSON.stringify({ songs: next }).length; } else result.already.push(work.title); continue; }
        if (near.length && said !== "apart") { result.maybe.push({ title: work.title, song: near[0].title, key: `${same(work.title)}~${same(near[0].title)}` }); continue; }
      }
      const twin = sameTitle.find(song => song.writers.length && (writerKeys(song.writers) === keys || sameWriters(song.writers, writers)));
      if (twin) { fillWriters(twin, writers); result.already.push(work.title); continue; }
      const empty = sameTitle.find(song => !song.writers.length); // a song brought in from My songs without its writers
      if (empty && writers.length) { empty.writers = writers; if (!empty.iswc) empty.iswc = work.iswc; if (!empty.artist) empty.artist = artist; result.filled.push(work.title); bytes = JSON.stringify({ songs: next }).length; continue; }
      if (sameTitle.length || works.some((other, at) => at !== index && same(other.original || other.title) === same(work.original || work.title) && !sameWriters(other.writers, work.writers) && writerKeys(other.writers) !== writerKeys(work.writers))) result.twice.push(work.title);
      const song = { title: words(work.title, 200), artist, release: "", year: "", isrc: "", iswc: work.iswc, writers }, cost = JSON.stringify(song).length + 1;
      if (next.length >= LIMITS.songs || bytes + cost > LIMITS.bytes) { result.cut.push(work.title); continue; }
      next.push(song); bytes += cost; result.added.push(work.title);
    }
    result.twice = [...new Set(result.twice)];
    return result;
  }

  // ---- A file of any kind → works, or why it couldn't be read. ----
  async function read(file, { sheets, fflate, pdf } = {}) {
    const name = String(file.name || ""), bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length > 20000000) return { works: [], problem: "big" };
    const head = String.fromCharCode(...bytes.slice(0, 8));
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) return { works: [], problem: "old-excel" };
    let tables = [];
    try {
      if (head.startsWith("%PDF") || /\.pdf$/i.test(name)) { const reader = await pdf(); tables = [pdfRows(await reader.pages(bytes, await fflate()))]; }
      else if (head.startsWith("PK")) tables = sheets(bytes, await fflate());
      else tables = [csv(new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : "utf-8").decode(bytes))];
    } catch { return { works: [], problem: "unread" }; }
    const works = merge(tables.map(worksIn));
    return works.length ? { works } : { works: [], problem: "empty" };
  }

  return { LIMITS, loose, sameWriter, csv, pdfRows, lines, fieldOf, nameOf, namesIn, roleOf, worksIn, merge, people, artists, groups, plan, tidy, publisherOf, read, keyOf, display, same, stageNames, mainOf, withActs,
    ACCEPT: ".csv,.xlsx,.pdf,.txt,.tsv,text/csv,text/comma-separated-values,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
});
