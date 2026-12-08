"use strict";
// Profile QR code (owner 8 Dec 2026, with a screenshot of a profile QR card: "Each profile should have a QR code",
// "Put the profile picture on there as well", "Make it like TikTok").
// From the profile's Share sheet: a full screen with a swirl ground (tap it to change the style), a white card with the
// member's round picture on its top edge, name, @username, a dotted QR code with round corner eyes and the DanzStak
// mark, and two tiles under it: Copy link and Share profile. The code holds the same link the sheet shares
// (danzstak.com/@username when link previews are on, else the profile link). Made on the phone
// (assets/vendor/qrcode-generator, MIT); nothing is sent anywhere. Share profile hands the phone a PNG of the card with
// the link; where a browser can't share, it saves the PNG. Layout after the familiar profile QR screens, DanzStak's own
// colours and mark.
(() => {
  const t = (text, values = {}) => String(window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const SVG = "http://www.w3.org/2000/svg";
  const INK = "#0B0B0C", ORANGE = "#FF5A1F", DOT_ORANGE = "#C2410C"; // dots: a deep orange a reader still counts as dark
  // Grounds: tap the background to go to the next one; this phone keeps the last one picked.
  const STYLES = [
    { id: "swirl", from: "#0B0B0C", to: "#4A1A06", ring: ORANGE, hint: "#fff" },
    { id: "night", from: "#050506", to: "#1C1C20", ring: "#3A3A40", hint: "#fff" },
    { id: "silver", from: "#E6E7EA", to: "#8C9097", ring: "#FFFFFF", hint: INK },
    { id: "club", from: "#0F2E26", to: "#1F5C4A", ring: "#FFC93C", hint: "#fff" }
  ];
  const STORE = "danzstak_profile_qr_style";
  const savedStyle = () => { try { return Math.max(0, STYLES.findIndex(s => s.id === localStorage.getItem(STORE))); } catch { return 0; } };
  const keepStyle = index => { try { localStorage.setItem(STORE, STYLES[index].id); } catch { /* this visit only */ } };
  let dialog = null;

  // Error correction Q (25% can be lost): round dots and a few orange ones never stop a scan (checked with a QR reader).
  function matrix(url) {
    const make = window.qrcode;
    if (typeof make !== "function") throw new Error("QR code unavailable");
    const code = make(0, "Q"); code.addData(url, "Byte"); code.make();
    const size = code.getModuleCount(), rows = [];
    for (let y = 0; y < size; y += 1) { const row = []; for (let x = 0; x < size; x += 1) row.push(code.isDark(y, x)); rows.push(row); }
    return rows;
  }
  // The three 7x7 corner squares are drawn as eyes, not dots.
  const inEye = (x, y, n) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const eyes = n => [[0, 0], [n - 7, 0], [0, n - 7]];
  // About one dot in twenty is orange, always the same ones for the same link.
  // Dot radius in modules: 0.47 keeps the dots round but nearly touching; a reader tested on every style missed 0.42.
  const DOT = 0.47;
  const accent = (x, y) => ((x * 73856093) ^ (y * 19349663)) % 23 === 0;

  // Everything the code is made of, in module units with a 2-module margin: dots and eyes.
  function shapes(rows) {
    const n = rows.length, dots = [];
    rows.forEach((row, y) => row.forEach((dark, x) => { if (dark && !inEye(x, y, n)) dots.push({ x: x + 2.5, y: y + 2.5, orange: accent(x, y) }); }));
    return { n, view: n + 4, dots, eyes: eyes(n).map(([x, y]) => ({ cx: x + 2 + 3.5, cy: y + 2 + 3.5 })) };
  }

  function qrSvg(rows, label) {
    const s = shapes(rows);
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", `0 0 ${s.view} ${s.view}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", label);
    const add = (tag, attrs) => { const node = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v); svg.append(node); return node; };
    add("rect", { width: s.view, height: s.view, fill: "#fff" });
    let dark = "", warm = "";
    for (const dot of s.dots) { const d = `M${dot.x - DOT} ${dot.y}a${DOT} ${DOT} 0 1 0 ${2 * DOT} 0a${DOT} ${DOT} 0 1 0 ${-2 * DOT} 0z`; if (dot.orange) warm += d; else dark += d; }
    add("path", { d: dark, fill: INK, class: "profile-qr-dots" });
    add("path", { d: warm, fill: DOT_ORANGE, class: "profile-qr-dots-accent" });
    for (const eye of s.eyes) {
      add("circle", { cx: eye.cx, cy: eye.cy, r: 3, fill: "none", stroke: INK, "stroke-width": 1, class: "profile-qr-eye" });
      add("circle", { cx: eye.cx, cy: eye.cy, r: 1.5, fill: INK });
    }
    return svg;
  }

  const initial = name => (String(name || "").trim().match(/[\p{L}\p{N}]/u) || ["D"])[0].toUpperCase();
  const loadImage = src => new Promise(resolve => {
    if (!src) return resolve(null);
    const image = new Image(); image.crossOrigin = "anonymous"; image.decoding = "async";
    image.onload = () => resolve(image); image.onerror = () => resolve(null); image.src = src;
  });

  // The picture to share: 1080 x 1350 (a phone photo's 4:5), the chosen ground, the card, picture, name, @username,
  // the code and the mark. A picture the browser can't read (another site) becomes the first letter.
  async function drawCard({ name, handle, picture, rows, style }) {
    const W = 1080, H = 1350, canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
    const c = canvas.getContext("2d");
    const ground = c.createLinearGradient(0, 0, W, H); ground.addColorStop(0, style.from); ground.addColorStop(1, style.to);
    c.fillStyle = ground; c.fillRect(0, 0, W, H);
    c.lineWidth = 46; c.strokeStyle = style.ring; c.globalAlpha = 0.22;
    for (let i = 0; i < 7; i += 1) { c.beginPath(); c.arc(W * 1.05, -H * 0.05, 260 + i * 120, 0, Math.PI * 2); c.stroke(); }
    c.globalAlpha = 1;
    const round = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    const cardX = 130, cardY = 260, cardW = W - 260, cardH = 960, cx = W / 2;
    c.fillStyle = "#fff"; round(cardX, cardY, cardW, cardH, 56); c.fill();
    const r = 118;
    c.fillStyle = "#fff"; c.beginPath(); c.arc(cx, cardY, r + 10, 0, Math.PI * 2); c.fill();
    const face = await loadImage(picture);
    c.save(); c.beginPath(); c.arc(cx, cardY, r, 0, Math.PI * 2); c.clip();
    let drawn = false;
    if (face) {
      try {
        const scale = Math.max((2 * r) / face.naturalWidth, (2 * r) / face.naturalHeight), w = face.naturalWidth * scale, h = face.naturalHeight * scale;
        c.drawImage(face, cx - w / 2, cardY - h / 2, w, h); c.getImageData(cx, cardY, 1, 1); drawn = true;
      } catch { drawn = false; }
    }
    if (!drawn) { c.fillStyle = INK; c.fillRect(cx - r, cardY - r, 2 * r, 2 * r); c.fillStyle = "#fff"; c.font = "800 118px Archivo, system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(initial(name), cx, cardY + 6); }
    c.restore();
    c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = INK;
    let size = 62; c.font = `800 ${size}px Archivo, system-ui, sans-serif`;
    while (c.measureText(name).width > cardW - 120 && size > 34) { size -= 2; c.font = `800 ${size}px Archivo, system-ui, sans-serif`; }
    c.fillText(name, cx, cardY + r + 92, cardW - 120);
    if (handle) { c.fillStyle = "#8A8D93"; c.font = "500 42px Archivo, system-ui, sans-serif"; c.fillText(`@${handle}`, cx, cardY + r + 150, cardW - 120); }
    const s = shapes(rows), qr = 580, unit = qr / s.view, qx = cx - qr / 2, qy = cardY + r + 190;
    for (const dot of s.dots) { c.fillStyle = dot.orange ? DOT_ORANGE : INK; c.beginPath(); c.arc(qx + dot.x * unit, qy + dot.y * unit, DOT * unit, 0, Math.PI * 2); c.fill(); }
    for (const eye of s.eyes) {
      const ex = qx + eye.cx * unit, ey = qy + eye.cy * unit;
      c.strokeStyle = INK; c.lineWidth = unit; c.beginPath(); c.arc(ex, ey, 3 * unit, 0, Math.PI * 2); c.stroke();
      c.fillStyle = INK; c.beginPath(); c.arc(ex, ey, 1.5 * unit, 0, Math.PI * 2); c.fill();
    }
    const mark = await loadImage(new URL("assets/danzstak-d-icon.png", location.href).href);
    const markY = qy + qr + 24;
    c.font = "800 42px Archivo, system-ui, sans-serif"; c.fillStyle = INK;
    const word = "DanzStak", wordW = c.measureText(word).width, iconW = mark ? 50 : 0, gap = mark ? 12 : 0, startX = cx - (iconW + gap + wordW) / 2;
    if (mark) { try { c.drawImage(mark, startX, markY - 4, 50, 50); } catch { /* the word alone */ } }
    c.textAlign = "left"; c.textBaseline = "top"; c.fillText(word, startX + iconW + gap, markY);
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("no image")), "image/png"));
  }

  const fileName = handle => `${String(handle || "danzstak").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "danzstak"}-qr.png`;
  const icon = name => window.danzstakIcon ? window.danzstakIcon(name) : document.createTextNode("");

  function open(url, opener) {
    const profile = window.danzstakCurrentProfile || {};
    const name = String(profile.name || "DanzStak").trim() || "DanzStak", handle = String(profile.handle || "").replace(/^@/, "");
    let rows;
    try { rows = matrix(url); } catch { window.danzstakShowFeedback?.(t("The QR code couldn't be made. Use Copy link."), { urgent: true }); return; }
    if (!dialog) { dialog = el("dialog", "profile-qr-dialog"); document.body.append(dialog); }
    let styleIndex = savedStyle();
    const paint = () => { dialog.dataset.style = STYLES[styleIndex].id; };
    paint();
    dialog.replaceChildren();
    const back = el("button", "profile-qr-back"); back.type = "button";
    back.dataset.iconLayout = "label"; back.setAttribute("aria-label", t("Close")); back.title = t("Close"); back.append(icon("arrow-left"));
    back.addEventListener("click", () => dialog.close());
    const card = el("figure", "profile-qr-card");
    const face = el("div", "profile-qr-face");
    if (profile.picture) { const image = el("img"); image.alt = ""; image.src = profile.picture; image.addEventListener("error", () => { image.remove(); face.textContent = initial(name); }); face.append(image); }
    else face.textContent = initial(name);
    const title = el("h2", "profile-qr-name", name); title.id = "profileQrName";
    dialog.setAttribute("aria-labelledby", title.id);
    const at = handle ? el("p", "profile-qr-handle", `@${handle}`) : null;
    const code = el("div", "profile-qr-code"); code.append(qrSvg(rows, t("QR code for {name}'s profile", { name })));
    const brand = el("p", "profile-qr-brand");
    const mark = el("img"); mark.src = "assets/danzstak-d-icon.png"; mark.alt = ""; mark.width = 22; mark.height = 22;
    brand.append(mark, document.createTextNode("DanzStak"));
    card.append(face, title, ...(at ? [at] : []), code, brand);
    const status = el("p", "profile-qr-status"); status.setAttribute("role", "status");
    let blob = null, blobStyle = "";
    const image = async () => { const style = STYLES[styleIndex]; if (!blob || blobStyle !== style.id) { blob = await drawCard({ name, handle, picture: profile.picture, rows, style }); blobStyle = style.id; } return blob; };
    const tile = (cls, iconName, words) => { const button = el("button", `profile-qr-tile ${cls}`); button.type = "button"; button.dataset.iconLayout = "label"; // keeps its words (icon-buttons.js)
    button.append(icon(iconName), el("span", "", words)); return button; };
    const copy = tile("profile-qr-copy", "link", t("Copy link"));
    copy.addEventListener("click", async () => {
      copy.disabled = true; let timer;
      try { await Promise.race([navigator.clipboard.writeText(url), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("clipboard")), 3000); })]); status.textContent = t("Link copied."); }
      catch { status.textContent = url; }
      finally { clearTimeout(timer); copy.disabled = false; }
    });
    const save = async () => {
      const link = el("a"); link.href = URL.createObjectURL(await image()); link.download = fileName(handle);
      document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      status.textContent = t("Saved.");
    };
    const share = tile("profile-qr-share", "share", t("Share profile"));
    share.addEventListener("click", async () => {
      share.disabled = true;
      try {
        if (!navigator.share) { await save(); return; }
        const file = new File([await image()], fileName(handle), { type: "image/png" });
        await navigator.share(navigator.canShare?.({ files: [file] }) ? { files: [file], title: name, url } : { title: name, url });
      } catch (error) {
        if (error?.name === "AbortError") return;
        try { await save(); } catch { status.textContent = t("The image couldn't be made. Take a screenshot instead."); }
      } finally { share.disabled = false; }
    });
    const tiles = el("div", "profile-qr-tiles"); tiles.append(copy, share);
    const hint = el("p", "profile-qr-hint", t("Tap the background to change the style"));
    const stage = el("div", "profile-qr-stage"); stage.append(card, tiles, status);
    dialog.append(back, stage, hint);
    // A tap on the ground (not the card, the tiles or the back arrow) changes the style.
    dialog.onclick = event => {
      if (event.target !== dialog && event.target !== stage && event.target !== hint) return;
      styleIndex = (styleIndex + 1) % STYLES.length; keepStyle(styleIndex); paint();
    };
    dialog.onclose = () => opener?.focus?.();
    dialog.showModal();
  }

  window.danzstakProfileQr = { open, matrix, STYLES };
})();
