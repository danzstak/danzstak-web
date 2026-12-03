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
  const JSON_MAX = 64 * 1024 * 1024, JSON_TOTAL = 400 * 1024 * 1024, PHOTO_MAX = 10 * 1024 * 1024;
  let status = null, button = null, busy = false;

  function loadScript(src) {
    return new Promise((resolve, reject) => { const script = document.createElement("script"); script.src = src; script.onload = resolve; script.onerror = reject; document.head.append(script); });
  }
  const fflate = async () => { if (!window.fflate) await loadScript("assets/vendor/fflate-0.8.3.js"); return window.fflate; };

  // Reads a .zip without holding it: only the files `keep(name)` asks for come out, each handed to onFile(name, bytes)
  // as soon as it is read, so a 2.5 GB download never sits in memory. A file over its limit is skipped, not cut short.
  async function unzip(file, keep, onFile, onBytes = () => {}, limit = name => core().isPhoto(name) ? PHOTO_MAX : JSON_MAX) {
    const lib = await fflate();
    await new Promise((resolve, reject) => {
      const reader = new lib.Unzip(entry => {
        if (!keep(entry.name)) return;
        const max = limit(entry.name);
        if (Number.isFinite(entry.originalSize) && entry.originalSize > max) return;
        const chunks = []; let size = 0, over = false;
        entry.ondata = (error, chunk, final) => {
          if (error) return reject(error);
          if (!over) { size += chunk.length; if (size > max) { over = true; chunks.length = 0; } else chunks.push(chunk); }
          if (final && !over) { const bytes = new Uint8Array(size); let at = 0; for (const part of chunks) { bytes.set(part, at); at += part.length; } chunks.length = 0; onFile(entry.name, bytes); }
        };
        entry.start();
      });
      reader.register(lib.UnzipInflate);
      const stream = file.stream().getReader();
      const pump = () => stream.read().then(({ done, value }) => {
        try { if (done) { reader.push(new Uint8Array(0), true); resolve(); return; } onBytes(value.length); reader.push(value); } catch (error) { reject(error); return; }
        setTimeout(pump, 0); // let the screen breathe between pieces
      }, reject);
      pump();
    });
  }
  const parse = bytes => { try { return JSON.parse(new TextDecoder("utf-8").decode(bytes)); } catch { return null; } };

  // Every file is opened except the private kinds; what each holds is told by its contents (core().classify), so a
  // 2.5 GB download with any folder names works. Progress counts the bytes read across every .zip picked.
  async function read(files) {
    const found = [], zips = [], total = files.reduce((sum, file) => sum + file.size, 0);
    let done = 0, kept = 0, shown = -1;
    const progress = bytes => { done += bytes; const percent = Math.min(99, Math.floor(done / Math.max(1, total) * 100)); if (percent !== shown) { shown = percent; status.textContent = say("Reading your download on this device… {percent}%").replace("{percent}", percent); } };
    const take = (name, bytes) => {
      if (kept + bytes.length > JSON_TOTAL) return;
      const data = parse(bytes); const what = data && core().classify(name, data);
      if (what) { kept += bytes.length; found.push({ name, ...what, data }); }
    };
    for (const file of files) {
      const name = file.name.toLowerCase();
      if (name.endsWith(".json")) { if (core().wanted(file.name) && file.size <= JSON_MAX) take(file.name, new Uint8Array(await file.arrayBuffer())); progress(file.size); }
      else if (name.endsWith(".zip")) {
        zips.push(file);
        await unzip(file, entry => Boolean(core().wanted(entry)), take, progress);
      } else progress(file.size);
    }
    return { found, zips };
  }
  // The photos the sheet offers, taken out of the zips in a second, quick pass.
  async function photosFrom(zips, photos) {
    const wanted = photos.map(photo => photo.path.replace(/^\.?\//, "")), blobs = new Map(), total = zips.reduce((sum, file) => sum + file.size, 0);
    let done = 0, shown = -1;
    const progress = bytes => { done += bytes; const percent = Math.min(99, Math.floor(done / Math.max(1, total) * 100)); if (percent !== shown) { shown = percent; status.textContent = say("Getting the photos from your posts… {percent}%").replace("{percent}", percent); } };
    for (const file of zips) {
      if (blobs.size >= wanted.length) break;
      await unzip(file, name => core().isPhoto(name) && wanted.some(path => name === path || name.endsWith("/" + path)), (name, bytes) => {
        const path = wanted.find(item => name === item || name.endsWith("/" + item));
        const type = /\.png$/i.test(name) ? "image/png" : /\.webp$/i.test(name) ? "image/webp" : "image/jpeg";
        blobs.set(path, new Blob([bytes], { type }));
      }, progress);
    }
    return photos.map(photo => ({ ...photo, blob: blobs.get(photo.path.replace(/^\.?\//, "")) })).filter(photo => photo.blob);
  }

  // A frame from each of the member's own Facebook videos (owner 2026-12-03: "You can grab from one of the Facebook videos
  // as well"): taken out of the zips, played on this phone only, the frame with the most detail kept (epk-8x10.js
  // grabFrame). Offered with the photos, so a ticked one becomes a press photo and the 8x10 can use it.
  const VIDEO_TYPES = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
  const dataBlob = src => { const [head, body] = src.split(","), bytes = atob(body), out = new Uint8Array(bytes.length); for (let i = 0; i < bytes.length; i++) out[i] = bytes.charCodeAt(i); return new Blob([out], { type: (head.match(/data:([^;]+)/) || [])[1] || "image/jpeg" }); };
  async function framesFrom(zips, videos) {
    const grab = window.danzstakEpk8x10?.grabFrame; if (!grab || !videos.length) return [];
    const wanted = videos.map(video => video.path.replace(/^\.?\//, "")), found = new Map();
    status.textContent = say("Grabbing a frame from your videos…");
    for (const file of zips) {
      if (found.size >= wanted.length) break;
      await unzip(file, name => core().isVideo(name) && wanted.some(path => name === path || name.endsWith("/" + path)), (name, bytes) => {
        const path = wanted.find(item => name === item || name.endsWith("/" + item));
        if (path && !found.has(path)) found.set(path, new Blob([bytes], { type: VIDEO_TYPES[name.split(".").pop().toLowerCase()] || "video/mp4" }));
      }, () => {});
    }
    const frames = [];
    for (const video of videos) {
      const blob = found.get(video.path.replace(/^\.?\//, "")); if (!blob) continue;
      const url = URL.createObjectURL(blob);
      try { const frame = await grab(url); if (frame?.src) frames.push({ ...video, blob: dataBlob(frame.src), fromVideo: true }); }
      catch { /* a video this phone can't play gives no frame */ }
      finally { URL.revokeObjectURL(url); }
    }
    return frames;
  }

  // ---- the review sheet ----
  const FIELD_NAMES = {
    shortPitch: "One-line pitch", shortBio: "Short biography", bio: "Full biography", hometown: "Home town", genres: "Genres", lineup: "Line-up",
    releases: "Releases", notableShows: "Notable shows", achievements: "Highlights", pressQuotes: "Press quotes", upcomingShows: "Upcoming shows",
    musicLinks: "Music links", videoLinks: "Video links", socialLinks: "Social links", fansOf: "For fans of", stats: "Numbers"
  };
  const lineOf = value => typeof value === "string" ? value : value?.url ? `${value.label || value.title || ""} | ${value.url}` : value?.date ? `${value.date} ${value.venue || value.event || ""}` : value?.quote ? `"${value.quote}" ${value.source}` : JSON.stringify(value);
  function el(tag, className, text) { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; }

  // picks: { field: Set of item numbers the AI chose }. A field with picks starts with only those ticked and the rest
  // under "Show N more"; every other field starts all ticked.
  function sheet(kit, scanned, photos, aiPicks = {}) {
    document.querySelector(".epk-fb-sheet")?.remove();
    const dialog = el("dialog", "epk-fb-sheet"); dialog.setAttribute("aria-labelledby", "epkFbTitle");
    const title = el("h2", "", say("From your Facebook")); title.id = "epkFbTitle";
    const lead = el("p", "hint", say("{posts} posts and {events} events read on this device. Tick what goes in your EPK.").replace("{posts}", scanned.posts).replace("{events}", scanned.events.length));
    const list = el("div", "epk-fb-list");
    // Owner 2026-12-02 ("need a way to pick out videos to add and a way to not add all the tracks put select tracks"): a list
    // section shows every item with its own tick (all ticked to start); the section's tick turns them all on or off.
    const rows = [];
    for (const [field, value] of Object.entries(kit)) {
      const values = Array.isArray(value) ? value : [value];
      if (!values.length || !FIELD_NAMES[field]) continue;
      const group = el("div", "epk-fb-group");
      const row = el("label", "epk-fb-row"), tick = el("input"); tick.type = "checkbox"; tick.checked = true; tick.dataset.field = field;
      const words = el("span", "epk-fb-words");
      words.append(el("strong", "", say(FIELD_NAMES[field]) + (Array.isArray(value) ? ` (${values.length})` : "")));
      if (!Array.isArray(value)) words.append(el("small", "", lineOf(value).slice(0, 220)));
      row.append(tick, words); group.append(row);
      const items = [];
      if (Array.isArray(value)) {
        const box = el("div", "epk-fb-items"), chosen = aiPicks[field], more = el("div", "epk-fb-more"); more.hidden = true;
        values.forEach((item, index) => {
          const line = el("label", "epk-fb-item"), pick = el("input"); pick.type = "checkbox"; pick.checked = !chosen || chosen.has(index); pick.dataset.field = field; pick.dataset.index = String(index);
          const text = el("span", "epk-fb-words");
          if (item?.url) { text.append(el("strong", "", item.label || item.title || item.url)); text.append(el("small", "", item.url.replace(/^https:\/\/(www\.)?/, "").slice(0, 80))); }
          else text.append(el("span", "", lineOf(item).slice(0, 220)));
          if (chosen && !chosen.has(index)) line.dataset.ai = "skipped";
          line.append(pick, text); (chosen && !chosen.has(index) ? more : box).append(line); items.push(pick);
          pick.addEventListener("change", () => { const on = items.filter(input => input.checked).length; tick.checked = on > 0; tick.indeterminate = on > 0 && on < items.length; });
        });
        if (more.childElementCount) {
          const toggle = el("button", "epk-fb-more-btn", say("Show {n} more").replace("{n}", more.childElementCount)); toggle.type = "button"; toggle.setAttribute("aria-expanded", "false");
          toggle.addEventListener("click", () => { more.hidden = !more.hidden; toggle.setAttribute("aria-expanded", String(!more.hidden)); toggle.textContent = more.hidden ? say("Show {n} more").replace("{n}", more.childElementCount) : say("Show fewer"); });
          box.append(more, toggle);
          if (chosen.size) words.append(el("small", "epk-fb-ai", say("Picked by AI: {n} of {total}").replace("{n}", chosen.size).replace("{total}", values.length)));
        }
        const on = items.filter(input => input.checked).length; tick.checked = on > 0; tick.indeterminate = on > 0 && on < items.length;
        group.append(box);
        tick.addEventListener("change", () => { items.forEach(input => { input.checked = tick.checked; }); tick.indeterminate = false; });
      }
      list.append(group); rows.push({ tick, items, field });
    }
    const grid = el("div", "epk-fb-photos"), picks = [];
    if (photos.length) {
      list.append(el("h3", "", say(photos.some(photo => photo.fromVideo) ? "Photos and video frames from your posts" : "Photos from your posts")));
      for (const photo of photos) {
        const tile = el("button", "epk-fb-photo"); tile.type = "button"; tile.setAttribute("aria-pressed", "false");
        tile.setAttribute("aria-label", say(photo.fromVideo ? "Frame from your video, {date}" : "Photo from {date}").replace("{date}", photo.date || ""));
        if (photo.fromVideo) tile.classList.add("is-frame");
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
      const chosenKit = {};
      for (const { tick, items, field } of rows) {
        if (items.length) { const picked = items.filter(input => input.checked).map(input => kit[field][Number(input.dataset.index)]); if (picked.length) chosenKit[field] = picked; }
        else if (tick.checked) chosenKit[field] = kit[field];
      }
      const filled = apply(chosenKit);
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

  // The same release or show written two ways ("Latch-On, 2021…" and "Latch On, 12-inch…") is one line: its name before the
  // first comma or " - ", letters and numbers only.
  const titleKey = line => String(line || "").split(/,| - | – /)[0].normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "");
  // Empty boxes take the new words; lists keep what's there and get the new lines; nothing is written over.
  function apply(kit) {
    const setField = window.danzstakEpkAi?.setField; let filled = 0;
    const inputs = { stats: "bookerStats" };
    for (const [field, value] of Object.entries(kit)) {
      const input = byId(inputs[field] || field);
      if (setField?.(field, value)) { filled++; continue; }
      if (!input || !Array.isArray(value)) continue;
      const have = input.value.toLowerCase(), add = [];
      const haveKeys = new Set(input.value.split("\n").map(titleKey).filter(Boolean));
      for (const item of value) {
        if (typeof item === "string") { const key = titleKey(item); if (!haveKeys.has(key) && !add.some(line => titleKey(line) === key)) add.push(item); }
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
      if (!core()) await loadScript("assets/epk-facebook-core.js?v=3");
      status.textContent = say("Reading your download on this device… {percent}%").replace("{percent}", 0);
      const { found, zips } = await read(files);
      if (!found.length) { status.textContent = say("No posts or events found. Download your Facebook information in JSON format, then pick the .zip files."); return; }
      const scanned = core().scan(found);
      // The links found by their own site go in as they are; the AI adds what the posts say.
      const kit = {};
      // A link with no title gets its own name from its address ("beatport.com/release/latch-on/123" → "Latch On"),
      // else its site's name; never a bare host or a share code.
      const fromPath = url => {
        try {
          const skip = new Set(["release", "releases", "track", "tracks", "album", "albums", "artist", "artists", "sets", "music", "r", "p", "s", "watch", "embed", "player", "intl-it", "intl-en", "us", "gb", "it"]);
          const words = new URL(url).pathname.split("/").map(part => decodeURIComponent(part)).filter(part => /[a-z]{2}/i.test(part) && !skip.has(part.toLowerCase()) && !/^\d+$/.test(part) && !(part.length >= 8 && /\d/.test(part) && /[A-Z]/.test(part) && !/[-_ ]/.test(part)));
          const last = words.at(-1); if (!last) return "";
          return last.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, letter => letter.toUpperCase()).slice(0, 80);
        } catch { return ""; }
      };
      const site = url => { const host = new URL(url).hostname.replace(/^(www|on|m)\./, ""); return { "beatport.com": "Beatport", "embed.beatport.com": "Beatport", "music.apple.com": "Apple Music", "youtube.com": "YouTube", "youtu.be": "YouTube", "vimeo.com": "Vimeo", "open.spotify.com": "Spotify", "music.apple.com": "Apple Music", "soundcloud.com": "SoundCloud", "mixcloud.com": "Mixcloud" }[host] || (host.endsWith("bandcamp.com") ? "Bandcamp" : host); };
      if (scanned.music.length) kit.musicLinks = scanned.music.map(link => ({ label: link.title || fromPath(link.url) || site(link.url), url: link.url }));
      if (scanned.video.length) kit.videoLinks = scanned.video.map(link => ({ label: link.title || fromPath(link.url) || site(link.url), url: link.url }));
      status.textContent = say("Picking out your shows, releases and line-up…");
      let serverError = "";
      const picks = {};
      try {
        const response = await fetch(`${api}/epk/facebook`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ digest: scanned.digest, music: scanned.music.map(link => ({ url: link.url, title: link.title || fromPath(link.url), date: link.date })), video: scanned.video.map(link => ({ url: link.url, title: link.title || fromPath(link.url), date: link.date })) }) });
        const data = await response.json().catch(() => ({}));
        // The AI's picks (owner: "so its not so cluttered"): only those links start ticked; links the AI itself adds are its picks too.
        if (response.ok && data.picks) {
          if (kit.musicLinks) picks.musicLinks = new Set(Array.isArray(data.picks.music) ? data.picks.music : []);
          if (kit.videoLinks) picks.videoLinks = new Set(Array.isArray(data.picks.video) ? data.picks.video : []);
        }
        if (response.ok) for (const [field, value] of Object.entries(data.kit || {})) {
          if (Array.isArray(value) && Array.isArray(kit[field])) { const seen = new Set(kit[field].map(item => item.url)); for (const item of value.filter(item => !seen.has(item.url))) { picks[field]?.add(kit[field].length); kit[field].push(item); } }
          else kit[field] = value;
        } else serverError = say(data.error || "We couldn't read your Facebook download. Try again, or fill the builder by hand.");
      } catch { /* offline: links and photos still offered */ }
      const photos = zips.length && scanned.photos.length ? await photosFrom(zips, scanned.photos) : [];
      const frames = zips.length && scanned.videos?.length ? await framesFrom(zips, scanned.videos) : [];
      sheet(kit, scanned, [...frames, ...photos], picks);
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
  // For the AI EPK (owner 2026-12-03: "use the social download data to build the epk"): read a download on this device and
  // give back what the AI may read (the short text and the links found), with progress lines; no sheet, no photos.
  async function scanDownload(files, onStatus = () => {}) {
    const saved = status;
    status = { set textContent(value) { onStatus(value); }, get textContent() { return ""; } };
    try {
      if (!core()) await loadScript("assets/epk-facebook-core.js?v=3");
      const { found } = await read(files);
      return found.length ? core().scan(found) : null;
    } finally { status = saved; }
  }
  window.danzstakEpkFacebook = { apply, run, scanDownload };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
