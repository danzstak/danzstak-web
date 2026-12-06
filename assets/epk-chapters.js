"use strict";
// The EPK in chapters (owner 2026-12-06, with Def Nettle's EPK: "make the epk more like this"). Each section is its own
// full-width colour band, cycling through tones made from the look's own colours, with a big heading: the act is
// introduced as "Meet <act>", the members are cards, the socials are big type. Runs after epk-lean.js has put the page
// in a booker's order (it never changes the order or what is shown). Paper prints plain.
(() => {
  const say = value => window.danzstakTranslate?.(value) || value;
  // Sections that are not chapters: the venue's fold keeps its own look; the booking card has its own.
  const SKIP = new Set(["for-the-venue", "booking", "lead"]);
  function apply(kit = {}, preview) {
    const body = preview?.querySelector(".epk-body"); if (!body) return;
    preview.classList.add("epk-chapters");
    let tone = 0;
    for (const node of body.querySelectorAll(":scope > section[data-epk-section]")) {
      if (SKIP.has(node.dataset.epkSection)) continue;
      node.dataset.chapter = String(tone % 4); tone++;
    }
    const about = body.querySelector(':scope > [data-epk-section="about"] > h2');
    if (about && kit.artistName && !about.dataset.chapterNamed) { about.dataset.chapterNamed = ""; about.textContent = say("Meet {act}").replace("{act}", kit.artistName); about.dataset.noTranslate = ""; }
  }
  // A long word in a wide display face ("UPCOMING" in Syne) never runs off its band: the heading steps down until every
  // word fits, measured again once the look's font has loaded and when the screen turns.
  function fit(preview) {
    for (const h2 of preview.querySelectorAll(".epk-body > section[data-chapter] > h2")) {
      h2.style.fontSize = "";
      let size = parseFloat(getComputedStyle(h2).fontSize);
      while (h2.scrollWidth > h2.clientWidth + 1 && size > 22) { size -= 2; h2.style.fontSize = `${size}px`; }
    }
  }
  const watched = new WeakSet();
  function watch(preview) {
    fit(preview);
    if (watched.has(preview)) return; watched.add(preview);
    document.fonts?.ready.then(() => fit(preview));
    let frame = 0; addEventListener("resize", () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => fit(preview)); });
  }
  window.danzstakEpkChapters = { apply: (kit, preview) => { apply(kit, preview); if (preview) watch(preview); } };
})();
