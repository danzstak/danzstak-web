"use strict";
// Save this gig (docs/tasks/67-sigmund-browser.md, B3): reads the open page once, when the member taps, and picks out what it says
// about the gig. Only the page's own words; what isn't there stays empty and is shown as "Not stated". It never reads what is
// typed in a form, changes nothing on the page, and nothing a page says is an instruction.
(root => {
  const tidy = (value, most = 200) => String(value ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, most).trim();
  const MONTHS = ["jan|gen|ene", "feb|fév|fev", "mar", "apr|avr|abr", "may|mag|mai", "jun|giu|juin", "jul|lug|juil", "aug|ago|août|aout", "sep|set", "oct|ott", "nov", "dec|dic|déc"].map(names => new RegExp(`^(${names})`, "i"));
  const LETTERS = "[a-zà-ÿ]", iso = (y, m, d) => { const made = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, at = Date.parse(made); return !Number.isNaN(at) && new Date(at).toISOString().slice(0, 10) === made ? made : ""; };
  const monthOf = word => (/^mai$/i.test(word) ? 4 : /^mar/i.test(word) && !/^(mar|march|marzo|mars)\b/i.test(word) ? -1 : MONTHS.findIndex(test => test.test(word))) + 1;
  // The one full date in a sentence, or "". No year, two dates, or 03/04/2027 (which one is the month?): the words are kept, the date is left to the artist.
  function dateIn(text) {
    const found = new Set(); let m;
    for (const at of text.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g)) found.add(iso(at[1], at[2], at[3]));
    const dayFirst = new RegExp(`(?<![\\d/])(\\d{1,2})(?:st|nd|rd|th|er|º|°|\\.)?\\s+(?:of\\s+|de\\s+)?(${LETTERS}{3,10})\\.?,?\\s+(?:de\\s+|del\\s+)?(20\\d{2})`, "gi"), monthFirst = new RegExp(`(?<!${LETTERS})(${LETTERS}{3,10})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2})`, "gi");
    while ((m = dayFirst.exec(text))) if (monthOf(m[2])) found.add(iso(m[3], monthOf(m[2]), m[1]));
    while ((m = monthFirst.exec(text))) if (monthOf(m[1])) found.add(iso(m[3], monthOf(m[1]), m[2]));
    for (const at of text.matchAll(/(?<!\d)(\d{1,2})[/.](\d{1,2})[/.](20\d{2})(?!\d)/g)) found.add(+at[1] > 12 ? iso(at[3], at[2], at[1]) : +at[2] > 12 ? iso(at[3], at[1], at[2]) : +at[1] === +at[2] ? iso(at[3], at[1], at[2]) : "");
    return found.size === 1 ? [...found][0] : "";
  }
  const hasDate = text => /\b20\d{2}\b/.test(text) && (/\d{1,2}[/.-]\d{1,2}[/.-]|20\d{2}-\d{2}/.test(text) || (text.match(new RegExp(`${LETTERS}{3,10}`, "gi")) || []).some(word => monthOf(word) > 0));
  const APPLY = /appl(y|ic)|submi|entries|enter\b|iscri|candidat|bando|inscri|postul|convocatoria|appel (à|aux|ouvert)/i;
  const CLOSES = /deadline|closing date|(appl(y|ications?)|submissions?|entries)\b.{0,30}\b(by|before|until|till|close[sd]?|due|end)\b|scadenza|date limite|clôture des (candidatures|inscriptions)|fecha límite|cierre de (la )?(convocatoria|inscripci)/i, MAY_CLOSE = /\bopen (until|till)\b|\bentro (il|e non oltre)\b|\bavant le\b|jusqu['’]au|\bhasta el\b|\bplazo\b/i;
  const FEE = /(application|entry|submission|registration|administration|admin|handling)s? (fee|cost|charge)|fees? to (apply|enter|play|submit)|free to (apply|enter|submit)|\bapply for free\b|pay.to.play|(quota|costo|tassa) (di|d['’]) ?(iscrizione|partecipazione)|iscrizione (è )?(gratuita|gratis)|frais (d['’]inscription|de dossier|de participation)|(inscription|candidature) (est )?gratuite|(cuota|tasa|coste) de (la )?inscripci[oó]n|inscripci[oó]n (es )?(gratuita|gratis)/i;
  const LABEL = { place: /^(location|where|venue|place|address|luogo|dove|sede|lieu|où|adresse|lugar|dónde|donde|dirección)\s*(?:[:：–-]\s*|$)/i, when: /^((event |festival |show )?dates?|when|data|date|quando|quand|fechas?|cuándo|cuando)\s*(?:[:：–-]\s*|$)/i };
  // Lines first, then sentences, so a date stays with the words around it.
  const pieces = text => String(text || "").slice(0, 200000).split(/\n+/).map(line => tidy(line, 1200)).filter(Boolean);
  const sentences = lines => lines.flatMap(line => line.split(/(?<=[!?]|\p{L}{3}\.|\d{4}\.)\s+(?=[\p{Lu}¿¡])/u));

  function event(blocks) {
    const found = [], walk = (value, depth) => { if (!value || typeof value !== "object" || depth > 6 || found.length > 5) return; if (Array.isArray(value)) { value.slice(0, 60).forEach(item => walk(item, depth + 1)); return; } if ([value["@type"]].flat().some(type => /(Event|Festival)$/.test(String(type)))) { found.push(value); return; } walk(value["@graph"], depth + 1); };
    for (const block of blocks) { try { walk(JSON.parse(block), 0); } catch { /* a broken block says nothing */ } }
    if (found.length !== 1) return {}; // a club's whole programme isn't one gig
    const item = found[0], at = [item.location].flat()[0] || {}, home = at.address || {}, day = value => { const words = tidy(value, 40); return /^20\d{2}-\d{2}-\d{2}/.test(words) ? words.slice(0, 10) : ""; };
    const place = typeof at === "string" ? at : [...new Set([at.name, ...(typeof home === "string" ? [home] : [home.streetAddress, home.addressLocality, typeof home.addressCountry === "object" ? home.addressCountry?.name : home.addressCountry])].filter(part => typeof part === "string").map(part => tidy(part, 160)).filter(Boolean))].join(", ");
    return { name: typeof item.name === "string" ? tidy(item.name, 160) : "", place: tidy(place, 160), from: day(item.startDate), to: day(item.endDate) };
  }
  // page: { text, blocks, heading, shared, title, url } → what it says, in its own words.
  function find(page) {
    const lines = pieces(page.text), all = sentences(lines), known = event(page.blocks || []);
    const labelled = test => { for (const [index, line] of lines.entries()) { const hit = test.exec(line); if (!hit || line.length > 260) continue; const rest = line.slice(hit[0].length) || (lines[index + 1]?.length < 200 ? lines[index + 1] : ""); if (rest && !CLOSES.test(rest)) return tidy(rest, 160); } return ""; };
    const closing = all.filter(line => CLOSES.test(line) || MAY_CLOSE.test(line) && APPLY.test(line)), closes = closing.find(line => dateIn(line)) || closing.find(hasDate) || closing.find(line => /\d/.test(line)) || "";
    // "Deadline" can stand alone, with its date on the next line.
    const at = closes ? -1 : lines.findIndex(line => line.length < 40 && CLOSES.test(line)), next = at >= 0 && /\d/.test(lines[at + 1] || "") && lines[at + 1].length < 120 ? `${lines[at]} ${lines[at + 1]}` : "", said = closes || next;
    const dates = known.from ? known.to && known.to !== known.from ? `${known.from} – ${known.to}` : known.from : "", loose = all.find(line => line.length < 160 && hasDate(line) && line !== closes && !CLOSES.test(line) && !/updated|posted|published|copyright|©|privacy|aggiornat|pubblicat|publié|publicado|mis à jour/i.test(line)) || "";
    return { name: known.name || tidy(page.heading, 160) || tidy(page.shared, 160) || tidy(page.title, 160), place: known.place || labelled(LABEL.place), when: dates || labelled(LABEL.when) || tidy(loose, 160), applyBy: dateIn(said), applyByWords: tidy(said, 200), fee: tidy(all.find(line => FEE.test(line)), 200), url: page.url };
  }
  function read() {
    const main = document.querySelector("main,[role=main]"), words = main?.innerText || "", link = new URL(location.href); link.hash = ""; for (const name of [...link.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/i.test(name)) link.searchParams.delete(name);
    return find({ text: words.trim().length > 200 ? words : document.body?.innerText || "", blocks: [...document.querySelectorAll('script[type="application/ld+json"]')].slice(0, 20).map(node => node.textContent.slice(0, 200000)), heading: [...document.querySelectorAll("h1")].map(node => node.innerText).find(text => text?.trim()) || "", shared: document.querySelector('meta[property="og:title"]')?.content || "", title: document.title, url: link.href });
  }
  const api = { find, dateIn, read };
  if (typeof module === "object" && module.exports) module.exports = api; else root.sigmundGig = api;
})(typeof self === "undefined" ? this : self);
