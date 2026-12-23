"use strict";
// Puts a list into a society's form, by the selectors in adapters.js. It types and nothing else: it never reads or fills a
// password box, never presses a submit button, and never writes over something already typed. The member checks and submits.
(root => {
  const typed = (field, value) => {
    const kind = field instanceof field.ownerDocument.defaultView.HTMLTextAreaElement ? "HTMLTextAreaElement" : "HTMLInputElement";
    Object.getOwnPropertyDescriptor(field.ownerDocument.defaultView[kind].prototype, "value").set.call(field, value);
    for (const name of ["input", "change"]) field.dispatchEvent(new field.ownerDocument.defaultView.Event(name, { bubbles: true }));
  };
  const usable = field => field && /^(INPUT|TEXTAREA)$/.test(field.tagName) && !/^(password|hidden|submit|button|file|checkbox|radio)$/.test(field.type) && !field.disabled && !field.readOnly;
  async function fill(document, adapter, list, { wait = 50 } = {}) {
    if (adapter?.enabled !== true || !adapter.termsReadOn || !adapter.formSeenOn) return { ok: false, reason: "off", filled: 0, missed: [] };
    if (document.querySelector('input[type="password"]')) return { ok: false, reason: "sign-in", filled: 0, missed: [] };
    let filled = 0; const missed = [];
    const put = (scope, selector, value, label) => {
      if (!value || !selector) return;
      const field = scope?.querySelector(selector);
      if (!usable(field)) { missed.push(label); return; }
      if (field.value.trim()) { if (field.value.trim() !== value) missed.push(label); return; }
      typed(field, value); filled += 1;
    };
    for (const [name, selector] of Object.entries(adapter.show || {})) put(document, selector, list[name], name);
    for (const [index, track] of list.tracks.entries()) {
      let rows = document.querySelectorAll(adapter.row);
      if (!rows[index] && adapter.addRow) {
        const more = document.querySelector(adapter.addRow);
        // A button inside a form submits unless it says type="button": only that kind is ever pressed.
        if (more?.tagName === "BUTTON" && more.type === "button") { more.click(); await new Promise(done => setTimeout(done, wait)); rows = document.querySelectorAll(adapter.row); }
      }
      for (const [name, selector] of Object.entries(adapter.track || {})) put(rows[index], selector, track[name], `${index + 1}. ${name}`);
    }
    return { ok: true, reason: "", filled, missed };
  }
  if (typeof module === "object" && module.exports) module.exports = { fill }; else root.sigmundFill = { fill };
})(typeof self === "undefined" ? this : self);
