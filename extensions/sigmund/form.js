"use strict";
// Runs in the open page only after the member taps Fill. It types into empty text boxes the member can see, and does nothing
// else: no click, no tick, no choice, no file, no Submit, no next page. Every box he filled can be undone at once.
(root => {
  if (root.sigmundForm) return;
  const match = root.sigmundMatch, TEXT = /^(text|email|tel|url|textarea)$/;
  let filled = [], yours = [], marks = [];
  const kind = field => field.tagName === "TEXTAREA" ? "textarea" : field.tagName === "SELECT" ? "select" : field.isContentEditable && field.tagName !== "INPUT" ? "editor" : field.type;
  // A box nobody can see could take a member's phone number without them knowing: it is left alone.
  function seen(field) {
    if (!field.checkVisibility?.({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true })) return false;
    const box = field.getBoundingClientRect();
    if (box.width < 12 || box.height < 10 || box.right + scrollX <= 0 || box.bottom + scrollY <= 0 || box.left + scrollX >= Math.max(document.documentElement.scrollWidth, innerWidth)) return false;
    for (let node = field; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (Number(style.opacity) < 0.1 || style.clipPath !== "none" && /inset\((50|100)%/.test(style.clipPath) || style.clip !== "auto" && /rect\((0|1)px,? (0|1)px,? (0|1)px,? (0|1)px\)/.test(style.clip)) return false;
      if (node !== field && style.overflow !== "visible") { const frame = node.getBoundingClientRect(); if (frame.width < 4 || frame.height < 4) return false; }
    }
    return !field.closest("[aria-hidden='true'],[inert]");
  }
  const words = node => { if (!node) return ""; const copy = node.cloneNode(true); copy.querySelectorAll("input,textarea,select,button,script,style,option").forEach(part => part.remove()); return copy.textContent.replace(/\s+/g, " ").trim().slice(0, 300); };
  const byIds = ids => String(ids || "").split(/\s+/).filter(Boolean).map(id => words(document.getElementById(id))).filter(Boolean).join(" ");
  function near(field) {
    for (let node = field, up = 0; node && up < 3 && node.tagName !== "FORM" && node !== document.body; node = node.parentElement, up += 1) {
      for (let before = node.previousSibling; before; before = before.previousSibling) {
        if (before.nodeType === 1 && (before.matches("input,textarea,select,button") || before.querySelector("input,textarea,select"))) return "";
        const text = before.nodeType === 3 ? before.textContent.replace(/\s+/g, " ").trim() : before.nodeType === 1 ? words(before) : "";
        if (text) return text.length <= 120 ? text : "";
      }
    }
    return "";
  }
  const labelOf = field => [...(field.labels || [])].map(words).filter(Boolean).join(" ") || byIds(field.getAttribute("aria-labelledby")) || String(field.getAttribute("aria-label") || "").trim() || near(field) || String(field.placeholder || "").trim() || String(field.name || field.id || "").trim();
  // Everything the page says about the box: any of it naming a password, card or ID makes it the member's.
  const about = field => [labelOf(field), field.name, field.id, field.placeholder, field.getAttribute("aria-label"), field.autocomplete, byIds(field.getAttribute("aria-describedby"))].filter(value => typeof value === "string").join(" | ");
  const usable = field => TEXT.test(kind(field)) && !field.disabled && !field.readOnly && !field.closest("[role='search']");
  function put(field, value) {
    const proto = field.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(field, value);
    for (const name of ["input", "change"]) field.dispatchEvent(new Event(name, { bubbles: true }));
  }
  function mark(field, color) { marks.push({ field, outline: field.style.outline, offset: field.style.outlineOffset }); field.style.outline = `3px solid ${color}`; field.style.outlineOffset = "2px"; }
  function unmark() { for (const { field, outline, offset } of marks) { field.style.outline = outline; field.style.outlineOffset = offset; } marks = []; }
  const state = (reason = "") => ({ ok: !reason, reason, filled: filled.map(({ label, value }) => ({ label, value })), yours: yours.map(({ label }) => ({ label })) });
  function fill({ act, release, mode }) {
    // Tapped again: the boxes still in view are done afresh, and the ones on a page the member has left stay as they are.
    unmark(); const before = filled.filter(item => item.field.isConnected && !seen(item.field)); filled = filled.filter(item => !before.includes(item)); undo(); filled = before;
    const every = [...document.querySelectorAll("input,textarea,select,[contenteditable='true'],[contenteditable='']")].filter(field => !/^(hidden|submit|button|reset|image|search)$/.test(kind(field))), all = every.filter(seen);
    // One form only: the one he can answer most of, never the newsletter box in the footer.
    const forms = new Map();
    for (const field of all) { const owner = field.form || field.closest("form") || document; if (!forms.has(owner)) forms.set(owner, []); forms.get(owner).push(field); }
    const plan = fields => fields.map(field => {
      const label = labelOf(field), type = kind(field), secret = match.yours(about(field)) || /^(cc-|one-time-code|bday|sex|new-password|current-password|username)/.test(field.autocomplete || "");
      if (!usable(field) || secret) return { field, label, value: "" };
      const found = match.answer(label, type, act, release, mode), most = match.limit(`${label} | ${field.placeholder || ""} | ${byIds(field.getAttribute("aria-describedby"))}`, field.maxLength);
      return { field, label, fact: found.fact, value: found.values.find(value => match.fits(value, most) && (type === "textarea" || !value.includes("\n"))) || "" };
    });
    const best = [...forms.values()].map(plan).sort((a, b) => b.filter(item => item.value).length - a.filter(item => item.value).length || b.length - a.length)[0] || [];
    if (!best.length) return state(every.length > 2 ? "next" : document.querySelector("iframe") ? "frame" : "none");
    if (best.some(item => kind(item.field) === "password")) return state("sign-in");
    // Real forms split a phone over an area code and a number, and ask for a mailing address: his one phone line and the
    // act's hometown (or the city of an event) fit neither, so those boxes are the member's.
    const asks = pattern => best.some(item => pattern.test(match.plain(item.label))), split = asks(/\b(area|country) code\b/), address = asks(/\b(street|address line|postal|zip|postcode|state|province|country|venue|event)\b/);
    for (const item of best) if (split && item.fact === "bookingPhone" || address && item.fact === "hometown" && /^(city|town|citta|ville|ciudad)\b/.test(match.plain(item.label))) item.value = "";
    const groups = new Set();
    for (const { field, label, value } of best) {
      const type = kind(field), has = type === "checkbox" || type === "radio" ? false : type === "editor" ? field.textContent.trim() : type === "select" ? field.selectedIndex > 0 : String(field.value || "").trim();
      if (has) continue; // the member's own words stay
      if (value) { put(field, value); filled.push({ field, label: label.slice(0, 120), value }); mark(field, "#15803d"); continue; }
      if (type === "radio") { const group = field.name || field; if (groups.has(group)) continue; groups.add(group); }
      const title = type === "radio" ? words(field.closest("fieldset")?.querySelector("legend")) || byIds(field.closest("[role='radiogroup']")?.getAttribute("aria-labelledby")) || label : label;
      yours.push({ field, label: (title || "").slice(0, 120) }); mark(field, "#ff5a1f");
    }
    return state();
  }
  // Takes back only what he typed; a box the member changed since stays as they left it.
  function undo() { for (const { field, value } of filled) if (field.isConnected && field.value === value) put(field, ""); filled = []; yours = []; unmark(); return state(); }
  function show(list, index) { const field = (list === "filled" ? filled : yours)[index]?.field; if (!field?.isConnected) return false; field.scrollIntoView({ block: "center" }); field.focus({ preventScroll: true }); return true; }
  root.sigmundForm = { fill, undo, show, state };
})(globalThis);
