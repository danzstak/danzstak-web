"use strict";
// Small CSV reader and writer (RFC 4180: quoted fields, doubled quotes, CRLF or LF, a UTF-8 BOM). No packages.

function parse(text) {
  const rows = [];
  let row = [], field = "", quoted = false, i = 0;
  if (text.charCodeAt(0) === 0xfeff) i = 1;
  for (; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); if (row.length > 1 || row[0] !== "") rows.push(row); }
  return rows;
}

// Rows as objects keyed by the header line.
function parseObjects(text) {
  const [header = [], ...body] = parse(text);
  const headers = header.map(h => h.trim());
  return { headers, rows: body.map(cells => Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ""]))) };
}

const cell = value => {
  const s = value == null ? "" : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const line = cells => cells.map(cell).join(",");

module.exports = { parse, parseObjects, line };
