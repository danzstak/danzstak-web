"use strict";
// The stinger: a flash-style intro on AI-assisted EPKs (owner 2026-12-03: "Can you make like a stinger intro to the ai
// assisted epks", "Like a flash type intro"). About 1.8 s before the public EPK: strobes in the EPK's own look, the logo
// (or the act's name) slams in over quick cuts of the act's own photos with a glitch, the genres and home town stamp under it, then a wipe into the page.
// Only where the server marked the EPK as AI-assisted (kit.aiBuilt, set from the AI EPK purchase, never by the page).
// Once per visit per EPK; a tap or any key skips it; never with "reduce motion", in print, or in the builder.
(() => {
  const DURATION = 1800; // a bumper: short (owner: "A bumber something short")
  const say = value => window.danzstakTranslate?.(value) || value;
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const seen = id => { try { return sessionStorage.getItem(`danzstak-stinger-${id}`) === "1"; } catch { return false; } };
  const remember = id => { try { sessionStorage.setItem(`danzstak-stinger-${id}`, "1"); } catch {} };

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
    if (cuts.length) {
      const reel = el("div", "epk-stinger__cuts");
      cuts.forEach((src, index) => { const img = el("img"); img.src = src; img.alt = ""; img.decoding = "async"; img.style.setProperty("--cut", index); if (index === cuts.length - 1) img.className = "is-last"; reel.append(img); });
      reel.style.setProperty("--cuts", cuts.length);
      stage.append(reel);
    }
    stage.append(el("i", "epk-stinger__flash"), el("i", "epk-stinger__bars"));
    const mark = el("div", "epk-stinger__mark");
    if (logo) { const img = el("img", "epk-stinger__logo"); img.src = logo; img.alt = ""; mark.append(img); }
    else { const name = el("strong", "epk-stinger__name", kit.artistName || ""); name.dataset.text = kit.artistName || ""; mark.append(name); }
    const tag = [...(kit.genres || []).slice(0, 3), kit.hometown].filter(Boolean).join(" · ");
    if (tag) mark.append(el("span", "epk-stinger__tag", tag));
    stage.append(mark);
    const skip = el("button", "epk-stinger__skip", say("Skip")); skip.type = "button";
    stage.append(skip);
    [stage, mark].forEach(node => { node.dataset.noTranslate = ""; });
    let done = false;
    const end = () => {
      if (done) return; done = true;
      stage.classList.add("is-out");
      document.removeEventListener("keydown", end);
      setTimeout(() => { stage.remove(); document.documentElement.classList.remove("epk-stinger-on"); }, 380);
    };
    stage.addEventListener("click", end);
    document.addEventListener("keydown", end);
    document.documentElement.classList.add("epk-stinger-on");
    document.body.append(stage);
    setTimeout(end, DURATION);
    return stage;
  }
  window.danzstakEpkStinger = { play, DURATION };
})();
