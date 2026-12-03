"use strict";
// The best press photo (owner 2026-12-03: "Claude should also find a users best picture for the press foto", "For bands
// or DJs the ai should know the best foto for the press kit"). This device shrinks each photo to a small JPEG (longest
// side 512px) and sends up to 24 to POST /epk/best-photo with the act's name and kind (band, DJ…); the AI ranks them as
// press photos. Used by the Facebook sheet (epk-facebook.js) and by "Pick my best press photo" in Press files, which
// makes the AI's pick the featured photo (the EPK's top picture). Nothing is stored on the server.
(() => {
  const api = "https://api.danzstak.com", MAX = 24, SIDE = 512, BYTES = 190 * 1024;
  const byId = id => document.getElementById(id);
  const say = value => window.danzstakTranslate?.(value) || value;
  const toBase64 = blob => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] || ""); reader.onerror = reject; reader.readAsDataURL(blob); });
  async function small(source) {
    const blob = source instanceof Blob ? source : await fetch(source, { credentials: "omit" }).then(response => { if (!response.ok) throw new Error("photo"); return response.blob(); });
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, SIDE / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close?.();
    for (const quality of [0.75, 0.55, 0.4]) {
      const jpeg = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
      if (jpeg && jpeg.size <= BYTES) return toBase64(jpeg);
    }
    throw new Error("photo");
  }
  const actKind = () => byId("actType")?.value || "";
  const actName = () => byId("artistName")?.value.trim() || "";
  // sources: Blobs or https/blob: addresses. Returns { best, ranked, reason } as indexes into sources, or { error }.
  async function rank(sources, { act = actName(), kind = actKind() } = {}) {
    const sent = [], photos = [];
    for (let index = 0; index < sources.length && photos.length < MAX; index++) {
      try { photos.push(await small(sources[index])); sent.push(index); } catch { /* a photo that can't be read is left out */ }
    }
    if (photos.length < 2) return { best: photos.length ? sent[0] : -1, ranked: sent.slice(), reason: "", kinds: sources.map(() => "") };
    try {
      const response = await fetch(`${api}/epk/best-photo`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ photos, act, kind }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) return { error: say(data.error || "We couldn't look at your photos just now. Try again.") };
      const ranked = (Array.isArray(data.ranked) ? data.ranked : []).filter(n => Number.isInteger(n) && n >= 0 && n < sent.length).map(n => sent[n]);
      // kinds: what each picture is (photo, logo, cover, flyer, press, other), by index into sources; "" when not looked at.
      const kinds = sources.map(() => ""); (Array.isArray(data.kinds) ? data.kinds : []).forEach((kind, n) => { if (n < sent.length) kinds[sent[n]] = String(kind); });
      return { best: ranked.length ? ranked[0] : -1, ranked, reason: typeof data.reason === "string" ? data.reason : "", kinds };
    } catch { return { error: say("We couldn't look at your photos just now. Try again.") }; }
  }

  // Press files: "Pick my best press photo" once the EPK has two photos or more.
  let button = null, note = null, busy = false;
  const images = () => (window.danzstakEpkBuilder?.media() || []).filter(item => /^image\//.test(item.contentType || "") && (item.url || item.previewUrl) && !["logo", "artwork"].includes(item.role));
  function refresh() {
    const list = byId("epkMediaList"); if (!list) return;
    if (!button) {
      const box = document.createElement("div"); box.className = "epk-best-photo";
      button = document.createElement("button"); button.type = "button"; button.id = "epkBestPhoto"; button.className = "ds-btn-tonal epk-best-photo__btn"; button.textContent = say("Pick my best press photo");
      note = document.createElement("p"); note.className = "hint epk-best-photo__note"; note.setAttribute("role", "status"); note.setAttribute("aria-live", "polite");
      box.append(button, note); list.before(box);
      button.addEventListener("click", pick);
    }
    button.closest(".epk-best-photo").hidden = images().length < 2;
  }
  async function pick() {
    if (busy) return; busy = true; button.disabled = true;
    const items = images();
    note.textContent = say("The AI is looking at your photos…");
    try {
      const answer = await rank(items.map(item => item.url || item.previewUrl));
      if (answer.error) { note.textContent = answer.error; return; }
      if (answer.best < 0) { note.textContent = say("None of these reads as a press photo. Add a sharp photo of the act."); return; }
      const chosen = items[answer.best];
      window.danzstakEpkBuilder.feature(chosen.key);
      note.textContent = say("Your best press photo is now the top picture: {name}. Save to keep it.").replace("{name}", chosen.name || "") + (answer.reason ? ` ${answer.reason}` : "");
    } finally { busy = false; button.disabled = false; }
  }
  window.danzstakEpkBestPhoto = { rank, refresh, small };
})();
