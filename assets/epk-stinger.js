"use strict";
// The stinger: a flash-style intro on AI-assisted EPKs (owner 2026-12-03: "Can you make like a stinger intro to the ai
// assisted epks", "Like a flash type intro"). About 1.8 s before the public EPK: strobes in the EPK's own look, the logo
// Reworked as a title card (owner 2026-12-04: "the stinger is hokie", "the layout is wrong"): quick cuts of the act's own
// photos, one flash, the name (or logo) rises into place, an accent rule, the genres and home town, then a fade into the page.
// Only where the server marked the EPK as AI-assisted (kit.aiBuilt, set from the AI EPK purchase, never by the page).
// Once per visit per EPK; a tap or any key skips it; never with "reduce motion", in print, or in the builder.
(() => {
  const DURATION = 1700; // a bumper: short (owner: "A bumber something short"); then a 300 ms fade
  const say = value => window.danzstakTranslate?.(value) || value;
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const seen = id => { try { return sessionStorage.getItem(`danzstak-stinger-${id}`) === "1"; } catch { return false; } };
  const remember = id => { try { sessionStorage.setItem(`danzstak-stinger-${id}`, "1"); } catch {} };

  // The name on one line, as large as fits (owner: "the layout is wrong"; a phone broke EROTICON into EROTIC / ON). A name
  // too long for one line at a readable size wraps between its words, never inside a word.
  function fit(name, rule) {
    const room = innerWidth * 0.86, roomHigh = innerHeight * 0.42;
    name.classList.remove("is-wrapped");
    let size = Math.min(176, innerWidth * 0.17, innerHeight * 0.2);
    name.style.fontSize = `${size}px`;
    if (name.scrollWidth > room) size = size * room / name.scrollWidth;
    if (size < 34 && /\s/.test(name.textContent.trim())) {
      name.classList.add("is-wrapped"); size = Math.min(176, innerWidth * 0.17, innerHeight * 0.2);
      for (let i = 0; i < 40; i++) { name.style.fontSize = `${size}px`; if (name.scrollWidth <= room + 1 && name.offsetHeight <= roomHigh) break; size *= 0.94; }
    } else name.style.fontSize = `${Math.max(size, 18)}px`;
    rule.style.setProperty("--rule", `${Math.min(name.getBoundingClientRect().width || room, room)}px`);
  }

  function play(kit, preview, { id = "epk", logo = "", photos = [] } = {}) {
    if (!kit?.aiBuilt || !document.body.classList.contains("public-mode")) return null;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || seen(id) || document.querySelector(".epk-stinger")) return null;
    remember(id);
    const style = getComputedStyle(preview || document.documentElement);
    const stage = el("div", "epk-stinger");
    stage.setAttribute("role", "presentation");
    stage.style.setProperty("--stinger-accent", style.getPropertyValue("--epk-accent").trim() || "#ff5a1f");
    stage.style.setProperty("--stinger-ground", style.getPropertyValue("--epk-ground").trim() || "#0b0b0c");
    stage.style.setProperty("--stinger-ink", style.getPropertyValue("--epk-ink").trim() || "#fff");
    stage.style.setProperty("--stinger-display", style.getPropertyValue("--epk-display").trim() || "inherit");
    // The act's own pictures (owner: "Use the users own images if you can"): quick cuts under the strobe, the last one
    // held dim behind the name.
    const cuts = [...new Set(photos.filter(src => typeof src === "string" && src))].slice(0, 4);
    stage.style.setProperty("--cuts-end", `${cuts.length * 140}ms`);
    if (cuts.length) {
      const reel = el("div", "epk-stinger__cuts");
      cuts.forEach((src, index) => { const img = el("img"); img.src = src; img.alt = ""; img.decoding = "async"; img.style.setProperty("--cut", index); reel.append(img); });
      stage.append(reel, el("i", "epk-stinger__flash"));
    }
    const mark = el("div", "epk-stinger__mark"), rule = el("i", "epk-stinger__rule");
    let name = null;
    if (logo) { const img = el("img", "epk-stinger__logo"); img.src = logo; img.alt = ""; img.addEventListener("load", () => { const width = img.getBoundingClientRect().width; if (width) rule.style.setProperty("--rule", `${Math.round(width * 0.7)}px`); }); mark.append(img); }
    else { name = el("strong", "epk-stinger__name", kit.artistName || ""); mark.append(name); }
    mark.append(rule);
    // The genres and home town: one line where it fits; a long list wraps between items, never inside one.
    // The genres on one line, the home town on its own line under them (never a "·" left hanging at a line's end).
    const genres = (kit.genres || []).filter(Boolean).slice(0, 3), town = kit.hometown || "";
    if (genres.length || town) {
      const tag = el("span", "epk-stinger__tag");
      genres.forEach((item, index) => { if (index) tag.append(el("span", "epk-stinger__sep", " · ")); tag.append(el("span", "", item)); });
      if (town) { if (genres.length) tag.append(el("span", "epk-stinger__sep is-break", " · ")); tag.append(el("span", "epk-stinger__town", town)); }
      mark.append(tag);
    }
    stage.append(mark);
    const skip = el("button", "epk-stinger__skip", say("Skip")); skip.type = "button";
    stage.append(skip);
    [stage, mark].forEach(node => { node.dataset.noTranslate = ""; });
    let done = false;
    const end = () => {
      if (done) return; done = true;
      stage.classList.add("is-out");
      document.removeEventListener("keydown", end);
      setTimeout(() => { stage.remove(); document.documentElement.classList.remove("epk-stinger-on"); }, 300);
    };
    stage.addEventListener("click", end);
    document.addEventListener("keydown", end);
    document.documentElement.classList.add("epk-stinger-on");
    document.body.append(stage);
    // Measured again once the look's display font has loaded (a wider face must still fit).
    if (name) { fit(name, rule); document.fonts?.ready.then(() => { if (name.isConnected) fit(name, rule); }); } else rule.style.setProperty("--rule", "min(40vw, 240px)");
    setTimeout(end, DURATION);
    return stage;
  }
  window.danzstakEpkStinger = { play, DURATION };
})();
