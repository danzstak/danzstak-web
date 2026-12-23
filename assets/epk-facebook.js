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
  const FILE_MAX = 2 * 1024 ** 3; // owner 2026-12-23: "make that 2gb also for the epk import"
  const JSON_MAX = 64 * 1024 * 1024, JSON_TOTAL = 400 * 1024 * 1024, PHOTO_MAX = 10 * 1024 * 1024, VIDEO_MAX = 100 * 1024 * 1024, VIDEOS_ADD = 6;
  let status = null, button = null, busy = false;
  let aiProblem = ""; // the AI part's refusal, if any, for the sheet and the last line

  function loadScript(src) {
    return new Promise((resolve, reject) => { const script = document.createElement("script"); script.src = src; script.onload = resolve; script.onerror = reject; document.head.append(script); });
  }
  const fflate = async () => { if (!window.fflate) await loadScript("assets/vendor/fflate-0.8.3.js"); return window.fflate; };

  // Reads a .zip without holding it: only the files `keep(name)` asks for come out, each handed to onFile(name, bytes)
  // as soon as it is read, so a 2.5 GB download never sits in memory. A file over its limit is skipped, not cut short.
  const zipIndex = async () => { if (!window.danzstakZipIndex) await loadScript("assets/zip-index.js?v=1"); return window.danzstakZipIndex; };
  async function unzip(file, keep, onFile, onBytes = () => {}, limit = name => core().isPhoto(name) ? PHOTO_MAX : JSON_MAX) {
    const lib = await fflate();
    // First by the zip's own table of contents (owner 2026-12-03: "Some Facebook guys will have a lot more than 2.5 GB"):
    // only the files asked for are read, by slicing, so a 10 GB download takes as long as what is kept. A zip whose
    // table can't be read (split, damaged) is read from the start as before.
    const index = await zipIndex().catch(() => null), entries = index && await index.open(file);
    if (entries) {
      let counted = 0;
      for (const entry of entries) {
        if (!keep(entry.name) || entry.originalSize > limit(entry.name)) continue;
        const bytes = await index.extract(file, entry, lib.inflateSync).catch(() => null);
        counted += entry.compressedSize; onBytes(entry.compressedSize);
        if (bytes) await onFile(entry.name, bytes);
        await new Promise(resolve => setTimeout(resolve, 0)); // let the screen breathe between files
      }
      onBytes(Math.max(0, file.size - counted));
      return;
    }
    const waits = []; // onFile may return a promise (an upload): the next piece is read only after it, so one video at a time
    await new Promise((resolve, reject) => {
      const reader = new lib.Unzip(entry => {
        if (!keep(entry.name)) return;
        const max = limit(entry.name);
        if (Number.isFinite(entry.originalSize) && entry.originalSize > max) return;
        const chunks = []; let size = 0, over = false;
        entry.ondata = (error, chunk, final) => {
          if (error) return reject(error);
          if (!over) { size += chunk.length; if (size > max) { over = true; chunks.length = 0; } else chunks.push(chunk); }
          if (final && !over) { const bytes = new Uint8Array(size); let at = 0; for (const part of chunks) { bytes.set(part, at); at += part.length; } chunks.length = 0; const done = onFile(entry.name, bytes); if (done?.then) waits.push(done); }
        };
        entry.start();
      });
      reader.register(lib.UnzipInflate);
      const stream = file.stream().getReader();
      const pump = () => stream.read().then(({ done, value }) => {
        try { if (done) { reader.push(new Uint8Array(0), true); Promise.all(waits.splice(0)).then(resolve, reject); return; } onBytes(value.length); reader.push(value); } catch (error) { reject(error); return; }
        if (waits.length) Promise.all(waits.splice(0)).then(() => setTimeout(pump, 0), reject);
        else setTimeout(pump, 0); // let the screen breathe between pieces
      }, reject);
      pump();
    });
  }
  const parse = bytes => { try { return JSON.parse(new TextDecoder("utf-8").decode(bytes)); } catch { return null; } };

  // Every file is opened except the private kinds; what each holds is told by its contents (core().classify), so a
  // 2.5 GB download with any folder names works. Progress counts the bytes read across every .zip picked.
  async function read(files) {
    const found = [], zips = [], total = files.reduce((sum, file) => sum + file.size, 0), seen = { zips: 0, entries: 0, json: 0, html: 0, photos: 0, other: 0, folders: new Set() };
    if (files.some(file => file.size >= FILE_MAX)) { seen.tooBig = true; return { found, zips, seen, media: [] }; }
    let done = 0, kept = 0, shown = -1;
    const progress = bytes => { done += bytes; const percent = Math.min(99, Math.floor(done / Math.max(1, total) * 100)); if (percent !== shown) { shown = percent; status.textContent = say("Reading your download on this device… {percent}%").replace("{percent}", percent); } };
    const take = (name, bytes) => {
      if (kept + bytes.length > JSON_TOTAL) return;
      const html = core().wanted(name) === "html";
      const data = html ? core().fromHtml(new TextDecoder("utf-8").decode(bytes)) : parse(bytes);
      const what = data && core().classify(name, data);
      if (what) { kept += bytes.length; found.push({ name, ...what, data }); }
    };
    // What the zips hold, counted (names only, nothing kept), so "nothing found" can say why.
    // The photo and video names are kept too (names only, up to MEDIA_NAMES), so a part with only media can still offer them.
    const media = [];
    const count = name => { seen.entries++; if (seen.folders.size < 4 && name.includes("/")) seen.folders.add(name.split("/").slice(0, 2).filter(part => !/\.\w+$/.test(part)).join("/")); const lower = name.toLowerCase(); if (lower.endsWith(".json")) seen.json++; else if (/\.html?$/.test(lower)) seen.html++; else if (core().isPhoto(lower) || /\.(mp4|m4v|mov|webm|gif|heic)$/.test(lower)) { seen.photos++; if (media.length < MEDIA_NAMES && !core().wanted(name) && (core().isPhoto(lower) || core().isVideo(lower))) media.push(name); } else seen.other++; return Boolean(core().wanted(name)); };
    for (const file of files) {
      // A phone's file picker can drop the ".zip" from a name: the first bytes say what the file is.
      const head = new Uint8Array(await file.slice(0, 4).arrayBuffer()), name = file.name.toLowerCase();
      const isZip = head[0] === 0x50 && head[1] === 0x4b && (head[2] === 3 || head[2] === 5 || head[2] === 7), firstChar = String.fromCharCode(head[0] || 0);
      if (isZip) { seen.zips++; zips.push(file); await unzip(file, count, take, progress); }
      else if (name.endsWith(".json") || /^[[{]/.test(firstChar)) { if (file.size <= JSON_MAX) { count(name.endsWith(".json") ? file.name : `${file.name}.json`); take(name.endsWith(".json") ? file.name : "posts/" + file.name + ".json", new Uint8Array(await file.arrayBuffer())); } progress(file.size); }
      else if (/\.html?$/.test(name)) { count(file.name); if (file.size <= JSON_MAX) take(core().wanted(file.name) ? file.name : `posts/${file.name}`, new Uint8Array(await file.arrayBuffer())); progress(file.size); }
      else progress(file.size);
    }
    return { found, zips, seen, media };
  }
  // Why nothing was found, in one line: not a download, only photos (another part holds the posts), or files with no posts.
  // Which part was picked, so the member (and anyone helping) can tell the parts apart: its top folders, and where the
  // posts usually are (owner 2026-12-04, the same "only photos and videos" line twice: "Not working").
  const partNote = seen => " " + say("Folders in it: {folders}. Your posts and events are usually in the smallest .zip file of the download.").replace("{folders}", [...seen.folders].filter(Boolean).join(", ") || "-");
  function nothingFound(seen) {
    if (seen.tooBig) return say("Each file must be smaller than 2 GB. Ask Facebook for fewer years or lower media quality, then choose the files again.");
    if (!seen.zips && !seen.json && !seen.html) return say("That isn't a Facebook download. Pick the .zip files Facebook sent.");
    if (!seen.json && !seen.html) return say("This part of your download has only photos and videos ({n} files). Facebook splits big downloads into several .zip files: pick all of them.").replace("{n}", seen.photos) + partNote(seen);
    return say("Read {n} files, but none held your posts or events. Pick all the .zip files Facebook sent, and make sure the download includes Posts.").replace("{n}", seen.json + seen.html);
  }
  // A part with only photos and videos (owner 2026-12-04, his personal account: "show how many files but I can't select
  // any"): its photos are offered to tick all the same. Profile and cover pictures first, then albums whose name sounds
  // like music (gig, live, band, DJ…), then the rest spread evenly across the part so it isn't one day's photos; a few
  // videos give a frame each. The AI then sorts them for the best press photo as with any download.
  const MEDIA_NAMES = 50000, MEDIA_PHOTOS = 24;
  const MUSIC_FOLDER = /(gig|show|live|band|dj|concert|tour|festival|studio|music|musica|musique|rave|tekno|techno|punk|metal|club|stage|sound ?system|record|vinyl|press|flyer|logo)/i;
  function spread(list, n) { if (list.length <= n) return list.slice(); const out = []; for (let i = 0; i < n; i++) out.push(list[Math.floor(i * list.length / n)]); return out; }
  function mediaPick(names) {
    const photos = names.filter(name => core().isPhoto(name)), videos = names.filter(name => core().isVideo(name));
    const folder = name => name.split("/").slice(0, -1).join("/");
    const first = photos.filter(name => /profile_?pictures|cover_?photos/i.test(folder(name)));
    const music = photos.filter(name => !first.includes(name) && MUSIC_FOLDER.test(folder(name).split("/").pop() || ""));
    const rest = photos.filter(name => !first.includes(name) && !music.includes(name));
    const chosen = [...spread(first, 6), ...spread(music, 12)];
    chosen.push(...spread(rest, Math.max(0, MEDIA_PHOTOS - chosen.length)));
    return { photos: chosen.slice(0, MEDIA_PHOTOS).map(path => ({ path, title: "" })), videos: spread(videos, FRAMES_MAX).map(path => ({ path, title: "" })) };
  }
  // Parts picked on separate taps add up (a phone's picker may take one file at a time): a part with no posts is kept
  // here until one with posts comes, for this page only.
  let carried = [];
  const sameFile = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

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

  // The gig videos the member ticked, taken out of the zips and uploaded one at a time as each is read (owner 2026-12-03:
  // "videos … at the east cut park and other gigs playing need to extract some of those").
  async function addVideos(zips, videos, onStatus) {
    const wanted = videos.map(video => ({ ...video, path: video.path.replace(/^\.?\//, "") })), match = name => wanted.find(item => name === item.path || name.endsWith("/" + item.path));
    let added = 0, tried = 0;
    for (const file of zips) {
      if (tried >= wanted.length) break;
      await unzip(file, name => core().isVideo(name) && Boolean(match(name)), async (name, bytes) => {
        const video = match(name); tried++;
        onStatus(say("Adding videos… {n} of {total}").replace("{n}", tried).replace("{total}", wanted.length));
        const type = /\.webm$/i.test(name) ? "video/webm" : "video/mp4", ending = type === "video/webm" ? "webm" : "mp4";
        try { if (await window.danzstakEpkBuilder?.addPicture(new File([bytes], `facebook-${video.date || "video"}-${tried}.${ending}`, { type }), "live-video", video.title || say("Live video"))) added++; } catch { /* the rest still go in */ }
      }, () => {}, () => VIDEO_MAX);
    }
    return added;
  }

  const FRAMES_MAX = 4; // the newest videos a frame is grabbed from, offered as photos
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
    musicLinks: "Music links", videoLinks: "Video links", socialLinks: "Social links", website: "Official website", fansOf: "For fans of", stats: "Numbers"
  };
  const lineOf = value => typeof value === "string" ? value : value?.url ? `${value.label || value.title || ""} | ${value.url}` : value?.date ? `${value.date} ${value.venue || value.event || ""}` : value?.quote ? `"${value.quote}" ${value.source}` : JSON.stringify(value);
  function el(tag, className, text) { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; }

  // picks: { field: Set of item numbers the AI chose }. A field with picks starts with only those ticked and the rest
  // under "Show N more"; every other field starts all ticked.
  // filled (owner 2026-12-03: "Ai should fill that stuff out in build epk"): the AI's picks are already in the builder, so the
  // sheet says what went in, with Undo, and asks only about photos and videos (they need the member's word that they're theirs).
  function sheet(kit, scanned, photos, aiPicks = {}, zips = [], filled = null, mediaOnly = 0) {
    document.querySelector(".epk-fb-sheet")?.remove();
    const dialog = el("dialog", "epk-fb-sheet"); dialog.setAttribute("aria-labelledby", "epkFbTitle");
    const title = el("h2", "", say("From your Facebook")); title.id = "epkFbTitle";
    const lead = el("p", "hint", mediaOnly ? say("This part of your download has only photos and videos ({n} files). Here are {shown} of them: tick the ones that are yours to use. Pick the part with your posts too, to fill in the words.").replace("{n}", mediaOnly).replace("{shown}", photos.length) : say(filled ? "{posts} posts and {events} events read on this device." : "{posts} posts and {events} events read on this device. Tick what goes in your EPK.").replace("{posts}", scanned.posts).replace("{events}", scanned.events.length));
    const list = el("div", "epk-fb-list");
    // Owner 2026-12-02 ("need a way to pick out videos to add and a way to not add all the tracks put select tracks"): a list
    // section shows every item with its own tick (all ticked to start); the section's tick turns them all on or off.
    const rows = [];
    if (filled) {
      const done = el("div", "epk-fb-filled"); done.setAttribute("role", "status");
      if (filled.fields.length) {
        done.append(el("p", "epk-fb-filled-title", say("The AI filled in your EPK: {n} sections").replace("{n}", filled.fields.length)));
        const names = el("ul"); filled.fields.forEach(field => names.append(el("li", "", say(FIELD_NAMES[field] || field)))); done.append(names);
        done.append(el("p", "hint", say("Your own words were kept. Check them in the builder, then Save.")));
        const undo = el("button", "ds-btn-text epk-fb-undo", say("Undo")); undo.type = "button";
        undo.addEventListener("click", () => { filled.undo(); filled.fields.length = 0; done.replaceChildren(el("p", "hint", say("Taken out again. Your EPK is as it was."))); });
        done.append(undo);
      } else done.append(el("p", "hint", say("Your EPK already had everything the AI found in the posts.")));
      list.append(done);
    }
    for (const [field, value] of filled ? [] : Object.entries(kit)) {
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
    // Owner 2026-12-06: "the best picture is not me". The member can make any photo the press photo: tap it, then this.
    let lastTapped = null;
    const makeBest = el("button", "ds-btn ds-btn-secondary epk-fb-make-best", say("Make the last photo I tapped my press photo")); makeBest.type = "button"; makeBest.disabled = true;
    const setBest = pick => {
      picks.forEach(({ tile, photo }) => { photo.best = false; tile.classList.remove("is-best"); tile.querySelector(".epk-fb-best")?.remove(); });
      pick.photo.best = true; pick.tile.classList.add("is-best"); pick.tile.setAttribute("aria-pressed", "true");
      pick.tile.append(el("span", "epk-fb-best", say("Best press photo")));
    };
    makeBest.addEventListener("click", () => { if (lastTapped) setBest(lastTapped); });
    if (photos.length) {
      list.append(el("h3", "", say(photos.some(photo => photo.fromVideo) ? "Photos and video frames from your posts" : "Photos from your posts")));
      for (const photo of photos) {
        const tile = el("button", "epk-fb-photo"); tile.type = "button"; tile.setAttribute("aria-pressed", "false");
        tile.setAttribute("aria-label", say(photo.fromVideo ? "Frame from your video, {date}" : "Photo from {date}").replace("{date}", photo.date || ""));
        if (photo.fromVideo) tile.classList.add("is-frame");
        const img = el("img"); img.alt = ""; img.src = URL.createObjectURL(photo.blob); tile.append(img);
        if (photo.role === "profile") tile.append(el("span", "epk-fb-kind is-profile", say("Profile picture")));
        tile.addEventListener("click", () => { tile.setAttribute("aria-pressed", String(tile.getAttribute("aria-pressed") !== "true")); lastTapped = picks.find(item => item.tile === tile) || lastTapped; makeBest.disabled = false; });
        grid.append(tile); picks.push({ tile, photo });
      }
      list.append(grid, makeBest);
      // The AI sorts the photos (owner 2026-12-03: "find a users best picture for the press foto", "Logo images and many
      // others will be in the Facebook data"): the best press photo gets a badge and becomes the EPK's top picture, the
      // next two photos, the first logo and the record covers start chosen; each goes in its own slot on Add.
      // Until the AI answers, or when it can't (one photo, an error), the first three photos start chosen, so Add never adds
      // nothing (owner 2026-12-03: "doesn't add anything from Facebook to it").
      const startFirst = () => picks.slice(0, 3).forEach(({ tile }) => tile.setAttribute("aria-pressed", "true"));
      startFirst();
      if (photos.length >= 2 && window.danzstakEpkBestPhoto) {
        const sorting = el("p", "hint epk-fb-sorting", say("The AI is picking your best press photo…")); sorting.setAttribute("role", "status"); grid.before(sorting);
        window.danzstakEpkBestPhoto.rank(photos.map(photo => photo.blob)).then(answer => {
          if (!dialog.isConnected) return;
          if (answer.error) { sorting.textContent = answer.error; return; }
          picks.forEach(({ tile }) => tile.setAttribute("aria-pressed", "false"));
          const LABELS = { photo: "Photo", logo: "Logo", cover: "Record cover", flyer: "Flyer", press: "Press", other: "Other" };
          let logos = 0, covers = 0;
          picks.forEach(({ tile, photo }, index) => {
            const kind = answer.kinds?.[index] || ""; photo.kind = kind; tile.dataset.kind = kind;
            if (kind && kind !== "other" && LABELS[kind] && !(kind === "photo" && photo.role === "profile")) tile.append(el("span", "epk-fb-kind", say(LABELS[kind])));
            const start = answer.ranked.slice(0, 3).includes(index) || (kind === "logo" && logos++ < 1) || (kind === "cover" && covers++ < 6);
            if (start) tile.setAttribute("aria-pressed", "true");
          });
          // A profile picture the AI reads as a photo of the act is the member themselves: it wins over a better-lit stranger.
          const portrait = (answer.ranked || []).find(index => picks[index]?.photo.role === "profile" && (answer.kinds?.[index] || "photo") === "photo");
          const bestIndex = portrait ?? answer.best;
          if (picks.some(({ photo }) => photo.best)) sorting.remove(); // the member already chose
          else if (bestIndex >= 0 && picks[bestIndex]) {
            setBest(picks[bestIndex]);
            sorting.textContent = say("The AI picked your best press photo") + (answer.reason && bestIndex === answer.best ? `: ${answer.reason}` : ".");
          } else sorting.textContent = say("None of these reads as a press photo. Add a sharp photo of the act.");
        });
      }
    }
    // Videos from the act's own posts: the AI ticks the gigs (by caption and date); the member can change it, at most 6.
    const videoTicks = [], videoFiles = zips.length ? (scanned.videos || []) : [];
    if (videoFiles.length) {
      const chosen = aiPicks.files || new Set();
      const heading = el("h3", "", say("Videos from your posts")); list.append(heading);
      if (chosen.size) list.append(el("p", "hint epk-fb-ai", say("Picked by AI: {n} of {total}").replace("{n}", chosen.size).replace("{total}", videoFiles.length)));
      const box = el("div", "epk-fb-items epk-fb-videos");
      videoFiles.forEach((video, index) => {
        const line = el("label", "epk-fb-item"), pick = el("input"); pick.type = "checkbox"; pick.checked = chosen.has(index); pick.dataset.video = String(index);
        const text = el("span", "epk-fb-words"); text.append(el("strong", "", video.title || say("Untitled video")), el("small", "", video.date || ""));
        line.append(pick, text); box.append(line); videoTicks.push(pick);
        pick.addEventListener("change", () => { if (pick.checked && videoTicks.filter(input => input.checked).length > VIDEOS_ADD) { pick.checked = false; note.textContent = say("Up to {n} videos at a time.").replace("{n}", VIDEOS_ADD); } });
      });
      list.append(box);
    }
    const rights = el("label", "epk-fb-rights"), rightsTick = el("input"); rightsTick.type = "checkbox";
    rights.append(rightsTick, el("span", "", say(videoFiles.length ? "These photos and videos are mine to use (I made them or have the maker's OK)." : "These photos are mine to use (I took them or have the photographer's OK).")));
    rights.hidden = !photos.length && !videoFiles.length;
    const note = el("p", "epk-fb-note"); note.setAttribute("role", "status");
    const media = photos.length || videoFiles.length;
    const actions = el("div", "epk-fb-actions"), cancel = el("button", "ds-btn-text", say(filled ? (media ? "Not now" : "Done") : "Cancel")), add = el("button", "ds-btn-go epk-fb-add", say(filled ? "Add the photos and videos" : "Add to my EPK"));
    if (filled && !media) add.hidden = true;
    cancel.type = add.type = "button";
    actions.append(cancel, add);
    if (!filled && !rows.length && !photos.length && !videoFiles.length) list.append(el("p", "hint", say("Nothing for a press kit turned up in this download.")));
    // The AI's refusal (owner 2026-12-03, "still nothing shows from the fb download": the day's reads were used up and the
    // sheet never said so) is the first thing the sheet says.
    const problem = aiProblem ? el("p", "epk-fb-problem", aiProblem) : null;
    if (problem) problem.setAttribute("role", "alert");
    dialog.append(...[title, lead, problem, list, rights, note, actions].filter(Boolean));
    document.body.append(dialog);
    const close = () => { dialog.close?.(); dialog.remove(); picks.forEach(({ tile }) => URL.revokeObjectURL(tile.querySelector("img").src)); };
    cancel.addEventListener("click", close);
    dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
    add.addEventListener("click", async () => {
      const chosen = picks.filter(pick => pick.tile.getAttribute("aria-pressed") === "true");
      const chosenVideos = videoTicks.filter(input => input.checked).map(input => videoFiles[Number(input.dataset.video)]);
      if ((chosen.length || chosenVideos.length) && !rightsTick.checked) { note.textContent = say(chosenVideos.length ? "Tick that the photos and videos are yours to use, or leave them out." : "Tick that the photos are yours to use, or leave them out."); rightsTick.focus(); return; }
      add.disabled = true;
      const chosenKit = {};
      for (const { tick, items, field } of rows) {
        if (items.length) { const picked = items.filter(input => input.checked).map(input => kit[field][Number(input.dataset.index)]); if (picked.length) chosenKit[field] = picked; }
        else if (tick.checked) chosenKit[field] = kit[field];
      }
      const sections = filled ? filled.fields.length : apply(chosenKit);
      let added = 0;
      for (const { photo } of chosen) {
        note.textContent = say("Adding photos… {n} of {total}").replace("{n}", added + 1).replace("{total}", chosen.length);
        const ending = photo.blob.type === "image/png" ? "png" : photo.blob.type === "image/webp" ? "webp" : "jpg";
        const role = { logo: "logo", cover: "artwork", press: "press-clipping", flyer: "other", other: "other" }[photo.kind] || "press-photo";
        try { if (await window.danzstakEpkBuilder?.addPicture(new File([photo.blob], `facebook-${photo.date || "photo"}-${added + 1}.${ending}`, { type: photo.blob.type }), role, photo.title || "", { featured: photo.best === true })) added++; } catch { /* the rest still go in */ }
      }
      let videosAdded = 0;
      if (chosenVideos.length) { try { videosAdded = await addVideos(zips, chosenVideos, value => { note.textContent = value; }); } catch { /* the rest is in */ } }
      close();
      // Never silent (owner 2026-12-03: "Add from Facebook download added nothing"): what didn't go in says why, and the
      // public EPK changes only after Publish.
      const missed = chosen.length - added + chosenVideos.length - videosAdded, why = (byId("epkUploadStatus")?.textContent || "").trim();
      const done = sections || added || videosAdded ? (videosAdded ? say("Added from Facebook: {n} sections, {p} photos, {v} videos. Check them, then Save.").replace("{v}", videosAdded) : say("Added from Facebook: {n} sections, {p} photos. Check them, then Save.")).replace("{n}", sections).replace("{p}", added) : missed ? "" : say("Your EPK already has all of that.");
      const failed = missed ? `${say("{n} photos or videos could not be added.").replace("{n}", missed)}${why ? ` ${why}` : ""}` : "";
      status.textContent = [aiProblem, done === say("Your EPK already has all of that.") && aiProblem ? "" : done, failed, sections || added || videosAdded ? say("Publish to update your public EPK.") : ""].filter(Boolean).join(" ");
      if (sections && document.querySelector(".epk-guided") && byId("showAllFields")) byId("showAllFields").click();
    });
    dialog.showModal?.() ?? dialog.setAttribute("open", "");
  }

  // The same release or show written two ways ("Latch-On, 2021…" and "Latch On, 12-inch…") is one line: its name before the
  // first comma or " - ", letters and numbers only.
  const titleKey = line => String(line || "").split(/,| - | – /)[0].normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "");
  // The AI's picks go straight into the builder (owner 2026-12-03: "Ai should fill that stuff out in build epk"): for a list,
  // only the lines the AI picked (all of them when it named none); every other section as the AI wrote it. apply() never
  // writes over the artist's words. Returns the sections that changed and an undo that puts every box back as it was.
  function autoFill(kit, picks) {
    const form = byId("epkForm"), boxes = form ? [...form.elements].filter(node => node.id && /^(INPUT|TEXTAREA|SELECT)$/.test(node.tagName)).filter(node => node.type !== "file" && node.type !== "checkbox" && node.type !== "radio") : [];
    const before = new Map(boxes.map(node => [node.id, node.value]));
    const chosen = {};
    for (const [field, value] of Object.entries(kit)) {
      if (!Array.isArray(value)) { chosen[field] = value; continue; }
      const picked = picks[field] ? value.filter((item, index) => picks[field].has(index)) : value;
      if (picked.length) chosen[field] = picked;
    }
    apply(chosen);
    const fields = Object.keys(chosen).filter(field => { const node = byId(field === "stats" ? "bookerStats" : field); return node && before.has(node.id) && before.get(node.id) !== node.value; });
    const undo = () => { for (const node of boxes) if (before.has(node.id)) node.value = before.get(node.id); form?.dispatchEvent(new Event("input", { bubbles: true })); status.textContent = ""; };
    return { fields, undo };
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
  // The links found by their own site go in as they are; the AI adds what the posts say.
  function linkKit(scanned) {
    const kit = {};
    if (scanned.music.length) kit.musicLinks = scanned.music.map(link => ({ label: link.title || fromPath(link.url) || site(link.url), url: link.url }));
    if (scanned.video.length) kit.videoLinks = scanned.video.map(link => ({ label: link.title || fromPath(link.url) || site(link.url), url: link.url }));
    // The act's own social profiles (owner 2026-12-03: "ai should know the social links from the fb download"): Instagram,
    // TikTok, X, YouTube channel, Linktree… straight into Social links; its own website into Official website when empty.
    if (scanned.social?.length) kit.socialLinks = scanned.social.map(link => ({ label: link.title, url: link.url }));
    return kit;
  }
  const askBody = scanned => JSON.stringify({ digest: scanned.digest, music: scanned.music.map(link => ({ url: link.url, title: link.title || fromPath(link.url), date: link.date })), video: scanned.video.map(link => ({ url: link.url, title: link.title || fromPath(link.url), date: link.date })), files: (scanned.videos || []).map(video => ({ title: video.title, date: video.date })) });
  async function run(files) {
    if (busy || !files.length) return;
    busy = true; button.disabled = true;
    try {
      // Sigmund sorts it, when he can work here; otherwise the list below, as before.
      const sorter = window.danzstakSigmundSorter;
      if (sorter && await sorter.ready() && await sorter.open(files, { actName: byId("artistName")?.value.trim() || "" })) return;
      if (!core()) await loadScript("assets/epk-facebook-core.js?v=15");
      status.textContent = say("Reading your download on this device… {percent}%").replace("{percent}", 0);
      const all = [...carried, ...files.filter(file => !carried.some(kept => sameFile(kept, file)))];
      const { found, zips, seen, media } = await read(all);
      if (!found.length) {
        if (!zips.length || !media.length) { status.textContent = nothingFound(seen); return; }
        carried = all;
        const chosen = mediaPick(media);
        const photos = await photosFrom(zips, chosen.photos), frames = await framesFrom(zips, chosen.videos);
        if (!photos.length && !frames.length) { status.textContent = nothingFound(seen); return; }
        sheet({}, { posts: 0, events: [], videos: [], photos: [] }, [...photos, ...frames], {}, zips, null, seen.photos);
        status.textContent = say("This part of your download has only photos and videos ({n} files). Tick the ones that are yours, then pick the part with your posts too, to fill in the words.").replace("{n}", seen.photos) + partNote(seen);
        return;
      }
      carried = [];
      const scanned = core().scan(found, { actName: byId("artistName")?.value.trim() || "" });
      const kit = linkKit(scanned);
      if (scanned.website && !byId("website")?.value.trim()) kit.website = scanned.website;
      status.textContent = say("Picking out your shows, releases and line-up…");
      let serverError = "", aiRead = false; aiProblem = "";
      const picks = {};
      try {
        const response = await fetch(`${api}/epk/facebook`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: askBody(scanned) });
        const data = await response.json().catch(() => ({}));
        // The AI's picks (owner: "so its not so cluttered"): only those links start ticked; links the AI itself adds are its picks too.
        if (response.ok && data.picks) {
          if (kit.musicLinks) picks.musicLinks = new Set(Array.isArray(data.picks.music) ? data.picks.music : []);
          if (kit.videoLinks) picks.videoLinks = new Set(Array.isArray(data.picks.video) ? data.picks.video : []);
          picks.files = new Set(Array.isArray(data.picks.files) ? data.picks.files : []);
        }
        aiRead = response.ok;
        if (response.ok) for (const [field, value] of Object.entries(data.kit || {})) {
          if (Array.isArray(value) && Array.isArray(kit[field])) { const seen = new Set(kit[field].map(item => item.url)); for (const item of value.filter(item => !seen.has(item.url))) { picks[field]?.add(kit[field].length); kit[field].push(item); } }
          else kit[field] = value;
        } else serverError = say(data.error || "We couldn't read your Facebook download. Try again, or fill the builder by hand.");
        aiProblem = serverError;
        // The AI found nothing at all: say what was read and for which act, never an empty sheet with no word why
        // (owner 2026-12-04: "nothing shows from the fb download").
        const actName = byId("artistName")?.value.trim() || "";
        if (response.ok && !Object.keys(data.kit || {}).length) aiProblem = (actName && scanned.posts && !scanned.actPosts
          ? say("The AI read {posts} posts and none of them name {act}. Check the act name at the top, or pick every .zip file Facebook sent.")
          : say("The AI read {posts} posts and found no shows, releases or line-up in them. Pick every .zip file Facebook sent, or fill the builder by hand.")).replace("{posts}", scanned.postsRead || scanned.posts).replace("{act}", actName);
      } catch { /* offline: links and photos still offered */ }
      const photos = zips.length && scanned.photos.length ? await photosFrom(zips, scanned.photos) : [];
      // A frame from the member's own videos is offered with the photos (owner 2026-12-03): the gigs the AI picked first,
      // else the newest, at most FRAMES_MAX.
      const framePool = picks.files?.size ? [...picks.files].map(index => scanned.videos?.[index]).filter(Boolean) : (scanned.videos || []);
      const frames = zips.length && framePool.length ? await framesFrom(zips, framePool.slice(0, FRAMES_MAX)) : [];
      const filled = aiRead ? autoFill(kit, picks) : null;
      sheet(kit, scanned, [...photos, ...frames], picks, zips, filled);
      // the links and photos are still offered when the AI part couldn't run
      status.textContent = aiProblem || (filled?.fields.length ? say("The AI filled {n} sections from Facebook. Check them, then Save.").replace("{n}", filled.fields.length) : "");
      if (filled?.fields.length && document.querySelector(".epk-guided") && byId("showAllFields")) byId("showAllFields").click();
    } catch { status.textContent = say("That download couldn't be read. Pick the .zip files Facebook sent."); }
    finally { busy = false; button.disabled = false; }
  }

  function mount() {
    const own = byId("epkOwn"); if (!own || byId("epkFacebook")) return;
    const box = el("div", "epk-own epk-facebook"); box.id = "epkFacebook";
    const picker = el("input"); picker.type = "file"; picker.accept = ".zip,.json,application/zip,application/x-zip-compressed,application/json,application/octet-stream"; picker.multiple = true; picker.hidden = true; picker.setAttribute("data-no-scale", "");
    button = el("button", "ds-btn-tonal epk-fb-btn", say("Fill from my Facebook download")); button.type = "button"; button.id = "epkFacebookPick";
    status = el("p", "hint epk-fb-status"); status.setAttribute("aria-live", "polite");
    box.append(el("p", "epk-own__title", say("Bring it from Facebook")), el("p", "hint", say("Download your information from Facebook (JSON or HTML), then pick all the .zip files here. This device reads them; only your own posts and events are read by the AI, to find your shows, releases and line-up.")), el("p", "hint epk-fb-limit", `${say("Each file must be smaller than 2 GB.")} ${say("Ask Facebook for 3 to 5 years of data. If you post a lot, choose fewer years.")}`), button, picker, status);
    own.after(box);
    button.addEventListener("click", () => picker.click());
    picker.addEventListener("change", () => { const files = [...picker.files]; picker.value = ""; run(files); });
  }
  // For the AI EPK (owner 2026-12-03: "use the social download data to build the epk"): read a download on this device and
  // give back what the AI may read (the short text and the links found), with progress lines; no sheet, no photos.
  async function scanDownload(files, onStatus = () => {}, { actName = "" } = {}) {
    const saved = status;
    status = { set textContent(value) { onStatus(value); }, get textContent() { return ""; } };
    try {
      if (!core()) await loadScript("assets/epk-facebook-core.js?v=15");
      const { found, seen } = await read(files);
      if (!found.length) { onStatus(nothingFound(seen)); return null; }
      return core().scan(found, { actName });
    } finally { status = saved; }
  }
  // For Sigmund's sort (assets/sigmund-sort.js): the same read, the same AI answer and limit, and the pictures themselves.
  async function readForSort(files, onStatus = () => {}, { actName = "" } = {}) {
    const saved = status;
    status = { set textContent(value) { onStatus(value); }, get textContent() { return ""; } };
    try {
      if (!core()) await loadScript("assets/epk-facebook-core.js?v=15");
      const { found, seen, zips } = await read(files);
      if (!found.length) { onStatus(nothingFound(seen)); return null; }
      const scanned = core().scan(found, { actName }), kit = linkKit(scanned), picks = {};
      onStatus(say("Picking out your shows, releases and line-up…"));
      let ai = null, problem = "";
      try {
        const response = await fetch(`${api}/epk/facebook`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: askBody(scanned) });
        const data = await response.json().catch(() => ({}));
        if (response.ok) { ai = data.kit || {}; if (data.picks) Object.assign(picks, { musicLinks: data.picks.music || [], videoLinks: data.picks.video || [], files: data.picks.files || [] }); }
        else problem = say(data.error || "We couldn't read your Facebook download. Try again, or fill the builder by hand.");
      } catch { /* offline: what this device found is still sorted */ }
      const named = (list, field) => list.map((link, index) => ({ ...link, title: kit[field]?.[index]?.label || link.title }));
      const market = scanned.market.map(item => ({ ...item, photos: item.photos.slice(0, 1) })), shots = market.flatMap(item => item.photos.map(path => ({ path })));
      const photos = zips.length ? await photosFrom(zips, [...scanned.photos, ...shots]) : [];
      return { scanned: { ...scanned, market, music: named(scanned.music, "musicLinks"), video: named(scanned.video, "videoLinks") }, kit: ai, picks, problem, blobs: new Map(photos.map(photo => [photo.path, photo.blob])), takeVideos: async videos => {
        const out = new Map(), wanted = videos.map(video => video.path.replace(/^\.?\//, ""));
        for (const file of zips) await unzip(file, name => core().isVideo(name) && wanted.some(path => name === path || name.endsWith("/" + path)), (name, bytes) => { const at = wanted.findIndex(path => name === path || name.endsWith("/" + path)); out.set(videos[at].path, new Blob([bytes], { type: /\.webm$/i.test(name) ? "video/webm" : "video/mp4" })); }, () => {}, () => VIDEO_MAX);
        return out;
      } };
    } finally { status = saved; }
  }
  window.danzstakEpkFacebook = { apply, run, scanDownload, readForSort };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
