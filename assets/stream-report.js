"use strict";
// Reads a streaming report on the artist's own device (owner 2026-12-25; docs/tasks/68-my-numbers.md, part 2). The file never
// leaves it. Money columns are found by their name and dropped here; what goes on is store, title, codes, country, period
// and units. No real export from any of the sites was at hand when this was written, so a column that isn't recognised is
// asked about, never guessed.
((root, factory) => { const api = factory(typeof module === "object" && module.exports ? require("./set-list-import.js") : root.danzstakSetListImport); if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakStreamReport = api; })(typeof self === "undefined" ? this : self, files => {
  const MOST = 60000000, MOST_ROWS = 400000, ACCEPT = ".csv,.tsv,.txt,.xlsx,.zip,text/csv,text/comma-separated-values,text/tab-separated-values,text/plain,application/zip,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/octet-stream";
  const plain = value => String(value ?? "").replace(/([a-z])([A-Z])/g, "$1 $2").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}$€£]+/gu, " ").trim();
  // The same squeeze as the server's (my-streams.mjs), so both see the same two lines as one.
  const squash = value => String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const FIELDS = ["units", "title", "period", "store", "isrc", "upc", "country", "artist", "album", "kind", "reported", "listeners"];
  const HEADS = {
    units: /^((net |total |number of |no of )?(quantity|units?|streams|plays|qty)( sold| streamed| net)?|streams downloads|units sold)$/, title: /^((track|song)( title| name)?|title|name)$/, album: /^(release|album|product)( title| name)?$/, artist: /^((track|song|release|album|primary) )?artists?( name)?$/,
    period: /^((sales?|usage|transaction|streaming|consumption) (month|period|date)|month|period|date|sales? periods?)$/, reported: /^((reporting|report|posted|statement|accounting) (date|month|period))$/, store: /^(store|partner|dsp|service|platform|retailer|channel|digital service provider|outlet)( name)?$/,
    country: /^((country|territory|region)( code| name)?|(country|territory) of sale|sales? (country|territory))$/, isrc: /^(optional )?isrc( code)?$/, upc: /^((optional |release |album )?(upc|ean)( code| ean)?|barcode|upc ean)$/, kind: /^((sales?|transaction|usage|delivery|consumption|distribution) types?|type)$/, listeners: /^listeners$/
  };
  // A name that speaks of money. Checked first: such a column can't be chosen for anything, not even by hand.
  const MONEY = /[$€£]|\b(earn\w*|royalt\w*|revenue|income|net sales|gross|prices?|payable|payments?|payout|paid|amount|currency|exchange|rate|subtotal|fees?|commission|withh\w*|percent\w*|split|balance|tax\w*|recoup\w*|usd|eur|gbp|cad|aud|cost|value|money|due|owed|advance)\b|\btotal$/;
  const money = head => { const name = plain(head); return MONEY.test(name) && !HEADS.units.test(name); };

  // ---- Out of the file ----
  function table(text) {
    const start = text.slice(0, 20000), first = start.split(/\r\n|\r|\n/).filter(line => line.trim()).slice(0, 15), count = mark => Math.max(0, ...first.map(line => line.split(mark).length));
    const mark = ["\t", ";", ","].map(sign => [sign, count(sign)]).sort((a, b) => b[1] - a[1])[0][0], rows = [];
    let row = [], cell = "", quoted = false, from = text.charCodeAt(0) === 0xfeff ? 1 : 0;
    const endRow = () => { row.push(cell); cell = ""; if (row.some(value => value.trim())) rows.push(row.map(value => value.trim())); row = []; };
    for (let i = from; i < text.length && rows.length <= MOST_ROWS; i += 1) {
      const c = text[i];
      if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false; }
      else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
      else if (c === mark) { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i += 1; endRow(); }
      else cell += c;
    }
    if (cell || row.length) endRow();
    return rows;
  }
  // → { rows } or { problem }
  async function open(name, buffer, loadZip) {
    if (buffer.byteLength > MOST) return { problem: "big" };
    let bytes = new Uint8Array(buffer), inner = name;
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) return { problem: "old-excel" };
    if (bytes[0] === 0x25 && bytes[1] === 0x50) return { problem: "pdf" };
    try {
      if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
        const zip = await loadZip(), names = []; zip.unzipSync(bytes, { filter: file => { names.push(file.name); return false; } });
        if (!names.some(entry => /^xl\//.test(entry))) {
          const reports = names.filter(entry => /\.(csv|tsv|txt|xlsx)$/i.test(entry) && !/(^|\/)(__MACOSX|\.)/.test(entry));
          if (reports.length !== 1) return { problem: reports.length ? "many" : "empty" };
          bytes = zip.unzipSync(bytes, { filter: file => file.name === reports[0] && file.originalSize < MOST })[reports[0]]; inner = reports[0];
          if (!bytes) return { problem: "big" };
        }
        if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
          const found = files.sheets(bytes, zip, MOST_ROWS).filter(rows => rows.length).map(rows => ({ rows, known: Object.keys(understand(rows, inner).columns).length }));
          return found.length ? { name: inner, rows: found.sort((a, b) => b.known - a.known || b.rows.length - a.rows.length)[0].rows } : { problem: "empty" };
        }
      }
      const rows = table(files.decode(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)));
      return rows.length > MOST_ROWS ? { problem: "big" } : rows.length > 1 && rows.some(row => row.length > 1) ? { name: inner, rows } : { problem: "empty" };
    } catch { return { problem: "empty" }; }
  }

  // ---- What its columns are ----
  function understand(rows, name = "") {
    let best = { score: -1, at: 0, columns: {} };
    rows.slice(0, 40).forEach((row, at) => {
      const columns = {}; row.forEach((head, index) => { if (money(head)) return; const words = plain(head), field = FIELDS.find(field => !(field in columns) && HEADS[field].test(words)); if (field) columns[field] = index; });
      const score = Object.keys(columns).length; if (score > best.score) best = { score, at, columns };
    });
    const heads = (rows[best.at] || []).map(head => String(head || "").trim()), names = heads.map(plain), has = (...wanted) => wanted.every(head => names.includes(head)), { columns } = best;
    const file = plain(name), day = "period" in columns && "listeners" in columns && !("title" in columns), songs = "title" in columns && "listeners" in columns && !("period" in columns);
    const source = day || songs || /spotify/.test(file) && !("store" in columns) ? "spotify" : has("reporting date", "sale month") || /distrokid/.test(file) ? "distrokid" : has("sales period", "store name") || has("tc song id") || /tunecore/.test(file) ? "tunecore" : /cd ?baby/.test(file) ? "cdbaby" : "";
    return { at: best.at, heads, columns, money: heads.map((head, index) => money(head) ? index : -1).filter(index => index >= 0), source, songs, window: /28/.test(file) ? "28" : /\b7 ?day/.test(file) ? "7" : /(12 ?month|1 ?year|365|last ?year)/.test(file) ? "365" : /\ball\b/.test(file) ? "all" : "" };
  }

  // ---- Dates. "10/11/2026" can be two days: the whole column decides, or the artist is asked. ----
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], two = value => String(value).padStart(2, "0"), year = value => value.length === 2 ? `20${value}` : value;
  const real = (y, m, d) => { const made = `${y}-${two(m)}-${two(d)}`, at = Date.parse(made); return /^(19[89]\d|20\d\d)$/.test(y) && !Number.isNaN(at) && new Date(at).toISOString().slice(0, 10) === made ? made : ""; };
  function orderOf(values) {
    let over = [false, false], ones = [true, true], any = false;
    for (const value of values) { const found = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(\D|$)/.exec(String(value).trim()); if (!found) continue; any = true; [1, 2].forEach(turn => { if (+found[turn] > 12) over[turn - 1] = true; if (+found[turn] !== 1) ones[turn - 1] = false; }); }
    return !any ? "none" : over[0] ? "day" : over[1] ? "month" : ones[1] && !ones[0] ? "month" : ones[0] && !ones[1] ? "day" : ones[0] ? "month" : "ask";
  }
  // → "2026-10" or "2026-10-14", "" when it isn't a date.
  function dateOf(value, order) {
    const words = String(value ?? "").trim(); let m;
    // Excel keeps a date as the number of days since 1900.
    if (/^\d{5}(\.\d+)?$/.test(words) && +words > 32000 && +words < 62000) return new Date((Math.floor(+words) - 25569) * 86400000).toISOString().slice(0, 10);
    if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(words))) return real(m[1], m[2], m[3]);
    if ((m = /^(\d{4})[-/. ]?M?(\d{1,2})$/i.exec(words))) return real(m[1], m[2], 1).slice(0, 7);
    if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(words))) return real(m[1], m[2], m[3]);
    if ((m = /^(\d{1,2})[-/.](\d{4})$/.exec(words))) return real(m[2], m[1], 1).slice(0, 7);
    if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/.exec(words))) return order === "day" ? real(year(m[3]), m[2], m[1]) : order === "month" ? real(year(m[3]), m[1], m[2]) : "";
    const named = word => MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1;
    if ((m = /^([A-Za-z]{3,9})\.?[-/ ,]+(\d{4}|\d{2})$/.exec(words)) && named(m[1])) return real(year(m[2]), named(m[1]), 1).slice(0, 7);
    if ((m = /^([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4})/.exec(words)) && named(m[1])) return real(m[3], named(m[1]), m[2]);
    if ((m = /^(\d{1,2})[- ]([A-Za-z]{3,9})\.?[- ](\d{4}|\d{2})/.exec(words)) && named(m[2])) return real(year(m[3]), named(m[2]), m[1]);
    return "";
  }
  // Whole numbers only: "0.0042" is somebody's money, not a stream.
  function wholeOf(value) {
    const words = String(value ?? "").trim().replace(/^\((.+)\)$/, "-$1");
    if (/^-?\d{1,3}([, '\u00a0\u202f]\d{3})+$/.test(words)) return Number(words.replace(/[^\d-]/g, ""));
    return /^-?\d+(\.0+)?$/.test(words) || /^-?\d(\.\d+)?E\+?\d{1,2}$/i.test(words) && Number.isInteger(Number(words)) ? Number(words) : null;
  }
  const kindOf = (type, store) => { const words = squash(type); if (/stream|subscri|ad support|play|view/.test(words)) return "streams"; if (/download|purchase|permanent|ringtone/.test(words)) return "downloads"; return /\bitunes\b(?! match)|download|bandcamp|beatport|traxsource|\bjuno\b|qobuz store/.test(squash(store)) ? "downloads" : "streams"; };
  const clip = (value, most) => String(value ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, most);

  // The lines to keep, one for each source, store, song, country, period and reporting day. The same file gives the same lines.
  // choice: { source, columns, order, window, to } → { buckets: Map(name → rows), lines, skipped, streams, downloads, from, to, need }
  function gather(rows, seen, choice) {
    const { source, columns } = choice, cell = (row, field) => field in columns && !seen.money.includes(columns[field]) ? row[columns[field]] ?? "" : "", body = rows.slice(seen.at + 1);
    const spotify = source === "spotify", songs = spotify && !("period" in columns), daily = spotify && !songs;
    const out = { buckets: new Map(), lines: 0, skipped: { units: 0, period: 0, title: 0 }, streams: 0, downloads: 0, from: "", to: "", tracks: 0, need: [] };
    if (!source) out.need.push("source");
    if (!("units" in columns)) out.need.push("units");
    if (!spotify && !("period" in columns)) out.need.push("period");
    if (!daily && !["title", "album", "isrc", "upc"].some(field => field in columns)) out.need.push("title");
    // A day-by-day file of one song looks like the artist's own total, and would be saved as all of their music.
    if (daily && !("listeners" in columns)) out.need.push("one-song");
    if (songs && !(choice.window && /^\d{4}-\d{2}-\d{2}$/.test(choice.to || ""))) out.need.push("window");
    const order = choice.order || orderOf(body.map(row => cell(row, "period"))), reportedOrder = choice.order || (value => value === "ask" ? order : value)(orderOf(body.map(row => cell(row, "reported"))));
    if (order === "ask") out.need.push("order");
    if (out.need.length) return out;
    const lines = new Map(), tracks = new Set();
    for (const row of body) {
      const units = wholeOf(cell(row, "units")), when = songs ? choice.to : dateOf(cell(row, "period"), order), title = clip(cell(row, "title") || cell(row, "album"), 200), isrc = clip(cell(row, "isrc"), 20).replace(/[\s-]/g, "").toUpperCase(), upc = clip(cell(row, "upc"), 20).replace(/[\s-]/g, "").replace(/\.0+$/, "");
      if (units === null) { out.skipped.units += 1; continue; }
      if (!units) continue; // nothing streamed: nothing to keep, nothing lost
      if (!when) { out.skipped.period += 1; continue; }
      const line = { store: spotify ? "Spotify" : clip(cell(row, "store"), 80), country: clip(cell(row, "country"), 40), isrc: /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc) ? isrc : "", upc: /^\d{8,14}$/.test(upc) ? upc : "", title: daily ? "" : title, artist: daily ? "" : clip(cell(row, "artist"), 160), reported: spotify ? "" : dateOf(cell(row, "reported"), reportedOrder), period: spotify ? when : when.slice(0, 7), units };
      if (!daily && !line.title && !line.isrc && !line.upc) { out.skipped.title += 1; continue; }
      if (daily && when.length !== 10) { out.skipped.period += 1; continue; }
      line.kind = spotify ? "streams" : kindOf(cell(row, "kind"), line.store);
      const song = line.isrc || line.upc || `${squash(line.title)}|${squash(line.artist)}`, key = JSON.stringify([line.kind, line.period, line.reported, squash(line.store), line.country, song]), had = lines.get(key);
      if (had) had.units += units; else lines.set(key, line);
      out.lines += 1; out[line.kind] += units; if (!daily) tracks.add(song);
      if (!out.from || when < out.from) out.from = when; if (!out.to || when > out.to) out.to = when;
    }
    for (const line of lines.values()) { if (!line.units) continue; const bucket = songs ? `songs-${choice.window}-${choice.to}` : daily ? `days-${line.period.slice(0, 7)}` : line.period; if (!out.buckets.has(bucket)) out.buckets.set(bucket, []); out.buckets.get(bucket).push(line); }
    out.tracks = tracks.size; return out;
  }
  return { open, table, understand, gather, orderOf, dateOf, wholeOf, kindOf, money, ACCEPT, FIELDS };
});
