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
  // One reply into the comment box the member tapped, after what Facebook put there (the person's name). Never a chat, a search or a private box; never sent.
  const COMMENT = /(comment|commento|comentario|commentaire|reply|répon|rispondi|responder|respuesta|\banswer\b)/i, WRONG = /(message|messag|mensaje|search|cerca|recherch|buscar|password|e-?mail|phone)/i;
  async function answer(text) {
    const active = document.activeElement, field = active?.closest?.("[contenteditable='true']") || active; if (!field || !(field.isContentEditable || field.tagName === "TEXTAREA") || field.disabled || field.readOnly) return { result: "none" };
    if (!COMMENT.test(label(field)) || WRONG.test(label(field))) return { result: "other" }; const before = read(field); if (flat(before).includes(flat(text))) return { result: "ok" }; if (before.length > 60) return { result: "full" };
    if (plain(field)) write(field, before ? `${before} ${text}` : text); else { field.focus(); const caret = getSelection(); caret.selectAllChildren(field); caret.collapseToEnd(); document.execCommand("insertText", false, before ? ` ${text}` : text); }
    await wait(200); return { result: flat(read(field)).includes(flat(text)) ? "ok" : "check" };
  }
  async function back() { if (!last?.field.isConnected) return { result: "none" }; const { field, before } = last; write(field, before); last = null; await wait(150); return { result: flat(read(field)) === flat(before) ? "back" : "check" }; }
  root.sigmundPageBox = { put, answer, back };
})(globalThis);
