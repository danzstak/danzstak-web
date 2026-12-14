// Picture-book guides (docs/tasks/48-how-to-guides.md; owner 2026-12-13: "the screenshots in the how to book
// yourself", then "make one"). One step per page: a phone screenshot, the button to tap ringed in orange, one line in
// the member's language, and a "3 / 17" count. Swipe the picture, tap the arrows, or use the arrow keys. The line is
// the page's text for a screen reader (the picture shows the same thing). A guide is assets/guides/<id>/steps.js.
(() => {
  "use strict";
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ds-icon"); svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use"); use.setAttribute("href", "assets/icons.svg#chevron-right");
    svg.append(use); return svg;
  }
  const pick = (words, lang) => (words && (words[lang] || words.en)) || "";
  const fill = (text, values) => String(text || "").replace(/\{(\w+)\}/g, (all, key) => (key in values ? String(values[key]) : all));

  function mount(holder, guide, options = {}) {
    const lang = options.lang || "en", ui = options.ui || {}, steps = guide.steps;
    const source = step => `assets/guides/${guide.id}/${step.image}?v=${guide.version || 1}`;
    const root = el("div", "guide");
    root.dataset.guide = guide.id;
    const shot = el("div", "guide__shot");
    const picture = el("img", "guide__img");
    picture.alt = ""; picture.width = 600; picture.height = 1298; picture.decoding = "async"; picture.draggable = false;
    const ring = el("span", "guide__ring"); ring.setAttribute("aria-hidden", "true");
    shot.append(picture, ring);
    const line = el("p", "guide__line"); line.setAttribute("aria-live", "polite");
    const button = (className, label) => {
      const node = el("button", `ds-icon-btn ${className}`); node.type = "button";
      node.setAttribute("aria-label", label || ""); node.append(icon()); return node;
    };
    const back = button("guide__prev", ui.guidePrev), forward = button("guide__next", ui.guideNext);
    const count = el("span", "guide__count"); count.setAttribute("aria-hidden", "true");
    const bar = el("div", "guide__bar"); bar.append(back, count, forward);
    root.append(shot, line, bar);
    if (ui.guideNote) root.append(el("p", "guide__note", ui.guideNote));
    holder.replaceChildren(root);

    let at = -1;
    function go(index) {
      const next = Math.max(0, Math.min(steps.length - 1, index));
      if (next === at) return;
      at = next;
      const step = steps[at], [left, top, width, height] = step.ring;
      picture.src = source(step);
      // Style properties, not a style attribute: the pages' CSP allows the one and not the other.
      ring.style.left = `${left}%`; ring.style.top = `${top}%`; ring.style.width = `${width}%`; ring.style.height = `${height}%`;
      ring.classList.remove("is-new"); void ring.offsetWidth; ring.classList.add("is-new");
      line.replaceChildren(el("span", "ds-sr-only", `${fill(ui.guideStep, { n: at + 1, total: steps.length })}. `), document.createTextNode(pick(step.line, lang)));
      count.textContent = `${at + 1} / ${steps.length}`;
      const focused = document.activeElement;
      back.disabled = at === 0; forward.disabled = at === steps.length - 1;
      // A button that just went grey can't keep the focus; hand it to the other arrow.
      if (focused === back && back.disabled) forward.focus(); else if (focused === forward && forward.disabled) back.focus();
      root.dataset.step = String(at + 1);
      if (steps[at + 1]) new Image().src = source(steps[at + 1]); // the next page is ready before the tap
    }
    back.addEventListener("click", () => go(at - 1));
    forward.addEventListener("click", () => go(at + 1));
    root.addEventListener("keydown", event => {
      if (event.key === "ArrowRight") { event.preventDefault(); go(at + 1); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); go(at - 1); }
    });
    // Swipe like Dailies: a sideways move of 40px or more on the picture turns the page; up and down still scroll.
    let from = null;
    shot.addEventListener("pointerdown", event => { from = { x: event.clientX, y: event.clientY }; });
    shot.addEventListener("pointercancel", () => { from = null; });
    shot.addEventListener("pointerup", event => {
      if (!from) return;
      const dx = event.clientX - from.x, dy = event.clientY - from.y;
      from = null;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(at + (dx < 0 ? 1 : -1));
    });
    go(Number(options.start) || 0);
    return { go, step: () => at + 1 };
  }

  window.danzstakGuidePlayer = { mount, pick };
})();
