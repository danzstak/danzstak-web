"use strict";
// Puts the member's message in the open chat's box, on a tap. Never Send, never Enter, never a comment, a post or a search box, and
// nothing in the chat is read: only the box's own label, and whether it is empty.
(root => {
  if (root.sigmundChat) return;
  const MESSAGE = /\b(message|messages|messaggio|messaggi|mensaje|mensajes)\b/i, OTHER = /(comment|reply|post|status|search|caption|bio|review|rispondi|commento|cerca|stato|répon|commentaire|rechercher|publication|responder|comentario|buscar|estado|publicaci)/i;
  const seen = field => { const box = field.getBoundingClientRect(); return box.width >= 40 && box.height >= 10 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth && (!field.checkVisibility || field.checkVisibility({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true })); };
  const label = field => [field.getAttribute("aria-label"), field.getAttribute("placeholder"), field.getAttribute("aria-placeholder"), field.getAttribute("data-placeholder"), ...String(field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean).map(id => { const node = document.getElementById(id); return node && node.textContent.length < 80 ? node.textContent : ""; })].filter(Boolean).join(" | ");
  const isText = field => field.tagName === "TEXTAREA", words = field => (isText(field) ? field.value : field.textContent.replace(/[\u200b\ufeff]/g, "")).trim();
  function find() {
    const boxes = [...document.querySelectorAll("textarea,[contenteditable='true']")].filter(field => !field.disabled && !field.readOnly && !field.parentElement?.closest("[contenteditable='true']") && seen(field) && !OTHER.test(label(field)));
    const named = boxes.filter(field => MESSAGE.test(label(field))), inChats = /\/(messages?|direct|chat|t)(\/|$)/i.test(location.pathname), here = named.length ? named : inChats ? boxes : [], active = document.activeElement;
    return here.find(field => field === active || field.contains(active)) || (here.length === 1 ? here[0] : null);
  }
  const wait = ms => new Promise(done => setTimeout(done, ms));
  async function put(text) {
    const field = find(); if (!field) return "none"; if (words(field)) return "full";
    const line = text.replace(/\s*\n\s*/g, " ").trim(); field.focus(); // one line: some chats send at a line break
    if (isText(field)) { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(field, line); field.dispatchEvent(new Event("input", { bubbles: true })); }
    else { getSelection().selectAllChildren(field); getSelection().collapseToEnd(); document.execCommand("insertText", false, line); }
    await wait(150); return words(field).replace(/\s+/g, " ") === line.replace(/\s+/g, " ") ? "ok" : "check";
  }
  root.sigmundChat = { put };
})(globalThis);
