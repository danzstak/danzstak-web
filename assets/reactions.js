// UIKIT screen 5 part 2 (docs/tasks/39a-icons-and-reactions.md, owner 2026-11-24 "make the icons and emojis more like
// this", 2026-11-29 "Drop Dislike, keep Save"). The seven reactions, one shared piece for posts and comments:
// - badge(kind): Like = white thumb on DanzStak orange, Love = white heart on red, the others Fluent Emoji 3D (MIT,
//   assets/emoji/, self-hosted; the phone's own emoji only if a file can't load);
// - attach(button, …): a short tap likes (or takes the reaction off); a long press (400 ms), a hover on a computer,
//   Shift+F10 or ↑ opens the pill above the button; slide the finger along it and lift to pick;
// - summary(counts): the top three reactions as overlapping badges, then the total.
(function () {
  "use strict";
  const KINDS = Object.freeze(["Like", "Love", "Hug", "Haha", "Wow", "Sad", "Angry"]);
  const FALLBACK = Object.freeze({ Hug: "\u{1F970}", Haha: "\u{1F606}", Wow: "\u{1F62E}", Sad: "\u{1F622}", Angry: "\u{1F621}" });
  const SVG = "http://www.w3.org/2000/svg";
  const base = new URL(".", document.currentScript ? document.currentScript.src : location.href).pathname;
  const say = value => window.danzstakTranslate?.(value) || value;
  const icon = name => {
    if (window.danzstakIcon) return window.danzstakIcon(name);
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "ds-icon"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false");
    const use = document.createElementNS(SVG, "use"); use.setAttribute("href", base + "icons.svg#" + name); svg.append(use);
    return svg;
  };
  const known = kind => KINDS.includes(kind) ? kind : kind === "Laugh" ? "Haha" : "";

  function badge(kind) {
    const value = known(kind), span = document.createElement("span");
    span.className = "ds-react ds-react--" + String(value || "Like").toLowerCase();
    span.setAttribute("aria-hidden", "true");
    if (!value || value === "Like" || value === "Love") { span.append(icon(value === "Love" ? "heart" : "thumbs-up")); return span; }
    const image = document.createElement("img");
    image.src = base + "emoji/" + value.toLowerCase() + ".png";
    image.alt = ""; image.decoding = "async"; image.draggable = false;
    image.addEventListener("error", () => { span.classList.add("is-text"); span.textContent = FALLBACK[value]; }, { once: true });
    span.append(image);
    return span;
  }

  // One pill for the whole page, built when it opens.
  let pill = null, owner = null, active = "", closeTimer = 0;
  function close() {
    clearTimeout(closeTimer);
    if (!pill) return;
    const was = owner; pill.remove(); pill = null; owner = null; active = "";
    if (was?.button) was.button.setAttribute("aria-expanded", "false");
  }
  function mark(kind) {
    active = kind || "";
    if (!pill) return;
    pill.classList.toggle("has-active", Boolean(active));
    pill.querySelectorAll(".ds-react-pick__item").forEach(item => item.classList.toggle("is-active", item.dataset.kind === active));
  }
  function pick(kind) {
    const was = owner; close();
    if (!was) return;
    was.choose(was.current() === kind ? "" : kind);
    if (was.keyboard) was.button.focus({ preventScroll: true }); // a finger's pick leaves no focus ring on Like
  }
  function open(state, { focus = false } = {}) {
    if (owner === state && pill) return;
    close();
    owner = state;
    state.keyboard = focus;
    pill = document.createElement("div");
    pill.className = "ds ds--day ds-react-pick";
    pill.setAttribute("role", "toolbar");
    pill.setAttribute("aria-label", say("Choose a reaction"));
    const row = document.createElement("div"); row.className = "ds-react-pick__row";
    KINDS.forEach((kind, index) => {
      const item = document.createElement("button");
      item.type = "button"; item.className = "ds-react-pick__item"; item.dataset.kind = kind;
      item.style.setProperty("--i", String(index));
      item.setAttribute("aria-label", say(kind)); item.title = say(kind);
      item.setAttribute("aria-pressed", String(state.current() === kind));
      item.append(badge(kind));
      item.addEventListener("click", event => { event.stopPropagation(); pick(kind); });
      item.addEventListener("pointerenter", () => mark(kind));
      row.append(item);
    });
    const hint = document.createElement("p"); hint.className = "ds-react-pick__hint"; hint.textContent = say("Tap to select");
    pill.append(row, hint);
    pill.addEventListener("keydown", event => {
      const items = [...pill.querySelectorAll(".ds-react-pick__item")], at = items.indexOf(document.activeElement);
      if (event.key === "Escape") { event.preventDefault(); const was = owner; close(); was?.button.focus(); }
      else if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); items[(at + (event.key === "ArrowRight" ? 1 : items.length - 1)) % items.length]?.focus(); }
    });
    pill.addEventListener("pointerleave", () => { if (state.hover) closeTimer = setTimeout(close, 300); });
    pill.addEventListener("pointerenter", () => clearTimeout(closeTimer));
    document.body.append(pill);
    // Above the button, inside the screen (12px from each edge); below it only when there's no room above.
    const rect = state.button.getBoundingClientRect(), width = pill.offsetWidth, height = pill.offsetHeight, edge = 12;
    const left = Math.max(edge, Math.min(rect.left + rect.width / 2 - width / 2, document.documentElement.clientWidth - width - edge));
    const top = rect.top - height - 8 >= edge ? rect.top - height - 8 : rect.bottom + 8;
    pill.style.left = Math.round(left) + "px"; pill.style.top = Math.round(top) + "px";
    state.button.setAttribute("aria-expanded", "true");
    if (focus) pill.querySelector(".ds-react-pick__item")?.focus();
  }
  function under(x, y) {
    if (!pill) return "";
    const item = document.elementFromPoint(x, y)?.closest?.(".ds-react-pick__item");
    if (item && pill.contains(item)) return item.dataset.kind;
    // A finger just above or below the pill still slides along it.
    const box = pill.querySelector(".ds-react-pick__row").getBoundingClientRect();
    if (y < box.top - 36 || y > box.bottom + 36 || x < box.left || x > box.right) return "";
    return [...pill.querySelectorAll(".ds-react-pick__item")].find(node => { const r = node.getBoundingClientRect(); return x >= r.left && x <= r.right; })?.dataset.kind || "";
  }

  document.addEventListener("pointerdown", event => { if (pill && !pill.contains(event.target) && !owner?.button.contains(event.target)) close(); }, true);
  addEventListener("scroll", () => { if (pill && !owner?.holding) close(); }, { passive: true, capture: true });
  addEventListener("resize", close);

  // button: the Like button. current(): the member's reaction now. choose(kind): "" takes it off.
  function attach(button, { current, choose }) {
    if (button.dataset.reactPicker === "true") return;
    button.dataset.reactPicker = "true";
    button.setAttribute("aria-haspopup", "true");
    button.setAttribute("aria-expanded", "false");
    const state = { button, current, choose, holding: false, hover: false };
    let timer = 0, start = null, opened = false;
    const stop = () => { clearTimeout(timer); timer = 0; };
    button.addEventListener("pointerdown", event => {
      if (event.button > 0) return;
      stop(); opened = false; start = { x: event.clientX, y: event.clientY };
      if (event.pointerType === "mouse") return;
      timer = setTimeout(() => {
        opened = true; state.holding = true; state.hover = false; open(state);
        try { button.setPointerCapture(event.pointerId); } catch {}
        navigator.vibrate?.(8);
      }, 400);
    });
    button.addEventListener("pointermove", event => {
      if (state.holding) { mark(under(event.clientX, event.clientY)); return; }
      if (timer && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) stop();
    });
    button.addEventListener("pointerup", event => {
      stop();
      if (!state.holding) return;
      state.holding = false;
      const kind = under(event.clientX, event.clientY) || active;
      if (kind) pick(kind); else mark("");
    });
    button.addEventListener("pointercancel", () => { stop(); state.holding = false; });
    // While the pill is open from a long press, a finger sliding along it picks, it doesn't scroll the page.
    button.addEventListener("touchmove", event => { if (state.holding) event.preventDefault(); }, { passive: false });
    button.addEventListener("contextmenu", event => event.preventDefault());
    // A computer's mouse: resting on Like opens the pill; leaving both closes it.
    button.addEventListener("pointerenter", event => {
      if (event.pointerType !== "mouse") return;
      clearTimeout(closeTimer); stop();
      timer = setTimeout(() => { state.hover = true; open(state); }, 500);
    });
    button.addEventListener("pointerleave", event => {
      if (event.pointerType !== "mouse") return;
      stop();
      if (state.hover && owner === state) closeTimer = setTimeout(close, 300);
    });
    button.addEventListener("keydown", event => {
      if ((event.shiftKey && event.key === "F10") || event.key === "ArrowUp") { event.preventDefault(); open(state, { focus: true }); }
    });
    button.addEventListener("click", event => {
      event.preventDefault(); event.stopImmediatePropagation();
      if (opened) { opened = false; return; }
      if (owner === state && state.hover) close();
      choose(current() ? "" : "Like");
    });
  }

  // The summary on the right of the post's action row: the top three reactions overlapping, then the total.
  function summary(counts = {}) {
    const entries = KINDS.map(kind => [kind, Number(counts[kind] || 0)]).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((sum, [, count]) => sum + count, 0);
    const wrap = document.createElement("span"); wrap.className = "ds-react-summary__badges";
    entries.slice(0, 3).forEach(([kind]) => wrap.append(badge(kind)));
    const count = document.createElement("span"); count.className = "ds-react-summary__count"; count.textContent = String(total);
    return { total, kinds: entries.map(([kind]) => kind), nodes: [wrap, count] };
  }

  window.danzstakReactions = Object.freeze({ KINDS, known, badge, attach, summary, close });
})();
