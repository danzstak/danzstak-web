"use strict";
// Every fifth post in Mix (owner 2026-12-01: "One out of every five posts on the mix should be something from the
// Bazaar", "if somebody publishes a public EPK put that into the mix", "when somebody verifies their artist we put that
// page on the mix as a verified artist and shows their SoundCloud page or whatever they verified with", "it wouldn't
// always be the same product … every time [someone] logs in … the product switch up and so do the EPKs", "so people who
// log in can actually see that it's working"). After every four posts one card takes a turn: a Bazaar item, a newly
// published EPK, a newly verified artist. The order is new each visit (a seed kept for this browser session, renewed
// after 30 minutes away), the same item never shows twice on a page, and a kind with nothing to show is skipped.
// Never paid, never an ad: members' own items and pages, clearly labelled.
(() => {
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
    verified(entry) {
      const card = el("a", "mix-slot mix-slot--verified"); card.href = entry.url;
      const body = el("div", "mix-slot__body"), name = el("strong", "mix-slot__title", entry.name); name.dataset.noTranslate = "";
      body.append(el("span", "mix-slot__kicker", `✓ ${say("Verified artist")}`), name);
      if (entry.verifiedUrl) { const proof = el("span", "mix-slot__proof", `${say("Verified with")} ${siteName(entry.verifiedUrl)}`); body.append(proof); }
      const line = [...(entry.genres || []).slice(0, 2), entry.hometown].filter(Boolean).join(" · "); if (line) { const meta = el("span", "mix-slot__meta", line); meta.dataset.noTranslate = ""; body.append(meta); }
      body.append(el("span", "mix-slot__go", say("Open EPK")));
      card.append(picture(entry.picture, entry.name), body);
      if (entry.verifiedUrl) { // the page they verified with, one tap away
        const out = el("a", "mix-slot__source", siteName(entry.verifiedUrl)); out.href = entry.verifiedUrl; out.target = "_blank"; out.rel = "noopener noreferrer"; out.dataset.noTranslate = "";
        out.setAttribute("aria-label", `${say("Open on")} ${siteName(entry.verifiedUrl)}`); out.addEventListener("click", event => event.stopPropagation());
        const wrap = el("article", "mix-slot-wrap"); wrap.append(card, out); return wrap;
      }
      return card;
    }
  };

  let pools = null, loading = null;
  async function load() {
    const get = url => fetch(url, { credentials: "include", cache: "no-store" }).then(response => response.ok ? response.json() : null).catch(() => null);
    const [bazaar, slots] = await Promise.all([get(`${API}/marketplace/bazaar?seed=${seed}&limit=24`), get(`${API}/mix/slots`)]);
    pools = {
      bazaar: shuffle(((bazaar && bazaar.products) || []).filter(product => product && product.id && product.available !== false)),
      epk: shuffle((slots && slots.epks) || []),
      verified: shuffle((slots && slots.verified) || [])
    };
    // A verified act is shown as verified, not also as a new EPK on the same page.
    const shown = new Set(pools.verified.map(entry => entry.publicId)); pools.epk = pools.epk.filter(entry => !shown.has(entry.publicId));
  }
  const KINDS = ["bazaar", "epk", "verified"];
  function place() {
    if (!pools) return;
    observer.disconnect();
    feed.querySelectorAll(":scope > .mix-slot-row").forEach(node => node.remove());
    const posts = [...feed.querySelectorAll(":scope > article.post")];
    const used = { bazaar: 0, epk: 0, verified: 0 }; let turn = Math.floor(random() * KINDS.length) % KINDS.length;
    for (let index = EVERY - 1; index < posts.length; index += EVERY) {
      let card = null;
      for (let tries = 0; tries < KINDS.length && !card; tries++) { const kind = KINDS[turn % KINDS.length]; turn += 1; const item = pools[kind][used[kind]]; if (item) { used[kind] += 1; card = cards[kind](item); } }
      if (!card) break; // nothing left to show
      const row = el("div", "mix-slot-row"); row.append(card); posts[index].after(row);
    }
    observer.observe(feed, { childList: true });
  }
  const observer = new MutationObserver(() => { clearTimeout(place.timer); place.timer = setTimeout(place, 60); });
  observer.observe(feed, { childList: true });
  loading = load().then(place);
  window.danzstakMixSlots = { ready: () => loading, place };
})();
