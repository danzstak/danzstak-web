"use strict";
// The line under words the AI wrote (owner, 31 Dec 2026: "all ai generated content from danzstak must me labeled ai"; docs/tasks/105-ai-label.md). The server says when
// (aiWritten); this only shows it, in the reader's language, and leaves the mark a machine looks for (IPTC's name for it, on the line and in the page's head).
(() => {
  const WORDS = { en: "Written with AI", it: "Scritto con l'IA", fr: "Écrit avec l'IA", es: "Escrito con IA" }, SOURCE = "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia";
  const language = () => { let saved = ""; try { saved = localStorage.getItem("danzstak_language") || ""; } catch { /* no storage */ } for (const tag of [saved, ...(navigator.languages || [navigator.language || ""])]) { const base = String(tag || "").slice(0, 2).toLowerCase(); if (WORDS[base]) return base; } return "en"; };
  // One line right after `node`; called again with on=false it goes away (one page shows many items in turn).
  window.danzstakAiLabel = (node, on = true) => {
    if (!node?.parentNode) return null; const next = node.nextElementSibling, had = next?.classList.contains("ds-ai-label") ? next : null; if (!on) { had?.remove(); return null; } if (had) return had;
    const line = document.createElement("p"); line.className = "ds-ai-label"; line.dataset.noTranslate = ""; line.dataset.digitalSourceType = SOURCE; line.textContent = WORDS[language()];
    Object.assign(line.style, { margin: "8px 0 0", fontSize: "13px", lineHeight: "1.4", opacity: ".8", textAlign: "inherit" }); node.after(line);
    if (!document.querySelector('meta[name="digital-source-type"]')) document.head.append(Object.assign(document.createElement("meta"), { name: "digital-source-type", content: SOURCE }));
    return line;
  };
})();
