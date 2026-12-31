"use strict";
// A quiet mark for machines on a page with words the AI wrote and a person approved (docs/tasks/105-ai-label.md): IPTC's name for it in the page's head. Nothing is shown.
// Owner, 31 Dec 2026: "text an images need a human review", "deep fakes get labeled".
(() => {
  const SOURCE = "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia", parts = new Set();
  // Called again with on=false it goes away (one page shows many items in turn).
  window.danzstakAiLabel = (node, on = true) => {
    if (!node) return; if (on) parts.add(node); else parts.delete(node);
    const had = document.querySelector('meta[name="digital-source-type"]'); if (!parts.size) had?.remove(); else if (!had) document.head.append(Object.assign(document.createElement("meta"), { name: "digital-source-type", content: SOURCE }));
  };
})();
