"use strict";
// DanzStak's own emoji (owner 2026-12-02: "The site really needs better icons and emojis"; UI kit: Fluent Emoji, MIT,
// self-hosted in assets/emoji, so every phone sees the same art). Used where the app itself shows an emoji (reactions,
// emoji pickers, labels); emoji people type into their own words stay the phone's own.
(() => {
  const NAMES = {
    "👍": "thumbs-up", "👎": "thumbs-down", "❤": "red-heart", "😂": "face-with-tears-of-joy", "😮": "face-with-open-mouth",
    "😢": "crying-face", "🔥": "fire", "😀": "grinning-face", "😍": "smiling-face-with-heart-eyes", "🎉": "party-popper",
    "🙏": "folded-hands", "👏": "clapping-hands", "🎵": "musical-note", "🤘": "sign-of-the-horns", "🎤": "microphone",
    "🎧": "headphone", "💯": "hundred-points", "😡": "pouting-face", "🎨": "artist-palette", "🎸": "guitar",
    "🎛": "control-knobs", "🎟": "admission-tickets", "📍": "round-pushpin", "☺": "smiling-face"
  };
  // "❤️" and "👍︎" carry variation selectors; the art is the same.
  const key = value => String(value || "").replace(/[︎️]/g, "");
  const has = value => Boolean(NAMES[key(value)]);
  // An <img> of the emoji (alt is the emoji itself, so copying and screen readers still get it), or null if not in the set.
  function img(value, size = 24, className = "ds-emoji") {
    const name = NAMES[key(value)]; if (!name) return null;
    const image = document.createElement("img");
    image.src = `assets/emoji/${name}.webp`; image.alt = key(value); image.width = size; image.height = size;
    image.className = className; image.decoding = "async"; image.draggable = false;
    return image;
  }
  // Puts the emoji art in an element in place of its text (keeps the element, its listeners and labels).
  function paint(element, value, size = 24) {
    const image = img(value, size); if (!image || !element) return false;
    element.replaceChildren(image); element.dataset.emoji = key(value);
    return true;
  }
  window.danzstakEmoji = { img, paint, has, NAMES };
})();
