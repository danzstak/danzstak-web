// Shared by browser checks (owner 12 Dec 2026, "UNISON throughout"): window.__ink(box) gives the space between a box's
// edge and the first and last thing you can see in it (words, pictures, icons, filled backgrounds, borders).
// The visible top and bottom inside a box: words, pictures, icons, and anything with a fill or a border.
window.__ink = box => {
  const clear = color => !color || /rgba\(0, 0, 0, 0\)|transparent/.test(color);
  const behind = n => { for (let p = n.parentElement; p; p = p.parentElement) { const color = getComputedStyle(p).backgroundColor; if (!clear(color)) return color; } return "rgb(255, 255, 255)"; };
  let top = Infinity, bottom = -Infinity, topEl = null, botEl = null;
  const see = (r, n) => { if (!r.height || !r.width) return; if (r.top < top) { top = r.top; topEl = n; } if (r.bottom > bottom) { bottom = r.bottom; botEl = n; } };
  for (const n of box.querySelectorAll("*")) {
    if (n.closest("[hidden]")) continue;
    const cs = getComputedStyle(n); if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") continue;
    const r = n.getBoundingClientRect(); if (r.bottom < 0 || !r.height) continue;
    const media = /^(IMG|svg|IFRAME|VIDEO|CANVAS)$/.test(n.tagName);
    const fill = cs.backgroundImage !== "none" || (clear(cs.backgroundColor) ? false : cs.backgroundColor !== behind(n)); // white on white is not seen
    const line = ["Top","Bottom"].some(s => parseFloat(cs[`border${s}Width`]) > 0 && !/rgba\(0, 0, 0, 0\)/.test(cs[`border${s}Color`]));
    if (media || fill) { see(r, n); continue; }
    if (line) { if (parseFloat(cs.borderTopWidth) > 0) see({ top: r.top, bottom: r.top + 1, width: 1, height: 1 }, n); if (parseFloat(cs.borderBottomWidth) > 0) see({ top: r.bottom - 1, bottom: r.bottom, width: 1, height: 1 }, n); }
    if (n.tagName === "svg" || n.closest("svg")) continue;
    for (const c of n.childNodes) if (c.nodeType === 3 && c.textContent.trim()) { const range = document.createRange(); range.selectNodeContents(c); see(range.getBoundingClientRect(), n); }
  }
  const b = box.getBoundingClientRect(), name = n => n ? `${n.tagName.toLowerCase()}.${String(n.className?.baseVal ?? n.className).split(" ")[0]}` : "";
  return { top: Math.round(top - b.top), bottom: Math.round(b.bottom - bottom), topEl: name(topEl), botEl: name(botEl) };
};
