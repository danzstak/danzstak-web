"use strict";
// Runs inside a page (page.evaluate(reader)): gives it window.__worstLabel(el), the hardest-to-read words in an element and
// how far they fall short of 4.5:1 (3:1 for large type) against what is painted behind them. Words over a picture or a
// strong fade are left to the eye. A faint pattern (The Stage's grain, a soft tint) counts as plain ground and is read at its
// hardest spot: until 2 Jan 2027 it was skipped, and with it most of The Stage. Shared by browser-checks/night-highlights.cjs,
// browser-checks/epk-builder-look.cjs and browser-checks/looks-words.cjs.
const reader = () => {
  // color-mix() comes back as color(srgb 0.97 0.95 0.91 / 0.85), each part 0 to 1, not rgb(247, 242, 231).
  const num = c => { const v = (c.match(/[\d.]+/g) || []).map(Number); return c.startsWith("color(srgb") ? v.map((x, i) => i < 3 ? x * 255 : x) : v; };
  const lum = v => { const a = v.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; };
  const over = (front, back) => { const a = front.length > 3 ? front[3] : 1; return [0, 1, 2].map(i => front[i] * a + back[i] * (1 - a)); };
  window.__worstLabel = el => {
    let worst = null;
    for (const node of [el, ...el.querySelectorAll("*")]) {
      if (![...node.childNodes].some(child => child.nodeType === 3 && child.textContent.trim())) continue;
      const box = node.getBoundingClientRect(), style = getComputedStyle(node);
      if (!box.width || !box.height || style.visibility === "hidden" || Number(style.opacity) < .1) continue;
      const layers = []; let art = false;
      for (let up = node; up; up = up.parentElement) {
        const s = getComputedStyle(up), c = num(s.backgroundColor), picture = s.backgroundImage, plain = [c];
        if (picture !== "none" && up !== document.body) { if (/url\(|image-set|conic/.test(picture)) { art = true; break; } for (const stop of picture.match(/(?:rgba?|color)\([^)]+\)/g) || []) plain.push(num(stop)); }
        layers.push(plain); if (c.length < 4 || c[3] === 1) break;
      }
      if (art) continue;
      // Each layer is its plain colour, then that colour under every stop of its pattern.
      let grounds = [[255, 255, 255]]; for (const [plain, ...stops] of layers.reverse()) grounds = grounds.flatMap(back => { const base = over(plain, back); return [base, ...stops.map(stop => over(stop, base))]; }).slice(0, 200);
      // A strong fade or a bold pattern is left to the eye.
      const lights = grounds.map(lum); if ((Math.max(...lights) + .05) / (Math.min(...lights) + .05) > 1.35) continue;
      const read = grounds.map(back => { const [x, y] = [lum(over(num(style.color), back)), lum(back)]; return { back, ratio: (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }; }).sort((x, y) => x.ratio - y.ratio)[0], ratio = read.ratio, ground = read.back;
      const size = parseFloat(style.fontSize), large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700), short = (large ? 3 : 4.5) - ratio;
      if (!worst || short > worst.short) worst = { short, ratio, text: node.textContent.trim().slice(0, 28), ink: style.color, ground: ground.map(Math.round).join(",") };
    }
    return worst;
  };
};

module.exports = { reader };
