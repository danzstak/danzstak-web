"use strict";
// Reads the list a DJ's software exports, on the member's own device (owner 2026-12-22: "it should upload a exel file",
// "or txt from recordbox", "m3u8 too", then CSV, TXT, M3U, M3U8, NML, XML, JSON, HTML and PLS). A list only: audio is refused,
// and folder names in a playlist are used to match tracks and never kept.
((root, factory) => { const api = factory(); if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakSetListImport = api; })(typeof self === "undefined" ? this : self, () => {
  const MAX = 200, LONGEST = { title: 200, artist: 200, writers: 300, mix: 120, label: 120, bpm: 8, key: 12, length: 10, played: 20 };
  const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  const decodeText = value => String(value ?? "").replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, ten, hex, name) => { const code = ten ? Number(ten) : hex ? parseInt(hex, 16) : 0; return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ENTITIES[(name || "").toLowerCase()] ?? all; });
  const clean = value => (value === null || value === undefined || typeof value === "object" ? "" : String(value)).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  const clock = value => { const text = clean(value), seconds = /^\d+(\.\d+)?$/.test(text) ? Math.round(Number(text)) : 0; return seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : text; };
  const timeOfDay = seconds => Number(seconds) >= 0 && String(seconds).trim() ? `${String(Math.floor(seconds / 3600) % 24).padStart(2, "0")}:${String(Math.floor(seconds / 60) % 60).padStart(2, "0")}` : "";
  // One track. The remix belongs in the title, where a society looks for it; a title that already names it is left alone.
  function track(found) {
    const out = { title: "", artist: "", writers: "", spotify: "" };
    for (const [field, most] of Object.entries(LONGEST)) { const value = clean(found[field]).slice(0, most); if (value || field in out) out[field] = value; }
    if (out.bpm) { const speed = Number(out.bpm.replace(",", ".")); if (speed > 0) out.bpm = String(Math.round(speed * 10) / 10); else delete out.bpm; }
    if (out.length === "0:00") delete out.length;
    if (out.title && found.version && !out.title.toLowerCase().includes(clean(found.version).toLowerCase())) out.title = `${out.title} (${clean(found.version)})`.slice(0, 200);
    return out;
  }
  const real = tracks => tracks.filter(entry => entry.title || entry.artist);

  // ---- Tables: CSV, tab-separated text, Excel and HTML ----
  const HEADS = {
    title: /^((track|song) ?)?(title|name|titel|titre|titolo|título|titulo|song|stuk|brano)$/i, artist: /^(track ?|song ?)?(artist|artiest|artiste|artista|interpret|künstler|performer)( ?name)?s?$/i,
    writers: /^(composer|writer|songwriter|componist|compositeur|compositore|compositor|komponist|rechthebbende)s?n?(\(s\))?$/i, mix: /^(remixer|remix|remixed by)$/i, version: /^(mix|mix ?name|version)$/i, label: /^(record ?)?label$/i,
    bpm: /^(bpm|tempo)$/i, key: /^(key|musical key|key text|tonart|tonalité|tonalità|tonalidad)$/i, length: /^(length|duration|time|total time|songlength|länge|durée|durata|duración)$/i, played: /^(start ?time|played ?at|time ?played|last ?played ?time|played)$/i
  };
  function fromRows(rows, { loose = false } = {}) {
    for (const [index, row] of rows.slice(0, 40).entries()) {
      const heads = row.map(cell => clean(cell).replace(/^#+\s*/, "")), at = Object.fromEntries(Object.entries(HEADS).map(([field, test]) => [field, heads.findIndex(head => test.test(head))]));
      if (at.title < 0 || (at.artist < 0 && !(loose && row.filter(Boolean).length > 1))) continue;
      const cell = (cells, field) => at[field] < 0 ? "" : cells[at[field]];
      const found = rows.slice(index + 1).map(cells => ({ ...Object.fromEntries(Object.keys(HEADS).map(field => [field, cell(cells, field)])), length: clock(cell(cells, "length")) }));
      // Serato's first row is the session itself: its date stands in the name column and there is no artist.
      if (at.played >= 0 && found[0] && !clean(found[0].artist) && /^\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}/.test(clean(found[0].title))) found.shift();
      return real(found.map(track));
    }
    return null;
  }
  function splitRow(line, mark) {
    const out = [""]; let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const c = line[i];
      if (c === '"' && (quoted || !out[out.length - 1].trim())) { if (quoted && line[i + 1] === '"') { out[out.length - 1] += '"'; i += 1; } else quoted = !quoted; }
      else if (c === mark && !quoted) out.push(""); else out[out.length - 1] += c;
    }
    return out.map(cell => cell.trim());
  }

  // ---- Lines: "Artist - Title", with or without a number or a time in front ----
  const EXTENSION = /\.(mp3|wav|aiff?|flac|m4a|aac|ogg|wma|alac|mp4|stem\.mp4)$/i;
  const RULER = /^([-=_*\s]+|#.*|\d{4}[/.-]\d{1,2}[/.-]\d{1,2}|virtualdj.*history.*)$/i;
  function fromLine(line) {
    let text = clean(line), played = "";
    text = text.replace(/^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*[:\-–—]?\s*/, (all, time) => { played = time; return ""; }).replace(/^\d{1,3}\s*[.)]\s+/, "");
    const cut = /\s+[-–—]\s+/.exec(text), found = cut ? { artist: text.slice(0, cut.index), title: text.slice(cut.index + cut[0].length) } : { title: text };
    return track(/^([01]?\d|2[0-3]):\d{2}$/.test(played) ? { ...found, played } : found);
  }
  function fromPath(path) {
    let name = String(path || "").trim(); if (/^file:/i.test(name) || /%[\da-f]{2}/i.test(name)) try { name = decodeURIComponent(name); } catch { /* kept as it is */ }
    name = name.split(/[\\/]/).pop().replace(EXTENSION, ""); if (!/\s/.test(name)) name = name.replace(/_/g, " ");
    return fromLine(name.replace(/^\d{1,3}\s*[-–.]\s*(?=\S)/, ""));
  }
  function fromM3u(lines) {
    const out = []; let info = null;
    for (const line of lines) {
      const text = line.trim(), basic = /^#EXTINF:\s*(-?\d+(?:\.\d+)?)?[^,]*,(.*)$/i.exec(text), rich = /^#EXTVDJ:(.*)$/i.exec(text);
      if (rich) { const part = name => decodeText(new RegExp(`<${name}>([^<]*)</${name}>`, "i").exec(rich[1])?.[1]); info = track({ title: part("title"), artist: part("artist"), version: part("remix"), played: part("time"), length: clock(part("songlength")) }); }
      else if (basic && !info) { info = fromLine(basic[2]); if (Number(basic[1]) > 0) info.length = clock(basic[1]); }
      else if (text && !text.startsWith("#")) { out.push(info?.title ? info : fromPath(text)); info = null; }
    }
    if (info?.title) out.push(info);
    return real(out);
  }
  function fromPls(lines) {
    const rows = new Map();
    for (const line of lines) { const found = /^(File|Title|Length)(\d+)\s*=\s*(.*)$/i.exec(line.trim()); if (!found) continue; const row = rows.get(+found[2]) || {}; row[found[1].toLowerCase()] = found[3]; rows.set(+found[2], row); }
    return real([...rows].sort((a, b) => a[0] - b[0]).map(([, row]) => { const out = row.title ? fromLine(row.title) : fromPath(row.file); if (Number(row.length) > 0) out.length = clock(row.length); return out; }));
  }
  function readText(source) {
    const text = String(source || "").replace(/^\ufeff/, "").replace(/\u0000/g, ""), lines = text.split(/\r\n|\r|\n/).filter(line => line.trim());
    if (/^#EXT(M3U|INF|VDJ)/im.test(text)) return fromM3u(lines);
    if (/^\s*\[playlist\]/i.test(text)) return fromPls(lines);
    for (const mark of ["\t", ";", ","]) if (lines.slice(0, 40).some(line => line.includes(mark))) { const table = fromRows(lines.map(line => splitRow(line, mark))); if (table) return table; }
    const kept = lines.filter(line => !RULER.test(line.trim()));
    return real(kept.map(line => EXTENSION.test(line.trim()) || /^([a-z]:\\|\/|file:)/i.test(line.trim()) ? fromPath(line) : fromLine(line)));
  }

  // ---- XML: rekordbox's library file and Traktor's NML. Read tag by tag, so a big library stays quick. ----
  function* tags(text) {
    const next = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g; let found;
    while ((found = next.exec(text))) { const raw = found[3]; yield { close: found[1] === "/", name: found[2], self: found[4] === "/", get: name => { const hit = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(raw); return hit ? decodeText(hit[1] ?? hit[2]) : ""; } }; }
  }
  // A library with playlists: the member picks the night. A whole library with none is not a set.
  function choose(lists, library) { const full = lists.filter(list => list.tracks.length); return full.length ? { lists: full } : library.length && library.length <= MAX ? { lists: [{ name: "", tracks: library }] } : { lists: [], problem: library.length ? "library" : "" }; }
  function fromRekordbox(text) {
    const byId = new Map(), byPlace = new Map(), library = [], lists = [], open = [];
    for (const tag of tags(text)) {
      if (tag.name === "NODE") { if (tag.close) { open.pop(); continue; } const list = { name: clean(tag.get("Name")), tracks: [] }; if (tag.get("Type") === "1") lists.push(list); if (!tag.self) open.push(list); continue; }
      if (tag.name !== "TRACK" || tag.close) continue;
      const key = tag.get("Key");
      if (key && open.length) { const found = byId.get(key) || byPlace.get(key); if (found) open[open.length - 1].tracks.push(found); continue; }
      const found = track({ title: tag.get("Name"), artist: tag.get("Artist"), writers: tag.get("Composer"), version: tag.get("Mix"), mix: tag.get("Remixer"), label: tag.get("Label"), bpm: tag.get("AverageBpm"), key: tag.get("Tonality"), length: clock(tag.get("TotalTime")) });
      if (!found.title) continue;
      library.push(found); byId.set(tag.get("TrackID"), found); byPlace.set(tag.get("Location"), found);
    }
    return choose(lists, library);
  }
  function fromTraktor(text) {
    const byPlace = new Map(), library = [], lists = []; let entry = null, node = "", list = null, item = null;
    for (const tag of tags(text)) {
      const name = tag.name;
      if (name === "NODE" && !tag.close) node = clean(tag.get("NAME"));
      else if (name === "PLAYLIST") { list = tag.close ? null : { name: node, tracks: [] }; if (list) lists.push(list); }
      else if (list) {
        if (name === "PRIMARYKEY" && !tag.close) { item = byPlace.get(tag.get("KEY")); if (item) { item = { ...item }; list.tracks.push(item); } }
        else if (name === "EXTENDEDDATA" && !tag.close && item) { const at = timeOfDay(tag.get("STARTTIME")); if (at) item.played = at; if (tag.get("PLAYEDPUBLIC")) item.heard = tag.get("PLAYEDPUBLIC") === "1"; }
      } else if (name === "ENTRY") {
        if (!tag.close) entry = { title: tag.get("TITLE"), artist: tag.get("ARTIST"), place: "" };
        if ((tag.close || tag.self) && entry) { const found = track(entry); if (found.title) { library.push(found); byPlace.set(entry.place, found); } entry = null; }
      } else if (entry && !tag.close) {
        if (name === "LOCATION") entry.place = tag.get("VOLUME") + tag.get("DIR") + tag.get("FILE");
        else if (name === "INFO") Object.assign(entry, { label: tag.get("LABEL"), version: tag.get("MIX"), mix: tag.get("REMIXER"), key: tag.get("KEY"), length: clock(tag.get("PLAYTIME")) });
        else if (name === "TEMPO") entry.bpm = tag.get("BPM");
      }
    }
    // Traktor's history also holds tracks that were only cued. Where it says which ones the room heard, only those count.
    for (const one of lists) { const heard = one.tracks.some(track => track.heard); one.tracks = one.tracks.filter(track => !heard || track.heard).map(({ heard: drop, ...track }) => track); }
    return choose(lists, library);
  }
  function fromHtml(text) {
    const plain = part => clean(decodeText(part.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, ""))), body = text.replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, "");
    const rows = [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)(?=<\/tr>|<tr\b|<\/table>)/gi)].map(row => [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)(?=<\/t[dh]>|<t[dh]\b|$)/gi)].map(cell => plain(cell[1])));
    return fromRows(rows, { loose: true }) || (rows.length ? fromCells(rows) : readText([...body.matchAll(/<(?:li|p|div)\b[^>]*>([\s\S]*?)<\/(?:li|p|div)>/gi)].map(item => plain(item[1])).join("\n")));
  }
  // No headings: one cell is a line; two are the artist and the title. A number in front is the running order.
  const fromCells = rows => real(rows.map(row => { const cells = row.map(clean).filter(Boolean); if (cells.length > 1 && /^\d{1,3}\.?$/.test(cells[0])) cells.shift(); return cells.length < 2 ? fromLine(cells[0] || "") : track({ artist: cells[0], title: cells[1] }); }));
  function fromJson(text) {
    let data; try { data = JSON.parse(text); } catch { return { lists: [] }; }
    const lists = [], word = value => Array.isArray(value) ? value.map(word).filter(Boolean).join(", ") : value && typeof value === "object" ? word(value.name ?? value.title ?? "") : clean(value);
    (function walk(value, name, depth) {
      if (!value || typeof value !== "object" || depth > 8 || lists.length > 500) return;
      if (Array.isArray(value)) {
        const rows = value.filter(item => item && typeof item === "object").map(item => { const source = item.track && typeof item.track === "object" ? item.track : item, found = {}; for (const [key, inside] of Object.entries(source)) { const spaced = key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " "); for (const [field, test] of Object.entries(HEADS)) if (!found[field] && test.test(spaced)) found[field] = word(inside); } return found; });
        const tracks = real(rows.filter(row => row.title && row.artist).map(track)); if (tracks.length) { lists.push({ name, tracks }); return; }
      }
      for (const [key, inside] of Object.entries(value)) walk(inside, Array.isArray(value) ? name : clean(value.name || value.title || "") || name || (Array.isArray(data) ? "" : key), depth + 1);
    })(data, "", 0);
    return { lists };
  }

  // ---- Excel (.xlsx): a zip of XML. Only the words and the sheets are opened. ----
  // Every sheet as plain rows. My Numbers reads its reports with it too (stream-report.js).
  function sheets(bytes, fflate, most = 5000) {
    const files = fflate.unzipSync(bytes, { filter: file => /^xl\/(sharedStrings\.xml|worksheets\/[^/]+\.xml)$/i.test(file.name) && file.originalSize < 40000000 }), text = name => fflate.strFromU8(files[name]);
    const words = part => decodeText([...part.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "").matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(found => found[1]).join(""));
    const shared = files["xl/sharedStrings.xml"] ? [...text("xl/sharedStrings.xml").matchAll(/<(?:\w+:)?si(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?si>/g)].map(found => words(found[1])) : [];
    const number = letters => [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0);
    return Object.keys(files).filter(name => /worksheets/.test(name)).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).map(name => {
      const rows = [...text(name).matchAll(/<(?:\w+:)?row\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)].slice(0, most).map(row => {
        const cells = [];
        for (const cell of (row[1] || "").matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
          const at = /\br="([A-Z]{1,3})\d+"/.exec(cell[1]), kind = /\bt="(\w+)"/.exec(cell[1])?.[1], inside = cell[2] || "", raw = /<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(inside)?.[1] ?? "";
          cells[at ? number(at[1]) - 1 : cells.length] = kind === "s" ? shared[Number(raw)] ?? "" : kind === "inlineStr" ? words(inside) : decodeText(raw);
        }
        return Array.from(cells, cell => cell ?? "");
      });
      return rows;
    });
  }
  function fromExcel(bytes, fflate) {
    const lists = sheets(bytes, fflate).map(rows => ({ table: fromRows(rows, { loose: true }), rows }));
    const table = lists.map(list => list.table).filter(Boolean).sort((a, b) => b.length - a.length)[0];
    return table || fromCells(lists.find(list => list.rows.length)?.rows || []);
  }

  function decode(buffer) {
    const bytes = new Uint8Array(buffer), kind = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : bytes[1] === 0 && bytes[3] === 0 ? "utf-16le" : "";
    if (kind) return new TextDecoder(kind).decode(bytes);
    // An older playlist in Windows letters isn't valid UTF-8, and would lose its accents.
    try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return new TextDecoder("windows-1252").decode(bytes); }
  }
  // → { lists: [{ name, tracks }], problem }. More than one list means a library: the member says which night it was.
  async function read(name, buffer, loadZip) {
    const bytes = new Uint8Array(buffer), head = String.fromCharCode(...bytes.slice(0, 12));
    if (EXTENSION.test(name) || /^(ID3|RIFF|FORM|fLaC|OggS)/.test(head) || head.slice(4, 8) === "ftyp" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && bytes[1] !== 0xfe)) return { lists: [], problem: "audio" };
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) return { lists: [], problem: "old-excel" };
    const one = tracks => ({ lists: tracks.length ? [{ name: "", tracks: tracks.slice(0, MAX) }] : [] });
    if (head.startsWith("PK")) { try { return one(fromExcel(bytes, await loadZip())); } catch { return { lists: [] }; } }
    const text = decode(buffer), start = text.replace(/^\ufeff/, "").trimStart().slice(0, 2000);
    const found = /<DJ_PLAYLISTS\b/i.test(start) ? fromRekordbox(text) : /<NML\b/i.test(start) ? fromTraktor(text) : /^[[{]/.test(start) && !/^\[(playlist|\d)/i.test(start) ? fromJson(text) : /<(!doctype html|html|table|body)\b/i.test(start) ? one(fromHtml(text)) : one(readText(text));
    return { ...found, lists: found.lists.map(list => ({ ...list, tracks: list.tracks.slice(0, MAX) })) };
  }
  const ACCEPT = ".xlsx,.csv,.txt,.tsv,.m3u,.m3u8,.nml,.xml,.json,.html,.htm,.pls,text/csv,text/comma-separated-values,text/plain,text/xml,application/xml,application/json,text/html,audio/x-mpegurl,audio/mpegurl,application/vnd.apple.mpegurl,audio/x-scpls,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/octet-stream";
  return { read, readText, decode, sheets, ACCEPT, MAX };
});
