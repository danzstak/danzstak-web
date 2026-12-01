"use strict";
// A song preview on each release (owner 2026-12-01: "also pull the song preview as well"). DanzStak never hosts music: a
// release whose name matches one of the EPK's Listen links gets a round play button on its sleeve, and a tap opens that
// site's own player under it (Bandcamp, Spotify, Apple Music, SoundCloud, Deezer, Tidal). One player at a time; nothing
// loads from those sites until the tap. Bandcamp's player needs the record's number, which the Auth API reads from the
// release's own page (GET /epk/player); when it can't, the tap opens the release on Bandcamp instead.
(root => {
  const api = "https://api.danzstak.com";
  const say = value => root.danzstakTranslate?.(value) || value;
  const words = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
  // The name a link carries: its own label, else the last part of its address ("…/album/latch-on" → "latch on").
  function linkName(item) {
    const label = words(item?.label);
    try {
      const parts = new URL(item.url).pathname.split("/").filter(Boolean);
      const slug = words(decodeURIComponent(parts.filter(part => !/^(album|track|release|music|[a-z]{2})$/i.test(part) && !/^\d+$/.test(part)).pop() || ""));
      return [label, slug].filter(Boolean);
    } catch { return label ? [label] : []; }
  }
  // Each site's own player, from the link alone. Bandcamp: null here (needs the record's number).
  function source(value) {
    try {
      const url = new URL(value), host = url.hostname.replace(/^www\./, "").toLowerCase(), path = url.pathname;
      if (host === "open.spotify.com") { const m = path.match(/^\/(?:intl-[a-z-]+\/)?(album|track)\/([A-Za-z0-9]{10,40})/); return m ? { src: `https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0`, height: 152 } : null; }
      if (host === "music.apple.com" && /^\/[a-z]{2}\/(album|song)\//.test(path)) return { src: `https://embed.music.apple.com${path}${url.search}`, height: 175 };
      if (host === "soundcloud.com" && path.split("/").filter(Boolean).length >= 2) return { src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://soundcloud.com${path}`)}&color=%23ff5a1f&visual=false&show_comments=false`, height: 166 };
      if (host === "deezer.com" || host.endsWith(".deezer.com")) { const m = path.match(/\/(album|track)\/(\d+)/); return m ? { src: `https://widget.deezer.com/widget/dark/${m[1]}/${m[2]}`, height: 152 } : null; }
      if (host === "tidal.com" || host === "listen.tidal.com") { const m = path.match(/\/(album|track)\/(\d+)/); return m ? { src: `https://embed.tidal.com/${m[1]}s/${m[2]}`, height: 152 } : null; }
      if (host === "mixcloud.com" || host === "m.mixcloud.com") { const parts = path.split("/").filter(Boolean); return parts.length === 2 ? { src: `https://player-widget.mixcloud.com/widget/iframe/?hide_cover=1&light=0&feed=${encodeURIComponent(`/${parts[0]}/${parts[1]}/`)}`, height: 120 } : null; }
      if (/(^|\.)bandcamp\.com$/.test(host) && /^\/(album|track)\/[a-z0-9-]+\/?$/i.test(path)) return { bandcamp: `https://${host}${path.replace(/\/$/, "")}` };
    } catch {}
    return null;
  }
  // The Listen link for a release: the same name once words that only describe the format are set aside ("Latch On EP" is
  // "Latch On"); a self-titled release never plays another record that merely starts with the act's name ("Eroticon 6").
  const FORMAT = /\b(?:ep|lp|single|album|remix(?:es)?|remastered|remaster|deluxe|edition|expanded|vinyl|12|7|inch|ost|the)\b/g;
  const core = value => value.replace(FORMAT, " ").replace(/\s+/g, " ").trim();
  function find(title, links) {
    const name = core(words(title)); if (name.length < 2) return null;
    for (const item of links || []) {
      if (!/^https:\/\//i.test(item?.url || "") || !source(item.url)) continue;
      if (linkName(item).some(other => core(other) === name)) return item;
    }
    return null;
  }
  const bandcampCache = new Map();
  async function bandcampSource(page) {
    if (!bandcampCache.has(page)) bandcampCache.set(page, fetch(`${api}/epk/player?u=${encodeURIComponent(page)}`, { credentials: "omit" }).then(response => response.ok ? response.json() : null).then(data => data?.player || null).catch(() => null));
    const player = await bandcampCache.get(page);
    return player ? { src: `https://bandcamp.com/EmbeddedPlayer/${player.type}=${player.id}/size=large/bgcol=111111/linkcol=ff5a1f/tracklist=false/artwork=none/transparent=true/`, height: 120 } : null;
  }
  function stopAll(except) {
    document.querySelectorAll(".epk-rows[data-kind='release'] li.is-playing").forEach(li => { if (li !== except) stop(li); });
  }
  function stop(li) {
    li.querySelector(".epk-release-player")?.remove(); li.classList.remove("is-playing");
    const button = li.querySelector(".epk-release-play"); if (button) { button.setAttribute("aria-pressed", "false"); button.setAttribute("aria-label", `${say("Play preview")}: ${button.dataset.title}`); }
  }
  async function play(li, item, button) {
    if (li.classList.contains("is-playing")) return stop(li);
    stopAll(li);
    const found = source(item.url), player = found?.bandcamp ? await bandcampSource(found.bandcamp) : found;
    if (!player) { root.open(item.url, "_blank", "noopener,noreferrer"); return; }
    const frame = document.createElement("iframe");
    frame.className = "epk-release-player"; frame.src = player.src; frame.height = String(player.height); frame.style.height = `${player.height}px`;
    frame.title = `${button.dataset.title} ${say("player")}`; frame.loading = "eager"; frame.allow = "autoplay; encrypted-media"; frame.referrerPolicy = "strict-origin-when-cross-origin";
    li.append(frame); li.classList.add("is-playing");
    button.setAttribute("aria-pressed", "true"); button.setAttribute("aria-label", `${say("Stop preview")}: ${button.dataset.title}`);
  }
  // A typed release line → the record's name: before " — " or "|", or, for the AI EPK's comma lines ("Scorpio, 4 tracks,
  // 13 December 2022: Ich Lebe So, …"), before the first comma. Same rule as the rows epk.js draws.
  function releaseName(line) {
    const text = String(line || "").trim(), first = text.split(/\s+[—–]\s+|\s+-\s+|\s*\|\s*/)[0].trim();
    return first === text && /,.*[,;:]/.test(text) ? text.slice(0, text.indexOf(",")).trim() : first;
  }
  // Bandcamp's own address for a record's name ("Latch-On" → "latch-on", "Peace & Love" → "peace-love").
  const slug = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  // No Listen link for this record, but the act's own Bandcamp is there (eroticon.bandcamp.com): the record's page is
  // <act>.bandcamp.com/album/<name> (or /track/). Owner 2026-12-01, the releases with no preview: "Need to pull the previews".
  function guesses(title, links) {
    const names = [...new Set([slug(title), slug(String(title || "").replace(/['’]/g, ""))])].filter(name => name.length >= 2); if (!names.length) return []; // "She's" may be she-s or shes
    const hosts = new Set();
    for (const item of links || []) { try { const url = new URL(item?.url || ""); const host = url.hostname.toLowerCase(); if (url.protocol === "https:" && /^[a-z0-9-]+\.bandcamp\.com$/.test(host) && host !== "www.bandcamp.com" && host !== "daily.bandcamp.com") hosts.add(host); } catch {} }
    return [...hosts].flatMap(host => names.flatMap(name => [`https://${host}/album/${name}`, `https://${host}/track/${name}`]));
  }
  // Each guess is checked on the server (GET /epk/player reads the page) and the button appears only when the record is
  // really there; rows are checked as they come near the screen, never all at once.
  const watch = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => entries.forEach(entry => { if (!entry.isIntersecting) return; watch.unobserve(entry.target); entry.target._danzstakCheck?.(); }), { rootMargin: "600px 0px" }) : null;
  function attachGuess(li, title, pages) {
    li._danzstakCheck = async () => {
      delete li._danzstakCheck;
      for (const page of pages) { if (await bandcampSource(page)) { if (li.isConnected && !li.querySelector(".epk-release-play")) addButton(li, title, { url: page }); return; } }
    };
    if (watch) watch.observe(li); else li._danzstakCheck();
    return true;
  }
  // Called by epk.js for each release row: adds the play button when a Listen link matches the release's name, or when the
  // act's Bandcamp has a record of that name.
  function attach(li, title, links) {
    const item = find(title, links);
    if (!item) { const pages = guesses(title, links); return pages.length ? attachGuess(li, title, pages) : false; }
    addButton(li, title, item); return true;
  }
  function addButton(li, title, item) {
    const button = document.createElement("button");
    button.type = "button"; button.className = "epk-release-play"; button.dataset.title = title;
    button.setAttribute("aria-pressed", "false"); button.setAttribute("aria-label", `${say("Play preview")}: ${title}`);
    button.addEventListener("click", () => play(li, item, button));
    const sleeve = li.querySelector(".epk-row__sleeve"); // the button sits on the record's own sleeve
    li.classList.add("has-preview"); if (sleeve) { sleeve.removeAttribute("aria-hidden"); sleeve.append(button); } else li.append(button);
  }
  // For the Listen tiles (epk.js): Bandcamp's player once its number is known, and each audio player's own height.
  const resolve = page => bandcampSource(page);
  const height = src => /bandcamp\.com\/EmbeddedPlayer|player-widget\.mixcloud\.com/.test(src) ? 120 : /w\.soundcloud\.com/.test(src) ? 166 : /embed\.music\.apple\.com/.test(src) ? 175 : /open\.spotify\.com\/embed|widget\.deezer\.com|embed\.tidal\.com/.test(src) ? 152 : 0;
  const api_ = { attach, find, source, words, resolve, height, guesses, slug, releaseName };
  if (typeof module === "object" && module.exports) module.exports = api_; else root.danzstakEpkReleasePlayer = api_;
})(typeof window === "undefined" ? globalThis : window);
