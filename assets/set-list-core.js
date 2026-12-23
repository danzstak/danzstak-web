"use strict";
// Track lists for royalties: what the page, the tests and Sigmund's browser extension share (owner 2026-12-22).
// The society's facts carry the official page they were read on. Nothing here talks to a society.
((root, factory) => { const api = factory(); if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakSetLists = api; })(typeof self === "undefined" ? this : self, () => {
  const SOCIETIES = {
    bumastemra: {
      id: "bumastemra", name: "BumaStemra", portalName: "MijnBumaStemra", portalSection: "Live", country: "NL",
      portal: "https://mijn.bumastemra.nl", about: "https://bumastemra.nl/set-en-speellijsten/",
      accepts: { members: true, nonMembers: true }, methods: ["manual", "excel"],
      // Deadlines are shown only inside the member's own account ("Kalender"); no public date exists, so none is shown.
      deadline: null, deadlineSource: "https://bumastemra.nl/faq/waar-vind-ik-de-deadline-informatie/",
      checkedAt: "2026-12-22",
      // BumaStemra's own Excel file: its columns are not on the public page. Stays null until the template from inside the
      // portal is here; then fill in a mapping of the same shape as PLAIN below, and the page offers it by itself.
      excel: null
    }
  };
  // DanzStak's own layout, to read and copy from. It is not BumaStemra's file, and the page says so.
  const PLAIN = { file: "track-list", sheets: [{
    name: "Track list",
    cells: { A1: { text: "Event" }, B1: "event", A2: { text: "Date" }, B2: "date", A3: { text: "Venue" }, B3: "venue", A4: { text: "City" }, B4: "city", A5: { text: "Country" }, B5: "country", A6: { text: "Performer" }, B6: "performer" },
    headerRow: 8, columns: { A: ["No.", "position"], B: ["Title", "title"], C: ["Artist", "artist"], D: ["Writers", "writers"], E: ["Spotify", "spotify"] }
  }] };

  // Suggest a society only for a show in its own country.
  const societyFor = country => Object.values(SOCIETIES).find(society => society.country === country) || null;
  const missingWriters = list => (list?.tracks || []).filter(track => !track.writers).length;

  const xml = value => String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const columnNumber = letters => [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0);
  // A mapping (which field goes in which cell or column) → rows of { "B7": value }.
  function layOut(sheet, list) {
    const cells = {}, put = (at, value) => { if (value !== "" && value !== undefined && value !== null) cells[at] = value; };
    const pick = (spec, source) => typeof spec === "string" ? source[spec] : spec?.text ?? "";
    for (const [at, spec] of Object.entries(sheet.cells || {})) put(at, pick(spec, list));
    if (sheet.columns) {
      if (sheet.headerRow) for (const [column, [heading]] of Object.entries(sheet.columns)) put(column + sheet.headerRow, heading);
      const first = sheet.firstRow || (sheet.headerRow || 0) + 1;
      (list.tracks || []).forEach((track, index) => { for (const [column, [, field]] of Object.entries(sheet.columns)) put(column + (first + index), field in list && !(field in track) ? list[field] : ({ position: index + 1, ...track })[field]); });
    }
    return cells;
  }
  function sheetXml(cells) {
    const rows = new Map();
    for (const [at, value] of Object.entries(cells)) { const [, column, row] = /^([A-Z]{1,3})(\d+)$/.exec(at); if (!rows.has(+row)) rows.set(+row, []); rows.get(+row).push([column, value]); }
    // Text is written as text (inlineStr), never as a formula, whatever it starts with.
    const body = [...rows].sort((a, b) => a[0] - b[0]).map(([row, list]) => `<row r="${row}">${list.sort((a, b) => columnNumber(a[0]) - columnNumber(b[0])).map(([column, value]) => typeof value === "number" ? `<c r="${column}${row}"><v>${value}</v></c>` : `<c r="${column}${row}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`).join("")}</row>`).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="12" customWidth="1"/><col min="2" max="6" width="34" customWidth="1"/></cols><sheetData>${body}</sheetData></worksheet>`;
  }
  // The .xlsx itself (a zip of XML), made on this device. `fflate` is the zip library the page already carries.
  function toXlsx(list, mapping, fflate) {
    const text = value => fflate.strToU8(value), files = {}, sheets = mapping.sheets;
    sheets.forEach((sheet, index) => { files[`xl/worksheets/sheet${index + 1}.xml`] = text(sheetXml(layOut(sheet, list))); });
    const each = make => sheets.map((sheet, index) => make(sheet, index + 1)).join("");
    files["[Content_Types].xml"] = text(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${each((sheet, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)}</Types>`);
    files["_rels/.rels"] = text(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    files["xl/workbook.xml"] = text(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${each((sheet, n) => `<sheet name="${xml(sheet.name)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`);
    files["xl/_rels/workbook.xml.rels"] = text(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${each((sheet, n) => `<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`)}</Relationships>`);
    return fflate.zipSync(files);
  }
  const fileName = (list, mapping) => `${[mapping.file, list.date, list.venue].filter(Boolean).join(" ").normalize("NFKD").replace(/[^\p{L}\p{N}. -]+/gu, "").trim().replace(/\s+/g, "-").slice(0, 100)}.xlsx`;

  // A pasted or uploaded list: "Artist - Title" lines, or a table with a heading row (rekordbox, Serato and others export
  // these). A line it can't split keeps its words as the title, so nothing is lost and the member fixes it.
  const HEADS = { title: /^(track )?(title|name|titel|titre|titolo|título)$/i, artist: /^(track )?(artist|artiest|artiste|artista|künstler)s?$/i, writers: /^(composer|writer|songwriter|componist|compositeur|compositore|compositor)s?(\(s\))?$/i };
  function splitRow(line, mark) {
    const out = [""]; let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const c = line[i];
      if (c === '"') { if (quoted && line[i + 1] === '"') { out[out.length - 1] += '"'; i += 1; } else quoted = !quoted; }
      else if (c === mark && !quoted) out.push(""); else out[out.length - 1] += c;
    }
    return out.map(cell => cell.trim());
  }
  function readTracks(source, max = 200) {
    const lines = String(source || "").replace(/^\ufeff/, "").split(/\r\n|\r|\n/).map(line => line.replace(/\u0000/g, "")).filter(line => line.trim());
    for (const [index, line] of lines.slice(0, 5).entries()) for (const mark of ["\t", ";", ","]) {
      const heads = splitRow(line, mark), at = Object.fromEntries(Object.entries(HEADS).map(([field, test]) => [field, heads.findIndex(head => test.test(head))]));
      if (at.title < 0 || at.artist < 0) continue;
      return lines.slice(index + 1).map(row => { const cells = splitRow(row, mark), cell = field => at[field] < 0 ? "" : cells[at[field]] || ""; return { title: cell("title"), artist: cell("artist"), writers: cell("writers"), spotify: "" }; }).filter(track => track.title || track.artist).slice(0, max);
    }
    return lines.filter(line => !/^#/.test(line.trim())).map(line => {
      const clean = line.trim().replace(/^\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*[-–—]?\s*/, "").replace(/^\d{1,3}\s*[.)]\s+/, ""), cut = /\s+[-–—]\s+/.exec(clean);
      return cut ? { artist: clean.slice(0, cut.index).trim(), title: clean.slice(cut.index + cut[0].length).trim(), writers: "", spotify: "" } : { title: clean, artist: "", writers: "", spotify: "" };
    }).slice(0, max);
  }
  function decode(buffer) {
    const bytes = new Uint8Array(buffer), kind = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
    return new TextDecoder(kind).decode(bytes);
  }
  return { SOCIETIES, PLAIN, societyFor, missingWriters, layOut, toXlsx, fileName, readTracks, decode };
});
