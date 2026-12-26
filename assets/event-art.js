"use strict";
// EVENT-ART (docs/tasks/QUEUE.md, owner 18 Dec 2026): "Sigmund logo/flyer should go in the events section for promoters
// if they sell tickets on danzstak they get free flyers and logo created to put on flyers".
// On the promoter's own event page, while tickets are on sale on DanzStak: up to 4 logos and 3 flyers made by Sigmund,
// 3 remakes each; logos the promoter uploads (free, never counted); "10 or more logos to a flyer"; the words filled from
// the event in the font the promoter picks; the flyer maker's sizes. An event taken off sale keeps what was made.
// The model draws pictures only: every name and word is set here, in clean letters. Made pictures say Made with AI.
(() => {
  const API = "https://api.danzstak.com/sigmund/event-art";
  const FONTS = [["clean", "Clean", "", "800"], ["anton", "Anton", "anton.woff2", "400"], ["oswald", "Oswald", "oswald.woff2", "700"], ["gothic", "Gothic", "pirata-one.woff2", "400"], ["typewriter", "Typewriter", "special-elite.woff2", "400"], ["serif", "Serif", "source-serif-4.woff2", "700"], ["syne", "Syne", "syne.woff2", "800"], ["archivo", "Archivo", "archivo.woff2", "800"]];
  // The flyer maker's sizes (SIGMUND-FLYER; owner 18 Dec 2026: "Flyer maker sizes"). Print: 300 dpi with 3 mm bleed.
  const mm = value => Math.round(value / 25.4 * 300);
  const SIZES = [
    ["square", "Instagram square", 1080, 1080, null], ["story", "Story", 1080, 1920, null], ["poster", "Poster", 1080, 1350, null],
    ["a4", "Print A4", mm(216), mm(303), [216, 303]], ["letter", "Print US letter", Math.round((8.5 + 6 / 25.4) * 300), Math.round((11 + 6 / 25.4) * 300), [215.9 + 6, 279.4 + 6]]
  ];
  const BLEED = mm(3);
  const el = (tag, props = {}, ...kids) => { const node = Object.assign(document.createElement(tag), props); node.append(...kids.filter(kid => kid !== null && kid !== undefined && kid !== false)); return node; };
  const rid = () => (crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(16).slice(2)).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
  const keep = (key, value) => { try { if (value === undefined) return localStorage.getItem(key) || ""; localStorage.setItem(key, value); } catch {} return value || ""; };

  const fontsLoaded = new Map();
  function loadFont(key) {
    const font = FONTS.find(item => item[0] === key) || FONTS[0];
    if (!font[2] || !window.FontFace) return Promise.resolve(font);
    if (!fontsLoaded.has(key)) fontsLoaded.set(key, new FontFace(`DanzStak Event ${key}`, `url(assets/fonts/${font[2]})`).load().then(face => { document.fonts.add(face); return font; }).catch(() => FONTS[0]));
    return fontsLoaded.get(key);
  }
  const family = font => font[2] ? `"DanzStak Event ${font[0]}", system-ui, sans-serif` : "system-ui, -apple-system, Segoe UI, Arial, sans-serif";
  const images = new Map();
  function picture(src) {
    if (!images.has(src)) images.set(src, new Promise((resolve, reject) => { const img = new Image(); img.crossOrigin = "anonymous"; img.onload = () => resolve(img); img.onerror = reject; img.src = src; }));
    return images.get(src);
  }
  // A line of words fitted to a width: the largest size up to `max` that fits.
  function fit(ctx, text, font, width, max, min = 10) {
    let size = max;
    for (; size > min; size -= Math.max(1, Math.round(size / 20))) { ctx.font = `${font[3]} ${size}px ${family(font)}`; if (ctx.measureText(text).width <= width) break; }
    ctx.font = `${font[3]} ${size}px ${family(font)}`;
    return size;
  }

  // A made logo with its name set under the emblem, in the chosen font; an uploaded one as it is.
  async function logoCanvas(item, font) {
    const img = await picture(item.url);
    if (item.kind === "upload") return img;
    const canvas = el("canvas", { width: img.naturalWidth || 1024, height: img.naturalHeight || 1024 }), ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    if (item.name) {
      const band = Math.round(canvas.height * 0.2);
      ctx.fillStyle = "rgba(0,0,0,.62)"; ctx.fillRect(0, canvas.height - band, canvas.width, band);
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      fit(ctx, item.name, font, canvas.width * 0.9, band * 0.62);
      ctx.fillText(item.name, canvas.width / 2, canvas.height - band / 2);
    }
    return canvas;
  }
  // The logo row: as many logos as are picked, in even cells across the bottom (10 or more fit; they get smaller).
  function logoGrid(count, width, height) {
    let best = { cols: 1, rows: 1, cell: 0 };
    for (let rows = 1; rows <= count; rows += 1) {
      const cols = Math.ceil(count / rows), cell = Math.min(width / cols, height / rows);
      if (cell > best.cell) best = { cols, rows, cell };
    }
    return best;
  }

  async function drawFlyer(canvas, { background, logos, words, font, size, ai }) {
    const [, , width, height, print] = size, ctx = canvas.getContext("2d");
    canvas.width = width; canvas.height = height;
    const safe = print ? BLEED + mm(5) : Math.round(width * 0.05), inner = width - safe * 2;
    ctx.fillStyle = "#121418"; ctx.fillRect(0, 0, width, height);
    if (background) {
      const img = await picture(background.url), scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
      ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
    }
    // Dark bands top and bottom so the words read (4.5:1 or better for white letters).
    const top = ctx.createLinearGradient(0, 0, 0, height * 0.42); top.addColorStop(0, "rgba(0,0,0,.78)"); top.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = top; ctx.fillRect(0, 0, width, height * 0.42);
    const foot = ctx.createLinearGradient(0, height * 0.5, 0, height); foot.addColorStop(0, "rgba(0,0,0,0)"); foot.addColorStop(0.35, "rgba(0,0,0,.78)"); foot.addColorStop(1, "rgba(0,0,0,.9)");
    ctx.fillStyle = foot; ctx.fillRect(0, height * 0.5, width, height * 0.5);
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    let y = safe;
    const title = String(words.title || "").trim();
    if (title) {
      // The title on up to two lines, as big as fits.
      const parts = title.split(/\s+/), half = Math.ceil(parts.length / 2), lines = parts.length > 3 && fit(ctx, title, font, inner, width * 0.16) < width * 0.09 ? [parts.slice(0, half).join(" "), parts.slice(half).join(" ")] : [title];
      for (const line of lines) { const px = fit(ctx, line, font, inner, width * 0.16); ctx.fillText(line, width / 2, y); y += px * 1.08; }
    }
    if (words.when) { const px = fit(ctx, words.when, font, inner, width * 0.055); ctx.fillText(words.when, width / 2, y + px * 0.3); }
    // The bottom: venue, tickets, then the logo row.
    const rowHeight = logos.length ? Math.round(height * (logos.length > 6 ? 0.2 : 0.14)) : 0;
    let bottom = height - safe - rowHeight - (rowHeight ? Math.round(height * 0.02) : 0);
    ctx.textBaseline = "bottom";
    for (const line of [words.tickets, words.venue].filter(Boolean)) { const px = fit(ctx, line, font, inner, width * 0.05); ctx.fillText(line, width / 2, bottom); bottom -= px * 1.25; }
    if (logos.length) {
      const grid = logoGrid(logos.length, inner, rowHeight), pad = grid.cell * 0.08, rowTop = height - safe - grid.rows * grid.cell;
      for (let i = 0; i < logos.length; i += 1) {
        const row = Math.floor(i / grid.cols), inRow = Math.min(grid.cols, logos.length - row * grid.cols), left = (width - inRow * grid.cell) / 2;
        const art = await logoCanvas(logos[i], font), aw = art.naturalWidth || art.width, ah = art.naturalHeight || art.height, s = Math.min((grid.cell - pad * 2) / aw, (grid.cell - pad * 2) / ah);
        ctx.drawImage(art, left + (i - row * grid.cols) * grid.cell + (grid.cell - aw * s) / 2, rowTop + row * grid.cell + (grid.cell - ah * s) / 2, aw * s, ah * s);
      }
    }
    if (ai) {
      // Every made picture is marked Made with AI, small, inside the safe area.
      ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.font = `600 ${Math.round(width * 0.018)}px system-ui, sans-serif`; ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.fillText(ai, width - safe * 0.6, safe * 0.35);
    }
  }

  // A one-page PDF around the JPEG, at its size in millimetres with the bleed box and the trim box 3 mm inside.
  function pdfOf(jpeg, width, height, [wmm, hmm]) {
    const pt = value => (value / 25.4 * 72).toFixed(2), W = pt(wmm), H = pt(hmm), b = pt(3), tw = pt(wmm - 3), th = pt(hmm - 3);
    const enc = new TextEncoder(), parts = [], offsets = [];
    let length = 0;
    const push = chunk => { const bytes = typeof chunk === "string" ? enc.encode(chunk) : chunk; parts.push(bytes); length += bytes.length; };
    const obj = (n, body, stream) => { offsets[n] = length; push(`${n} 0 obj\n${body}\n`); if (stream) { push("stream\n"); push(stream); push("\nendstream\n"); } push("endobj\n"); };
    push("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
    const draw = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`);
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
    obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /BleedBox [0 0 ${W} ${H}] /TrimBox [${b} ${b} ${tw} ${th}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
    obj(4, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
    obj(5, `<< /Length ${draw.length} >>`, draw);
    const xref = length;
    push(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(at => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: "application/pdf" });
  }

  function build(eventView, host) {
    const eventId = eventView.id;
    const section = el("section", { className: "event-art", id: "eventArt" });
    section.setAttribute("aria-labelledby", "eventArtTitle");
    const status = el("p", { className: "event-art__status", role: "status" });
    status.setAttribute("aria-live", "polite");
    section.append(
      el("h2", { id: "eventArtTitle", textContent: "Free logos and flyers from Sigmund" }),
      el("p", { className: "event-art__note", textContent: "Have a flyer ready? Just upload it with your event. These are extra, free while tickets are on sale on DanzStak." }),
      status);
    host.append(section);
    let data = null, loaded = false;
    const chosen = new Set(), say = text => { status.textContent = text || ""; };

    async function call(body) {
      const response = await fetch(API, { method: "POST", credentials: "include", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: eventId, requestId: rid(), ...body }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw Object.assign(new Error(result.words || result.error || "That didn't work. Try again."), { result });
      return result;
    }
    async function load() {
      const response = await fetch(`${API}?event=${encodeURIComponent(eventId)}`, { credentials: "include", cache: "no-store" });
      if (!response.ok) { section.remove(); return; }
      data = await response.json();
      draw();
    }
    const fontSelect = el("select", { className: "event-art__select", id: "eventArtFont" });
    for (const [key, label] of FONTS) fontSelect.append(el("option", { value: key, textContent: label }));
    fontSelect.value = FONTS.some(font => font[0] === keep("danzstak_event_art_font")) ? keep("danzstak_event_art_font") : "clean";
    const sizeSelect = el("select", { className: "event-art__select", id: "eventArtSize" });
    for (const [key, label] of SIZES) sizeSelect.append(el("option", { value: key, textContent: label }));
    const when = (() => { try { return new Intl.DateTimeFormat(document.documentElement.lang || undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: eventView.timezone }).format(new Date(eventView.startsAt)); } catch { return ""; } })();
    const town = String(eventView.venueAddress || "").split(",").map(part => part.trim()).filter(Boolean).slice(-2, -1)[0] || String(eventView.venueAddress || "").split(",")[0]?.trim() || "";
    const wordField = (id, label, value) => { const input = el("input", { id, className: "event-art__input", value, maxLength: 90 }); return { input, row: el("label", { className: "event-art__field", htmlFor: id }, el("span", { textContent: label }), input) }; };
    const fields = {
      title: wordField("eventArtTitleWords", "Title", eventView.title || ""),
      when: wordField("eventArtWhen", "Date and time", when),
      venue: wordField("eventArtVenue", "Venue and town", [eventView.venueName, town].filter(Boolean).join(" · ")),
      tickets: wordField("eventArtTickets", "Tickets line", `danzstak.com/event.html?id=${eventId}`)
    };
    const preview = el("canvas", { className: "event-art__preview", width: 1080, height: 1350 });
    preview.setAttribute("role", "img"); preview.setAttribute("aria-label", "Flyer preview");
    const download = el("button", { type: "button", id: "eventArtDownload", className: "event-art__go", textContent: "Download" });
    const lists = { logo: el("div", { className: "event-art__grid" }), flyer: el("div", { className: "event-art__grid" }) };
    const counts = { logo: el("span", { className: "event-art__count" }), flyer: el("span", { className: "event-art__count" }) };
    const briefs = { logo: el("input", { id: "eventArtLogoBrief", className: "event-art__input", maxLength: 300 }), flyer: el("input", { id: "eventArtFlyerBrief", className: "event-art__input", maxLength: 300 }) };
    const logoName = el("input", { id: "eventArtLogoName", className: "event-art__input", maxLength: 40, value: eventView.title || "" });
    const makeButtons = { logo: el("button", { type: "button", className: "event-art__go", textContent: "Make a logo" }), flyer: el("button", { type: "button", className: "event-art__go", textContent: "Make a flyer" }) };
    const uploadInput = el("input", { type: "file", id: "eventArtUpload", accept: "image/png,image/jpeg", multiple: true, className: "event-art__file" });
    const tick = el("input", { type: "checkbox", id: "eventArtMine" });
    const uploadButton = el("label", { className: "event-art__quiet", htmlFor: "eventArtUpload" }, el("span", { textContent: "Upload logos" }));

    const field = (id, label, input) => el("label", { className: "event-art__field", htmlFor: id }, el("span", { textContent: label }), input);
    section.append(
      el("h3", {}, el("span", { textContent: "Logos" }), " ", counts.logo),
      field("eventArtLogoName", "Name on the logo", logoName),
      field("eventArtLogoBrief", "What to draw (optional)", briefs.logo),
      makeButtons.logo,
      el("div", { className: "event-art__upload" }, el("label", { className: "event-art__tick", htmlFor: "eventArtMine" }, tick, el("span", { textContent: "These pictures are mine to use, or I have permission" })), uploadButton, uploadInput),
      lists.logo,
      el("h3", {}, el("span", { textContent: "Flyers" }), " ", counts.flyer),
      field("eventArtFlyerBrief", "What to draw (optional)", briefs.flyer),
      makeButtons.flyer,
      lists.flyer,
      el("h3", { textContent: "Words on the flyer" }),
      ...Object.values(fields).map(item => item.row),
      field("eventArtFont", "Font", fontSelect),
      field("eventArtSize", "Size", sizeSelect),
      preview, download);

    const remakesLeft = item => { const root = item.root ? data.pictures.find(p => p.ref === item.root) : item; return Math.max(0, data.gift.remakes - Number(root?.remakes || 0)); };
    function card(item) {
      const isLogo = item.kind !== "flyer", on = isLogo ? chosen.has(item.ref) : chosen.has(`bg:${item.ref}`);
      const pick = el("input", { type: isLogo ? "checkbox" : "radio", name: isLogo ? "" : "eventArtBackground", checked: on, id: `eventArtPick${item.ref.replace(/[^a-z0-9]/gi, "")}` });
      pick.addEventListener("change", () => {
        if (isLogo) { if (pick.checked) chosen.add(item.ref); else chosen.delete(item.ref); }
        else { for (const key of [...chosen]) if (key.startsWith("bg:")) chosen.delete(key); chosen.add("bg"); chosen.add(`bg:${item.ref}`); }
        redraw();
      });
      const img = el("img", { src: item.url, alt: item.kind === "upload" ? (item.name || "Uploaded logo") : (item.kind === "logo" ? "Logo by Sigmund" : "Flyer picture by Sigmund"), loading: "lazy" });
      img.crossOrigin = "anonymous";
      const actions = el("div", { className: "event-art__actions" });
      if (item.ai && data.onSale && data.on) {
        const left = remakesLeft(item), remake = el("button", { type: "button", className: "event-art__quiet", disabled: !left }, el("span", { textContent: "Remake" }), " ", el("span", { className: "event-art__count", textContent: `${left}/${data.gift.remakes}` }));
        remake.addEventListener("click", () => act(remake, { action: "remake", ref: item.root || item.ref }, "Sigmund is making it again…"));
        actions.append(remake);
      }
      const remove = el("button", { type: "button", className: "event-art__quiet", textContent: "Delete" });
      remove.addEventListener("click", () => act(remove, { action: "delete", ref: item.ref }, ""));
      actions.append(remove);
      return el("figure", { className: "event-art__card" }, el("label", { className: "event-art__pick", htmlFor: pick.id }, pick, img), item.ai ? el("figcaption", { textContent: data.label || "Made with AI" }) : null, actions);
    }
    function draw() {
      if (!data) return;
      // A new logo goes on the flyer until it is unticked; a new flyer picture becomes the background.
      for (const item of data.pictures) if (!chosen.has(`seen:${item.ref}`)) {
        chosen.add(`seen:${item.ref}`);
        if (item.kind !== "flyer") chosen.add(item.ref);
        else if (loaded) { for (const key of [...chosen]) if (key.startsWith("bg")) chosen.delete(key); chosen.add("bg"); chosen.add(`bg:${item.ref}`); }
      }
      loaded = true;
      counts.logo.textContent = `${data.used.logos}/${data.gift.logos}`;
      counts.flyer.textContent = `${data.used.flyers}/${data.gift.flyers}`;
      const making = data.onSale && data.on;
      makeButtons.logo.disabled = !making || data.used.logos >= data.gift.logos;
      makeButtons.flyer.disabled = !making || data.used.flyers >= data.gift.flyers;
      for (const node of [logoName, briefs.logo, briefs.flyer]) node.disabled = !making;
      if (!data.onSale) say("Free logos and flyers are for events with tickets on sale on DanzStak. What was made stays.");
      else if (!data.on) say("Sigmund's pictures are switched off for now. What was made stays.");
      // The newest flyer picture is the background until another is picked; a deleted one gives way to the next.
      const bgRef = [...chosen].find(key => key.startsWith("bg:"))?.slice(3);
      if (!data.pictures.some(item => item.kind === "flyer" && item.ref === bgRef)) {
        for (const key of [...chosen]) if (key.startsWith("bg")) chosen.delete(key);
        const first = data.pictures.find(item => item.kind === "flyer");
        if (first) { chosen.add("bg"); chosen.add(`bg:${first.ref}`); }
      }
      lists.logo.replaceChildren(...data.pictures.filter(item => item.kind !== "flyer").map(card));
      lists.flyer.replaceChildren(...data.pictures.filter(item => item.kind === "flyer").map(card));
      redraw();
    }
    const sizeOf = () => SIZES.find(item => item[0] === sizeSelect.value) || SIZES[0];
    function flyerState(font) {
      const bgRef = [...chosen].find(key => key.startsWith("bg:"))?.slice(3), background = data?.pictures.find(item => item.ref === bgRef) || null;
      const logos = (data?.pictures || []).filter(item => item.kind !== "flyer" && chosen.has(item.ref));
      return { background, logos, font, size: sizeOf(), ai: (background?.ai || logos.some(item => item.ai)) ? (data.label || "Made with AI") : "", words: Object.fromEntries(Object.entries(fields).map(([key, item]) => [key, item.input.value.trim()])) };
    }
    let drawing = Promise.resolve();
    function redraw() {
      drawing = drawing.then(async () => {
        const font = await loadFont(fontSelect.value);
        await drawFlyer(preview, flyerState(font)).catch(() => say("A picture didn't load. Try again."));
      });
      return drawing;
    }
    async function act(button, body, waiting) {
      button.disabled = true; if (waiting) say(waiting);
      try { const result = await call(body); data = { ...data, ...result }; say(""); draw(); }
      catch (error) { say(error.message); button.disabled = false; }
    }
    makeButtons.logo.addEventListener("click", () => act(makeButtons.logo, { action: "make", kind: "logo", name: logoName.value.trim(), brief: briefs.logo.value.trim() }, "Sigmund is drawing your logo…"));
    makeButtons.flyer.addEventListener("click", () => act(makeButtons.flyer, { action: "make", kind: "flyer", name: fields.title.input.value.trim(), brief: briefs.flyer.value.trim() }, "Sigmund is drawing your flyer…"));
    uploadInput.addEventListener("change", async () => {
      const files = [...(uploadInput.files || [])]; uploadInput.value = "";
      if (!files.length) return;
      if (!tick.checked) { say("Tick that these pictures are yours to use, or that you have permission."); tick.focus(); return; }
      for (const file of files) {
        if (!/^image\/(png|jpeg)$/.test(file.type)) { say("Logos can be PNG or JPEG."); continue; }
        if (file.size > 3 * 1024 * 1024) { say("That picture is over 3 MB."); continue; }
        const image = await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] || ""); reader.readAsDataURL(file); });
        say("Adding your logo…");
        try { const result = await call({ action: "upload", image, mine: true, name: file.name.slice(0, 80) }); data = { ...data, ...result }; say(""); draw(); }
        catch (error) { say(error.message); }
      }
    });
    fontSelect.addEventListener("change", () => { keep("danzstak_event_art_font", fontSelect.value); redraw(); });
    sizeSelect.addEventListener("change", redraw);
    for (const item of Object.values(fields)) item.input.addEventListener("input", () => redraw());
    download.addEventListener("click", async () => {
      download.disabled = true;
      try {
        const size = sizeOf(), canvas = el("canvas");
        await drawFlyer(canvas, flyerState(await loadFont(fontSelect.value)));
        const jpeg = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("No picture")), "image/jpeg", 0.92));
        const blob = size[4] ? pdfOf(new Uint8Array(await jpeg.arrayBuffer()), size[2], size[3], size[4]) : jpeg;
        const slug = (fields.title.input.value || "flyer").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "flyer";
        const link = el("a", { href: URL.createObjectURL(blob), download: `${slug}-${size[0]}.${size[4] ? "pdf" : "jpg"}` });
        document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      } catch { say("The flyer couldn't be saved. Try again."); }
      download.disabled = false;
    });
    load().catch(() => section.remove());
  }

  window.danzstakEventArt = { FONTS, SIZES, logoGrid, pdfOf, drawFlyer, loadFont };
  window.addEventListener("danzstak:event-loaded", event => {
    const view = event.detail;
    // Only on the promoter's own event: the API sends organizerId to its organizer alone.
    if (!view?.organizerId || document.getElementById("eventArt")) return;
    build(view, document.getElementById("eventDetails") || document.body);
  });
})();
