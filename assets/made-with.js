"use strict";
// GROWTH part 2 (owner 2026-12-06: "a plan to get users with out paying fb or google"): one quiet line at the foot of a
// public EPK, "Made with DanzStak · build your EPK free", to danzstak.com/?src=epk. It sits after the EPK, never over
// it or inside the artist's words, and never in the 8x10. In the visitor's language.
(() => {
  const WORDS = {
    en: ["Made with DanzStak", "build your EPK free"],
    it: ["Fatto con DanzStak", "crea il tuo EPK gratis"],
    fr: ["Fait avec DanzStak", "crée ton EPK gratuitement"],
    es: ["Hecho con DanzStak", "crea tu EPK gratis"]
  };
  const language = () => {
    for (const tag of [document.documentElement.lang, ...(navigator.languages || [navigator.language || ""])]) { const base = String(tag || "").slice(0, 2).toLowerCase(); if (WORDS[base]) return base; }
    return "en";
  };
  window.danzstakMadeWith = {
    add(after, source = "epk") {
      if (!after?.parentNode || document.querySelector(".ds-made-with")) return null;
      const [made, build] = WORDS[language()], line = document.createElement("p"), link = document.createElement("a");
      line.className = "ds-made-with"; line.dataset.noTranslate = "";
      link.href = `/?src=${encodeURIComponent(source)}`; link.textContent = `${made} · ${build}`;
      line.append(link);
      after.after(line);
      return line;
    }
  };
})();
