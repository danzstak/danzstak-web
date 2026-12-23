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
      // The same tabs, cells and headings as the sheet BumaStemra publishes (below), without its logo.
      excel: null, excelSource: "https://bumastemra.nl/app/uploads/2023/03/Buma-opgave-live-uitvoeringen.xlsx"
    },
    // BMI Live: BMI's own songwriters report shows they performed in the US. ASCAP, SESAC and GMR writers use their own society.
    bmi: {
      id: "bmi", name: "BMI", portalName: "BMI Live", portalSection: "", country: "US",
      portal: "https://www.bmi.com/special/bmi_live", about: "https://www.bmi.com/faq/category/bmi_live",
      accepts: { members: true, nonMembers: false }, methods: ["manual"], ask: ["time", "address"],
      // The last submission day BMI's own table gives for each quarter of shows. A quarter that isn't here shows no date.
      deadline: { "2026-Q2": "2026-12-21", "2026-Q3": "2027-03-31", "2026-Q4": "2027-06-30", "2027-Q1": "2027-09-30" }, deadlineSource: "https://www.bmi.com/special/bmi_live",
      checkedAt: "2026-12-22", excel: null
    }
  };
  const lastDay = (society, date) => /^\d{4}-\d{2}/.test(date || "") ? society?.deadline?.[`${date.slice(0, 4)}-Q${Math.ceil(Number(date.slice(5, 7)) / 3)}`] || "" : "";
  // Read from that sheet on 22 Dec 2026: the show on "Speellijst Nederland", row 18; the works on "Repertoire A", from row 6.
  // The member's own name, address, email, phone and member number are left empty for them: DanzStak doesn't ask for those.
  const label = text => ({ text }), ABOUT = ["Naam uitvoerend artiest", "Speelperiode", "Ingevuld door", "Adres", "Postcode & plaats", "E-mail", "Telefoon", "Buma / Stemra relatienummer", "Aantal optredens"];
  const across = (first, row, headings) => Object.fromEntries(headings.map((heading, index) => [String.fromCharCode(first.charCodeAt(0) + index) + row, label(heading)]));
  const showSheet = (name, title, headings, cells = {}) => ({
    name, widths: [4, 13, 30, 32, 24, 24, 24, 24, 26, 26, 24], table: { row: 17, from: "B", to: String.fromCharCode(65 + headings.length) },
    cells: { D1: label(title), ...Object.fromEntries(ABOUT.map((text, index) => [`C${index + 3}`, label(text)])), B15: label("Rapportage uitvoeringen / optredens:"), ...across("B", 17, headings), ...cells }
  });
  const works = (code, more = {}) => ({ name: `Repertoire ${code}`, widths: [4, 44, 52], cells: { B3: label("Setlist code:"), C3: { value: code }, B4: label("Naam uitvoerend artiest"), ...(more.columns ? { C4: "performer" } : { ...across("B", 5, ["Titel", "Rechthebbenden"]) }) }, table: { row: 5, from: "B", to: "C" }, ...more });
  SOCIETIES.bumastemra.excel = { file: "BumaStemra", sheets: [
    showSheet("Speellijst Nederland", "Buma rapportage live-uitvoeringen Nederland", ["Datum", "Naam festival", "Locatie", "Plaats", "Ontvangen uitkoopsom / gage (ex BTW)", "Repertoire A - B - C - D ", "Contractant", "E-mailadres contractant", "Extra info (optie)"],
      { D3: "performer", D4: { date: "date" }, D11: { value: 1 }, B18: { date: "date" }, C18: list => list.event === list.venue ? "" : list.event, D18: "venue", E18: "city", G18: { value: "A" } }),
    works("A", { headerRow: 5, columns: { B: ["Titel", "title"], C: ["Rechthebbenden", "writers"] } }), works("B"), works("C"), works("D"),
    showSheet("Speellijst Buitenland", "Buma rapportage live-uitvoeringen Buitenland", ["Datum", "Naam festival", "Locatie", "Plaats", "Land", "Ontvangen uitkoopsom / gage (ex BTW)", "Repertoire A - B - C - D ", "Contractant", "E-mailadres contractant", "Extra info (optie)"])
  ] };
  // To copy into BMI Live, which takes no file: the performance BMI asks for, then the works under the headings of the
  // performance form BMI publishes. The work number is the member's to add.
  SOCIETIES.bmi.excel = { file: "BMI-Live", sheets: [{
    name: "BMI Live", widths: [44, 44, 18, 34],
    cells: { A1: label("Artist"), B1: "performer", A2: label("Performance date"), B2: { date: "date" }, A3: label("Start time"), B3: "time", A4: label("Venue name"), B4: "venue", A5: label("Address"), B5: "address", A6: label("City"), B6: "city", A7: label("Country"), B7: "country" },
    headerRow: 9, table: { row: 9, from: "A", to: "D" }, columns: { A: ["Composition performed", "title"], B: ["Composer/Author", "writers"], C: ["BMI Work #", "work"], D: ["Artist (for a cover)", "artist"] }
  }] };
  // DanzStak's own layout, to read and copy from. It is not BumaStemra's file, and the page says so.
  const PLAIN = { file: "track-list", sheets: [{
    name: "Track list",
    cells: { A1: { text: "Event" }, B1: "event", A2: { text: "Date" }, B2: "date", A3: { text: "Venue" }, B3: "venue", A4: { text: "City" }, B4: "city", A5: { text: "Country" }, B5: "country", A6: { text: "Performer" }, B6: "performer" },
    headerRow: 8, table: { row: 8, from: "A", to: "E" }, columns: { A: ["No.", "position"], B: ["Title", "title"], C: ["Artist", "artist"], D: ["Writers", "writers"], E: ["Spotify", "spotify"] }
  }] };

  // Suggest a society only for a show in its own country.
  const societyFor = country => Object.values(SOCIETIES).find(society => society.country === country) || null;
  const missingWriters = list => (list?.tracks || []).filter(track => !track.writers).length;

  const xml = value => String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const columnNumber = letters => [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0);
  const dayNumber = value => { const at = Date.parse(`${value}T00:00:00Z`); return Number.isFinite(at) ? at / 86400000 + 25569 : ""; };
  // A mapping (which field goes in which cell or column) → cells of { "B7": value }. A date is written as a real Excel date.
  function layOut(sheet, list) {
    const cells = {}, put = (at, value) => { if (value !== "" && value !== undefined && value !== null) cells[at] = value; };
    const pick = (spec, source) => typeof spec === "function" ? spec(source) : typeof spec === "string" ? source[spec] : spec?.date ? dayNumber(source[spec.date]) : spec?.value ?? spec?.text ?? "";
    for (const [at, spec] of Object.entries(sheet.cells || {})) put(at, pick(spec, list));
    if (sheet.columns) {
      if (sheet.headerRow) for (const [column, [heading]] of Object.entries(sheet.columns)) put(column + sheet.headerRow, heading);
      const first = sheet.firstRow || (sheet.headerRow || 0) + 1;
      (list.tracks || []).forEach((track, index) => { for (const [column, [, field]] of Object.entries(sheet.columns)) put(column + (first + index), field in list && !(field in track) ? list[field] : ({ position: index + 1, ...track })[field]); });
    }
    return cells;
  }
  // Looks: 1 a label, 2 a table's heading, 3 a table's cell, 4 a date in a table, 5 a date.
  function sheetXml(cells, sheet) {
    const rows = new Map(), table = sheet.table, add = (column, row, value) => { if (!rows.has(row)) rows.set(row, new Map()); rows.get(row).set(column, value); };
    for (const [at, value] of Object.entries(cells)) { const [, column, row] = /^([A-Z]{1,3})(\d+)$/.exec(at); add(column, +row, value); }
    if (table) {
      const last = Math.max(table.row + 1, ...rows.keys());
      for (let row = table.row; row <= last; row += 1) for (let n = columnNumber(table.from); n <= columnNumber(table.to); n += 1) { const column = String.fromCharCode(64 + n); if (!rows.get(row)?.has(column)) add(column, row, ""); }
    }
    const look = (column, row) => { const spec = sheet.cells?.[column + row], date = Boolean(spec?.date); return table && row >= table.row ? row === table.row ? 2 : date ? 4 : 3 : date ? 5 : spec?.text ? 1 : 0; };
    // Text is written as text (inlineStr), never as a formula, whatever it starts with.
    const cell = (column, row, value) => { const head = `<c r="${column}${row}"${look(column, row) ? ` s="${look(column, row)}"` : ""}`; return value === "" ? `${head}/>` : typeof value === "number" ? `${head}><v>${value}</v></c>` : `${head} t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`; };
    const body = [...rows].sort((a, b) => a[0] - b[0]).map(([row, list]) => `<row r="${row}">${[...list].sort((a, b) => columnNumber(a[0]) - columnNumber(b[0])).map(([column, value]) => cell(column, row, value)).join("")}</row>`).join("");
    const widths = (sheet.widths || [12, 34, 34, 34, 34]).map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${widths}</cols><sheetData>${body}</sheetData></worksheet>`;
  }
  const line = side => `<${side} style="thin"><color rgb="FFB5B5B0"/></${side}>`;
  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEDEA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${["left", "right", "top", "bottom"].map(line).join("")}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="14" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf></cellXfs></styleSheet>`;
  // The .xlsx itself (a zip of XML), made on this device. `fflate` is the zip library the page already carries.
  function toXlsx(list, mapping, fflate) {
    const text = value => fflate.strToU8(value), files = {}, sheets = mapping.sheets;
    sheets.forEach((sheet, index) => { files[`xl/worksheets/sheet${index + 1}.xml`] = text(sheetXml(layOut(sheet, list), sheet)); });
    const each = make => sheets.map((sheet, index) => make(sheet, index + 1)).join("");
    files["[Content_Types].xml"] = text(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${each((sheet, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)}</Types>`);
    files["_rels/.rels"] = text(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    files["xl/workbook.xml"] = text(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${each((sheet, n) => `<sheet name="${xml(sheet.name)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`);
    files["xl/_rels/workbook.xml.rels"] = text(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${each((sheet, n) => `<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`)}<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    files["xl/styles.xml"] = text(STYLES);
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
  // ---- My songs: the member's own registered titles, saved once (owner 2026-12-22: "I have 70+tracks in there") ----
  // "Don't Stop", "DON T STOP" and "dont-stop" are one song: societies write titles without marks.
  const songKey = title => String(title || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, "");
  // BMI's catalog export has one row per writer and publisher. Only the title, work number and writers are read: the
  // shares, publishers and IPI numbers in the file are never kept. Anything else is a plain list, one title per line.
  const clean = value => String(value || "").replace(/\s+/g, " ").trim();
  function readSongs(source, max = 2000) {
    const lines = String(source || "").replace(/^\ufeff/, "").split(/\r\n|\r|\n/).filter(line => line.trim()), songs = new Map();
    const add = (id, title, work = "", writer = "") => { if (!title || !songKey(title)) return; if (!songs.has(id)) { if (songs.size >= max) return; songs.set(id, { title: title.slice(0, 200), work, writers: [] }); } const song = songs.get(id); if (writer && !song.writers.includes(writer)) song.writers.push(writer); };
    for (const [index, line] of lines.slice(0, 5).entries()) for (const mark of [",", ";", "\t"]) {
      const heads = splitRow(line, mark).map(head => head.toLowerCase().replace(/[^a-z]/g, "")), at = name => heads.indexOf(name), title = at("title");
      if (title < 0 || heads.length < 2) continue;
      const work = at("titlenumber"), role = at("wtrpubindicator"), who = role < 0 ? heads.findIndex(head => /^(composer|writer|songwriter)s?$/.test(head)) : at("participant");
      for (const row of lines.slice(index + 1)) { const cells = splitRow(row, mark), cell = n => n < 0 ? "" : clean(cells[n]), number = /^\d{1,15}$/.test(cell(work)) ? cell(work) : ""; add(number || songKey(cell(title)), cell(title), number, role < 0 || cell(role).toUpperCase() === "W" ? cell(who).replace(/ (MR|MRS|MS|MISS|DR)$/i, "") : ""); }
      return [...songs.values()].map(song => ({ ...song, writers: song.writers.join(", ").slice(0, 300) }));
    }
    // Copied from the society's page: its heading and the word next to each title go.
    for (const line of lines) { const title = clean(line).replace(/\s+(registered|pending)$/i, ""); if (!/^(title( status)?|status|registered|pending)$/i.test(title)) add(songKey(title), title); }
    return [...songs.values()].map(song => ({ ...song, writers: "" }));
  }
  // BMI Live's own order: the songs to tick under Catalog, A to Z as BMI writes them; then Covers. A track by the act
  // itself that isn't among the saved songs is set apart, because it may not be registered yet.
  function sortForPortal(list, songs) {
    const known = new Map((songs || []).map(song => [songKey(song.title), song])), act = songKey(list.performer), out = { catalog: [], covers: [], unlisted: [] }, seen = new Set();
    for (const track of list.tracks || []) {
      const key = songKey(track.title), song = known.get(key);
      if (song) { if (!seen.has(key)) out.catalog.push({ ...track, title: song.title, writers: track.writers || song.writers, work: song.work }); seen.add(key); }
      else out[act && songKey(track.artist) === act ? "unlisted" : "covers"].push(track);
    }
    out.catalog.sort((a, b) => a.title.localeCompare(b.title, "en"));
    return out;
  }
  function decode(buffer) {
    const bytes = new Uint8Array(buffer), kind = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
    return new TextDecoder(kind).decode(bytes);
  }
  return { SOCIETIES, PLAIN, societyFor, lastDay, missingWriters, layOut, toXlsx, fileName, readTracks, songKey, readSongs, sortForPortal, decode };
});
