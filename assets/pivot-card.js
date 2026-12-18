"use strict";
// "I'm on DanzStak" share card (LAUNCH-KIT part 2; owner 17 Dec, the launch plan's Wed 23 Dec step and the Pivot videos'
// ask). Made on the phone, in two sizes: tall 1080x1350 (Instagram, TikTok) and wide 1200x630 (Facebook, X). The
// member's round photo, name, @username, "I pivoted to DanzStak" in the zine look (paper, black and red, Anton) and their
// invite link. The phone's share sheet takes the picture and the link; nothing is posted for them. No numbers on the
// card: only the link and the @username can hold digits, because they are the member's own.
//
// The link is https://danzstak.com/?ref=<code> (the landing page): a profile page (/@username) does not carry an invite
// code through Sign Up, the landing does (home.js keeps ?ref= for the visit and sends it with Sign Up).
(() => {
  const SIZES = { tall: { w: 1080, h: 1350 }, wide: { w: 1200, h: 630 } };
  const PAPER = "#f1e9d8", INK = "#111111", RED = "#b3001b";
  // The owner's words (queue row) in it/fr/es; the German is Claude's.
  const PIVOT = { en: "I pivoted to DanzStak", it: "Sono passato a DanzStak", fr: "Je suis passé sur DanzStak", es: "Me pasé a DanzStak", de: "Ich bin zu DanzStak gewechselt" };
  const pivotLine = language => PIVOT[language] || PIVOT.en;

  let fontReady = null;
  function loadFont() {
    if (!fontReady) {
      fontReady = (async () => {
        try {
          if (typeof FontFace !== "function" || !document.fonts) return;
          const face = new FontFace("Anton", "url(assets/fonts/anton.woff2)");
          await face.load(); document.fonts.add(face);
        } catch {}
      })();
    }
    return fontReady;
  }
  function loadPhoto(src) {
    return new Promise(resolve => {
      if (!/^https:\/\//.test(String(src || ""))) { resolve(null); return; }
      const img = new Image(); img.crossOrigin = "anonymous"; img.decoding = "async";
      const timer = setTimeout(() => resolve(null), 8000);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); resolve(null); };
      img.src = src;
    });
  }
  // A fixed sprinkle of paper grain: the same card every time.
  function grain(c, w, h) {
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    c.fillStyle = "rgba(17,17,17,0.05)";
    for (let i = 0; i < Math.round(w * h / 900); i++) c.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
  }
  // The largest size up to `max` that fits `width`.
  function fit(c, text, weightFamily, max, width) {
    let size = max;
    do { c.font = `${weightFamily.replace("{size}", size)}`; size -= 2; } while (c.measureText(text).width > width && size > 12);
    return size + 2;
  }
  const display = "400 {size}px Anton, Impact, 'Arial Narrow', sans-serif";
  const plain = "700 {size}px system-ui, -apple-system, 'Segoe UI', sans-serif";
  const mono = "600 {size}px ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";
  const initials = name => String(name || "").split(/\s+/).map(word => word.replace(/[^\p{L}]/gu, "")[0] || "").join("").slice(0, 2).toUpperCase() || "D";

  function photoCircle(c, img, name, x, y, r) {
    c.save();
    c.beginPath(); c.arc(x, y, r + 12, 0, Math.PI * 2); c.fillStyle = INK; c.fill();
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.closePath(); c.clip();
    if (img) {
      const scale = Math.max((r * 2) / img.naturalWidth, (r * 2) / img.naturalHeight), w = img.naturalWidth * scale, h = img.naturalHeight * scale;
      c.drawImage(img, x - w / 2, y - h / 2, w, h);
    } else {
      c.fillStyle = INK; c.fillRect(x - r, y - r, r * 2, r * 2);
      c.fillStyle = PAPER; c.textAlign = "center"; c.textBaseline = "middle"; c.font = display.replace("{size}", Math.round(r * 0.9));
      c.fillText(initials(name), x, y + r * 0.04);
    }
    c.restore();
  }
  // The headline on a red band, like a strip of tape.
  function tape(c, text, x, y, maxWidth, size, align) {
    c.font = display.replace("{size}", size);
    const width = Math.min(maxWidth, c.measureText(text).width), left = align === "center" ? x - width / 2 : x;
    c.save(); c.translate(left + width / 2, y); c.rotate(-0.025);
    c.fillStyle = RED; c.fillRect(-width / 2 - 24, -size * 0.62, width + 48, size * 1.24);
    c.fillStyle = PAPER; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 0, size * 0.04, maxWidth);
    c.restore();
  }

  // draw({ size, name, handle, photo, link, language }) → canvas
  async function draw({ size = "tall", name = "", handle = "", photo = "", link = "", language = "en" } = {}) {
    await loadFont();
    const { w, h } = SIZES[size] || SIZES.tall;
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    const c = canvas.getContext("2d");
    c.fillStyle = PAPER; c.fillRect(0, 0, w, h); grain(c, w, h);
    const img = await loadPhoto(photo);
    const who = String(name || "").trim().slice(0, 60) || "DanzStak", at = handle ? `@${String(handle).replace(/^@/, "").slice(0, 40)}` : "";
    const headline = pivotLine(language).toUpperCase(), address = String(link || "").replace(/^https:\/\//, "");
    if (size === "wide") {
      c.fillStyle = RED; c.fillRect(0, 0, 36, h);
      photoCircle(c, img, who, 270, h / 2, 170);
      const left = 500, room = w - left - 60;
      c.textAlign = "left"; c.textBaseline = "alphabetic";
      c.fillStyle = RED; c.font = display.replace("{size}", 46); c.fillText("DANZSTAK", left, 104);
      c.fillStyle = INK; fit(c, who.toUpperCase(), display, 84, room); c.fillText(who.toUpperCase(), left, 222, room);
      if (at) { c.fillStyle = RED; fit(c, at, plain, 38, room); c.fillText(at, left, 278, room); }
      tape(c, headline, left + 10, 392, room - 40, fit(c, headline, display, 66, room - 60), "left");
      c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = INK; fit(c, address, mono, 30, room); c.fillText(address, left, 548, room);
    } else {
      c.fillStyle = RED; c.fillRect(0, 0, w, 150);
      c.fillStyle = PAPER; c.textAlign = "left"; c.textBaseline = "middle"; c.font = display.replace("{size}", 92); c.fillText("DANZSTAK", 70, 80);
      photoCircle(c, img, who, w / 2, 470, 220);
      c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = INK;
      fit(c, who.toUpperCase(), display, 104, w - 140); c.fillText(who.toUpperCase(), w / 2, 838, w - 140);
      if (at) { c.fillStyle = RED; fit(c, at, plain, 50, w - 140); c.fillText(at, w / 2, 912, w - 140); }
      tape(c, headline, w / 2, 1070, w - 160, fit(c, headline, display, 112, w - 200), "center");
      c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = INK; fit(c, address, mono, 40, w - 140); c.fillText(address, w / 2, 1262, w - 140);
    }
    return canvas;
  }

  const blobOf = canvas => new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("card")), "image/png"));

  // share(...) → "shared" | "saved" | "cancelled". The share sheet with the picture and the link; where a phone or
  // browser can't share a picture, the picture is saved and the link copied.
  async function share(options) {
    const canvas = await draw(options);
    const blob = await blobOf(canvas);
    const file = new File([blob], `danzstak-${options.size === "wide" ? "wide" : "tall"}.png`, { type: "image/png" });
    const text = `${pivotLine(options.language)} ${options.link}`;
    if (navigator.canShare?.({ files: [file] }) && navigator.share) {
      try { await navigator.share({ files: [file], text, title: "DanzStak" }); return "shared"; }
      catch (error) { if (error?.name === "AbortError") return "cancelled"; }
    }
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    try { await navigator.clipboard.writeText(options.link); } catch {}
    return "saved";
  }

  window.danzstakPivotCard = { draw, share, pivotLine, SIZES };
})();
