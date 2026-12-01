"use strict";
// The EPK's big name must always be readable over the hero photo (owner 2026-11-30, his own EPK: the name "in white on
// the epk so you cant see it"). Each look writes the name in its ink (light on the dark looks), which vanished over a
// light photo: the fade to the look's ground only darkens the bottom of the hero.
// After the hero is drawn, the photo behind the name is measured (with the fade over it); when the look's ink has too
// little contrast there, the name and the lines under it switch to near-black or white, whichever reads better.
// The same file keeps the name whole: it shrinks to fit the hero instead of breaking inside a word.
// A photo that can't be measured keeps the look's ink (a soft halo in the ground colour, in epk-looks.css, still helps).
(root => {
  const DARK = [11, 11, 12], LIGHT = [255, 255, 255], ENOUGH = 3; // WCAG: 3:1 for large text
  const channel = value => { const c = value / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const blend = (top, under, alpha) => top.map((value, index) => value * alpha + under[index] * (1 - alpha));
  // The look's fade over the photo: clear down to 22% of the hero's height, then up to 91% ground at the bottom.
  const fadeAt = fraction => fraction <= 0.22 ? 0 : Math.min(0.91, (fraction - 0.22) / 0.78 * 0.91);
  // The colour to write in: the look's ink when it reads on this backdrop, else near-black or white. null = keep the ink.
  function pick(ink, backdrops) {
    const worst = colour => Math.min(...backdrops.map(backdrop => contrast(colour, backdrop)));
    if (!backdrops.length || worst(ink) >= ENOUGH) return null;
    return worst(DARK) >= worst(LIGHT) ? DARK : LIGHT;
  }
  const parse = text => { const parts = String(text).match(/[\d.]+/g); return parts && parts.length >= 3 ? parts.slice(0, 3).map(Number) : null; };

  // The colour really behind the hero: its own background, else the first ancestor that has one (a see-through
  // background is not black: the punk look's paper showed a white name on light paper, 2026-12-01).
  function groundOf(hero) {
    for (let node = hero; node && node.nodeType === 1; node = node.parentElement) {
      const value = getComputedStyle(node).backgroundColor, parts = String(value).match(/[\d.]+/g);
      if (parts && parts.length >= 3 && (parts.length < 4 || Number(parts[3]) > 0.5)) return parts.slice(0, 3).map(Number);
    }
    return DARK;
  }
  function apply(hero, source) {
    const name = hero?.querySelector("h1"); if (!hero || !name || !source) return;
    const image = new Image();
    image.crossOrigin = "anonymous"; image.decoding = "async";
    image.onload = () => {
      try {
        if (!hero.isConnected) return;
        if (!image.naturalWidth || !image.naturalHeight) return;
        // The picture shows whole at its own shape: the hero learns its shape, then is measured once laid out again.
        const ratio = (image.naturalWidth / image.naturalHeight).toFixed(4);
        if (hero.querySelector(".epk-hero-space") && hero.style.getPropertyValue("--epk-hero-ratio") !== ratio) {
          hero.style.setProperty("--epk-hero-ratio", ratio); hero.classList.add("is-sized");
          return requestAnimationFrame(() => { fit(hero); apply(hero, source); });
        }
        const box = hero.getBoundingClientRect(), nameBox = name.getBoundingClientRect();
        if (!box.width || !box.height) return;
        // Sized: full width from the top, never taller than 80% of the window (epk-public-look.css). Otherwise it covers the hero.
        const sized = hero.classList.contains("is-sized"), cap = (root.innerHeight || 800) * 0.8;
        const scale = sized ? Math.min(box.width, cap * image.naturalWidth / image.naturalHeight) / image.naturalWidth : Math.max(box.width / image.naturalWidth, box.height / image.naturalHeight);
        const left = (box.width - image.naturalWidth * scale) / 2, top = sized ? 0 : (box.height - image.naturalHeight * scale) / 2;
        const canvas = document.createElement("canvas"), W = 24, H = 12; canvas.width = W; canvas.height = H;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        // Behind the name and the lines under it: from the name's top to the hero's bottom padding.
        const area = { x: nameBox.left - box.left, y: nameBox.top - box.top, w: Math.max(1, nameBox.width), h: Math.max(1, box.bottom - nameBox.top - 12) };
        const ground = groundOf(hero);
        context.fillStyle = `rgb(${ground.join(" ")})`; context.fillRect(0, 0, W, H); // below the picture: the look's real ground
        context.drawImage(image, (area.x - left) / scale, (area.y - top) / scale, area.w / scale, area.h / scale, 0, 0, W, H);
        const pixels = context.getImageData(0, 0, W, H).data, style = getComputedStyle(hero);
        const ink = parse(style.color) || LIGHT, backdrops = []; // the look's own ink (the hero's), never a tone set earlier
        for (let row = 0; row < H; row++) {
          const fraction = (area.y + (row + 0.5) / H * area.h) / box.height;
          for (let column = 0; column < W; column++) { const at = (row * W + column) * 4; backdrops.push(blend(ground, [pixels[at], pixels[at + 1], pixels[at + 2]], fadeAt(fraction))); }
        }
        // Judge the name on the rows it sits on.
        const nameRows = Math.max(1, Math.round(nameBox.height / area.h * H));
        const chosen = pick(ink, backdrops.slice(0, nameRows * W));
        if (chosen) { hero.dataset.nameTone = chosen === DARK ? "dark" : "light"; hero.style.setProperty("--epk-name-ink", `rgb(${chosen.join(" ")})`); }
        else { delete hero.dataset.nameTone; hero.style.removeProperty("--epk-name-ink"); }
        // The lines under the name sit lower, deeper in the fade, so they are judged on their own rows.
        const below = pick(ink, backdrops.slice(nameRows * W));
        if (below) { hero.dataset.linesTone = below === DARK ? "dark" : "light"; hero.style.setProperty("--epk-lines-ink", `rgb(${below.join(" ")})`); }
        else { delete hero.dataset.linesTone; hero.style.removeProperty("--epk-lines-ink"); }
      } catch { /* a photo that can't be read keeps the look's ink */ }
    };
    image.src = source;
  }
  // The name never splits inside a word (owner's screenshot 2026-11-30: "Erotico / n"). The look's size is the most it
  // may be; it shrinks until the longest word fits the hero's width (28px at least; only then may a word break).
  const MIN_NAME_PX = 28;
  function fit(hero) {
    const name = hero?.querySelector("h1"); if (!name || !hero.isConnected) return;
    name.style.fontSize = ""; name.style.overflowWrap = "normal"; name.style.wordBreak = "normal";
    let size = parseFloat(getComputedStyle(name).fontSize) || 0;
    for (let tries = 0; tries < 40 && size > MIN_NAME_PX && name.scrollWidth > name.clientWidth + 1; tries++) { size = Math.max(MIN_NAME_PX, size * 0.94); name.style.fontSize = `${size}px`; }
    if (name.scrollWidth > name.clientWidth + 1) { name.style.overflowWrap = "anywhere"; }
  }
  function watch(hero, source) {
    const again = () => { fit(hero); if (source) apply(hero, source); };
    again();
    document.fonts?.ready?.then(() => { if (hero.isConnected) again(); });
    if (typeof ResizeObserver === "function") {
      let width = hero.clientWidth;
      const observer = new ResizeObserver(() => { if (!hero.isConnected) return observer.disconnect(); if (hero.clientWidth !== width) { width = hero.clientWidth; again(); } });
      observer.observe(hero);
    }
  }
  const api = { apply, pick, contrast, fadeAt, fit, watch };
  if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakEpkHeroTone = api;
})(typeof window === "undefined" ? globalThis : window);
