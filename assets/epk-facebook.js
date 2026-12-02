"use strict";
// Fill the EPK from your own Facebook download (owner 2026-12-02: "i have downloaded my data from facebook i now want to
// scan the data and add things to the epk. users should be able to do this", "its in json format").
// Builder, step 1: "Bring it from Facebook". The member picks the download (one or more .zip files in JSON format, or the
// .json files). This phone reads it, never uploading it; only a short text of the member's own profile, events and posts
// goes to the AI (POST /epk/facebook, 3 a day, free), which picks out shows, releases, the line-up and a bio. Links,
// videos and photos are found on the phone. A sheet lists everything; the member ticks what to add. Nothing is written
// over the artist's own words: empty boxes are filled, lists get the new lines, photos need "These are mine to use".
(() => {
  const api = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const say = value => window.danzstakTranslate?.(value) || value;
  const core = () => window.danzstakEpkFacebookCore;
  const JSON_MAX = 16 * 1024 * 1024, PHOTO_MAX = 10 * 1024 * 1024;
  let status = null, button = null, busy = false;

  function loadScript(src) {
    return new Promise((resolve, reject) => { const script = document.createElement("script"); script.src = src; script.onload = resolve; script.onerror = reject; document.head.append(script); });
  }
  const fflate = async () => { if (!window.fflate) await loadScript("assets/vendor/fflate-0.8.3.js"); return window.fflate; };

  // Reads a .zip without holding it: only the files `keep(name)` asks for come out, as bytes.
  async function unzip(file, keep, onEach = () => {}) {
    const lib = await fflate(), out = new Map();
    await new Promise((resolve, reject) => {
      const reader = new lib.Unzip(entry => {
        if (!keep(entry.name)) return;
        const chunks = []; let size = 0;
        entry.ondata = (error, chunk, final) => {
          if (error) return reject(error);
          size += chunk.length; if (size > JSON_MAX && !core().isPhoto(entry.name)) return; // a giant JSON is skipped
          chunks.push(chunk);
          if (final) { const bytes = new Uint8Array(size); let at = 0; for (const part of chunks) { bytes.set(part, at); at += part.length; } out.set(entry.name, bytes); onEach(entry.name); }
        };
        entry.start();
      });
      reader.register(lib.UnzipInflate);
      const stream = file.stream().getReader();
      const pump = () => stream.read().then(({ done, value }) => {
        try { if (done) { reader.push(new Uint8Array(0), true); resolve(); return; } reader.push(value); } catch (error) { reject(error); return; }
        setTimeout(pump, 0); // let the screen breathe between pieces
      }, reject);
      pump();
    });
    return out;
  }
  const parse = bytes => { try { return JSON.parse(new TextDecoder("utf-8").decode(bytes)); } catch { return null; } };

  async function read(files) {
    const found = [], zips = [];
    for (const file of files) {
      const name = file.name.toLowerCase();
      if (name.endsWith(".json")) { const kind = core().wanted(file.name); if (kind && file.size <= JSON_MAX) { const data = parse(new Uint8Array(await file.arrayBuffer())); if (data) found.push({ name: file.name, kind, data }); } }
      else if (name.endsWith(".zip")) {
        zips.push(file);
        status.textContent = say("Reading {name} on this device…").replace("{name}", file.name);
        const parts = await unzip(file, entry => Boolean(core().wanted(entry)));
        for (const [entry, bytes] of parts) { const data = parse(bytes); if (data) found.push({ name: entry, kind: core().wanted(entry), data }); }
      }
    }
    return { found, zips };
  }
  // The photos the sheet offers, taken out of the zips in a second, quick pass.
  async function photosFrom(zips, photos) {
    const wanted = photos.map(photo => photo.path.replace(/^\.?\//, "")), blobs = new Map();
    for (const file of zips) {
      if (blobs.size >= wanted.length) break;
      const parts = await unzip(file, name => wanted.some(path => name === path || name.endsWith("/" + path)) && core().isPhoto(name));
      for (const [name, bytes] of parts) {
        if (bytes.length > PHOTO_MAX) continue;
        const path = wanted.find(item => name === item || name.endsWith("/" + item));
        const type = /\.png$/i.test(name) ? "image/png" : /\.webp$/i.test(name) ? "image/webp" : "image/jpeg";
        blobs.set(path, new Blob([bytes], { type }));
      }
    }
    return photos.map(photo => ({ ...photo, blob: blobs.get(photo.path.replace(/^\.?\//, "")) })).filter(photo => photo.blob);
  }

  // ---- the review sheet ----
  const FIELD_NAMES = {
    shortPitch: "One-line pitch", shortBio: "Short biography", bio: "Full biography", hometown: "Home town", genres: "Genres", lineup: "Line-up",
    releases: "Releases", notableShows: "Notable shows", achievements: "Highlights", pressQuotes: "Press quotes", upcomingShows: "Upcoming shows",
    musicLinks: "Music links", videoLinks: "Video links", socialLinks: "Social links", fansOf: "For fans of", stats: "Numbers"
  };
  const lineOf = value => typeof value === "string" ? value : value?.url ? `${value.label || value.title || ""} | ${value.url}` : value?.date ? `${value.date} ${value.venue || value.event || ""}` : value?.quote ? `"${value.quote}" ${value.source}` : JSON.stringify(value);
  function el(tag, className, text) { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; }

  function sheet(kit, scanned, photos) {
    document.querySelector(".epk-fb-sheet")?.remove();
    const dialog = el("dialog", "epk-fb-sheet"); dialog.setAttribute("aria-labelledby", "epkFbTitle");
    const title = el("h2", "", say("From your Facebook")); title.id = "epkFbTitle";
    const lead = el("p", "hint", say("{posts} posts and {events} events read on this device. Tick what goes in your EPK.").replace("{posts}", scanned.posts).replace("{events}", scanned.events.length));
    const list = el("div", "epk-fb-list");
    const rows = [];
    for (const [field, value] of Object.entries(kit)) {
      const values = Array.isArray(value) ? value : [value];
      if (!values.length || !FIELD_NAMES[field]) continue;
      const row = el("label", "epk-fb-row"), tick = el("input"); tick.type = "checkbox"; tick.checked = true; tick.dataset.field = field;
      const words = el("span", "epk-fb-words");
      words.append(el("strong", "", say(FIELD_NAMES[field]) + (Array.isArray(value) ? ` (${values.length})` : "")), el("small", "", values.slice(0, 2).map(lineOf).join(" · ").slice(0, 220)));
      row.append(tick, words); list.append(row); rows.push(tick);
    }
    const grid = el("div", "epk-fb-photos"), picks = [];
    if (photos.length) {
      list.append(el("h3", "", say("Photos from your posts")));
      for (const photo of photos) {
        const tile = el("button", "epk-fb-photo"); tile.type = "button"; tile.setAttribute("aria-pressed", "false");
        tile.setAttribute("aria-label", say("Photo from {date}").replace("{date}", photo.date || ""));
        const img = el("img"); img.alt = ""; img.src = URL.createObjectURL(photo.blob); tile.append(img);
        tile.addEventListener("click", () => tile.setAttribute("aria-pressed", String(tile.getAttribute("aria-pressed") !== "true")));
        grid.append(tile); picks.push({ tile, photo });
      }
      list.append(grid);
    }
    const rights = el("label", "epk-fb-rights"), rightsTick = el("input"); rightsTick.type = "checkbox";
    rights.append(rightsTick, el("span", "", say("These photos are mine to use (I took them or have the photographer's OK).")));
    rights.hidden = !photos.length;
    const note = el("p", "epk-fb-note"); note.setAttribute("role", "status");
    const actions = el("div", "epk-fb-actions"), cancel = el("button", "ds-btn-text", say("Cancel")), add = el("button", "ds-btn-go epk-fb-add", say("Add to my EPK"));
    cancel.type = add.type = "button";
    actions.append(cancel, add);
    if (!rows.length && !photos.length) list.append(el("p", "hint", say("Nothing for a press kit turned up in this download.")));
    dialog.append(title, lead, list, rights, note, actions);
    document.body.append(dialog);
    const close = () => { dialog.close?.(); dialog.remove(); picks.forEach(({ tile }) => URL.revokeObjectURL(tile.querySelector("img").src)); };
    cancel.addEventListener("click", close);
    dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
    add.addEventListener("click", async () => {
      const chosen = picks.filter(pick => pick.tile.getAttribute("aria-pressed") === "true");
      if (chosen.length && !rightsTick.checked) { note.textContent = say("Tick that the photos are yours to use, or leave them out."); rightsTick.focus(); return; }
      add.disabled = true;
      const filled = apply(Object.fromEntries(rows.filter(tick => tick.checked).map(tick => [tick.dataset.field, kit[tick.dataset.field]])));
      let added = 0;
      for (const { photo } of chosen) {
        note.textContent = say("Adding photos… {n} of {total}").replace("{n}", added + 1).replace("{total}", chosen.length);
        const ending = photo.blob.type === "image/png" ? "png" : photo.blob.type === "image/webp" ? "webp" : "jpg";
        try { if (await window.danzstakEpkBuilder?.addPicture(new File([photo.blob], `facebook-${photo.date || "photo"}-${added + 1}.${ending}`, { type: photo.blob.type }), "press-photo", photo.title || "")) added++; } catch { /* the rest still go in */ }
      }
      close();
      status.textContent = filled || added ? say("Added from Facebook: {n} sections, {p} photos. Check them, then Save.").replace("{n}", filled).replace("{p}", added) : say("Your EPK already has all of that.");
      if (filled && document.querySelector(".epk-guided") && byId("showAllFields")) byId("showAllFields").click();
    });
    dialog.showModal?.() ?? dialog.setAttribute("open", "");
  }

  // Empty boxes take the new words; lists keep what's there and get the new lines; nothing is written over.
  function apply(kit) {
    const setField = window.danzstakEpkAi?.setField; let filled = 0;
    const inputs = { stats: "bookerStats" };
    for (const [field, value] of Object.entries(kit)) {
      const input = byId(inputs[field] || field);
      if (setField?.(field, value)) { filled++; continue; }
      if (!input || !Array.isArray(value)) continue;
      const have = input.value.toLowerCase(), add = [];
      for (const item of value) {
        if (typeof item === "string") { if (!have.includes(item.toLowerCase().slice(0, 40))) add.push(item); }
        else if (item?.url && !have.includes(item.url.toLowerCase())) add.push(`${item.label || item.title || new URL(item.url).hostname.replace(/^www\./, "")} | ${item.url}`);
      }
      if (add.length && ["lineup", "releases", "notableShows", "achievements", "musicLinks", "videoLinks", "socialLinks"].includes(field)) { input.value = `${input.value.replace(/\s+$/, "")}\n${add.join("\n")}`.replace(/^\n/, ""); filled++; }
    }
    if (filled) byId("epkForm")?.dispatchEvent(new Event("input", { bubbles: true }));
    return filled;
  }

  async function run(files) {
    if (busy || !files.length) return;
    busy = true; button.disabled = true;
    try {
      if (!core()) await loadScript("assets/epk-facebook-core.js?v=1");
      status.textContent = say("Reading your download on this device…");
      const { found, zips } = await read(files);
      if (!found.length) { status.textContent = say("No posts or events found. Download your Facebook information in JSON format, then pick the .zip files."); return; }
      const scanned = core().scan(found);
      // The links found by their own site go in as they are; the AI adds what the posts say.
      const kit = {};
      const site = url => { const host = new URL(url).hostname.replace(/^www\./, ""); return { "youtube.com": "YouTube", "youtu.be": "YouTube", "vimeo.com": "Vimeo", "open.spotify.com": "Spotify", "music.apple.com": "Apple Music", "soundcloud.com": "SoundCloud", "mixcloud.com": "Mixcloud" }[host] || (host.endsWith("bandcamp.com") ? "Bandcamp" : host); };
      if (scanned.music.length) kit.musicLinks = scanned.music.map(link => ({ label: link.title || site(link.url), url: link.url }));
      if (scanned.video.length) kit.videoLinks = scanned.video.map(link => ({ label: link.title || site(link.url), url: link.url }));
      status.textContent = say("Picking out your shows, releases and line-up…");
      let serverError = "";
      try {
        const response = await fetch(`${api}/epk/facebook`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ digest: scanned.digest }) });
        const data = await response.json().catch(() => ({}));
        if (response.ok) for (const [field, value] of Object.entries(data.kit || {})) {
          if (Array.isArray(value) && Array.isArray(kit[field])) { const seen = new Set(kit[field].map(item => item.url)); kit[field].push(...value.filter(item => !seen.has(item.url))); }
          else kit[field] = value;
        } else serverError = say(data.error || "We couldn't read your Facebook download. Try again, or fill the builder by hand.");
      } catch { /* offline: links and photos still offered */ }
      const photos = zips.length && scanned.photos.length ? await photosFrom(zips, scanned.photos) : [];
      sheet(kit, scanned, photos);
      status.textContent = serverError; // the links and photos are still offered when the AI part couldn't run
    } catch { status.textContent = say("That download couldn't be read. Pick the .zip files Facebook sent, in JSON format."); }
    finally { busy = false; button.disabled = false; }
  }

  function mount() {
    const own = byId("epkOwn"); if (!own || byId("epkFacebook")) return;
    const box = el("div", "epk-own epk-facebook"); box.id = "epkFacebook";
    const picker = el("input"); picker.type = "file"; picker.accept = ".zip,.json,application/zip,application/json"; picker.multiple = true; picker.hidden = true; picker.setAttribute("data-no-scale", "");
    button = el("button", "ds-btn-tonal epk-fb-btn", say("Fill from my Facebook download")); button.type = "button"; button.id = "epkFacebookPick";
    status = el("p", "hint epk-fb-status"); status.setAttribute("aria-live", "polite");
    box.append(el("p", "epk-own__title", say("Bring it from Facebook")), el("p", "hint", say("Download your information from Facebook in JSON format, then pick the .zip files here. This device reads them; only your own posts and events are read by the AI, to find your shows, releases and line-up.")), button, picker, status);
    own.after(box);
    button.addEventListener("click", () => picker.click());
    picker.addEventListener("change", () => { const files = [...picker.files]; picker.value = ""; run(files); });
  }
  window.danzstakEpkFacebook = { apply, run };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
