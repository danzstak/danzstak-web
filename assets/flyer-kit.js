"use strict";
// What every flyer of Sigmund's shares: reading what was typed, finding the show, drawing the three (docs/tasks/79-sigmund-flyers.md). The flyer page (flyer.js) and his chat on the
// phone (sigmund-server-flyer.js) use the same ones, so a flyer looks the same wherever it was asked for. Nothing is invented: what isn't known stays off.
(() => {
  const MONTHS = ["jan|gen|janv|ene", "feb|fev|febr", "mar|mars|marzo", "apr|avr|avril|abr", "may|mag|maggio|mai|mayo", "jun|giu|juin", "jul|lug|juil", "aug|ago|aout", "sep|sept|set", "oct|ott", "nov", "dec|dic"];
  const plain = value => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const iso = at => `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
  const monthOf = word => MONTHS.findIndex(names => names.split("|").some(name => word.startsWith(name)));

  // What the member typed to Sigmund: the day and the venue, only when they are really there.
  function readAsk(text, now = new Date()) {
    const words = String(text || "").replace(/[’`]/g, "'"), said = plain(words), out = { date: "", venue: "", doors: "", price: "", age: "" };
    const add = days => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 12));
    if (/\b(?:t+p?on+i(?:gh)?ts?|tonite|today|stasera|stanotte|oggi|ce soir|aujourd'hui|esta noche|hoy)\b/.test(said)) out.date = add(0);
    else if (/\b(?:tomorrow|domani|demain|manana)\b/.test(said)) out.date = add(1);
    else {
      const full = said.match(/\b(\d{4})-(\d{2})-(\d{2})\b/), dayFirst = said.match(/\b(\d{1,2})(?:st|nd|rd|th|er)?(?: of| de)? ([a-z]{3,})\b(?: (20\d\d))?/), monthFirst = said.match(/\b([a-z]{3,}) (\d{1,2})(?:st|nd|rd|th)?\b(?!:)(?:,? (20\d\d))?/);
      const pick = (day, name, year) => {
        const month = monthOf(name), number = Number(day); if (month < 0 || !(number >= 1 && number <= 31)) return "";
        let at = new Date(Number(year) || now.getFullYear(), month, number, 12); if (!year && iso(at) < iso(now)) at = new Date(now.getFullYear() + 1, month, number, 12);
        return at.getMonth() === month ? iso(at) : "";
      };
      if (full && !Number.isNaN(Date.parse(full[0]))) out.date = full[0];
      else out.date = (dayFirst && pick(dayFirst[1], dayFirst[2], dayFirst[3])) || (monthFirst && pick(monthFirst[2], monthFirst[1], monthFirst[3])) || "";
    }
    // A venue is a name: it starts with a capital letter, after "at", "al", "au", "en el" and the like.
    const venue = words.match(/(?:^|\s)(?:at|al|allo|alla|all'|au|aux|à|chez|en|presso)\s?((?:(?:the|la|le|l'|el|il|lo|los|las|les)\s?)?[A-Z][^,.!?\n]*?)(?=\s+(?:on|for|this|tonight|tomorrow|with|doors|il|le|el|per|pour|para|stasera|domani|ce soir|demain|esta noche|mañana|\d)(?:\s|$)|[,.!?\n]|$)/);
    if (venue && monthOf(plain(venue[1])) < 0) out.venue = venue[1].trim().slice(0, 160);
    const price = words.match(/(?:[$€£]\s?\d{1,4}(?:[.,]\d{2})?|\b\d{1,4}(?:[.,]\d{2})?\s?(?:€|£|euros?\b|dollars?\b))/); if (price) out.price = price[0].trim();
    const age = words.match(/(?:\b(?:1[2-9]|2[01])\s?\+|\+\s?(?:1[2-9]|2[01])\b|\ball ages\b)/i); if (age) out.age = age[0].trim();
    const doors = words.match(/\b(?:doors?|porte|portes|puertas)(?: open)?(?: at| alle| à| a las)?\s+(\d{1,2}(?:[:.h]\d{2})?\s?(?:[ap]\.?m\.?)?)/i); if (doors) out.doors = doors[1].trim();
    return out;
  }
  // The show: the typed day and venue first, else tonight's, else the next confirmed one.
  function pickShow(shows, asked, today = iso(new Date())) {
    const next = shows.filter(show => show.date >= today && show.state !== "Played"), near = show => plain(show.venue).replace(/^the /, "") === plain(asked.venue).replace(/^the /, "");
    if (asked.date || asked.venue) return next.find(show => (!asked.date || show.date === asked.date) && (!asked.venue || near(show))) || null;
    return next.find(show => show.date === today) || next.find(show => show.state === "Confirmed") || null;
  }

  // ----- Drawing. Every measure is a share of the flyer's own width and height, so the preview is the print. -----
  const INK = "#121418", PAPER = "#f6f1e7", COLOURS = { orange: "#ff7a45", yellow: "#ffd23f", pink: "#ff8fb8", blue: "#7cc7ff", green: "#7fdc8c" };
  // Words in a column: each piece wraps, and the whole column shrinks together until it fits its box. Returns the height used.
  function column(ctx, pieces, { x, y, width, height, align = "left", from = "top", grow = 1 }) {
    const list = pieces.filter(piece => piece && piece.text); let laid = [], total = 0;
    for (let scale = grow; scale > 0.12; scale *= 0.94) {
      laid = []; total = 0; let wide = false;
      for (const piece of list) {
        const size = piece.size * scale, lines = []; ctx.font = `${piece.weight} ${size}px ${piece.family}`;
        for (const word of piece.text.split(/\s+/)) { const last = lines.length ? `${lines[lines.length - 1]} ${word}` : word; if (lines.length && ctx.measureText(last).width <= width) lines[lines.length - 1] = last; else lines.push(word); if (ctx.measureText(word).width > width) wide = true; }
        laid.push({ ...piece, size, lines, gap: laid.length ? (piece.gap || 0) * scale : 0 }); total += lines.length * size * (piece.leading || 1.12) + laid[laid.length - 1].gap;
      }
      if (!wide && total <= height && laid.every(piece => piece.lines.length <= (piece.most || 2))) break;
    }
    ctx.textAlign = align; ctx.textBaseline = "alphabetic"; let at = from === "bottom" ? y + height - total : from === "middle" ? y + (height - total) / 2 : y; const left = align === "center" ? x + width / 2 : x;
    for (const piece of laid) { at += piece.gap; ctx.font = `${piece.weight} ${piece.size}px ${piece.family}`; ctx.fillStyle = piece.color; for (const line of piece.lines) { ctx.fillText(line, left, at + piece.size * 0.88); at += piece.size * (piece.leading || 1.12); } }
    return total;
  }
  function cover(ctx, image, x, y, width, height, focus) {
    const scale = Math.max(width / image.width, height / image.height), w = image.width * scale, h = image.height * scale;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, width, height); ctx.clip(); ctx.drawImage(image, x - (w - width) * focus, y - (h - height) * focus, w, h); ctx.restore();
  }
  // The logo as it was given: whole, never redrawn or recoloured. Returns its height.
  function mark(ctx, logo, x, y, width, height, align = "left") {
    if (!logo) return 0; const scale = Math.min(width / logo.width, height / logo.height), w = logo.width * scale, h = logo.height * scale;
    ctx.drawImage(logo, align === "right" ? x + width - w : align === "center" ? x + (width - w) / 2 : x, y, w, h); return h;
  }
  const BIG = '"DanzStak Event anton", Impact, sans-serif', MID = '"DanzStak Event oswald", "Arial Narrow", sans-serif', BOOK = '"DanzStak Event serif", Georgia, serif', SANS = "system-ui, -apple-system, Segoe UI, Arial, sans-serif";
  const LAYOUTS = [
    // 1. The photo fills the flyer, the words stand at the foot. Without one: wide stripes of the colour.
    function stage(ctx, w, h, m, f, art) {
      const u = Math.min(w, h * 0.8), inner = w - m * 2; ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h);
      if (art.photo) cover(ctx, art.photo, 0, 0, w, h, art.focus);
      else { ctx.save(); ctx.fillStyle = art.colour; const step = u * 0.2; for (let at = -h; at < w + h; at += step * 2) { ctx.beginPath(); ctx.moveTo(at, 0); ctx.lineTo(at + step, 0); ctx.lineTo(at + step - h * 0.6, h); ctx.lineTo(at - h * 0.6, h); ctx.fill(); } ctx.restore(); }
      const shade = ctx.createLinearGradient(0, h * 0.24, 0, h); shade.addColorStop(0, "rgba(10,11,14,0)"); shade.addColorStop(0.3, "rgba(10,11,14,.8)"); shade.addColorStop(1, "rgba(10,11,14,.95)"); ctx.fillStyle = shade; ctx.fillRect(0, h * 0.24, w, h * 0.76);
      mark(ctx, art.logo, m, m, inner * 0.4, h * 0.14);
      column(ctx, [{ text: f.act.toUpperCase(), size: u * 0.2, weight: 400, family: BIG, color: "#fff", leading: 1.06 }, { text: f.others, size: u * 0.046, weight: 700, family: SANS, color: "#fff", gap: u * 0.008 }, { text: f.date.toUpperCase(), size: u * 0.078, weight: 400, family: BIG, color: art.colour, gap: u * 0.026 }, { text: f.venue, size: u * 0.062, weight: 800, family: SANS, color: "#fff", gap: u * 0.014 }, { text: f.address, size: u * 0.036, weight: 600, family: SANS, color: "#fff" }, { text: f.details, size: u * 0.04, weight: 700, family: SANS, color: "#fff", gap: u * 0.018 }, { text: f.link, size: u * 0.034, weight: 600, family: SANS, color: "#fff", gap: u * 0.008 }],
        { x: m, y: h * 0.44, width: inner, height: h * 0.56 - m, from: "bottom" });
    },
    // 2. A block of colour under the picture, black letters in the middle. Without a photo the name is printed over and over.
    function block(ctx, w, h, m, f, art) {
      const u = Math.min(w, h * 0.8), top = h * 0.46, inner = w - m * 2; ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h);
      if (art.photo) cover(ctx, art.photo, 0, 0, w, top, art.focus);
      else {
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, top); ctx.clip(); const size = top / 4; ctx.font = `700 ${size * 0.86}px ${MID}`; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = art.colour; const word = `${f.act.toUpperCase()}   `, run = word.repeat(Math.ceil((w * 2) / Math.max(1, ctx.measureText(word).width)) + 1);
        for (let row = 0; row < 4; row += 1) { ctx.globalAlpha = row % 2 ? 0.4 : 1; ctx.fillText(run, -row * u * 0.13, size * (row + 0.84)); } ctx.restore();
      }
      ctx.fillStyle = art.colour; ctx.fillRect(0, top, w, h - top); if (art.logo) mark(ctx, art.logo, m, m, inner, h * 0.1, "right");
      column(ctx, [{ text: f.act.toUpperCase(), size: u * 0.15, weight: 700, family: MID, color: INK, leading: 1.08 }, { text: f.others, size: u * 0.044, weight: 700, family: SANS, color: INK, gap: u * 0.004 }, { text: f.date, size: u * 0.066, weight: 700, family: MID, color: INK, gap: u * 0.022 }, { text: f.venue.toUpperCase(), size: u * 0.066, weight: 700, family: MID, color: INK, gap: u * 0.006 }, { text: f.address, size: u * 0.034, weight: 600, family: SANS, color: INK, gap: u * 0.006 }, { text: f.details, size: u * 0.04, weight: 800, family: SANS, color: INK, gap: u * 0.016 }, { text: f.link, size: u * 0.032, weight: 600, family: SANS, color: INK, gap: u * 0.008 }],
        { x: m, y: top + m * 0.6, width: inner, height: h - top - m * 1.6, align: "center", from: "middle", grow: 1.5 });
    },
    // 3. A printed bill on paper: the day as a huge number, book letters, a framed picture.
    function bill(ctx, w, h, m, f, art) {
      const u = Math.min(w, h * 0.8), inner = w - m * 2, line = Math.max(1, u * 0.006), pad = u * 0.035; ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = INK; ctx.lineWidth = line; ctx.strokeRect(m, m, inner, h - m * 2);
      const x = m + pad, width = inner - pad * 2, band = h * 0.36, y = m + pad, side = width * (art.photo ? 0.4 : 1); ctx.fillStyle = art.colour; ctx.fillRect(x, y, side, band);
      column(ctx, [{ text: f.weekday.toUpperCase(), size: u * 0.05, weight: 700, family: SANS, color: INK, most: 1 }, { text: f.day, size: band * 0.66, weight: 700, family: BOOK, color: INK, leading: 0.98, most: 1 }, { text: f.month.toUpperCase(), size: u * 0.06, weight: 700, family: SANS, color: INK, most: 1 }], { x: x + pad * 0.4, y: y + band * 0.04, width: side - pad * 0.8, height: band * 0.92, align: "center", from: "middle" });
      if (art.photo) cover(ctx, art.photo, x + side + pad * 0.6, y, width - side - pad * 0.6, band, art.focus);
      const under = y + band + pad, foot = h - m - pad, logo = art.logo ? mark(ctx, art.logo, x, foot - h * 0.09, width, h * 0.09, "right") + pad * 0.5 : 0;
      column(ctx, [{ text: f.act, size: u * 0.15, weight: 700, family: BOOK, color: INK, leading: 1.04 }, { text: f.others, size: u * 0.046, weight: 700, family: BOOK, color: INK, gap: u * 0.008 }, { text: f.venue, size: u * 0.066, weight: 700, family: BOOK, color: INK, gap: u * 0.03 }, { text: f.address, size: u * 0.036, weight: 600, family: SANS, color: INK, gap: u * 0.004 }, { text: f.details, size: u * 0.04, weight: 700, family: SANS, color: INK, gap: u * 0.02 }, { text: f.link, size: u * 0.034, weight: 600, family: SANS, color: INK, gap: u * 0.008 }],
        { x, y: under, width, height: foot - under - logo, grow: 1.7 });
    }
  ];
  // Every flyer he makes says so (docs/tasks/105-ai-label.md), small, in the corner above the words, on a dark plate so it reads on any colour.
  function saysAi(ctx, width, safe, words) {
    const size = Math.max(9, Math.round(width * 0.018)), pad = Math.round(size * 0.5); ctx.save(); ctx.globalAlpha = 1; ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.font = `600 ${size}px system-ui, sans-serif`;
    const wide = ctx.measureText(words).width, right = width - safe * 0.4, top = Math.max(2, Math.round(safe * 0.25)); ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(right - wide - pad * 2, top, wide + pad * 2, size + pad); ctx.fillStyle = "#fff"; ctx.fillText(words, right - pad, top + pad * 0.6); ctx.restore();
  }
  // size: a row of event-art's SIZES; share: 1 for the real thing, less for a preview.
  function draw(canvas, layout, facts, art, size, share = 1) {
    const [, , fullWidth, fullHeight, print] = size, w = Math.round(fullWidth * share), h = Math.round(fullHeight * share), ctx = canvas.getContext("2d"); canvas.width = w; canvas.height = h;
    const safe = print ? Math.round(8 / 25.4 * 300 * share) : Math.round(w * 0.055); LAYOUTS[layout](ctx, w, h, safe, facts, art); if (facts.ai) saysAi(ctx, w, safe, facts.ai); return canvas;
  }
  // The same thing for a machine: an XMP note right after the start of the JPEG, IPTC's own name for a picture made with AI.
  const XMP = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia"/></rdf:RDF></x:xmpmeta>`;
  function stamped(jpeg) {
    if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return jpeg; const note = new TextEncoder().encode(`http://ns.adobe.com/xap/1.0/\0${XMP}`), size = note.length + 2, out = new Uint8Array(jpeg.length + size + 2);
    out.set(jpeg.subarray(0, 2)); out.set([0xff, 0xe1, size >> 8, size & 255], 2); out.set(note, 6); out.set(jpeg.subarray(2), 6 + note.length); return out;
  }
  const marked = async blob => new Blob([stamped(new Uint8Array(await blob.arrayBuffer()))], { type: blob.type });
  const MADE = { en: "Made with AI", it: "Fatta con l'IA", fr: "Fait avec l'IA", es: "Hecho con IA" };
  const kit = { MADE, stamped, marked, iso, plain, readAsk, pickShow, column, LAYOUTS, COLOURS, INK, PAPER, draw };
  if (typeof module === "object" && module.exports) module.exports = kit; else window.danzstakFlyer = kit;
})();
