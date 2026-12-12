"use strict";
// Every fifth post in Mix (owner 2026-12-01: "One out of every five posts on the mix should be something from the
// Bazaar", "if somebody publishes a public EPK put that into the mix", "when somebody verifies their artist we put that
// page on the mix as a verified artist and shows their SoundCloud page or whatever they verified with", "it wouldn't
// always be the same product … every time [someone] logs in … the product switch up and so do the EPKs", "so people who
// log in can actually see that it's working"). After every four posts one card takes a turn: a Bazaar item, a newly
// published EPK, a newly verified artist. The order is new each visit (a seed kept for this browser session, renewed
// after 30 minutes away), the same item never shows twice on a page, and a kind with nothing to show is skipped.
// Never paid, never an ad: members' own items and pages, clearly labelled.
// Owner 9 Dec 2026: "add publish newsletter to the mix as well showing up in the rotation with bazaar items and epks",
// then "Shuffling the 3 products 20% of posts": still one slot in five (20%), and each slot is drawn at random from three
// kinds: a Bazaar item, an EPK (newly published, or a verified artist) and a newsletter its writer put in Mix. The same
// kind never takes two slots in a row while another kind has something to show: every three slots hold one of each.
(() => {
  // Owner 11 Dec ("it also keeps playing when you scroll away"): a playing video goes back to its picture, and its sound
  // stops, when it scrolls half out of view, when another video starts, or when the page is hidden. One player at a time.
  let playing = null;
  function playUntilGone(holder, tile) {
    if (playing) playing();
    let seen = false, observer = null;
    const stop = () => { if (playing !== stop) return; playing = null; observer?.disconnect(); document.removeEventListener("visibilitychange", hidden); removeEventListener("danzstak:feed-sound", stop); dispatchEvent(new CustomEvent("danzstak:outside-player", { detail: { playing: false } })); if (holder.isConnected) holder.replaceWith(tile); };
    const hidden = () => { if (document.hidden) stop(); };
    playing = stop;
    document.addEventListener("visibilitychange", hidden);
    // A member's video turned up with sound stops this one; starting this one quiets every member video.
    addEventListener("danzstak:feed-sound", stop);
    dispatchEvent(new CustomEvent("danzstak:outside-player", { detail: { playing: true } }));
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(entries => { for (const entry of entries) { if (entry.intersectionRatio >= 0.5) seen = true; else if (seen) stop(); } }, { threshold: [0, 0.5] });
      observer.observe(holder);
    }
  }
  const API = "https://api.danzstak.com", EVERY = 4, SEED_KEY = "danzstak_mix_seed", AWAY_MS = 30 * 60 * 1000;
  const feed = document.getElementById("feed"); if (!feed) return;
  const say = value => window.danzstakTranslate?.(value) || value;
  // A seed for this visit: the same while the member scrolls, new after a sign-in or half an hour away.
  function visitSeed() {
    let seed = "";
    try { const saved = JSON.parse(sessionStorage.getItem(SEED_KEY) || "null"); if (saved && Date.now() - saved.at < AWAY_MS) seed = saved.seed; } catch {}
    if (!seed) seed = Math.random().toString(36).slice(2, 12);
    try { sessionStorage.setItem(SEED_KEY, JSON.stringify({ seed, at: Date.now() })); } catch {}
    return seed;
  }
  const seed = visitSeed();
  let state = 0; for (const char of seed) state = (state * 31 + char.charCodeAt(0)) >>> 0;
  const random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  const shuffle = list => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
  const host = url => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
  const SITES = [["soundcloud.com", "SoundCloud"], ["bandcamp.com", "Bandcamp"], ["mixcloud.com", "Mixcloud"], ["instagram.com", "Instagram"], ["facebook.com", "Facebook"], ["youtube.com", "YouTube"], ["spotify.com", "Spotify"], ["discogs.com", "Discogs"], ["residentadvisor.net", "Resident Advisor"], ["ra.co", "Resident Advisor"]];
  const siteName = url => { const h = host(url); for (const [domain, label] of SITES) if (h === domain || h.endsWith(`.${domain}`)) return label; return h; };
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };

  function picture(src, alt) {
    const frame = el("div", "mix-slot__picture");
    if (!src) { frame.classList.add("is-empty"); frame.dataset.initial = String(alt || "").trim().charAt(0).toUpperCase(); frame.setAttribute("aria-hidden", "true"); } // a small poster: the first letter
    if (src) { const image = el("img"); image.src = src; image.alt = alt; image.loading = "lazy"; image.decoding = "async"; image.referrerPolicy = "no-referrer"; image.addEventListener("error", () => { image.remove(); frame.classList.add("is-empty"); frame.dataset.initial = String(alt || "").trim().charAt(0).toUpperCase(); }); frame.append(image); }
    return frame;
  }
  // Comments on a news video (owner 11 Dec 2026: "Make it so users can comment on the news video"). The same comments as a
  // post: a tap opens the video at the top of the screen and the comments sheet under it (media-actions.js), keyed
  // "nv-" + the YouTube id on the server. The card's count comes from the same engagement route.
  function videoComments(entry, tile) {
    const postId = `nv-${entry.id}`, row = el("div", "mix-video__actions");
    // The same row a post has (owner 12 Dec: "looks like you just threw a button on there"): plain icons with their counts.
    const action = (cls, name) => { const b = el("button", `mix-video__act ${cls}`); b.type = "button"; b.dataset.iconLayout = "label"; b.append(window.danzstakIcon?.(name) || el("span")); return b; };
    const button = action("mix-video__comment", "message-circle"), count = el("span", "mix-video__count", "0"); button.append(count);
    const share = action("mix-video__share", "share"); share.setAttribute("aria-label", say("Share"));
    const watch = `https://www.youtube.com/watch?v=${entry.id}`;
    share.addEventListener("click", async () => {
      try { if (navigator.share) { await navigator.share({ title: entry.title, url: watch }); return; } } catch (error) { if (error?.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(watch); share.dataset.copied = ""; share.setAttribute("aria-label", say("Link copied")); setTimeout(() => { delete share.dataset.copied; share.setAttribute("aria-label", say("Share")); }, 1800); } catch {}
    });
    const paint = total => { count.textContent = String(total || 0); button.setAttribute("aria-label", `${say("Comments")} (${total || 0})`); };
    paint(0);
    const load = () => fetch(`${API}/engagement?postId=${encodeURIComponent(postId)}`, { credentials: "include", cache: "no-store" })
      .then(response => response.ok ? response.json() : null).then(data => { if (data) paint((data.comments || []).length); }).catch(() => {});
    if ("IntersectionObserver" in window) { const seen = new IntersectionObserver(found => { if (found.some(item => item.isIntersecting)) { seen.disconnect(); load(); } }, { rootMargin: "200px" }); seen.observe(row); } else load();
    button.addEventListener("click", () => {
      const actions = window.danzstakMediaActions; if (!actions) return;
      if (playing) playing(); // the card's own player stops: one player at a time
      const layer = el("div", "mix-video-layer"), stage = el("div", "mix-video-layer__stage");
      const language = (document.documentElement.lang || "en").slice(0, 2);
      const params = new URLSearchParams({ autoplay: "1", rel: "0", playsinline: "1", cc_load_policy: "1", cc_lang_pref: language, hl: language });
      const frame = el("iframe", "mix-video-layer__frame"); frame.src = `https://www.youtube.com/embed/${entry.id}?${params}`; frame.title = entry.title;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; frame.allowFullscreen = true; frame.referrerPolicy = "strict-origin-when-cross-origin";
      stage.append(frame); layer.append(stage); document.body.append(layer); document.documentElement.classList.add("mix-video-layer-open");
      dispatchEvent(new CustomEvent("danzstak:outside-player", { detail: { playing: true } }));
      const closed = event => {
        if (event.detail?.open !== false || event.detail.layer !== layer) return;
        removeEventListener("danzstak:comments", closed);
        dispatchEvent(new CustomEvent("danzstak:outside-player", { detail: { playing: false } }));
        document.documentElement.classList.remove("mix-video-layer-open");
        setTimeout(() => layer.remove(), 230); load(); button.focus({ preventScroll: true, focusVisible: false });
      };
      addEventListener("danzstak:comments", closed);
      actions.openComments({ post: { postId }, layer });
    });
    row.append(button, share); return row;
  }
  const cards = {
    bazaar(product) {
      const card = el("a", "mix-slot mix-slot--bazaar"); card.href = `product.html?id=${encodeURIComponent(product.id)}`;
      const body = el("div", "mix-slot__body");
      body.append(el("span", "mix-slot__kicker", say("For sale")), el("strong", "mix-slot__title", product.title), el("span", "mix-slot__meta", product.shopName || ""));
      body.lastChild.dataset.noTranslate = ""; body.children[1].dataset.noTranslate = "";
      body.append(el("span", "mix-slot__price", window.DanzStakFees?.allInShort(product.priceCents) || `$${(product.priceCents / 100).toFixed(2)}`));
      card.append(picture(product.imageUrl, product.title), body); return card;
    },
    // Owner 2026-12-04, the card showing a drawn record with the name under it again: "You can do better". A poster: the
    // act's own photo full width (4:5) with a tilted NEW EPK sticker, the logo or the name large over it, genres and town
    // in mono; the pitch under it without the act's name in front, and one green Open EPK button. No photo: the EPK's own
    // link-preview card (it carries the name, so it isn't said twice); else the logo or the name on a dark poster.
    epk(entry) {
      const card = el("a", "mix-slot mix-slot--epk mix-epk"); card.href = entry.url; card.dataset.name = entry.name; card.setAttribute("aria-label", `${entry.name} · ${say("New EPK")}`);
      const poster = el("div", "mix-epk__poster"), sticker = el("span", "mix-epk__sticker", say("New EPK"));
      const name = el("strong", "mix-slot__title mix-epk__name", entry.name); name.dataset.noTranslate = "";
      const line = [...(entry.genres || []).slice(0, 2), entry.hometown].filter(Boolean).join(" · "), meta = el("span", "mix-epk__meta", line); meta.dataset.noTranslate = "";
      const words = el("div", "mix-epk__words");
      const dress = kind => {
        poster.className = `mix-epk__poster is-${kind}`; poster.replaceChildren(); words.replaceChildren();
        const image = src => { const img = el("img"); img.src = src; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer"; return img; };
        if (kind === "photo") { const img = image(entry.photo); img.addEventListener("error", () => dress(entry.preview ? "preview" : entry.logo ? "logo" : "name")); poster.append(img); }
        if (kind === "preview") { const img = image(entry.preview); img.width = 1200; img.height = 630; img.addEventListener("error", () => dress(entry.logo ? "logo" : "name")); poster.append(img); }
        const logo = entry.logo && kind !== "preview" ? image(entry.logo) : null;
        if (logo) { logo.className = "mix-epk__logo"; logo.alt = entry.name; logo.addEventListener("error", () => { logo.remove(); words.prepend(name); }); }
        poster.append(sticker);
        if (kind !== "preview") { words.append(logo || name); if (line) words.append(meta); poster.append(words); }
        card.classList.toggle("has-preview", kind === "preview");
      };
      dress(entry.photo ? "photo" : entry.preview ? "preview" : entry.logo ? "logo" : "name");
      const foot = el("div", "mix-epk__foot");
      if (entry.preview && !entry.photo && line) foot.append(meta.cloneNode(true));
      const pitchText = String(entry.pitch || "").replace(new RegExp(`^${String(entry.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[:–—-]\\s*`, "i"), "").replace(/^./, letter => letter.toUpperCase());
      if (pitchText) { const pitch = el("p", "mix-slot__pitch mix-epk__pitch", pitchText); pitch.dataset.noTranslate = ""; foot.append(pitch); }
      foot.append(el("span", "mix-epk__go", say("Open EPK")));
      card.append(poster, foot); return card;
    },
    // Owner 2026-12-09, a verified card with its logo cut off in a small square and the SoundCloud link over the town:
    // "Need to fix the scaling on the preview". A verified act gets the same poster as a new EPK (photo, link-preview
    // card or the whole logo), a green Verified artist sticker, and the page it verified with on its own row under it.
    verified(entry) {
      const card = cards.epk(entry); card.classList.replace("mix-slot--epk", "mix-slot--verified"); card.classList.add("mix-epk--verified"); card.setAttribute("aria-label", `${entry.name} · ${say("Verified artist")}`);
      const sticker = card.querySelector(".mix-epk__sticker"); if (sticker) sticker.textContent = `✓ ${say("Verified artist")}`;
      if (!entry.verifiedUrl) return card;
      const wrap = el("article", "mix-slot-wrap mix-verified"), row = el("div", "mix-verified__proof");
      row.append(el("span", "mix-verified__label", say("Verified with")));
      const out = el("a", "mix-slot__source", siteName(entry.verifiedUrl)); out.href = entry.verifiedUrl; out.target = "_blank"; out.rel = "noopener noreferrer"; out.dataset.noTranslate = "";
      out.setAttribute("aria-label", `${say("Open on")} ${siteName(entry.verifiedUrl)}`); row.append(out);
      wrap.append(card, row); return wrap;
    },
    // NEWS-VIDEOS (owner 9 and 11 Dec 2026): one music news video from the next channel in the rotation. YouTube's picture,
    // the channel · kind · time, the title as the channel wrote it; a tap plays it here in YouTube's own player, with
    // captions in the member's language when the video has them. Never downloaded or copied.
    video(entry) {
      const wrap = el("article", "mix-slot mix-slot--video"), tile = el("button", "mix-video__tile"); tile.type = "button"; tile.dataset.iconLayout = "label"; // icon-buttons.js would swap the poster for a video icon (its Italian name starts "Video")
      tile.setAttribute("aria-label", `${say("Music news video")}: ${entry.title}`);
      const pic = el("img", "mix-video__pic"); pic.src = `https://i.ytimg.com/vi/${entry.id}/hqdefault.jpg`; pic.alt = ""; pic.loading = "lazy"; pic.decoding = "async"; pic.referrerPolicy = "no-referrer";
      tile.append(pic, el("span", "mix-video__play"));
      const KIND = { news: "News", interview: "Interview", gear: "Gear", lesson: "Lesson", making: "Making music", business: "Music business" };
      const body = el("div", "mix-slot__body"), title = el("strong", "mix-slot__title", entry.title), channel = el("span", "mix-slot__meta", entry.channel);
      title.dataset.noTranslate = ""; title.translate = false; channel.dataset.noTranslate = "";
      body.append(el("span", "mix-slot__kicker", `${say("Music news video")} · ${say(KIND[entry.kind] || "News")}`), title, channel);
      tile.addEventListener("click", () => {
        const language = (document.documentElement.lang || "en").slice(0, 2);
        const params = new URLSearchParams({ autoplay: "1", rel: "0", playsinline: "1", cc_load_policy: "1", cc_lang_pref: language, hl: language });
        const frame = el("iframe", "mix-video__frame"); frame.src = `https://www.youtube.com/embed/${entry.id}?${params}`; frame.title = entry.title;
        frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; frame.allowFullscreen = true; frame.referrerPolicy = "strict-origin-when-cross-origin";
        tile.replaceWith(frame); playUntilGone(frame, tile);
      });
      wrap.append(tile, body, videoComments(entry, tile));
      return wrap;
    },
    // NEWS-MIX: a newsletter its writer put in Mix. Its first picture (or the act's first letter), the act, the subject,
    // the preview line; a tap opens it on news.html.
    news(entry) {
      const card = el("a", "mix-slot mix-slot--news"); card.href = `news.html?a=${encodeURIComponent(entry.artistId)}&n=${encodeURIComponent(entry.id)}`;
      card.setAttribute("aria-label", `${entry.act} · ${say("Newsletter")}: ${entry.subject}`);
      const body = el("div", "mix-slot__body"), act = el("span", "mix-slot__meta", entry.act), title = el("strong", "mix-slot__title", entry.subject);
      act.dataset.noTranslate = ""; title.dataset.noTranslate = "";
      body.append(el("span", "mix-slot__kicker", say("Newsletter")), title, act);
      if (entry.preheader) { const line = el("p", "mix-slot__pitch", entry.preheader); line.dataset.noTranslate = ""; body.append(line); }
      body.append(el("span", "mix-slot__go", say("Read it")));
      card.append(picture(entry.picture, entry.act), body); return card;
    }
  };

  let pools = null, loading = null;
  async function load() {
    const get = url => fetch(url, { credentials: "include", cache: "no-store" }).then(response => response.ok ? response.json() : null).catch(() => null);
    const [bazaar, slots] = await Promise.all([get(`${API}/marketplace/bazaar?seed=${seed}&limit=24`), get(`${API}/mix/slots`)]);
    // A verified act is shown as verified, not also as a new EPK on the same page; both are the EPK kind.
    const verified = ((slots && slots.verified) || []).map(entry => ({ ...entry, card: "verified" }));
    const shown = new Set(verified.map(entry => entry.publicId));
    const epks = ((slots && slots.epks) || []).filter(entry => !shown.has(entry.publicId)).map(entry => ({ ...entry, card: "epk" }));
    pools = {
      bazaar: shuffle(((bazaar && bazaar.products) || []).filter(product => product && product.id && product.available !== false)),
      epk: shuffle([...verified, ...epks]),
      news: shuffle(((slots && slots.news) || []).filter(entry => entry && /^[a-f0-9-]{36}$/.test(entry.artistId || "") && /^[a-z0-9-]{8,40}$/.test(entry.id || "") && entry.subject)),
      video: videoRotation((slots && slots.videos) || [])
    };
  }
  // One video per channel per turn: the channels in this visit's order, each channel's newest first, so two video slots
  // in a row never come from the same channel (spec 53-news-videos: "always something different coming up").
  function videoRotation(list) {
    const byChannel = new Map();
    for (const entry of list) {
      if (!entry || !/^[\w-]{11}$/.test(entry.id || "") || !/^UC[\w-]{22}$/.test(entry.channelId || "") || !entry.title) continue;
      if (!byChannel.has(entry.channelId)) byChannel.set(entry.channelId, []);
      byChannel.get(entry.channelId).push(entry);
    }
    const channels = shuffle([...byChannel.values()]), out = [];
    for (let round = 0; channels.some(rows => rows[round]); round += 1) for (const rows of channels) if (rows[round]) out.push(rows[round]);
    return out;
  }
  const KINDS = ["bazaar", "epk", "news", "video"];
  function place() {
    if (!pools) return;
    observer.disconnect();
    feed.querySelectorAll(":scope > .mix-slot-row").forEach(node => node.remove());
    const posts = [...feed.querySelectorAll(":scope > article.post")];
    // The same draw each time place() runs for this visit (posts load as the member scrolls), new on the next visit.
    state = startState;
    // A shuffled bag: every four slots carry one of each kind with something to show, in a new random order each round,
    // and a round never starts with the kind that ended the last one.
    const used = { bazaar: 0, epk: 0, news: 0, video: 0 }; let last = "", bag = [];
    for (let index = EVERY - 1; index < posts.length; index += EVERY) {
      const has = kind => Boolean(pools[kind][used[kind]]);
      bag = bag.filter(has);
      if (!bag.length) {
        bag = shuffle(KINDS.filter(has));
        if (bag.length > 1 && bag[0] === last) bag.push(bag.shift());
      }
      if (!bag.length) break; // nothing left to show
      const kind = bag.shift(), item = pools[kind][used[kind]];
      used[kind] += 1; last = kind;
      const card = cards[item.card || kind](item);
      const row = el("div", "mix-slot-row"); row.append(card); posts[index].after(row);
    }
    observer.observe(feed, { childList: true });
  }
  const observer = new MutationObserver(() => { clearTimeout(place.timer); place.timer = setTimeout(place, 60); });
  observer.observe(feed, { childList: true });
  let startState = 0;
  loading = load().then(() => { startState = state; place(); });
  window.danzstakMixSlots = { ready: () => loading, place };
})();
