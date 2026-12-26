"use strict";
// Puts one piece of the member's Page words in the box they tapped, on a tap. Only that box; never Save, never Post, never a message, a
// comment or a search box. What was in the box stays on this page, for Take it back.
(root => {
  if (root.sigmundPageBox) return;
  const NEVER = /(message|messag|mensaje|comment|commento|comentario|reply|répon|rispondi|responder|search|cerca|recherch|buscar|password|e-?mail|phone|telefon|téléphone|teléfono|\bcode\b|codice|código|card)/i;
  const label = field => [field.getAttribute("aria-label"), field.getAttribute("placeholder"), field.getAttribute("aria-placeholder"), field.getAttribute("name"), field.labels?.[0]?.textContent, ...String(field.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean).map(id => document.getElementById(id)?.textContent)].filter(Boolean).join(" | ").slice(0, 300);
  const plain = field => field.tagName === "TEXTAREA" || field.tagName === "INPUT", read = field => (plain(field) ? field.value : field.innerText).replace(/[\u200b\ufeff]/g, "").trim(), flat = text => text.replace(/\s+/g, " ").trim();
  const wait = ms => new Promise(done => setTimeout(done, ms)); let last = null;
  function write(field, text) {
    field.focus();
    if (plain(field)) { Object.getOwnPropertyDescriptor(field.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set.call(field, text); field.dispatchEvent(new Event("input", { bubbles: true })); return; }
    getSelection().selectAllChildren(field); if (text) document.execCommand("insertText", false, text); else document.execCommand("delete");
  }
  async function put(text) {
    const active = document.activeElement, field = active?.closest?.("[contenteditable='true']") || active;
    if (!field || !(field.isContentEditable || field.tagName === "TEXTAREA" || field.tagName === "INPUT" && /^(text|)$/.test(field.type)) || field.disabled || field.readOnly) return { result: "none" };
    if (NEVER.test(label(field))) return { result: "other" };
    if (field.maxLength > 0 && text.length > field.maxLength) return { result: "long", most: field.maxLength };
    const before = read(field); write(field, text); await wait(200); last = { field, before };
    return { result: flat(read(field)) === flat(text) ? "ok" : "check", replaced: Boolean(before) };
  }
  async function back() { if (!last?.field.isConnected) return { result: "none" }; const { field, before } = last; write(field, before); last = null; await wait(150); return { result: flat(read(field)) === flat(before) ? "back" : "check" }; }
  root.sigmundPageBox = { put, back };
})(globalThis);
