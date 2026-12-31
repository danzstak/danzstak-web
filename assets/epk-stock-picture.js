// No site's stock picture on an EPK (owner 2026-12-06, his About showing SoundCloud's grey cloud: "Needs the preview from
// SoundCloud for the placeholder", "all pages are gonna need the previews"). Earlier AI builds could save a site's own
// logo (SoundCloud shows its cloud when an act has no avatar) as the act's picture, and a saved file no longer says where
// it came from, so the page looks at the picture itself: a "photo" that is one flat colour plus white is a stock graphic,
// not a photo of the act. In its place the About picture becomes the act's own picture from its SoundCloud (its avatar,
// else a track's artwork, read by GET /epk/preview), else another press photo, else the words stand alone. Every EPK.
(() => {
  const api = "https://api.danzstak.com";
  // A photo has its colours spread over many shades; a stock logo sits in two or three: a mid-tone ground (SoundCloud's
  // grey-blue, a default avatar's grey) holding most of it, and a white shape on it. A solid fill, or a dark stage photo
  // (black with a few white lights), is not a site's stock picture and stays.
  function flatPixels(data) {
    const bins = new Map(); let total = 0;
    for (let i = 0; i < data.length; i += 4) { if (data[i + 3] < 200) continue; total++; const key = (data[i] >> 5) * 64 + (data[i + 1] >> 5) * 8 + (data[i + 2] >> 5); bins.set(key, (bins.get(key) || 0) + 1); }
    if (total < 100) return false;
    const ranked = [...bins.entries()].sort((a, b) => b[1] - a[1]), share = n => n / total;
    const channels = key => [key >> 6, (key >> 3) & 7, key & 7], white = key => channels(key).every(c => c >= 7);
    const [ground, groundCount] = ranked[0], brightest = Math.max(...channels(ground));
    if (share(ranked.slice(0, 3).reduce((sum, [, n]) => sum + n, 0)) < 0.9) return false; // many shades: a photo
    if (share(groundCount) < 0.4 || white(ground) || brightest < 3) return false; // no mid-tone ground: a dark photo, a white page
    return ranked.slice(1, 3).some(([key, n]) => white(key) && share(n) >= 0.04); // and a white shape on it
  }
  const checked = new Map();
  function isFlat(src) {
    if (!src || /^data:image\/svg/i.test(src)) return Promise.resolve(false);
    if (checked.has(src)) return checked.get(src);
    const answer = new Promise(resolve => {
      const image = new Image(); image.crossOrigin = "anonymous"; image.decoding = "async";
      image.onload = () => { try { const canvas = document.createElement("canvas"); canvas.width = canvas.height = 32; const context = canvas.getContext("2d", { willReadFrequently: true }); context.drawImage(image, 0, 0, 32, 32); resolve(flatPixels(context.getImageData(0, 0, 32, 32).data)); } catch { resolve(false); } }; // a picture that can't be read stays
      image.onerror = () => resolve(false);
      image.src = src;
    });
    checked.set(src, answer); return answer;
  }
  // The act's SoundCloud pages, its own account first (an avatar is a portrait), then its tracks and sets.
  function soundcloudLinks(kit) {
    const all = [...(kit.socialLinks || []), ...(kit.musicLinks || [])].map(item => typeof item === "string" ? item : item?.url).concat(kit.website || "");
    const pages = all.filter(url => { try { return /^(www\.|m\.)?soundcloud\.com$/i.test(new URL(url).hostname); } catch { return false; } });
    const depth = url => new URL(url).pathname.split("/").filter(Boolean).length;
    return [...new Set(pages)].sort((a, b) => depth(a) - depth(b)).slice(0, 4);
  }
  const previews = new Map();
  async function soundcloudPicture(kit) {
    for (const link of soundcloudLinks(kit)) {
      if (!previews.has(link)) previews.set(link, fetch(`${api}/epk/preview?u=${encodeURIComponent(link)}`, { credentials: "omit" }).then(r => r.ok ? r.json() : null).then(d => /^https:\/\/i\d\.sndcdn\.com\//.test(d?.picture || "") ? { src: d.picture, page: link } : null).catch(() => null));
      const found = await previews.get(link); if (found) return found;
    }
    return null;
  }
  const say = value => window.danzstakTranslate?.(value) || value;
  // Listen tiles with no record jacket (owner 2026-12-06, his SoundCloud tiles bare: "images missing"): the
  // track's own artwork from SoundCloud and Mixcloud (GET /epk/preview), served by those sites' own picture servers.
  // A Bandcamp album or track: its cover from the preview tags Bandcamp publishes for sharing (owner 30 Dec 2026).
  const art = new Map();
  function artFor(url) {
    if (art.has(url)) return art.get(url);
    let host = ""; try { host = new URL(url).hostname; } catch { return Promise.resolve(""); }
    const ask = /^(www\.|m\.)?soundcloud\.com$/i.test(host) ? ["preview", /^https:\/\/i\d\.sndcdn\.com\//] : /^(www\.|m\.)?mixcloud\.com$/i.test(host) ? ["preview", /^https:\/\/thumbnailer\.mixcloud\.com\//] : /^[a-z0-9-]+\.bandcamp\.com$/i.test(host) && /^\/(album|track)\//i.test(new URL(url).pathname) ? ["preview", /^https:\/\/f\d\.bcbits\.com\/img\//] : null;
    const answer = !ask ? Promise.resolve("") : fetch(`${api}/epk/${ask[0]}?u=${encodeURIComponent(url)}`, { credentials: "omit" }).then(r => r.ok ? r.json() : null).then(d => ask[1].test(d?.picture || "") ? d.picture : "").catch(() => "");
    art.set(url, answer); return answer;
  }
  // A tile whose site has only its stock picture (owner 2026-12-06: his SoundCloud tracks have no cover and his account
  // no avatar, "still not all images") takes one of the act's own EPK photos instead: press photos, then the About
  // picture, each used once, never a stock graphic.
  async function listenArt(preview, ownPhotos = []) {
    const cards = [...preview.querySelectorAll('section[data-epk-section="listen"] .epk-media-card.is-link:not(.has-jacket):not(.epk-video-card)')];
    const put = (card, src) => {
      const image = document.createElement("img"); image.className = "epk-media-jacket"; image.src = src; image.alt = ""; image.loading = "lazy"; image.decoding = "async";
      image.addEventListener("error", () => { image.remove(); card.classList.remove("has-jacket"); }, { once: true });
      card.classList.add("has-jacket"); card.prepend(image);
    };
    const bare = [];
    await Promise.all(cards.map(async card => {
      const href = card.querySelector(".epk-media-actions a[href]")?.href || "", src = href && await artFor(href);
      if (!card.isConnected || card.classList.contains("has-jacket")) return;
      if (src) put(card, src); else bare.push(card);
    }));
    const used = new Set([...preview.querySelectorAll('section[data-epk-section="listen"] .epk-media-jacket')].map(image => image.getAttribute("src")));
    const spare = [...new Set(ownPhotos)].filter(src => src && !used.has(src));
    cards.filter(card => bare.includes(card) && !card.classList.contains("has-jacket")).forEach(card => { const src = spare.shift(); if (src) put(card, src); });
  }
  async function apply(kit, preview) {
    if (!kit || !preview) return;
    // Press photos: a stock graphic goes; the section goes when nothing is left.
    const grid = preview.querySelector(".epk-photos");
    const photos = grid ? [...grid.querySelectorAll("figure img")] : [];
    const flags = await Promise.all(photos.map(image => isFlat(image.currentSrc || image.src)));
    const good = photos.filter((image, i) => !flags[i]);
    photos.forEach((image, i) => { if (flags[i]) image.closest("figure")?.remove(); });
    if (grid && !grid.querySelector("figure")) grid.closest("section")?.remove();
    await fixAbout(kit, preview, good);
    // Listen tiles last, so they can take a photo the page kept.
    const aboutNow = preview.querySelector(".epk-about .epk-bio-photo");
    await listenArt(preview, [...good.map(image => image.currentSrc || image.src), ...(aboutNow && aboutNow.dataset.stockReplaced !== "soundcloud" ? [aboutNow.currentSrc || aboutNow.src] : [])]);
  }
  async function fixAbout(kit, preview, good) {
    const about = preview.querySelector(".epk-about .epk-bio-photo");
    if (!about || !await isFlat(about.currentSrc || about.src)) return;
    const own = await soundcloudPicture(kit);
    if (own) {
      about.src = own.src; about.dataset.stockReplaced = "soundcloud";
      const credit = document.createElement("a"); credit.className = "epk-picture-credit"; credit.href = own.page; credit.target = "_blank"; credit.rel = "noopener noreferrer"; credit.textContent = say("Picture from SoundCloud");
      const holder = document.createElement("div"); holder.className = "epk-bio-figure"; about.replaceWith(holder); holder.append(about, credit); return;
    }
    const other = good.find(image => (image.currentSrc || image.src) !== about.src);
    if (other) { about.src = other.currentSrc || other.src; about.dataset.stockReplaced = "press-photo"; return; }
    const wrap = about.closest(".epk-about"); about.remove(); wrap?.classList.add("is-words-only");
  }
  window.danzstakEpkStock = { apply, isFlat, flatPixels, soundcloudLinks, listenArt };
})();
