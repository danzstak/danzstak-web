"use strict";
// The 8x10 (owner 2026-12-03: "And try and put the best bio picture", "They were called 8x10 bio picture", "If users don't
// have their bio pictures make one for them", "Every epk should have one", with two classic promo prints as the model).
// Every EPK gets one. An act that filed its own Bio picture shows that one. Otherwise DanzStak makes the classic promo
// print from the EPK itself: the best photo (the featured one, else the first press photo, else the top picture) in black
// and white on a white sheet, a black band with the logo (or the name) and the members' names, and under it "Act – year"
// and the booking name and email, never a phone (owner: "With the artists name and contact", "No phone numbers"). The best photo is the one marked Featured, which
// the AI's "Pick my best press photo" sets (owner: "Find the users best fotos and make one").
// It is drawn in the page (crisp at any width) and, on Download, on a 3000 x 2400 canvas (10 x 8 inches at 300 dpi, marked
// 300 dpi in the file).
(() => {
  const say = value => window.danzstakTranslate?.(value) || value;
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  // "Ana Rossi - vocals", "Bo (drums)", "Kim, bass" -> the name only; at most 6, as on the prints.
  const members = lineup => (Array.isArray(lineup) ? lineup : []).map(line => String(line).split(/\s+[-–—|:]\s+|\s*[,(]/)[0].trim()).filter(name => name && name.length <= 40).slice(0, 6);
  const year = () => new Date().getFullYear();
  // As on the old prints: capitals, but an email stays as it is typed.
  const caps = line => line.split(/(\S+@\S+)/).map((bit, i) => i % 2 ? bit : bit.toUpperCase()).join("");
  const soloLine = p => caps(`${p.contact ? `${say("Booking")} - ${p.contact}` : "danzstak.com"} · ${p.act} – ${year()}${p.credit ? ` · © ${p.credit}` : ""}`);

  const squash = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "");
  function parts(kit = {}, pictures = [], heroSource = "", logoSource = "") {
    const own = pictures.find(item => item.role === "biography");
    // The 8x10 is a photo of the act, never a record cover (owner 2026-12-03: "The 8x10 should be of band members not an
    // album cover"). Only press photos and the bio picture count, and never one named after a release or track (track and
    // mix artwork was once filed as a press photo), nor the same picture as a cover or the logo. The top picture counts
    // only when it is one of those photos. With none, a frame from the act's own video, else the act's name in big type.
    const titles = [...(kit.releases || []).map(line => String(line || "").split(/,| - | – |:/)[0]), ...[...(kit.musicLinks || []), ...(kit.videoLinks || [])].map(item => item?.label || item?.title || "")].map(squash).filter(name => name.length >= 4 && name !== squash(kit.artistName));
    const notPeople = new Set(pictures.filter(item => item.role === "artwork" || item.role === "logo").map(item => item.src));
    const coverName = item => { const name = squash(`${item.caption || ""} ${item.title || ""} ${String(item.name || "").replace(/\.[a-z0-9]+$/i, "")}`); return name.length >= 4 && titles.some(title => name.includes(title) || title.includes(name)); };
    const people = pictures.filter(item => ["press-photo", "biography"].includes(item.role) && !notPeople.has(item.src) && !coverName(item));
    const photo = people.find(item => item.featured && item.role === "press-photo") || people.find(item => item.role === "press-photo") || people.find(item => item.role === "biography") || null;
    // The logo: one the act uploaded or the AI found in their data (filed as Logo), else the logo link in the builder
    // (owner: "If user uploads a logo or you find one in their data use that on the 8x10").
    const logo = pictures.find(item => item.role === "logo") || (logoSource ? { src: logoSource } : null);
    // The booking contact, as on the old prints ("Booking: …"), only what the artist made public.
    const details = kit.publicDetails && typeof kit.publicDetails === "object" ? kit.publicDetails : { bookingEmail: true, bookingPhone: true };
    // Never a phone number (owner: "No phone numbers"): the booking name and email only.
    const contact = [kit.bookingName, details.bookingEmail && /@/.test(kit.bookingEmail || "") ? kit.bookingEmail : ""].map(bit => String(bit || "").trim()).filter(Boolean).join(" · ").slice(0, 120);
    const names = members(kit.lineup);
    // A solo act or a DJ gets the tall print (owner's own old 8x10, Eroticon): photo to the edges, the name big in serif
    // capitals on white, one small line with booking and contact. Two or more members get the band print.
    return { own, photo, logo, act: kit.artistName || say("Your act"), names, solo: names.length < 2, credit: String(photo?.credit || "").slice(0, 60), contact };
  }

  function soloSheet(p) {
    const wrap = el("div", "epk-8x10__sheet is-solo");
    const frame = el("div", p.photo ? "epk-8x10__photo" : "epk-8x10__photo is-type");
    if (p.photo) { const img = el("img"); img.src = p.photo.src; img.alt = `${p.act} 8x10`; img.loading = "lazy"; img.decoding = "async"; if (!p.photo.still) img.crossOrigin = "anonymous"; frame.append(img); }
    else frame.append(el("span", "epk-8x10__big", p.act));
    const caption = el("div", "epk-8x10__caption");
    if (p.logo) { const logo = el("img", "epk-8x10__logo"); logo.src = p.logo.src; logo.alt = `${p.act} logo`; logo.crossOrigin = "anonymous"; caption.append(logo); }
    else caption.append(el("strong", "epk-8x10__title", p.act));
    caption.append(el("p", "epk-8x10__line epk-8x10__contact", soloLine(p)));
    caption.dataset.noTranslate = ""; wrap.dataset.noTranslate = "";
    wrap.append(frame, caption);
    return wrap;
  }
  function sheet(p) {
    if (p.solo) return soloSheet(p);
    const wrap = el("div", "epk-8x10__sheet");
    const frame = el("div", p.photo ? "epk-8x10__photo" : "epk-8x10__photo is-type");
    if (p.photo) { const img = el("img"); img.src = p.photo.src; img.alt = `${p.act} 8x10`; img.loading = "lazy"; img.decoding = "async"; if (!p.photo.still) img.crossOrigin = "anonymous"; frame.append(img); }
    else frame.append(el("span", "epk-8x10__big", p.act));
    const band = el("div", "epk-8x10__band");
    if (p.logo) { const logo = el("img", "epk-8x10__logo"); logo.src = p.logo.src; logo.alt = `${p.act} logo`; logo.crossOrigin = "anonymous"; band.append(logo); }
    else band.append(el("strong", "epk-8x10__name", p.act));
    if (p.names.length) { const list = el("ul", "epk-8x10__names"); p.names.forEach(name => list.append(el("li", "", name))); band.append(list); }
    const foot = el("div", "epk-8x10__foot"); foot.append(el("span", "", `${p.act} – ${year()}${p.credit ? ` · © ${p.credit}` : ""}`), el("span", "epk-8x10__contact", p.contact ? `${say("Booking")}: ${p.contact}` : "danzstak.com"));
    [wrap, band, foot].forEach(node => { node.dataset.noTranslate = ""; });
    wrap.append(frame, band, foot);
    return wrap;
  }

  // High definition (owner 2026-12-08, a print chart: "8x10 need to be pretty high def"). The print is 3000 x 2400 (or
  // 2400 x 3000) pixels, 300 dpi at 10 x 8 inches; the photo is scaled with the browser's best filter, saved at JPEG
  // quality 0.95, and the file says 300 dpi (JFIF density), so a printer or print shop sizes it at 8 x 10 inches instead of
  // reading the default 72 or 96 dpi. A photo too small for that is flagged in the builder (printDpi below).
  const smooth = c => { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; return c; };
  async function jpeg300(canvas) {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.95));
    return blob ? markDpi(blob, 300) : blob;
  }
  async function markDpi(blob, dpi) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    // SOI, then the JFIF APP0 segment: FF D8 FF E0 len(2) "JFIF\0" version(2) units(1) Xdensity(2) Ydensity(2)
    const jfif = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes[3] === 0xe0 && String.fromCharCode(...bytes.slice(6, 11)) === "JFIF\0";
    if (!jfif) return blob;
    bytes[13] = 1; bytes[14] = dpi >> 8; bytes[15] = dpi & 255; bytes[16] = dpi >> 8; bytes[17] = dpi & 255;
    return new Blob([bytes], { type: "image/jpeg" });
  }
  // The photo's box on the print, in print pixels (300 dpi), as draw() and drawSolo() use it.
  const photoBox = p => p.solo ? { w: 2400, h: 3000 - (p.logo ? 760 : 560) } : { w: 3000 - 180, h: 2400 - 90 - 330 - 120 };
  // How sharp the photo prints: 300 when it has a pixel for every print pixel, less when it is stretched.
  const printDpi = (p, width, height) => { const box = photoBox(p); return width && height ? Math.min(300, Math.round(300 / Math.max(box.w / width, box.h / height, 1e-9))) : 0; };
  const loaded = src => new Promise((resolve, reject) => { const img = new Image(); img.crossOrigin = "anonymous"; img.onload = () => resolve(img); img.onerror = reject; img.src = src; });
  // The same print on a canvas, 3000 x 2400. A picture another site won't share (no CORS) can't be drawn: the page prints.
  async function drawSolo(p) {
    const W = 2400, H = 3000, capH = p.logo ? 760 : 560, canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
    const c = smooth(canvas.getContext("2d")), serif = "Georgia, 'Times New Roman', serif", font = getComputedStyle(document.body).fontFamily || "sans-serif", photoH = H - capH;
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); c.fillStyle = "#111"; c.fillRect(0, 0, W, photoH);
    if (p.photo) { const img = await loaded(p.photo.full || p.photo.src), scale = Math.max(W / img.naturalWidth, photoH / img.naturalHeight), w = img.naturalWidth * scale, h = img.naturalHeight * scale; c.save(); c.beginPath(); c.rect(0, 0, W, photoH); c.clip(); c.filter = "grayscale(1) contrast(1.15)"; c.drawImage(img, (W - w) / 2, (photoH - h) / 3, w, h); c.restore(); }
    else { c.fillStyle = "#fff"; c.font = `900 ${Math.min(380, W / Math.max(4, p.act.length) * 1.6)}px ${font}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(p.act.toUpperCase(), W / 2, photoH / 2, W - 200); }
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#0b0b0c";
    if (p.logo) { const logo = await loaded(p.logo.full || p.logo.src), fit = Math.min((W - 300) / logo.naturalWidth, 560 / logo.naturalHeight), w = logo.naturalWidth * fit, h = logo.naturalHeight * fit; c.drawImage(logo, (W - w) / 2, photoH + 20 + (560 - h) / 2, w, h); }
    else { c.font = `400 230px ${serif}`; c.fillText(p.act.toUpperCase(), W / 2, photoH + 220, W - 200); }
    c.font = `400 50px ${serif}`; c.fillText(soloLine(p), W / 2, H - 120, W - 160);
    return jpeg300(canvas);
  }
  async function draw(p) {
    if (p.solo) return drawSolo(p);
    const W = 3000, H = 2400, M = 90, bandH = 330, footH = 120, canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
    const c = smooth(canvas.getContext("2d")), font = getComputedStyle(document.body).fontFamily || "sans-serif";
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
    const photoH = H - M - bandH - footH, inner = W - 2 * M;
    c.fillStyle = "#111"; c.fillRect(M, M, inner, photoH);
    if (p.photo) {
      const img = await loaded(p.photo.full || p.photo.src), scale = Math.max(inner / img.naturalWidth, photoH / img.naturalHeight);
      const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
      c.save(); c.beginPath(); c.rect(M, M, inner, photoH); c.clip(); c.filter = "grayscale(1) contrast(1.15)"; c.drawImage(img, M + (inner - w) / 2, M + (photoH - h) / 3, w, h); c.restore();
    } else { c.fillStyle = "#fff"; c.font = `900 ${Math.min(420, inner / Math.max(4, p.act.length) * 1.6)}px ${font}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(p.act, W / 2, M + photoH / 2, inner - 120); }
    const bandY = M + photoH; c.fillStyle = "#0b0b0c"; c.fillRect(M, bandY, inner, bandH);
    let x = M + 70; c.textBaseline = "middle"; c.textAlign = "left";
    if (p.logo) { // on a white oval, as on the Candlebox print, so a logo on white never shows as a box
      const logo = await loaded(p.logo.full || p.logo.src), fit = Math.min(860 / logo.naturalWidth, (bandH - 130) / logo.naturalHeight), w = logo.naturalWidth * fit, h = logo.naturalHeight * fit, ow = w + 120, oh = bandH - 70;
      c.fillStyle = "#fff"; c.beginPath(); c.ellipse(x + ow / 2, bandY + bandH / 2, ow / 2, oh / 2, 0, 0, Math.PI * 2); c.fill();
      c.drawImage(logo, x + 60, bandY + (bandH - h) / 2, w, h); x += ow + 90; }
    else { c.fillStyle = "#fff"; c.font = `900 120px ${font}`; c.fillText(p.act, x, bandY + bandH / 2, 1100); x += Math.min(1100, c.measureText(p.act).width) + 110; }
    if (p.names.length) { const room = (M + inner - 60 - x) / p.names.length; c.fillStyle = "#fff"; c.font = `700 ${Math.min(64, room / 6)}px ${font}`; c.textAlign = "center"; p.names.forEach((name, i) => c.fillText(name, x + room * (i + 0.5), bandY + bandH / 2, room - 30)); }
    c.fillStyle = "#222"; c.font = `500 50px ${font}`; c.textAlign = "left"; c.fillText(`${p.act} – ${year()}${p.credit ? ` · © ${p.credit}` : ""}`, M, H - footH / 2, inner * 0.4);
    c.textAlign = "right"; c.fillText(p.contact ? `${say("Booking")}: ${p.contact}` : "danzstak.com", W - M, H - footH / 2, inner * 0.58);
    return jpeg300(canvas);
  }

  // No photo at all (owner 2026-12-03: "You can also make the 8x10 from a grab from a video", "Grab a frame and make the
  // 8x10"): a frame grabbed on this phone from the act's own uploaded video (the one where the action is, never
  // a black frame), else the still picture of its first YouTube video.
  const youtubeId = value => { try { const url = new URL(value); const host = url.hostname.replace(/^(www|m|music)\./, ""); if (host === "youtu.be") return url.pathname.slice(1).split("/")[0]; if (host === "youtube.com" || host === "youtube-nocookie.com") return url.searchParams.get("v") || (url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,})/) || [])[1] || ""; } catch {} return ""; };
  function videoStill(videoLinks = []) {
    for (const item of videoLinks) { const id = youtubeId(item?.url || item); if (/^[\w-]{6,20}$/.test(id || "")) return { src: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, fallback: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, still: true }; }
    return null;
  }
  // Where the action is (owner 2026-12-03: "You may have to scan the video where the action is"): nine points across the
  // whole video; each frame scores for sharp detail (edges) and for movement since the point before, dark or blown-out
  // frames never count, and the best one is kept.
  function grabFrame(src, { timeout = 15000, points = 9 } = {}) {
    return new Promise(resolve => {
      const video = document.createElement("video"), canvas = document.createElement("canvas"), probe = document.createElement("canvas");
      const P = 48; probe.width = P; probe.height = P;
      let best = null, bestScore = -1, tries = [], previous = null, timer;
      const finish = () => { clearTimeout(timer); video.removeAttribute("src"); video.load(); resolve(best); };
      timer = setTimeout(finish, timeout);
      video.crossOrigin = "anonymous"; video.muted = true; video.playsInline = true; video.preload = "auto";
      video.onerror = finish;
      video.onloadedmetadata = () => {
        const d = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 3;
        tries = Array.from({ length: points }, (_, i) => Math.min(d - 0.05, Math.max(0.1, d * (0.08 + 0.84 * i / Math.max(1, points - 1)))));
        video.currentTime = tries.shift();
      };
      video.onseeked = () => {
        try {
          const w = video.videoWidth, h = video.videoHeight; if (!w || !h) return finish();
          const pc = probe.getContext("2d", { willReadFrequently: true }); pc.drawImage(video, 0, 0, P, P);
          const px = pc.getImageData(0, 0, P, P).data, lum = new Float32Array(P * P);
          for (let i = 0; i < lum.length; i++) lum[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
          let sum = 0, edges = 0, moved = 0;
          for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const v = lum[y * P + x]; sum += v; if (x) edges += Math.abs(v - lum[y * P + x - 1]); if (y) edges += Math.abs(v - lum[(y - 1) * P + x]); if (previous) moved += Math.abs(v - previous[y * P + x]); }
          const mean = sum / lum.length, sharp = edges / lum.length, motion = previous ? moved / lum.length : 0;
          previous = lum;
          const score = sharp + 0.5 * motion;
          if (mean > 24 && mean < 232 && score > bestScore) {
            const scale = Math.min(1, 2000 / Math.max(w, h)); canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
            canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
            best = { src: canvas.toDataURL("image/jpeg", 0.9), fromVideo: true, at: video.currentTime }; bestScore = score;
          }
        } catch { return finish(); }
        if (tries.length) video.currentTime = tries.shift(); else finish();
      };
      video.src = src;
    });
  }

  // The page shows each picture's small display copy (src); the print draws the original (full), so the sheet loads fast
  // and the download stays sharp (owner 2026-12-08: "the 8x10 should load a copy of the orig at a lesser res to load fast").
  function render(kit, preview, { pictures = [], heroSource = "", logoSource = "", logoFull = "", videos = [] } = {}) {
    const body = preview?.querySelector(".epk-body"); if (!body) return;
    body.querySelector(':scope > [data-epk-section="8x10"]')?.remove();
    const p = parts(kit, pictures, heroSource, logoSource), section = el("section", "epk-8x10"); section.dataset.epkSection = "8x10";
    if (p.logo && !p.logo.full) p.logo.full = logoFull || p.logo.src;
    const ownVideo = !p.own && !p.photo && videos.find(src => /^(https:\/\/|blob:)/i.test(src || ""));
    if (!p.own && !p.photo && !ownVideo) p.photo = videoStill(kit.videoLinks);
    section.append(el("h2", "", "8x10"));
    const figure = el("figure", "epk-8x10__figure");
    if (p.own) { const img = el("img", "epk-8x10__own"); img.src = p.own.src; img.alt = `${p.act} 8x10`; img.loading = "lazy"; figure.append(img); }
    else figure.append(sheet(p));
    // A YouTube video without a large still picture: its smaller one.
    const still = figure.querySelector(".epk-8x10__photo img"); if (still && p.photo?.fallback) { const smaller = () => { if (p.photo.src !== p.photo.fallback) { p.photo.src = p.photo.fallback; still.src = p.photo.fallback; } }; still.addEventListener("load", () => { if (still.naturalWidth <= 120) smaller(); }); still.addEventListener("error", smaller); }
    if (ownVideo) grabFrame(ownVideo).then(frame => { if (!frame || !section.isConnected) return; p.photo = frame; figure.querySelector(".epk-8x10__sheet")?.replaceWith(sheet(p)); });
    const download = el("button", "epk-8x10__download", say("Download 8x10")); download.type = "button";
    download.addEventListener("click", async () => {
      if (p.own) { const a = el("a"); a.href = p.own.downloadUrl || p.own.src; a.download = ""; a.target = "_blank"; a.rel = "noopener"; a.click(); return; }
      download.disabled = true;
      try { const blob = await draw(p); const a = el("a"); a.href = URL.createObjectURL(blob); a.download = `${p.act.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "act"}-8x10.jpg`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
      catch { window.print(); }
      finally { download.disabled = false; }
    });
    figure.append(download);
    // In the builder, a booking email that isn't public is missing from the 8x10 (owner 2026-12-03, his 8x10: "Should have
    // the email address"): one tap ticks "Show the booking email" so clubs can write to the act. Visitors never see this.
    const show = document.getElementById("publicBookingEmail");
    if (!p.own && show && !show.checked && !document.body.classList.contains("public-mode") && /@/.test(kit.bookingEmail || "")) {
      const add = el("button", "epk-8x10__add-email", say("Put my booking email on the 8x10")); add.type = "button";
      add.addEventListener("click", () => { show.checked = true; show.dispatchEvent(new Event("change", { bubbles: true })); show.dispatchEvent(new Event("input", { bubbles: true })); });
      figure.append(add);
    }
    // In the builder, a photo too small for a sharp 8x10 says so, with the size it needs. Visitors never see this.
    const sheetPhoto = figure.querySelector(".epk-8x10__photo img");
    if (!p.own && sheetPhoto && !document.body.classList.contains("public-mode")) {
      const note = el("p", "epk-8x10__soft"); note.hidden = true; note.setAttribute("role", "status");
      const check = () => {
        // The original's own size when the page shows a smaller copy of it.
        const original = p.photo?.width && p.photo?.height && !p.photo.fromVideo, dpi = printDpi(p, original ? p.photo.width : sheetPhoto.naturalWidth, original ? p.photo.height : sheetPhoto.naturalHeight);
        note.hidden = !(dpi && dpi < 200);
        if (!note.hidden) { const box = photoBox(p); note.textContent = say("This photo will print soft at 8x10 (about {dpi} dpi). For a sharp print use a photo at least {w} × {h} pixels.").replace("{dpi}", dpi).replace("{w}", box.w).replace("{h}", box.h); }
      };
      if (sheetPhoto.complete && sheetPhoto.naturalWidth) check(); else sheetPhoto.addEventListener("load", check);
      figure.append(note);
    }
    section.append(figure);
    const about = body.querySelector(':scope > [data-epk-section="about"]'); about ? about.after(section) : body.append(section);
  }
  window.danzstakEpk8x10 = { render, parts, members, draw, grabFrame, videoStill, printDpi, photoBox, markDpi };
})();
