"use strict";
// A small PDF text reader for the catalog upload (catalog-import.js; owner 29 Dec 2026: "Pdf"). It finds each page's text and where on the
// page it sits, so a society's catalog report can be read back into rows. It doesn't draw anything, runs no script in the file and keeps
// nothing; it is loaded only when a member chooses a PDF. Compressed parts are opened with fflate, which the page already has. An encrypted
// PDF, or one whose letters have no map back to text, isn't read: the page then asks for the CSV instead.
((root, factory) => { const api = factory(); if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakPdfText = api; })(typeof self === "undefined" ? this : self, () => {
  const MOST = { pages: 300, items: 200000, depth: 4 };
  const latin = bytes => { let out = ""; for (let at = 0; at < bytes.length; at += 8192) out += String.fromCharCode.apply(null, bytes.subarray(at, at + 8192)); return out; };
  const toBytes = text => { const out = new Uint8Array(text.length); for (let at = 0; at < text.length; at++) out[at] = text.charCodeAt(at) & 255; return out; };
  const SPACE = /[\x00\t\n\f\r ]/, DELIM = /[()<>[\]{}/%]/;

  // ---- Reading values: numbers, names, strings, arrays, dictionaries, references, operators. ----
  class Lexer {
    constructor(text, at = 0) { this.s = text; this.i = at; }
    skip() { const s = this.s; for (;;) { while (this.i < s.length && SPACE.test(s[this.i])) this.i++; if (s[this.i] !== "%") return; while (this.i < s.length && s[this.i] !== "\n" && s[this.i] !== "\r") this.i++; } }
    token() {
      this.skip(); const s = this.s; if (this.i >= s.length) return null; const c = s[this.i];
      if (c === "/") { let j = this.i + 1; while (j < s.length && !SPACE.test(s[j]) && !DELIM.test(s[j])) j++; const raw = s.slice(this.i + 1, j); this.i = j; return { t: "name", v: raw.replace(/#([0-9a-f]{2})/gi, (all, hex) => String.fromCharCode(parseInt(hex, 16))) }; }
      if (c === "(") return { t: "str", v: this.literal() };
      if (c === "<" && s[this.i + 1] === "<") { this.i += 2; return { t: "<<" }; }
      if (c === ">" && s[this.i + 1] === ">") { this.i += 2; return { t: ">>" }; }
      if (c === "<") { const end = s.indexOf(">", this.i); const hex = s.slice(this.i + 1, end < 0 ? s.length : end).replace(/[^0-9a-f]/gi, ""); this.i = end < 0 ? s.length : end + 1; let out = ""; for (let k = 0; k < hex.length; k += 2) out += String.fromCharCode(parseInt((hex.slice(k, k + 2) + "0").slice(0, 2), 16)); return { t: "str", v: out, hex: true }; }
      if (c === "[" || c === "]" || c === "{" || c === "}") { this.i++; return { t: c }; }
      let j = this.i; while (j < s.length && !SPACE.test(s[j]) && !DELIM.test(s[j])) j++; if (j === this.i) j++;
      const word = s.slice(this.i, j); this.i = j;
      return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(word) ? { t: "num", v: Number(word) } : { t: "op", v: word };
    }
    literal() {
      const s = this.s; let depth = 0, out = ""; this.i++;
      while (this.i < s.length) {
        const c = s[this.i++];
        if (c === "\\") { const n = s[this.i++]; if (n === "n") out += "\n"; else if (n === "r") out += "\r"; else if (n === "t") out += "\t"; else if (n === "b") out += "\b"; else if (n === "f") out += "\f"; else if (n === "\r") { if (s[this.i] === "\n") this.i++; } else if (n === "\n") { /* a line carried on */ } else if (/[0-7]/.test(n)) { let oct = n; while (oct.length < 3 && /[0-7]/.test(s[this.i])) oct += s[this.i++]; out += String.fromCharCode(parseInt(oct, 8) & 255); } else out += n; continue; }
        if (c === "(") depth++; else if (c === ")") { if (!depth) return out; depth--; }
        out += c;
      }
      return out;
    }
    value(first = this.token()) {
      if (!first) return null;
      if (first.t === "num") { const back = this.i, b = this.token(), r = b?.t === "num" ? this.token() : null; if (r?.t === "op" && r.v === "R") return { ref: first.v }; this.i = back; return first.v; }
      if (first.t === "name") return { name: first.v };
      if (first.t === "str") return { str: first.v };
      if (first.t === "[") { const list = []; for (;;) { const next = this.token(); if (!next || next.t === "]") return list; list.push(this.value(next)); } }
      if (first.t === "<<") { const dict = { dict: {} }; for (;;) { const key = this.token(); if (!key || key.t === ">>") return dict; if (key.t !== "name") continue; dict.dict[key.v] = this.value(); } }
      if (first.t === "op") return first.v === "null" ? null : first.v === "true" ? true : first.v === "false" ? false : { op: first.v };
      return null;
    }
  }

  // ---- The file's objects, the compressed ones inside object streams included. ----
  function open(bytes, fflate) {
    const text = latin(bytes);
    if (!text.startsWith("%PDF")) throw new Error("not a PDF");
    if (/\/Encrypt\s*(\d+\s+\d+\s+R|<<)/.test(text)) throw new Error("encrypted");
    const objects = new Map();
    for (const hit of text.matchAll(/(?:^|[\s>\]])(\d+)\s+(\d+)\s+obj\b/g)) {
      const lexer = new Lexer(text, hit.index + hit[0].length), value = lexer.value(), back = lexer.i, after = lexer.token();
      const entry = { value };
      if (after?.t === "op" && after.v === "stream") {
        let start = lexer.i; if (text[start] === "\r") start++; if (text[start] === "\n") start++;
        const length = value?.dict?.Length, end = typeof length === "number" && start + length <= text.length && /^\s*endstream/.test(text.slice(start + length, start + length + 20)) ? start + length : (() => { let at = text.indexOf("endstream", start); if (at < 0) at = text.length; if (text[at - 1] === "\n") at--; if (text[at - 1] === "\r") at--; return at; })();
        entry.data = bytes.subarray(start, end);
      } else lexer.i = back;
      objects.set(Number(hit[1]), entry);
    }
    const get = value => { let guard = 0; while (value && value.ref !== undefined && guard++ < 20) value = objects.get(value.ref)?.value ?? null; return value; };
    const decode = entry => {
      let data = entry.data; if (!data) return new Uint8Array(0);
      const filter = get(entry.value?.dict?.Filter), filters = (Array.isArray(filter) ? filter : filter ? [filter] : []).map(item => get(item)?.name);
      for (const name of filters) {
        if (name === "FlateDecode" || name === "Fl") { try { data = fflate.unzlibSync(data); } catch { data = fflate.inflateSync(data); } }
        else if (name === "ASCIIHexDecode" || name === "AHx") data = toBytes(new Lexer(`<${latin(data).replace(/>.*$/s, "")}>`).token().v);
        else throw new Error(`can't open ${name}`);
      }
      return data;
    };
    for (const entry of [...objects.values()]) {
      if (get(entry.value?.dict?.Type)?.name !== "ObjStm" || !entry.data) continue;
      let inner; try { inner = latin(decode(entry)); } catch { continue; }
      const count = get(entry.value.dict.N) || 0, first = get(entry.value.dict.First) || 0, head = new Lexer(inner), pairs = [];
      for (let k = 0; k < count; k++) { const num = head.token(), at = head.token(); if (num?.t !== "num" || at?.t !== "num") break; pairs.push([num.v, at.v]); }
      for (const [num, at] of pairs) if (!objects.has(num)) objects.set(num, { value: new Lexer(inner, first + at).value() });
    }
    return { text, objects, get, decode };
  }

  // ---- Fonts: from the codes in a string back to letters. ----
  const WIN = { 128: "€", 130: "‚", 132: "„", 133: "…", 145: "‘", 146: "’", 147: "“", 148: "”", 149: "•", 150: "–", 151: "—", 153: "™", 156: "œ", 140: "Œ" };
  const GLYPH = { space: " ", hyphen: "-", minus: "-", period: ".", comma: ",", colon: ":", semicolon: ";", slash: "/", parenleft: "(", parenright: ")", ampersand: "&", apostrophe: "'", quotesingle: "'", quoteright: "’", quoteleft: "‘", quotedbl: '"', percent: "%", numbersign: "#", underscore: "_", at: "@", exclam: "!", question: "?", plus: "+", equal: "=", endash: "–", emdash: "—", bullet: "•",
    zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", eacute: "é", egrave: "è", aacute: "á", agrave: "à", oacute: "ó", uacute: "ú", iacute: "í", ntilde: "ñ", ccedilla: "ç", udieresis: "ü", odieresis: "ö", adieresis: "ä", germandbls: "ß" };
  function cmap(text) {
    const map = new Map(), hex = value => value.replace(/[<>\s]/g, "").toUpperCase(), utf = code => { let out = ""; for (let k = 0; k + 3 < code.length + 1; k += 4) out += String.fromCharCode(parseInt(code.slice(k, k + 4).padEnd(4, "0"), 16)); return out; };
    let sizes = new Set();
    for (const block of text.matchAll(/begincodespacerange([\s\S]*?)endcodespacerange/g)) for (const hit of block[1].matchAll(/<([0-9a-fA-F]+)>/g)) sizes.add(hit[1].length / 2);
    for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const hit of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) { map.set(hex(hit[1]), utf(hex(hit[2]))); sizes.add(hit[1].length / 2); }
    for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) for (const hit of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
      const width = hit[1].length, lo = parseInt(hit[1], 16), hi = Math.min(parseInt(hit[2], 16), lo + 65535); sizes.add(width / 2);
      if (hit[3].startsWith("[")) { const list = [...hit[3].matchAll(/<([0-9a-fA-F]*)>/g)].map(item => utf(hex(item[1]))); for (let code = lo; code <= hi && code - lo < list.length; code++) map.set(code.toString(16).toUpperCase().padStart(width, "0"), list[code - lo]); }
      else { const base = hex(hit[3]), start = parseInt(base.slice(-4) || "0", 16), prefix = utf(base.slice(0, -4)); for (let code = lo; code <= hi; code++) map.set(code.toString(16).toUpperCase().padStart(width, "0"), prefix + String.fromCharCode(start + code - lo)); }
    }
    return { map, sizes: [...sizes].filter(Boolean).sort((a, b) => b - a) };
  }
  function fontOf(doc, font) {
    const dict = doc.get(font)?.dict || {}, type0 = doc.get(dict.Subtype)?.name === "Type0", toUnicode = doc.get(dict.ToUnicode) && dict.ToUnicode.ref !== undefined ? doc.objects.get(dict.ToUnicode.ref) : null;
    let table = null; if (toUnicode?.data) try { table = cmap(latin(doc.decode(toUnicode))); } catch { table = null; }
    const differences = {}, encoding = doc.get(dict.Encoding);
    if (encoding?.dict) { let code = 0; for (const item of doc.get(encoding.dict.Differences) || []) { if (typeof item === "number") code = item; else if (item?.name) { differences[code] = GLYPH[item.name] ?? (item.name.length === 1 ? item.name : /^uni([0-9A-F]{4})$/.test(item.name) ? String.fromCharCode(parseInt(item.name.slice(3), 16)) : ""); code++; } } }
    // Widths, in thousandths of the font size, so each piece of text knows where it ends.
    const descendant = type0 ? doc.get((doc.get(dict.DescendantFonts) || [])[0])?.dict || {} : null, widths = new Map();
    let missing = 500;
    if (type0) { missing = Number(doc.get(descendant.DW)) || 1000; const list = doc.get(descendant.W) || []; for (let k = 0; k < list.length;) { const first = Number(doc.get(list[k])), next = doc.get(list[k + 1]); if (Array.isArray(next)) { next.forEach((w, j) => widths.set(first + j, Number(doc.get(w)) || 0)); k += 2; } else { const last = Number(next), w = Number(doc.get(list[k + 2])) || 0; for (let c = first; c <= last && c - first < 65536; c++) widths.set(c, w); k += 3; } } }
    else { const first = Number(doc.get(dict.FirstChar)) || 0; (doc.get(dict.Widths) || []).forEach((w, j) => widths.set(first + j, Number(doc.get(w)) || 0)); missing = Number(doc.get(doc.get(dict.FontDescriptor)?.dict?.MissingWidth)) || 500; }
    const step = type0 ? 2 : 1, widthOf = raw => { let sum = 0; for (let at = 0; at + step <= raw.length; at += step) { const code = step === 2 ? raw.charCodeAt(at) * 256 + raw.charCodeAt(at + 1) : raw.charCodeAt(at); sum += widths.get(code) ?? missing; } return sum / 1000; };
    const letters = raw => {
      let out = "";
      if (table && table.map.size) {
        for (let at = 0; at < raw.length;) {
          let hit = false;
          for (const size of table.sizes.length ? table.sizes : [step]) { const key = [...raw.slice(at, at + size)].map(c => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")).join(""); if (key.length === size * 2 && table.map.has(key)) { out += table.map.get(key); at += size; hit = true; break; } }
          if (!hit) at += step;
        }
        return out;
      }
      if (type0) return ""; // two-byte codes without a map can't be read back as letters
      for (const c of raw) { const code = c.charCodeAt(0); out += differences[code] ?? WIN[code] ?? (code >= 32 ? c : ""); }
      return out;
    };
    return { letters, widthOf, type0 };
  }

  // ---- Pages, in order, and the text on each. ----
  const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
  function pageList(doc) {
    const out = [], seen = new Set(), catalog = [...doc.objects.values()].find(entry => doc.get(entry.value?.dict?.Type)?.name === "Catalog");
    const walk = (node, parents) => {
      if (!node || seen.has(node) || out.length >= MOST.pages) return; seen.add(node); const dict = doc.get(node)?.dict; if (!dict) return;
      if (doc.get(dict.Type)?.name === "Pages" || dict.Kids) { for (const kid of doc.get(dict.Kids) || []) walk(kid, [dict, ...parents]); }
      else out.push({ dict, parents });
    };
    if (catalog) walk(catalog.value.dict.Pages, []);
    if (!out.length) for (const [, entry] of [...doc.objects.entries()].sort((a, b) => a[0] - b[0])) if (doc.get(entry.value?.dict?.Type)?.name === "Page" && out.length < MOST.pages) out.push({ dict: entry.value.dict, parents: [] });
    return out;
  }
  function run(doc, data, resources, start, items, depth) {
    const lexer = new Lexer(latin(data)), fonts = {}, fontDict = doc.get(doc.get(resources)?.dict?.Font)?.dict || {}, xobjects = doc.get(doc.get(resources)?.dict?.XObject)?.dict || {};
    const fontNamed = name => { if (!fonts[name]) fonts[name] = fontDict[name] ? fontOf(doc, fontDict[name]) : { letters: raw => raw.replace(/[^\x20-\x7e\xa0-\xff]/g, ""), widthOf: raw => raw.length * 0.5, type0: false }; return fonts[name]; };
    let ctm = start, stack = [], tm = [1, 0, 0, 1, 0, 0], tlm = tm, font = "", size = 10, leading = 0, args = [];
    // parts: strings, and numbers that move the next letters back (in thousandths of the font size), as TJ gives them.
    const show = parts => {
      if (items.length >= MOST.items) return; const used = fontNamed(font), full = mul(tm, ctm), scale = Math.hypot(full[0], full[1]) || 1, h = Math.abs(size) * (Math.hypot(full[2], full[3]) || 1);
      let str = "", advance = 0;
      for (const part of parts) { if (typeof part === "number") { advance -= part / 1000 * size; if (part < -250 && !used.type0) str += " "; } else { str += used.letters(part); advance += used.widthOf(part) * size; } }
      if (str.trim()) items.push({ str, x: full[4], y: full[5], h, w: Math.max(0, advance * scale) });
      tm = mul([1, 0, 0, 1, advance, 0], tm);
    };
    const line = (tx, ty) => { tlm = mul([1, 0, 0, 1, tx, ty], tlm); tm = tlm; };
    for (let token = lexer.token(); token; token = lexer.token()) {
      if (token.t !== "op") { args.push(lexer.value(token)); continue; }
      const op = token.v, n = index => Number(args[index]) || 0;
      switch (op) {
        case "q": stack.push(ctm); break; case "Q": ctm = stack.pop() || start; break;
        case "cm": ctm = mul([n(0), n(1), n(2), n(3), n(4), n(5)], ctm); break;
        case "BT": tm = tlm = [1, 0, 0, 1, 0, 0]; break;
        case "Tf": font = args[0]?.name || ""; size = n(1) || size; break;
        case "TL": leading = n(0); break;
        case "Td": line(n(0), n(1)); break; case "TD": leading = -n(1); line(n(0), n(1)); break;
        case "Tm": tm = tlm = [n(0), n(1), n(2), n(3), n(4), n(5)]; break;
        case "T*": line(0, -leading); break;
        case "Tj": if (args[0]?.str !== undefined) show([args[0].str]); break;
        case "'": line(0, -leading); if (args[0]?.str !== undefined) show([args[0].str]); break;
        case '"': line(0, -leading); if (args[2]?.str !== undefined) show([args[2].str]); break;
        case "TJ": show((Array.isArray(args[0]) ? args[0] : []).map(part => part?.str !== undefined ? part.str : typeof part === "number" ? part : "")); break;
        case "Do": {
          const target = xobjects[args[0]?.name], entry = target?.ref !== undefined ? doc.objects.get(target.ref) : null, dict = entry?.value?.dict;
          if (dict && doc.get(dict.Subtype)?.name === "Form" && depth < MOST.depth) { const matrix = (doc.get(dict.Matrix) || [1, 0, 0, 1, 0, 0]).map(Number); try { run(doc, doc.decode(entry), dict.Resources || resources, mul(matrix, ctm), items, depth + 1); } catch { /* a part it can't open */ } }
          break;
        }
        case "BI": { const end = lexer.s.indexOf("EI", lexer.s.indexOf("ID", lexer.i)); lexer.i = end < 0 ? lexer.s.length : end + 2; break; }
        default: break;
      }
      args = [];
    }
  }
  // pages(bytes, fflate) → [[{ str, x, y, h, w }]]: one list a page, in the file's page order.
  function pages(bytes, fflate) {
    const doc = open(bytes, fflate), out = [];
    for (const { dict, parents } of pageList(doc)) {
      const resources = dict.Resources ?? parents.find(parent => parent.Resources)?.Resources, contents = doc.get(dict.Contents), parts = Array.isArray(contents) ? contents : [dict.Contents], items = [];
      const data = parts.map(part => part?.ref !== undefined ? doc.objects.get(part.ref) : null).filter(Boolean).map(entry => { try { return latin(doc.decode(entry)); } catch { return ""; } }).join("\n");
      try { run(doc, toBytes(data), resources, [1, 0, 0, 1, 0, 0], items, 0); } catch { /* the rest of the page */ }
      out.push(items);
    }
    return out;
  }
  return { pages, cmap };
});
