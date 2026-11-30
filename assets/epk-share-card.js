"use strict";
// EPK link preview card (owner 2026-11-23: a private EPK link posted in Mix showed only "EPK Builder | DanzStak" — "Should
// have a preview"). Owner 2026-11-30, his shared link beside his EPK ("The share compared to the epk"): the card was a
// laminate with an empty "PHOTO" box while the EPK itself opens on his photo and logo, because the card only read a typed
// picture address and never the EPK's uploaded pictures.
// The artist's own browser draws a 1200x630 JPEG that looks like the top of the EPK: the same picture the EPK opens on
// (typed address, else the featured picture, else the first press photo or record jacket) edge to edge, the logo, the
// NAME and GENRE · HOME TOWN, an "EPK" sticker and the DanzStak mark. Facebook's post box shows only the middle square
// (x 285 to 915), so the logo, the name and the sticker stay inside it. With no picture: a poster, the name with a print
// shadow and a record behind it. It is uploaded like a profile picture and turned on with POST /epk/share-card; the server
// serves it at danzstak.com/e/<id>/card.jpg (infrastructure/auth-api/epk-share-preview.mjs).
(() => {
  const API = "https://api.danzstak.com", W = 1200, H = 630, LIMIT = 290 * 1024, VERSION = "epk-card-3";
  const MONO = '"JetBrains Mono", ui-monospace, monospace';
  const SAFE = { left: 285, right: 915 }, PAD = 34;
  // The words on the left and the DanzStak mark on the right sit the same distance from the card's edges (owner
  // 2026-11-30: "danzstak is the same distance as the epk edge").
  const EDGE = 44;
  const tools = () => window.danzstakCardTools;

  const firstGenre = kit => String((Array.isArray(kit.genres) ? kit.genres[0] : String(kit.genres || "").split(",")[0]) || "").trim();
  const line = kit => [firstGenre(kit), String(kit.hometown || "").trim()].filter(Boolean).join(" · ");
  const https = value => /^(?:https:\/\/|blob:)[^\s"'()\\]+$/i.test(String(value || "")) ? String(value) : "";
  const images = kit => (Array.isArray(kit.media) ? kit.media : []).filter(item => item && String(item.contentType || "").startsWith("image/") && https(item.url || item.previewUrl));
  const fromMedia = item => item ? { url: https(item.url || item.previewUrl), id: String(item.key || item.id || "") } : null;
  const typed = value => https(value) ? { url: https(value), id: https(value) } : null;
  // The same choice as the EPK page (epk.js render): what the kit opens on, and its logo.
  const heroOf = kit => typed(kit.heroImage) || fromMedia(images(kit).find(item => item.featured)) || fromMedia(images(kit).find(item => ["press-photo", "artwork"].includes(item.role)));
  const logoOf = kit => typed(kit.logoImage) || fromMedia(images(kit).find(item => item.role === "logo"));

  // What the card is drawn from; a change means a new card. Uploaded pictures count by their own id (their addresses are
  // signed again on every visit).
  async function signature(kit) {
    const source = JSON.stringify([VERSION, String(kit.artistName || "").trim(), firstGenre(kit), String(kit.hometown || "").trim(), heroOf(kit)?.id || "", logoOf(kit)?.id || ""]);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
    return Array.from(new Uint8Array(digest).slice(0, 16), byte => byte.toString(16).padStart(2, "0")).join("");
  }

  async function draw(kit) {
    const { FONT, picture, drawCovered, fitText, roundRect, jpeg } = tools();
    const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
    const context = canvas.getContext("2d");
    try { await Promise.all([document.fonts.load(`900 64px ${FONT}`), document.fonts.load(`700 24px ${MONO}`)]); } catch { /* the system font draws it */ }
    const [photo, logo, mark] = await Promise.all([picture(heroOf(kit)?.url), picture(logoOf(kit)?.url), picture(new URL("assets/danzstak-d-icon.png", location.href).href)]);
    const left = SAFE.left + PAD, width = SAFE.right - SAFE.left - PAD * 2;
    const name = String(kit.artistName || "").trim() || "Your act";
    const meta = line(kit).toUpperCase();

    context.fillStyle = "#0b0b0c"; context.fillRect(0, 0, W, H);
    if (photo) {
      // The EPK's own picture, edge to edge, darkened toward the bottom so the name reads on any photo.
      drawCovered(context, photo, 0, 0, W, H, 50, 35);
      const shade = context.createLinearGradient(0, 0, 0, H);
      shade.addColorStop(0, "rgba(11,11,12,.18)"); shade.addColorStop(.45, "rgba(11,11,12,.3)"); shade.addColorStop(1, "rgba(11,11,12,.92)");
      context.fillStyle = shade; context.fillRect(0, 0, W, H);
    } else {
      // No picture: a poster. A record turns up behind the name.
      const glow = context.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 460);
      glow.addColorStop(0, "rgba(255,90,31,.3)"); glow.addColorStop(1, "rgba(255,90,31,0)");
      context.fillStyle = glow; context.fillRect(0, 0, W, H);
      const cx = W / 2 + 70, cy = 250;
      context.fillStyle = "#151517"; context.beginPath(); context.arc(cx, cy, 235, 0, Math.PI * 2); context.fill();
      context.strokeStyle = "rgba(237,237,234,.09)"; context.lineWidth = 1.5;
      for (let r = 96; r < 232; r += 11) { context.beginPath(); context.arc(cx, cy, r, 0, Math.PI * 2); context.stroke(); }
      context.fillStyle = "#ff5a1f"; context.beginPath(); context.arc(cx, cy, 74, 0, Math.PI * 2); context.fill();
      context.fillStyle = "#0b0b0c"; context.beginPath(); context.arc(cx, cy, 9, 0, Math.PI * 2); context.fill();
    }
    context.fillStyle = "#ff5a1f"; context.fillRect(0, H - 8, W, 8);

    // The logo, top left of the middle square, as on the EPK.
    if (logo) {
      const box = 150, lw = logo.width, lh = logo.height, scale = Math.min(box / lw, box / lh);
      context.save(); context.shadowColor = "rgba(0,0,0,.5)"; context.shadowBlur = 22; context.shadowOffsetY = 8;
      context.drawImage(logo, left, 44, lw * scale, lh * scale); context.restore();
    }
    // The "EPK" sticker, top right of the middle square.
    context.save();
    context.translate(SAFE.right - PAD - 62, 86); context.rotate(6 * Math.PI / 180);
    context.fillStyle = "#ff5a1f"; roundRect(context, -62, -32, 124, 64, 6); context.fill();
    context.fillStyle = "#0b0b0c"; context.font = `900 40px ${FONT}`; context.textAlign = "center"; context.textBaseline = "middle"; context.fillText("EPK", 0, 2);
    context.restore();

    // The name, as large as fits the middle square, then GENRE · HOME TOWN.
    context.textAlign = "left"; context.textBaseline = "alphabetic";
    const last = meta ? 498 : 540;
    // One line when it fits large; a long name ("Sleeping Dragon Records") takes two lines, never an ellipsis at 40px.
    const measure = (text, size) => { context.font = `900 ${size}px ${FONT}`; return context.measureText(text).width; };
    const words = name.split(/\s+/);
    let lines = [name], size = 118;
    while (size > 64 && measure(name, size) > width) size -= 2;
    if (measure(name, size) > width && words.length > 1) {
      let best = 1, gap = Infinity;
      for (let cut = 1; cut < words.length; cut += 1) { const d = Math.abs(measure(words.slice(0, cut).join(" "), 80) - measure(words.slice(cut).join(" "), 80)); if (d < gap) { gap = d; best = cut; } }
      lines = [words.slice(0, best).join(" "), words.slice(best).join(" ")]; size = 92;
      while (size > 36 && Math.max(...lines.map(text => measure(text, size))) > width) size -= 2;
    }
    lines = lines.map(text => fitText(context, text, width, size, Math.min(size, 36), 900));
    context.font = `900 ${size}px ${FONT}`;
    lines.forEach((text, index) => {
      const baseline = last - (lines.length - 1 - index) * size * 1.02;
      context.save();
      if (photo) { context.shadowColor = "rgba(0,0,0,.65)"; context.shadowBlur = 24; context.shadowOffsetY = 4; }
      else { context.fillStyle = "#ff5a1f"; context.fillText(text, left + Math.max(3, size * .045), baseline + Math.max(3, size * .045)); }
      context.fillStyle = "#f5f5f2"; context.fillText(text, left, baseline);
      context.restore();
    });
    if (meta) {
      if ("letterSpacing" in context) context.letterSpacing = "3px";
      const text = fitText(context, meta, width, 26, 16, 700, MONO);
      context.fillStyle = "#ff8a5c"; context.fillText(text, left + 2, 556);
      if ("letterSpacing" in context) context.letterSpacing = "0px";
    }

    // Outside the middle square (the full-width card shows them): what it is, and whose it is.
    context.fillStyle = "#f5f5f2"; context.font = `700 20px ${MONO}`; context.textBaseline = "alphabetic";
    if ("letterSpacing" in context) context.letterSpacing = "3px";
    context.fillText("ELECTRONIC", EDGE, 530); context.fillText("PRESS KIT", EDGE, 558);
    if ("letterSpacing" in context) context.letterSpacing = "0px";
    context.font = `800 30px ${FONT}`; context.textBaseline = "middle";
    const word = context.measureText("DanzStak").width, wordX = W - EDGE - word;
    if (mark) context.drawImage(mark, wordX - 62, 506, 52, 52);
    context.fillText("DanzStak", wordX, 533);
    return jpeg(canvas, LIMIT);
  }

  async function post(body) {
    const response = await fetch(API + "/epk/share-card", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(window.danzstakEpkLibrary?.body(body) || body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The link preview couldn't be saved.");
    return data;
  }
  // Draw, upload and turn on the card. Returns the server's answer ({ shareCard, shareCardSig, shareUrl }) and the picture.
  async function publish(kit) {
    const [blob, sig] = await Promise.all([draw(kit), signature(kit)]);
    const ticketResponse = await fetch(API + "/stories", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contentType: "image/jpeg", purpose: "profile" }) });
    const ticket = await ticketResponse.json().catch(() => ({}));
    if (!ticketResponse.ok || !ticket.uploadUrl || !ticket.mediaKey) throw new Error(ticket.error || "The link preview couldn't be saved.");
    const upload = await fetch(ticket.uploadUrl, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: blob });
    if (!upload.ok) throw new Error("The link preview couldn't be saved.");
    try { return { ...(await post({ mediaKey: ticket.mediaKey, sig })), blob }; }
    catch (error) {
      fetch(API + "/stories", { method: "POST", credentials: "include", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "discard", mediaKey: ticket.mediaKey }) }).catch(() => {});
      throw error;
    }
  }
  const turnOff = () => post({ off: true });

  window.danzstakEpkCard = Object.freeze({ draw, signature, publish, turnOff });
})();
